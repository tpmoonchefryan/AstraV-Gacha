import { LEVEL_REWARD_TIERS, type LevelRewardCounts } from "./types";
import type { FactionWalletId, RoleIndexEntry } from "../lib/content-types";
import { pickWeighted, randInt, type RngSource } from "./rng";
import type {
  FrozenCardRecord,
  MarketFreeSlot,
  PackInventoryEntry,
  PackScopeKind,
  PackTier,
  Rarity,
  SaveStateV2,
} from "./types";

export const FIVE_MINUTES_MS = 5 * 60 * 1000;
export const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
export const TIMED_BASE_PACK_CAP = 30;
export const TIMED_BASE_PACK_BATCH = 5;
const MARKET_SLOT_COUNT = 6;
const ALL_POOL_SHELF_CHANCE = 0.60;
const ALLOW_REPEAT_SCOPE_CHANCE = 0.05;
const MARKET_TIERS = [
  { item: "base", weight: 76 },
  { item: "advanced", weight: 22 },
  { item: "rare", weight: 2 },
] as const;

export const SHOP_PRICES = {
  faction: { base: 15, advanced: 30, rare: 55, featured: 120, special: 240 },
  branch: { base: 25, advanced: 45, rare: 85, featured: 180, special: 380 },
  oshi: { base: 45, advanced: 80, rare: 150, featured: 320, special: 650 },
} as const satisfies Record<"faction" | "branch" | "oshi", Record<PackTier, number>>;

export const RARITY_WALLET_POINTS: Record<Rarity, number> = {
  N: 1,
  R: 2,
  SR: 4,
  SSR: 8,
  UR: 16,
};

export const DRAW_XP_BY_RARITY: Record<Rarity, number> = {
  N: 1,
  R: 2,
  SR: 4,
  SSR: 8,
  UR: 16,
};

const ALL_WALLETS: readonly FactionWalletId[] = [
  "NIJISANJI",
  "hololive",
  "VSPO!",
  "psplive",
  "繁星",
];

export type AchievementTier = "beginner" | "intermediate" | "master" | "legend";

export const ACHIEVEMENT_XP_BY_TIER: Record<AchievementTier, number> = {
  beginner: 10,
  intermediate: 15,
  master: 20,
  legend: 30,
};

export interface AchievementDefinition {
  id: string;
  tier: AchievementTier;
  category:
    | "draws"
    | "uniqueRoles"
    | "factions"
    | "rarity"
    | "extraOutfits"
    | "statTriggers"
    | "perfectStat"
    | "level";
  threshold: number;
  rarityTarget?: Rarity;
}

const roleTargets: readonly [number, AchievementTier][] = [
  [1, "beginner"],
  [5, "beginner"],
  [10, "beginner"],
  [20, "beginner"],
  [35, "beginner"],
  [50, "beginner"],
  [75, "intermediate"],
  [100, "intermediate"],
  [140, "intermediate"],
  [180, "intermediate"],
  [230, "intermediate"],
  [280, "master"],
  [350, "master"],
  [450, "master"],
  [550, "legend"],
];

// Older saves identified roster completion by its numeric threshold.
const fixedRoleIds = new Set(roleTargets.map(([n]) => "roles:" + n));
export function savedAchievementId(id: string) {
  return /^roles:\d+$/.test(id) && !fixedRoleIds.has(id) ? "roles:all" : id;
}

