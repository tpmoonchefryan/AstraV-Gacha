import type {
  PersonalTalentEntry,
  PersonalWishEntry,
  RoleAgeRule,
  RoleDetailEntry,
  SharedBasePack,
  TalentStatGuard,
  TalentTriggerCondition,
  UniversalTalentEntry,
} from "../lib/content-types";
import type {
  FrozenCardRecord,
  PackTier,
  Rarity,
  SixStats,
} from "./types";
import { createSeededRng, pickRandom, pickWeighted, randInt, type RngSource } from "./rng";
import { decodeAgeMonths, drawCardAge } from "./card-age";
import { growthAtMonth } from "./age-policy";

export const RARITY_ORDER: readonly Rarity[] = ["N", "R", "SR", "SSR", "UR"];
const RARITY_RANK: Record<Rarity, number> = { N: 0, R: 1, SR: 2, SSR: 3, UR: 4 };

export const BASE_TIER_RATES_LV1: Record<Rarity, number> = {
  N: 84.05,
  R: 12.5,
  SR: 3.0,
  SSR: 0.4,
  UR: 0.05,
};

export const PACK_MIN_RARITY: Record<PackTier, Rarity> = {
  base: "N",
  advanced: "R",
  rare: "SR",
  featured: "SSR",
  special: "UR",
};

export const RARITY_SCORE_BOUNDS: Record<
  Rarity,
  { min: number; max: number; statCap: number; minSlots: number; maxSlots: number }
> = {
  N: { min: 20, max: 44, statCap: 58, minSlots: 0, maxSlots: 1 },
  R: { min: 45, max: 64, statCap: 74, minSlots: 1, maxSlots: 2 },
  SR: { min: 65, max: 79, statCap: 88, minSlots: 2, maxSlots: 2 },
  SSR: { min: 80, max: 91, statCap: 97, minSlots: 3, maxSlots: 3 },
  UR: { min: 92, max: 100, statCap: 100, minSlots: 4, maxSlots: 4 },
};

const UR_SCORE_WEIGHTS: readonly { item: number; weight: number }[] = [
  { item: 92, weight: 24 },
  { item: 93, weight: 22 },
  { item: 94, weight: 18 },
  { item: 95, weight: 13 },
  { item: 96, weight: 9 },
  { item: 97, weight: 6.5 },
  { item: 98, weight: 4.0 },
  { item: 99, weight: 2.3 },
  { item: 100, weight: 1.2 },
];

const STAT_INDEX: Record<string, number> = {
  body: 0,
  int: 1,
  happy: 2,
  fame: 3,
  aura: 4,
  luck: 5,
};

const GRADUATED_STATUSES = new Set([
  "graduated",
  "ended",
]);

/**
 * Computes normalized pack rarity probabilities with unbounded level luck bonus:
 * base UR increases by +0.1 percentage points per 1,000 levels above Lv 1.
 */
export function computePackProbabilities(
  packTier: PackTier,
  level: number,
): Record<Rarity, number> {
  const lv = Math.max(1, Math.floor(level));
  const t = (lv - 1) / 1000;

  const ur = BASE_TIER_RATES_LV1.UR + 0.1 * t;
  const ssrBoost = 0.2 * t;
  const srBoost = 0.5 * t;
  const totalAdded = 0.1 * t + ssrBoost + srBoost;

  let n = BASE_TIER_RATES_LV1.N - totalAdded;
  let r = BASE_TIER_RATES_LV1.R;
  if (n < 0) {
    r = Math.max(0, r + n);
    n = 0;
  }

  const raw: Record<Rarity, number> = {
    N: n,
    R: r,
    SR: BASE_TIER_RATES_LV1.SR + srBoost,
    SSR: BASE_TIER_RATES_LV1.SSR + ssrBoost,
    UR: ur,
  };

  const minRank = RARITY_RANK[PACK_MIN_RARITY[packTier]];
  const result: Record<Rarity, number> = { N: 0, R: 0, SR: 0, SSR: 0, UR: 0 };
  let sum = 0;
  for (const tier of RARITY_ORDER) {
    if (RARITY_RANK[tier] >= minRank) {
      sum += raw[tier];
    }
  }
  if (sum <= 0) {
    result.UR = 1;
    return result;
  }
  for (const tier of RARITY_ORDER) {
    result[tier] = RARITY_RANK[tier] >= minRank ? raw[tier] / sum : 0;
  }
  return result;
}

export function rollRarity(
  packTier: PackTier,
  level: number,
  rng: RngSource,
): Rarity {
  const probs = computePackProbabilities(packTier, level);
  return pickWeighted(
    rng,
    RARITY_ORDER.map((tier) => ({ item: tier, weight: probs[tier] })),
  );
}

