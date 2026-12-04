import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { ContentIndexManifest, FactionWalletId } from "../lib/content-types";
import {
  FIFTEEN_MINUTES_MS,
  FIVE_MINUTES_MS,
  claimMarketSlot,
  collectLevelRewards,
  claimTimedBasePacks,
  createInitialSaveState,
  evaluateAchievements,
  buildAchievementCatalog,
  savedAchievementId,
  exchangeFactionPoints,
  generateMarketSlots,
  redeemShopPack,
  resolveCreditedWallet,
  settleDrawnCards,
  tickEconomy,
} from "./economy";
import { computePackProbabilities, PACK_MIN_RARITY, RARITY_ORDER } from "./gacha";
import { resolveEligibleCandidates } from "./pool-filter";
import { createSeededRng } from "./rng";
import type { FrozenCardRecord, PackInventoryEntry, PackScopeKind, PackTier } from "./types";

const CONTENT_DIR = path.resolve(process.cwd(), "public/content");

describe("timed supply, rotating market, auto-achievements & 2-for-1 faction exchange", () => {
  let index: ContentIndexManifest;
  let rolesByNum: Map<number, ContentIndexManifest["roles"][number]>;

  beforeAll(() => {
    index = JSON.parse(
      fs.readFileSync(path.join(CONTENT_DIR, "index.json"), "utf8"),
    ) as ContentIndexManifest;
    rolesByNum = new Map(index.roles.map((r) => [r.roleNum, r]));
  });

  it("puts at most one all-roster pack in a random slot on 60% of shelves and rolls tiers independently", () => {
    for (let position = 0; position < 6; position++) {
      const rolls = [0.59999, (position + 0.5) / 6];
      const shelf = generateMarketSlots(index.roles, () => rolls.shift() ?? 0.5);
      expect(shelf.filter(slot => slot.scope.type === "all").map(slot => slot.slotId)).toEqual([position]);
      expect(new Set(shelf.map(slot => JSON.stringify(slot.scope))).size).toBe(6);
    }
    expect(generateMarketSlots(index.roles, () => 0.60).some(slot => slot.scope.type === "all")).toBe(false);
    for (const [roll, tier] of [[0.75999, "base"], [0.76001, "advanced"], [0.97999, "advanced"], [0.98001, "rare"]] as const) {
      const rolls = [0.1, 0.5];
      const shelf = generateMarketSlots(index.roles, () => rolls.shift() ?? roll);
      expect(shelf.every(slot => slot.tier === tier)).toBe(true);
    }
  });

  it("compares pool targets across tiers, allowing repeats only on the 5% roll or when alternatives run out", () => {
    for (const allowRepeatRoll of [0.04999, 0.05]) {
      // Two different tiers, with the same first-choice target for both slots.
      const rolls = [0.9, 0.1, 0, 0.99, allowRepeatRoll, 0];
      const [first, second] = generateMarketSlots(index.roles, () => rolls.shift() ?? 0.5);
      expect([first.tier, second.tier]).toEqual(["base", "rare"]);
      if (allowRepeatRoll < 0.05) expect(second.scope).toEqual(first.scope);
      else expect(second.scope).not.toEqual(first.scope);
    }
    const loneMember = {
      ...index.roles[0], wallets: ["psplive"] as const,
      affiliations: [{ ...index.roles[0].affiliations[0], wallet: "psplive" as const, branch: "psplive" }],
    };
    const smallShelf = generateMarketSlots([loneMember], () => 0.9);
    expect(smallShelf).toHaveLength(6);
    expect(smallShelf.map(slot => slot.scope)).toEqual(Array(6).fill({ type: "faction", wallet: "psplive" }));
  });

  it("honors an old shelf and its claims until its next fifteen-minute refresh", () => {
    const old = claimMarketSlot(createInitialSaveState(0), 2);
    expect(tickEconomy(old, FIFTEEN_MINUTES_MS - 1, index.roles).market).toBe(old.market);
    const next = tickEconomy(old, FIFTEEN_MINUTES_MS, index.roles, () => 0.8);
    expect(next.market.slots).toHaveLength(6);
    expect(next.market.slots.every(slot => !slot.claimed && slot.scope.type !== "all")).toBe(true);
    expect(claimMarketSlot(old, 2)).toBe(old);
  });

  it("redeems quantities at the selected scope's unit price and rejects invalid orders without spending points", () => {
    const offers: [FactionWalletId, PackTier, PackScopeKind, number][] = [
      ["NIJISANJI", "base", { type: "faction", wallet: "NIJISANJI" }, 15],
      ["hololive", "advanced", { type: "branch", wallet: "hololive", branch: "hololive EN" }, 45],
      ["繁星", "rare", { type: "stardustLang", lang: "ZH" }, 85],
      ["VSPO!", "special", { type: "oshi", roleNum: 1 }, 650],
    ];
    for (const [wallet, tier, scope, price] of offers) {
      const state = createInitialSaveState(0);
      const funded = { ...state, wallets: { ...state.wallets, [wallet]: price * 3 + 1 } };
      for (const invalid of [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER, 4]) {
        expect(() => redeemShopPack(funded, wallet, tier, scope, invalid)).toThrow();
      }
      const pair = redeemShopPack(funded, wallet, tier, scope, 2);
      expect(pair.wallets).toEqual({ ...funded.wallets, [wallet]: price + 1 });
      expect(pair.inventory.at(-1)).toMatchObject({ tier, scope, quantity: 2 });
      const last = redeemShopPack(pair, wallet, tier, scope);
      expect(last.wallets[wallet]).toBe(1);
      expect(last.inventory.at(-1)?.quantity).toBe(3);
      expect(funded.inventory).toEqual(state.inventory);
      expect(funded.wallets[wallet]).toBe(price * 3 + 1);
    }
  });

  it("uses the live roster size and keeps the collection reward already earned by an older save", () => {
    for (const size of [3, 5, 40, 750]) {
      const goals = buildAchievementCatalog(size).filter(goal => goal.category === "uniqueRoles");
      expect(goals.at(-1)).toMatchObject({ id: "roles:all", threshold: size });
      expect(new Set(goals.map(goal => goal.threshold)).size).toBe(goals.length);
      expect(goals.every(goal => goal.threshold <= size)).toBe(true);
    }
    expect(savedAchievementId("roles:747")).toBe("roles:all");
    expect(savedAchievementId("roles:35")).toBe("roles:35");
  });

  it("banks actual pack quantities across level-ups and claims each pack exactly once", () => {
    const fresh = createInitialSaveState(0);
    const old = { ...fresh, level: 4, xp: 9, pendingLevelRewards: undefined };
    const leveled = evaluateAchievements(old, new Map(), () => 0).state;
    expect(leveled.level).toBeGreaterThanOrEqual(5);
    expect(leveled.inventory).toEqual(old.inventory);
    expect(leveled.pendingLevelRewards).toEqual({ base: (leveled.level - 4) * 3, rare: 1 });
    const claim = collectLevelRewards(leveled);
    expect(claim.inventory.find(p => p.packId === "all:base")!.quantity).toBe(20 + leveled.pendingLevelRewards!.base!);
    expect(claim.inventory.find(p => p.packId === "all:rare")!.quantity).toBe(1);
    expect(collectLevelRewards(claim)).toBe(claim);
    expect(collectLevelRewards(old)).toBe(old);
    const tenth = evaluateAchievements({ ...old, level: 9 }, new Map(), () => 0.99).state;
    expect(tenth.pendingLevelRewards).toMatchObject({ featured: 1, rare: tenth.level - 9 });
  });

  it("grants the welcome edition only at first play and shares the featured tier roll", () => {
    const rng = createSeededRng(187);
    const fresh = createInitialSaveState(0, index.roles, rng);
    const pack = fresh.inventory.find(p => p.scope.type === "virtuarealWelcome")!;
    expect(pack.quantity).toBe(1);
    expect(pack.tier).toBe("featured");
    for (const level of [1, 1001]) {
      expect(computePackProbabilities(pack.tier, level)).toEqual(computePackProbabilities("featured", level));
    }
    for (const genderFilter of ["m", "f", "all"] as const) {
      const { eligible } = resolveEligibleCandidates(index.roles, { scope: pack.scope, genderFilter, streamerMode: true }, []);
      expect(eligible.map(role => role.id)).toEqual(["vt-0247"]);
    }
    const rich = { ...fresh, wallets: { ...fresh.wallets, NIJISANJI: 1_000_000 } };
    expect(() => redeemShopPack(rich, "NIJISANJI", "featured", pack.scope)).toThrow();
    let used = { ...fresh, inventory: fresh.inventory.filter(entry => entry.packId !== pack.packId) };
    for (let i = 1; i <= 12; i++) {
      const advanced = tickEconomy(used, i * FIFTEEN_MINUTES_MS, index.roles, rng);
      expect(advanced.market.slots.every(slot => slot.scope.type !== "virtuarealWelcome")).toBe(true);
      used = { ...advanced, inventory: [...claimTimedBasePacks(advanced).inventory] };
      expect(used.inventory.some(entry => entry.packId === pack.packId)).toBe(false);
    }
  });

  it("simulates a 4-hour continuous session reaching ~700 packs and idempotent achievements", () => {
    // Changing the number of rolls per shelf must not also change this fixture's level rewards.
    const shelfRng = createSeededRng(42);
    const rewardRng = createSeededRng(42);
    const startMs = Date.parse("2026-12-04T00:00:00.000Z");
    let state = createInitialSaveState(startMs, index.roles, shelfRng);
    let totalPacksClaimedOrEarned = state.inventory.reduce(
      (s, e) => s + e.quantity,
      0,
    );

    const makeSynthCard = (seq: number, pack: PackInventoryEntry): FrozenCardRecord => {
      const { dedupPool } = resolveEligibleCandidates(index.roles, {
        scope: pack.scope, genderFilter: "all", streamerMode: false,
      }, state.recent5);
      const role = dedupPool[(seq * 7) % dedupPool.length];
      // Keep the fixture's regular milestones, including guaranteed rarities of the packs it opened.
      const sampleTier =
        seq % 200 === 0 ? "UR"
        : seq % 40 === 0 ? "SSR"
        : seq % 12 === 0 ? "SR"
        : seq % 4 === 0 ? "R"
        : "N";
      const floor = PACK_MIN_RARITY[pack.tier];
      const tier = RARITY_ORDER.indexOf(sampleTier) >= RARITY_ORDER.indexOf(floor) ? sampleTier : floor;
      return {
        roleNum: role.roleNum,
        outfitIdx: tier === "SR" || tier === "SSR" || tier === "UR" ? 1 : 0,
        ageOrStage: 240,
        tier,
        debutStage: "post",
        favorite: false,
        stats: [70, 70, 70, 70, 70, tier === "UR" ? 100 : 70],
        overall: 70,
        actId: 1,
        poseId: 0,
        sceneId: 1,
        backingId: 0,
        wishId: 1,
        talentIds: [1, 0, 0, 0],
        statTriggerTalentIds: tier === "UR" ? [506] : [],
        serialSeq: seq,
      };
    };

    let seq = 1;
    // Simulate 48 five-minute intervals (4 hours = 240 mins)
    for (let step = 1; step <= 48; step++) {
      const now = startMs + step * FIVE_MINUTES_MS;
      state = tickEconomy(state, now, index.roles, shelfRng);

      const beforeTimed = state.inventory.reduce((s, e) => s + e.quantity, 0);
      state = claimTimedBasePacks(state);
      const timedPacks = state.inventory.reduce((s, e) => s + e.quantity, 0) - beforeTimed;
      expect(timedPacks).toBe(5);
      totalPacksClaimedOrEarned += timedPacks;

      // Every 15 minutes (step % 3 === 0), claim all 6 free market slots
      if (step % 3 === 0) {
        const preMarket = state.inventory.reduce((s, e) => s + e.quantity, 0);
        for (let slotId = 0; slotId < 6; slotId++) {
          state = claimMarketSlot(state, slotId);
        }
        const shelfPacks = state.inventory.reduce((s, e) => s + e.quantity, 0) - preMarket;
        expect(shelfPacks).toBe(6);
        totalPacksClaimedOrEarned += shelfPacks;
      }

      // Open available packs up to sustainable ~14-16 packs per 5-minute window
      let openQuota = 15;
      while (openQuota > 0) {
        const entry = state.inventory.find((e) => e.quantity > 0);
        if (!entry) break;
        const preInv = state.inventory.reduce((s, e) => s + e.quantity, 0);
        entry.quantity -= 1;
        const card = makeSynthCard(seq++, entry);
        const settled = settleDrawnCards(
          state,
          [card],
          entry.scope,
          rolesByNum,
          rewardRng,
          "NIJISANJI",
        );
        state = collectLevelRewards(settled.state);
        const postInv = state.inventory.reduce((s, e) => s + e.quantity, 0);
        // Any chest or milestone packs added count toward total packs received
        totalPacksClaimedOrEarned += Math.max(0, postInv - (preInv - 1));
        openQuota -= 1;
      }
    }

    // Keep the existing four-hour pack budget without spending faction points.
    expect(totalPacksClaimedOrEarned).toBeGreaterThanOrEqual(640);
    expect(totalPacksClaimedOrEarned).toBeLessThanOrEqual(850);
    expect(state.level).toBeGreaterThanOrEqual(60);

    // Achievement re-evaluation must remain 100% idempotent (0 duplicate awards)
    const walletMap = new Map<number, FactionWalletId>(
      index.roles.map((r) => [r.roleNum, r.primaryWallet]),
    );
    const reEval = evaluateAchievements(state, walletMap, rewardRng);
    expect(reEval.newlyClaimed).toEqual([]);
    expect(reEval.xpAwarded).toBe(0);

    // Market refresh at 15 min boundary
    const later = tickEconomy(state, startMs + 48 * FIVE_MINUTES_MS + FIFTEEN_MINUTES_MS, index.roles, shelfRng);
    expect(later.market.slots.some((s) => !s.claimed)).toBe(true);
  });

  it("handles 2-for-1 cross-faction exchange, remainder retention, and vt-0413 credit rules", () => {
    const startMs = Date.parse("2026-12-04T00:00:00.000Z");
    let state = createInitialSaveState(startMs);
    state = {
      ...state,
      wallets: {
        ...state.wallets,
        繁星: 121,
        NIJISANJI: 0,
      },
    };

    // 121 Stardust -> 60 pairs -> +60 NIJISANJI, keeps 1 remainder
    state = exchangeFactionPoints(state, "繁星", "NIJISANJI", 60);
    expect(state.wallets["繁星"]).toBe(1);
    expect(state.wallets.NIJISANJI).toBe(60);

    // 60 NIJISANJI -> 30 pairs -> +30 繁星 (now 31)
    state = exchangeFactionPoints(state, "NIJISANJI", "繁星", 30);
    expect(state.wallets.NIJISANJI).toBe(0);
    expect(state.wallets["繁星"]).toBe(31);

    // Insufficient points throws without modifying state
    expect(() => exchangeFactionPoints(state, "繁星", "hololive", 16)).toThrow();
    expect(state.wallets["繁星"]).toBe(31);

    // vt-0413 dual-affiliation rule: targeted 繁星 pack -> 繁星; all-pool -> primary (NIJISANJI)
    const lingyuan = index.roles.find((r) => r.id === "vt-0413")!;
    expect(resolveCreditedWallet(lingyuan, { type: "all" })).toBe("NIJISANJI");
    expect(resolveCreditedWallet(lingyuan, { type: "faction", wallet: "繁星" })).toBe(
      "繁星",
    );
    expect(
      resolveCreditedWallet(lingyuan, { type: "stardustLang", lang: "ZH" }),
    ).toBe("繁星");

    // Shop exchange check
    state = redeemShopPack(state, "繁星", "base", { type: "faction", wallet: "繁星" });
    expect(state.wallets["繁星"]).toBe(16); // 31 - 15
  });
});