export function buildAchievementCatalog(roleCount: number): readonly AchievementDefinition[] {
  const list: AchievementDefinition[] = [];
  const drawTargets: readonly [number, AchievementTier][] = [
    [1, "beginner"],
    [5, "beginner"],
    [10, "beginner"],
    [25, "beginner"],
    [50, "beginner"],
    [100, "intermediate"],
    [150, "intermediate"],
    [200, "intermediate"],
    [300, "intermediate"],
    [400, "master"],
    [500, "master"],
    [700, "master"],
    [1000, "legend"],
    [2000, "legend"],
  ];
  for (const [th, tier] of drawTargets) {
    list.push({ id: `draws:${th}`, tier, category: "draws", threshold: th });
  }

  for (const [th, tier] of roleTargets) {
    if (th >= roleCount) continue;
    list.push({ id: `roles:${th}`, tier, category: "uniqueRoles", threshold: th });
  }

  if (roleCount > 0) list.push({ id: "roles:all", tier: "legend", category: "uniqueRoles", threshold: roleCount });

  for (const n of [1, 2, 3, 4, 5]) {
    list.push({
      id: `factions:${n}`,
      tier: n <= 3 ? "beginner" : "intermediate",
      category: "factions",
      threshold: n,
    });
  }

  const raritySteps: readonly [Rarity, number, AchievementTier][] = [
    ["R", 1, "beginner"],
    ["R", 10, "beginner"],
    ["R", 30, "intermediate"],
    ["SR", 1, "beginner"],
    ["SR", 5, "intermediate"],
    ["SR", 15, "intermediate"],
    ["SR", 30, "master"],
    ["SSR", 1, "intermediate"],
    ["SSR", 3, "master"],
    ["SSR", 10, "legend"],
    ["UR", 1, "master"],
    ["UR", 3, "legend"],
  ];
  for (const [r, th, tier] of raritySteps) {
    list.push({
      id: `rarity:${r}:${th}`,
      tier,
      category: "rarity",
      threshold: th,
      rarityTarget: r,
    });
  }

  for (const [th, tier] of [
    [1, "beginner"],
    [5, "intermediate"],
    [15, "master"],
    [30, "legend"],
  ] as const) {
    list.push({
      id: `extraOutfits:${th}`,
      tier,
      category: "extraOutfits",
      threshold: th,
    });
  }

  for (const [th, tier] of [
    [1, "beginner"],
    [3, "intermediate"],
    [10, "master"],
  ] as const) {
    list.push({
      id: `statTriggers:${th}`,
      tier,
      category: "statTriggers",
      threshold: th,
    });
  }

  for (const [th, tier] of [
    [1, "beginner"],
    [5, "beginner"],
    [15, "beginner"],
    [30, "intermediate"],
    [50, "intermediate"],
    [80, "master"],
    [100, "master"],
    [150, "legend"],
  ] as const) {
    list.push({ id: `level:${th}`, tier, category: "level", threshold: th });
  }

  list.push({
    id: "perfectStat:1",
    tier: "legend",
    category: "perfectStat",
    threshold: 1,
  });

  return list;
}



export function xpNeededForLevel(level: number): number {
  if (level < 20) return 10;
  if (level < 60) return 20;
  if (level < 120) return 30;
  return 50;
}

export function buildPackId(tier: PackTier, scope: PackScopeKind): string {
  switch (scope.type) {
    case "virtuarealWelcome":
      return "welcome:virtuareal";
    case "all":
      return `all:${tier}`;
    case "faction":
      return `faction:${scope.wallet}:${tier}`;
    case "branch":
      return `branch:${scope.wallet}:${scope.branch}:${tier}`;
    case "stardustLang":
      return `stardust:${scope.lang}:${tier}`;
    case "oshi":
      return `oshi:${scope.roleNum}:${tier}`;
  }
}

export function addPacksToInventory(
  inventory: readonly PackInventoryEntry[],
  tier: PackTier,
  scope: PackScopeKind,
  delta: number,
): PackInventoryEntry[] {
  if (delta <= 0) return [...inventory];
  if (scope.type === "virtuarealWelcome") throw new Error("Welcome pack is issued at game creation");
  const packId = buildPackId(tier, scope);
  const next = inventory.map((entry) => ({ ...entry }));
  const existing = next.find((e) => e.packId === packId);
  if (existing) {
    const quantity = existing.quantity + delta;
    if (!Number.isSafeInteger(quantity)) throw new Error("Pack quantity exceeds the inventory limit");
    existing.quantity = quantity;
  } else {
    next.push({
      packId,
      tier,
      scope,
      quantity: delta,
      ...(scope.type === "oshi" ? { isOshiPick: true } : {}),
    });
  }
  return next;
}

export function consumePackFromInventory(
  inventory: readonly PackInventoryEntry[],
  packId: string,
  count: number,
): PackInventoryEntry[] {
  const next = inventory.map((entry) => ({ ...entry }));
  const existing = next.find((e) => e.packId === packId);
  if (!existing || existing.quantity < count) {
    throw new Error(`Insufficient pack quantity for ${packId}`);
  }
  existing.quantity -= count;
  return next;
}