export function generateStatsForRarity(
  rarity: Rarity,
  rng: RngSource,
): { overall: number; stats: SixStats } {
  const bounds = RARITY_SCORE_BOUNDS[rarity];
  const overall =
    rarity === "UR"
      ? pickWeighted(rng, UR_SCORE_WEIGHTS)
      : randInt(rng, bounds.min, bounds.max);

  const cap = bounds.statCap;
  const stats = [overall, overall, overall, overall, overall, overall];

  // Zero-sum balanced perturbation within [0, cap] preserving exact mean === overall
  const steps = overall === 100 || overall === 0 ? 0 : 48;
  for (let s = 0; s < steps; s++) {
    const i = randInt(rng, 0, 5);
    const j = randInt(rng, 0, 5);
    if (i === j) continue;
    const maxTransfer = Math.min(stats[i], cap - stats[j]);
    if (maxTransfer <= 0) continue;
    const delta = randInt(rng, 1, Math.min(18, maxTransfer));
    stats[i] -= delta;
    stats[j] += delta;
  }

  return {
    overall,
    stats: [stats[0], stats[1], stats[2], stats[3], stats[4], stats[5]],
  };
}

function getStatValue(stats: SixStats, statKey: string): number {
  const idx = STAT_INDEX[statKey];
  return idx === undefined ? 0 : stats[idx];
}

export function evaluateStatGuard(
  guard: TalentStatGuard | null | undefined,
  stats: SixStats,
): boolean {
  if (!guard) return true;
  return getStatValue(stats, guard.stat) >= guard.min;
}

export function matchesStatTrigger(
  trigger: TalentTriggerCondition | null | undefined,
  stats: SixStats,
  overall: number,
): boolean {
  if (!trigger) return false;
  switch (trigger.type) {
    case "stat_eq":
      return getStatValue(stats, trigger.stat ?? "") === (trigger.val ?? -1);
    case "stat_range": {
      const val = getStatValue(stats, trigger.stat ?? "");
      return val >= (trigger.min ?? 0) && val <= (trigger.max ?? 100);
    }
    case "dual_min":
    case "triple_min": {
      const list = Array.isArray(trigger.stats) ? (trigger.stats as string[]) : [];
      const min = trigger.min ?? 100;
      return list.length > 0 && list.every((key) => getStatValue(stats, key) >= min);
    }
    case "contrast": {
      const hi = getStatValue(stats, String(trigger.highStat ?? ""));
      const lo = getStatValue(stats, String(trigger.lowStat ?? ""));
      return hi >= Number(trigger.highMin ?? 100) && lo <= Number(trigger.lowMax ?? 0);
    }
    case "spread_max": {
      const minScore = Number(trigger.minScore ?? 100);
      const maxSpread = Number(trigger.maxSpread ?? 0);
      const spread = Math.max(...stats) - Math.min(...stats);
      return overall >= minScore && spread <= maxSpread;
    }
    case "all_min":
      return stats.every((v) => v >= (trigger.min ?? 100));
    case "all_eq":
      return stats.every((v) => v === (trigger.val ?? 100));
    default:
      return false;
  }
}

export function computeTriggeredTalentIds(
  stats: SixStats,
  overall: number,
  statTriggerTalents: readonly UniversalTalentEntry[],
): number[] {
  const triggered = statTriggerTalents.filter((t) =>
    matchesStatTrigger(t.trigger, stats, overall),
  );
  triggered.sort((a, b) => RARITY_RANK[b.tier] - RARITY_RANK[a.tier]);
  return triggered.map((t) => t.talentId);
}

function selectWishId(
  rarity: Rarity,
  wishStage: string,
  detail: RoleDetailEntry,
  shared: SharedBasePack,
  rng: RngSource,
): number {
  const fitsStage = (w: { stage: string }) => wishStage === "unknown"
    ? w.stage === "pre" || w.stage === "post" : w.stage === wishStage;
  const personalForStage = detail.personalWishes.filter(fitsStage);
  const universalForStage = shared.universalWishes.filter(fitsStage);
  const universalPool =
    universalForStage.length > 0 ? universalForStage : shared.universalWishes;

  const personalRatio = RARITY_RANK[rarity] >= RARITY_RANK.SR ? 0.75 : 0.4;
  if (personalForStage.length > 0 && rng() < personalRatio) {
    return (pickRandom(rng, personalForStage) as PersonalWishEntry).wishId;
  }
  return pickRandom(rng, universalPool).wishId;
}

