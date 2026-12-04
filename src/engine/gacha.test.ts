import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type {
  ContentIndexManifest,
  FactionShardPack,
  SharedBasePack,
} from "../lib/content-types";
import {
  RARITY_SCORE_BOUNDS,
  computePackProbabilities,
  drawSingleCard,
  validateBatchDrawCount,
} from "./gacha";
import { createSeededRng } from "./rng";

const CONTENT_DIR = path.resolve(process.cwd(), "public/content");

describe("gacha math & card generation engine", () => {
  let shared: SharedBasePack;
  let nijisanjiShard: FactionShardPack;

  beforeAll(() => {
    const index = JSON.parse(
      fs.readFileSync(path.join(CONTENT_DIR, "index.json"), "utf8"),
    ) as ContentIndexManifest;
    shared = JSON.parse(
      fs.readFileSync(path.join(CONTENT_DIR, index.sharedBase.path), "utf8"),
    ) as SharedBasePack;
    nijisanjiShard = JSON.parse(
      fs.readFileSync(path.join(CONTENT_DIR, index.shards.nijisanji.path), "utf8"),
    ) as FactionShardPack;
  });

  it("computes exact unbounded level UR bonus (+0.1% per 1,000 levels)", () => {
    const lv1 = computePackProbabilities("base", 1);
    expect(lv1.UR).toBeCloseTo(0.0005, 6);
    expect(lv1.SSR).toBeCloseTo(0.004, 6);
    expect(lv1.N).toBeCloseTo(0.8405, 6);

    const lv101 = computePackProbabilities("base", 101);
    expect(lv101.UR).toBeCloseTo(0.0006, 6);

    const lv1001 = computePackProbabilities("base", 1001);
    expect(lv1001.UR).toBeCloseTo(0.0015, 6);

    const lv10001 = computePackProbabilities("base", 10001);
    expect(lv10001.UR).toBeCloseTo(0.0105, 5);

    const special = computePackProbabilities("special", 1);
    expect(special.UR).toBe(1);
    expect(special.SSR).toBe(0);
  });

  it("enforces base pack single-draw only and non-base 10-pull ceiling", () => {
    expect(() => validateBatchDrawCount("base", 1)).not.toThrow();
    expect(() => validateBatchDrawCount("base", 10)).toThrow();
    expect(() => validateBatchDrawCount("rare", 10)).not.toThrow();
    expect(() => validateBatchDrawCount("rare", 11)).toThrow();
  });

  it("keeps the graduate exception when a cached pack predates role age rules", () => {
    for (const [roleNum, maximum] of [[15, 300], [7, 1200]] as const) {
      const role = nijisanjiShard.roles.find(entry => entry.roleNum === roleNum)!;
      const card = drawSingleCard({
        detail: { ...role, ageRule: undefined }, shared, packTier: "base",
        level: 1, serialSeq: 1, rng: () => 1 - Number.EPSILON,
      });
      expect(card.ageOrStage).toBe(maximum);
      expect(card.debutStage).toBe("post");
    }
  });

  it("passes 10,000 fixed-seed draws across tiers with exact stat means, caps, talent ceilings, and 70/30 extra outfits", () => {
    const rng = createSeededRng(20261204);
    const roleMultiOutfit = nijisanjiShard.roles.find(
      (r) => r.dna.outfits.length >= 4,
    )!;
    const talentTierById = new Map<number, string>();
    for (const t of shared.universalTalents) talentTierById.set(t.talentId, t.tier);
    for (const t of roleMultiOutfit.personalTalents) talentTierById.set(t.talentId, t.tier);

    const rank: Record<string, number> = { N: 0, R: 1, SR: 2, SSR: 3, UR: 4 };

    // 10,000 draws across base & higher tiers
    const tiers = ["base", "advanced", "rare", "featured", "special"] as const;
    let srPlusExtraCount = 0;
    let srPlusTotal = 0;
    let urCount = 0;
    let ur100Count = 0;

    for (let i = 0; i < 10000; i++) {
      const packTier = tiers[i % tiers.length];
      const card = drawSingleCard({
        detail: roleMultiOutfit,
        shared,
        packTier,
        level: i % 2 === 0 ? 1 : 10001,
        serialSeq: i + 1,
        rng,
      });

      const bounds = RARITY_SCORE_BOUNDS[card.tier];
      expect(card.overall).toBeGreaterThanOrEqual(bounds.min);
      expect(card.overall).toBeLessThanOrEqual(bounds.max);
      const sum = card.stats.reduce((a, b) => a + b, 0);
      expect(sum).toBe(card.overall * 6);
      for (const s of card.stats) {
        expect(Number.isInteger(s)).toBe(true);
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThanOrEqual(bounds.statCap);
      }

      // Regular talent rank must never exceed card rarity rank
      for (const tid of card.talentIds) {
        if (tid === 0) continue;
        const tTier = talentTierById.get(tid);
        expect(tTier).toBeDefined();
        expect(rank[tTier!]).toBeLessThanOrEqual(rank[card.tier]);
      }

      if (rank[card.tier] >= rank.SR) {
        srPlusTotal++;
        if (card.outfitIdx > 0) srPlusExtraCount++;
      }
      if (card.tier === "UR") {
        urCount++;
        if (card.overall === 100) {
          ur100Count++;
          // All stats === 100 must trigger all_eq 536!
          expect(card.statTriggerTalentIds).toContain(536);
        }
      }
    }

    const extraRate = srPlusExtraCount / srPlusTotal;
    expect(extraRate).toBeGreaterThan(0.66);
    expect(extraRate).toBeLessThan(0.74);

    const ur100Rate = ur100Count / urCount;
    expect(ur100Rate).toBeLessThan(0.03); // nominal 1.2% decreasing weight
  });
});