export function generateMarketSlots(
  roles: readonly RoleIndexEntry[],
  rng: RngSource,
): MarketFreeSlot[] {
  const options: { item: PackScopeKind; weight: number }[] = [];
  for (const wallet of ALL_WALLETS) {
    const members = roles.filter(role => role.wallets.includes(wallet));
    if (!members.length) continue;
    const branches = new Set<string>();
    for (const role of members) {
      for (const affiliation of role.affiliations) {
        if (affiliation.wallet === wallet && affiliation.branch && affiliation.branch !== wallet) {
          branches.add(affiliation.branch);
        }
      }
    }
    // Give each faction the same starting weight regardless of its branch count.
    options.push({ item: { type: "faction", wallet }, weight: branches.size ? 0.5 : 1 });
    for (const branch of branches) {
      options.push({ item: { type: "branch", wallet, branch }, weight: 0.5 / branches.size });
    }
  }
  const allPool: PackScopeKind = { type: "all" };
  if (!options.length) {
    return Array.from({ length: MARKET_SLOT_COUNT }, (_, slotId) => ({
      slotId, tier: "base", scope: allPool, claimed: false,
    }));
  }

  const allPoolSlot = rng() < ALL_POOL_SHELF_CHANCE ? randInt(rng, 0, MARKET_SLOT_COUNT - 1) : -1;
  const seen = new Set<PackScopeKind>();
  return Array.from({ length: MARKET_SLOT_COUNT }, (_, slotId) => {
    const tier = pickWeighted(rng, MARKET_TIERS);
    let scope: PackScopeKind = allPool;
    if (slotId !== allPoolSlot) {
      const preferNew = seen.size > 0 && seen.size < options.length && rng() >= ALLOW_REPEAT_SCOPE_CHANCE;
      const eligible = preferNew ? options.filter(option => !seen.has(option.item)) : options;
      scope = pickWeighted(rng, eligible);
      seen.add(scope);
    }
    return { slotId, tier, scope, claimed: false };
  });
}

export function createInitialSaveState(
  nowMs: number,
  roles: readonly RoleIndexEntry[] = [],
  rng: RngSource = Math.random,
): SaveStateV2 {
  const dateKey = new Date(nowMs).toISOString().slice(0, 10);
  return {
    schemaVersion: 2,
    updatedAtMs: nowMs,
    xp: 0,
    level: 1,
    nextSerialSeq: 1,
    pendingLevelRewards: {},
    wallets: {
      NIJISANJI: 0,
      hololive: 0,
      "VSPO!": 0,
      psplive: 0,
      繁星: 0,
    },
    inventory: [
      {
        packId: "all:base",
        tier: "base",
        scope: { type: "all" },
        quantity: 20,
      },
      {
        packId: buildPackId("featured", { type: "virtuarealWelcome" }),
        tier: "featured",
        scope: { type: "virtuarealWelcome" },
        quantity: 1,
      },
    ],
    cards: [],
    recent5: [],
    timedBase: {
      lastTickAtMs: nowMs,
      pendingBasePacks: 0,
    },
    market: {
      lastRefreshedAtMs: nowMs,
      slots: generateMarketSlots(roles, rng),
    },
    daily: {
      dateKey,
      drawsToday: 0,
      claimedMilestones: [],
    },
    achievements: {
      claimedIds: [],
      seenCount: 0,
      activeDays: [dateKey],
    },
    streamerMode: false,
    genderFilter: "all",
    giftClaimsToday: {
      dateKey,
      count: 0,
      claimedCodes: [],
    },
    pendingTransactions: [],
  };
}

/**
 * Advances timed free-pack accumulation (5 packs per 5 minutes, capped at 30)
 * and 15-minute 6-slot free shelf refreshes for an injected clock.
 */