function selectRegularTalentIds(
  rarity: Rarity,
  stats: SixStats,
  detail: RoleDetailEntry,
  shared: SharedBasePack,
  rng: RngSource,
): readonly [number, number, number, number] {
  const { minSlots, maxSlots } = RARITY_SCORE_BOUNDS[rarity];
  const slotCount = randInt(rng, minSlots, maxSlots);
  if (slotCount === 0) return [0, 0, 0, 0];

  const maxRank = RARITY_RANK[rarity];
  const filterPool = <
    T extends { talentId: number; tier: Rarity; statGuard?: TalentStatGuard | null },
  >(
    items: readonly T[],
  ) =>
    items.filter(
      (item) =>
        RARITY_RANK[item.tier] <= maxRank && evaluateStatGuard(item.statGuard, stats),
    );

  const personalCandidates = filterPool<PersonalTalentEntry>(detail.personalTalents);
  const universalCandidates = filterPool<UniversalTalentEntry>(shared.universalTalents);

  const picked: { talentId: number; tier: Rarity }[] = [];
  const usedIds = new Set<number>();

  for (let i = 0; i < slotCount; i++) {
    const preferPersonal = RARITY_RANK[rarity] >= RARITY_RANK.SR ? 0.65 : 0.35;
    const availPersonal = personalCandidates.filter((t) => !usedIds.has(t.talentId));
    const availUniversal = universalCandidates.filter((t) => !usedIds.has(t.talentId));

    let choice: { talentId: number; tier: Rarity } | undefined;
    if (availPersonal.length > 0 && (rng() < preferPersonal || availUniversal.length === 0)) {
      choice = pickRandom(rng, availPersonal);
    } else if (availUniversal.length > 0) {
      choice = pickRandom(rng, availUniversal);
    } else if (availPersonal.length > 0) {
      choice = pickRandom(rng, availPersonal);
    }
    if (choice) {
      usedIds.add(choice.talentId);
      picked.push(choice);
    }
  }

  picked.sort((a, b) => RARITY_RANK[b.tier] - RARITY_RANK[a.tier]);
  const ids = [0, 0, 0, 0];
  for (let i = 0; i < Math.min(4, picked.length); i++) {
    ids[i] = picked[i].talentId;
  }
  return [ids[0], ids[1], ids[2], ids[3]];
}

export interface DrawCardInput {
  detail: RoleDetailEntry;
  shared: SharedBasePack;
  packTier: PackTier;
  level: number;
  serialSeq: number;
  seed?: number;
  rng?: RngSource;
}

export function drawSingleCard(input: DrawCardInput): FrozenCardRecord {
  const rng = input.rng ?? (input.seed === undefined ? Math.random : createSeededRng(input.seed));
  const { detail, shared, packTier, level, serialSeq } = input;
  const outfits = detail.dna.outfits;

  const tier = rollRarity(packTier, level, rng);
  const { overall, stats } = generateStatsForRarity(tier, rng);

  // SR+ outfit rule: 70% extra / 30% original when extra outfits exist
  let outfitIdx = 0;
  if (outfits.length > 1 && RARITY_RANK[tier] >= RARITY_RANK.SR) {
    outfitIdx = rng() < 0.7 ? randInt(rng, 1, outfits.length - 1) : 0;
  }

  const ageRule: RoleAgeRule = detail.ageRule ?? {
    activity: GRADUATED_STATUSES.has(detail.dna.status) ? "graduated" : "unknown",
  };
  const { ageOrStage, debutStage } = drawCardAge(ageRule, rng);
  const months = decodeAgeMonths(ageOrStage, ageRule);
  const graduated = ageRule.activity === "graduated" || ageRule.activity === "ended";
  const growth = months === undefined ? undefined : growthAtMonth(months, ageRule);
  const wishStage = growth?.form === "infant" ? "infant"
    : growth?.childhoodCopy ? "child"
    : debutStage === "pre" ? "pre"
    : graduated ? "graduated" : debutStage;
  const stageActions = shared.actions.filter((a) => wishStage === "unknown"
    ? a.stages.includes("pre") && a.stages.includes("post")
    : a.stages.includes(wishStage));
  const action = pickRandom(
    rng,
    stageActions.length > 0 ? stageActions : shared.actions,
  );
  const poseId =
    action.poses.length > 0 ? pickRandom(rng, action.poses) : shared.poses[0].poseId;

  const preferredScenes = shared.scenes.filter((s) =>
    detail.visualHook.preferredScenes.includes(s.code),
  );
  const scene =
    preferredScenes.length > 0 && rng() < 0.7
      ? pickRandom(rng, preferredScenes)
      : pickRandom(rng, shared.scenes);

  // 24 archival card backings (0..23)
  const backingId = randInt(rng, 0, 23);

  const wishId = selectWishId(tier, wishStage, detail, shared, rng);
  const talentIds = selectRegularTalentIds(tier, stats, detail, shared, rng);
  const statTriggerTalentIds = computeTriggeredTalentIds(
    stats,
    overall,
    shared.statTriggerTalents,
  );

  return {
    roleNum: detail.roleNum,
    outfitIdx,
    ageOrStage,
    tier,
    debutStage,
    favorite: false,
    stats,
    overall,
    actId: action.actId,
    poseId,
    sceneId: scene.sceneId,
    backingId,
    wishId,
    talentIds,
    statTriggerTalentIds,
    serialSeq,
  };
}

export function validateBatchDrawCount(packTier: PackTier, count: number): void {
  if (!Number.isInteger(count) || count < 1) {
    throw new Error(`Invalid draw count: ${count}`);
  }
  if (packTier === "base" && count !== 1) {
    throw new Error("Base pack only supports single draw (count = 1)");
  }
  if (count > 10) {
    throw new Error("Batch draw limit is 10 cards per opening");
  }
}