export function tickEconomy(
  state: SaveStateV2,
  nowMs: number,
  roles: readonly RoleIndexEntry[] = [],
  rng: RngSource = Math.random,
): SaveStateV2 {
  const dateKey = new Date(nowMs).toISOString().slice(0, 10);
  let next: SaveStateV2 = { ...state, updatedAtMs: nowMs };

  if (nowMs > state.timedBase.lastTickAtMs) {
    const elapsed = nowMs - state.timedBase.lastTickAtMs;
    const ticks = Math.floor(elapsed / FIVE_MINUTES_MS);
    if (ticks > 0) {
      const gained = ticks * TIMED_BASE_PACK_BATCH;
      next = {
        ...next,
        timedBase: {
          lastTickAtMs: state.timedBase.lastTickAtMs + ticks * FIVE_MINUTES_MS,
          pendingBasePacks: Math.min(
            TIMED_BASE_PACK_CAP,
            state.timedBase.pendingBasePacks + gained,
          ),
        },
      };
    }
  }

  if (nowMs - state.market.lastRefreshedAtMs >= FIFTEEN_MINUTES_MS) {
    next = {
      ...next,
      market: {
        lastRefreshedAtMs: nowMs,
        slots:
          roles.length > 0
            ? generateMarketSlots(roles, rng)
            : next.market.slots.map((s) => ({ ...s, claimed: false })),
      },
    };
  }

  if (next.daily.dateKey !== dateKey) {
    next = {
      ...next,
      daily: {
        dateKey,
        drawsToday: 0,
        claimedMilestones: [],
      },
      giftClaimsToday: {
        dateKey,
        count: 0,
        claimedCodes: [],
      },
      achievements: {
        ...next.achievements,
        activeDays: next.achievements.activeDays.includes(dateKey)
          ? next.achievements.activeDays
          : [...next.achievements.activeDays, dateKey],
      },
    };
  }

  return next;
}

export function claimTimedBasePacks(state: SaveStateV2): SaveStateV2 {
  const pending = state.timedBase.pendingBasePacks;
  if (pending <= 0) return state;
  return {
    ...state,
    inventory: addPacksToInventory(
      state.inventory,
      "base",
      { type: "all" },
      pending,
    ),
    timedBase: {
      ...state.timedBase,
      pendingBasePacks: 0,
    },
  };
}

export function claimMarketSlot(state: SaveStateV2, slotId: number): SaveStateV2 {
  const target = state.market.slots.find((s) => s.slotId === slotId);
  if (!target || target.claimed) return state;
  return {
    ...state,
    inventory: addPacksToInventory(state.inventory, target.tier, target.scope, 1),
    market: {
      ...state.market,
      slots: state.market.slots.map((s) =>
        s.slotId === slotId ? { ...s, claimed: true } : s,
      ),
    },
  };
}

export function resolveCreditedWallet(
  role: Pick<RoleIndexEntry, "primaryWallet" | "wallets">,
  scope: PackScopeKind,
): FactionWalletId {
  if (scope.type === "faction" && role.wallets.includes(scope.wallet)) {
    return scope.wallet;
  }
  if (scope.type === "branch" && role.wallets.includes(scope.wallet)) {
    return scope.wallet;
  }
  if (scope.type === "stardustLang" && role.wallets.includes("繁星")) {
    return "繁星";
  }
  return role.primaryWallet;
}

export function exchangeFactionPoints(
  state: SaveStateV2,
  from: FactionWalletId,
  to: FactionWalletId,
  pairs: number,
): SaveStateV2 {
  if (from === to) {
    throw new Error("Cannot exchange a faction wallet with itself");
  }
  if (!Number.isInteger(pairs) || pairs <= 0) {
    throw new Error(`Invalid exchange pairs: ${pairs}`);
  }
  const cost = pairs * 2;
  const available = state.wallets[from];
  if (available < cost) {
    throw new Error(`Insufficient ${from} points (${available} < ${cost})`);
  }
  return {
    ...state,
    wallets: {
      ...state.wallets,
      [from]: available - cost,
      [to]: state.wallets[to] + pairs,
    },
  };
}

export function shopPackPrice(tier: PackTier, scope: PackScopeKind): number {
  if (scope.type === "oshi") return SHOP_PRICES.oshi[tier];
  if (scope.type === "branch" || scope.type === "stardustLang") return SHOP_PRICES.branch[tier];
  return SHOP_PRICES.faction[tier];
}

export function redeemShopPack(
  state: SaveStateV2,
  wallet: FactionWalletId,
  tier: PackTier,
  scope: PackScopeKind,
  quantity = 1,
): SaveStateV2 {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new Error(`Invalid shop quantity: ${quantity}`);
  }
  const totalCost = shopPackPrice(tier, scope) * quantity;
  if (!Number.isSafeInteger(totalCost) || state.wallets[wallet] < totalCost) {
    throw new Error(
      `Insufficient ${wallet} points (${state.wallets[wallet]} < ${totalCost})`,
    );
  }
  return {
    ...state,
    wallets: {
      ...state.wallets,
      [wallet]: state.wallets[wallet] - totalCost,
    },
    inventory: addPacksToInventory(state.inventory, tier, scope, quantity),
  };
}

function accrueLevelChest(rewards: LevelRewardCounts, newLevel: number, rng: RngSource) {
  const tier = pickWeighted<"base" | "advanced" | "rare">(rng, [
    { item: "base", weight: 75 },
    { item: "advanced", weight: 20 },
    { item: "rare", weight: 5 },
  ]);
  const quantities = { base: 3, advanced: 2, rare: 1 };
  rewards[tier] = (rewards[tier] ?? 0) + quantities[tier];
  if (newLevel === 5) rewards.rare = (rewards.rare ?? 0) + 1;
  if (newLevel % 10 === 0) rewards.featured = (rewards.featured ?? 0) + 1;
}

export function collectLevelRewards(state: SaveStateV2): SaveStateV2 {
  let inventory = state.inventory;
  for (const tier of LEVEL_REWARD_TIERS) {
    const count = state.pendingLevelRewards?.[tier] ?? 0;
    if (count > 0) inventory = addPacksToInventory(inventory, tier, { type: "all" }, count);
  }
  return inventory === state.inventory ? state : { ...state, inventory, pendingLevelRewards: {} };
}

function applyXpAndLevelUps(
  state: SaveStateV2,
  xpGain: number,
  rng: RngSource,
): { state: SaveStateV2; levelsGained: number } {
  let xp = state.xp + xpGain;
  let level = state.level;
  const pendingLevelRewards = { ...state.pendingLevelRewards };
  let levelsGained = 0;

  while (xp >= xpNeededForLevel(level)) {
    xp -= xpNeededForLevel(level);
    level += 1;
    levelsGained += 1;
    accrueLevelChest(pendingLevelRewards, level, rng);
  }

  return {
    state: {
      ...state,
      xp,
      level,
      pendingLevelRewards,
    },
    levelsGained,
  };
}

export function evaluateAchievements(
  state: SaveStateV2,
  roleWalletByNum: ReadonlyMap<number, FactionWalletId>,
  rng: RngSource = Math.random,
): { state: SaveStateV2; newlyClaimed: readonly string[]; xpAwarded: number } {
  const claimed = new Set(state.achievements.claimedIds.map(savedAchievementId));
  const catalog = buildAchievementCatalog(roleWalletByNum.size);
  const uniqueRoles = new Set<number>();
  const factions = new Set<FactionWalletId>();
  const rarityCounts: Record<Rarity, number> = { N: 0, R: 0, SR: 0, SSR: 0, UR: 0 };
  let extraOutfits = 0;
  const triggeredIds = new Set<number>();
  let perfectStats = 0;

  for (const card of state.cards) {
    if (roleWalletByNum.has(card.roleNum)) uniqueRoles.add(card.roleNum);
    const w = card.creditedWallet ?? roleWalletByNum.get(card.roleNum);
    if (w) factions.add(w);
    rarityCounts[card.tier] += 1;
    if (card.outfitIdx > 0) extraOutfits += 1;
    for (const id of card.statTriggerTalentIds ?? []) triggeredIds.add(id);
    if (card.stats.some((v) => v === 100)) perfectStats += 1;
  }

  const newlyClaimed: string[] = [];
  let xpAwarded = 0;
  let working = state;

  // Iterate until fixed point in case achievement XP triggers a level achievement
  let progress = true;
  while (progress) {
    progress = false;
    for (const def of catalog) {
      if (claimed.has(def.id)) continue;
      let met = false;
      switch (def.category) {
        case "draws":
          met = working.cards.length >= def.threshold;
          break;
        case "uniqueRoles":
          met = uniqueRoles.size >= def.threshold;
          break;
        case "factions":
          met = factions.size >= def.threshold;
          break;
        case "rarity":
          met = rarityCounts[def.rarityTarget!] >= def.threshold;
          break;
        case "extraOutfits":
          met = extraOutfits >= def.threshold;
          break;
        case "statTriggers":
          met = triggeredIds.size >= def.threshold;
          break;
        case "perfectStat":
          met = perfectStats >= def.threshold;
          break;
        case "level":
          met = working.level >= def.threshold;
          break;
      }
      if (met) {
        claimed.add(def.id);
        newlyClaimed.push(def.id);
        const xp = ACHIEVEMENT_XP_BY_TIER[def.tier];
        xpAwarded += xp;
        const leveled = applyXpAndLevelUps(working, xp, rng);
        working = leveled.state;
        progress = true;
      }
    }
  }

  return {
    state: {
      ...working,
      achievements: {
        ...working.achievements,
        claimedIds: [...claimed],
      },
    },
    newlyClaimed,
    xpAwarded,
  };
}

export function applyDailyMilestones(
  state: SaveStateV2,
  preferredWallet: FactionWalletId = "NIJISANJI",
): SaveStateV2 {
  const claimed = new Set(state.daily.claimedMilestones);
  let inventory = [...state.inventory];
  let wallets = { ...state.wallets };
  const draws = state.daily.drawsToday;

  if (draws >= 50 && !claimed.has(50)) {
    claimed.add(50);
    inventory = addPacksToInventory(inventory, "base", { type: "all" }, 15);
    inventory = addPacksToInventory(inventory, "advanced", { type: "all" }, 4);
  }
  if (draws >= 150 && !claimed.has(150)) {
    claimed.add(150);
    inventory = addPacksToInventory(inventory, "advanced", { type: "all" }, 4);
    inventory = addPacksToInventory(inventory, "rare", { type: "all" }, 4);
  }
  if (draws >= 300 && !claimed.has(300)) {
    claimed.add(300);
    inventory = addPacksToInventory(inventory, "featured", { type: "all" }, 2);
    inventory = addPacksToInventory(inventory, "special", { type: "all" }, 1);
    wallets[preferredWallet] = wallets[preferredWallet] + 150;
  }

  return {
    ...state,
    inventory,
    wallets,
    daily: {
      ...state.daily,
      claimedMilestones: [...claimed] as (50 | 150 | 300)[],
    },
  };
}

/**
 * Settles newly drawn cards: credits wallets, grants draw XP & level chests,
 * updates daily progress rewards, and auto-claims eligible achievements idempotently.
 */
export function settleDrawnCards(
  state: SaveStateV2,
  newCards: readonly FrozenCardRecord[],
  scope: PackScopeKind,
  rolesByNum: ReadonlyMap<number, Pick<RoleIndexEntry, "primaryWallet" | "wallets">>,
  rng: RngSource = Math.random,
  preferredMilestoneWallet: FactionWalletId = "NIJISANJI",
): { state: SaveStateV2; newlyClaimedAchievements: readonly string[]; xpGained: number } {
  const wallets = { ...state.wallets };
  const roleWalletByNum = new Map<number, FactionWalletId>();
  for (const [k, v] of rolesByNum) roleWalletByNum.set(k, v.primaryWallet);

  let xpGain = 0;
  const enrichedCards: FrozenCardRecord[] = [];
  const recentKeys = [...state.recent5];

  for (const card of newCards) {
    const roleMeta = rolesByNum.get(card.roleNum);
    const wallet =
      card.creditedWallet ??
      (roleMeta ? resolveCreditedWallet(roleMeta, scope) : "繁星");
    wallets[wallet] += RARITY_WALLET_POINTS[card.tier];
    xpGain += DRAW_XP_BY_RARITY[card.tier];
    enrichedCards.push({ ...card, creditedWallet: wallet });
    if (scope.type !== "oshi") {
      recentKeys.push({
        roleNum: card.roleNum,
        outfitIdx: card.outfitIdx,
        ageOrStage: card.ageOrStage,
      });
    }
  }

  const withCards: SaveStateV2 = {
    ...state,
    wallets,
    cards: [...state.cards, ...enrichedCards],
    recent5: recentKeys.slice(-5),
    daily: {
      ...state.daily,
      drawsToday: state.daily.drawsToday + enrichedCards.length,
    },
  };

  const withMilestones = applyDailyMilestones(withCards, preferredMilestoneWallet);
  const afterDrawXp = applyXpAndLevelUps(withMilestones, xpGain, rng);
  const afterAch = evaluateAchievements(afterDrawXp.state, roleWalletByNum, rng);

  return {
    state: afterAch.state,
    newlyClaimedAchievements: afterAch.newlyClaimed,
    xpGained: xpGain + afterAch.xpAwarded,
  };
}
