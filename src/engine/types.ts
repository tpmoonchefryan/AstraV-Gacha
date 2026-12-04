import type {
  CharacterSex,
  FactionShardId,
  FactionWalletId,
  StardustLangCode,
} from "../lib/content-types";

export type Rarity = "N" | "R" | "SR" | "SSR" | "UR";

export type PackTier = "base" | "advanced" | "rare" | "featured" | "special";

export type GenderFilter = "all" | CharacterSex;

export type DebutStage = "pre" | "post" | "unknown";

/** Fixed order: constitution(body), intellect(int), happiness(happy), fame(fame), aura(aura), luck(luck) */
export type SixStats = readonly [number, number, number, number, number, number];

export interface FrozenCardRecord {
  roleNum: number;
  outfitIdx: number;
  /** Numeric month or stable age code; the tuple codec also preserves extended numeric months. */
  ageOrStage: number;
  tier: Rarity;
  debutStage: DebutStage;
  favorite: boolean;
  stats: SixStats;
  overall: number;
  actId: number;
  poseId: number;
  sceneId: number;
  backingId: number;
  wishId: number;
  /** Up to 4 regular drawn talent IDs (0 = empty) stored in the 33-byte tuple */
  talentIds: readonly [number, number, number, number];
  /** Stat-triggered talent IDs deterministically derived from frozen stats[] */
  statTriggerTalentIds?: readonly number[];
  serialSeq: number;
  /** Settlement attribution for economy logs (re-derivable from catalog on load) */
  creditedWallet?: FactionWalletId;
}

export interface RecentDrawKey {
  roleNum: number;
  outfitIdx: number;
  ageOrStage: number;
}

export type PackScopeKind =
  | { type: "virtuarealWelcome" }
  | { type: "all" }
  | { type: "faction"; wallet: FactionWalletId }
  | { type: "branch"; wallet: FactionWalletId; branch: string }
  | { type: "stardustLang"; lang: StardustLangCode }
  | { type: "oshi"; roleNum: number };

export interface PackInventoryEntry {
  packId: string;
  tier: PackTier;
  scope: PackScopeKind;
  quantity: number;
  isOshiPick?: boolean;
}

export type WalletBalances = Record<FactionWalletId, number>;

export interface TimedFreeClaimState {
  lastTickAtMs: number;
  pendingBasePacks: number;
}

export interface MarketFreeSlot {
  slotId: number;
  tier: PackTier;
  scope: PackScopeKind;
  claimed: boolean;
}

export interface MarketShelfState {
  lastRefreshedAtMs: number;
  slots: readonly MarketFreeSlot[];
}

export interface DailyProgressState {
  dateKey: string;
  drawsToday: number;
  claimedMilestones: readonly (50 | 150 | 300)[];
}

export interface AchievementProgressState {
  claimedIds: readonly string[];
  seenCount?: number;
  activeDays: readonly string[];
}

export interface PendingDrawTx {
  txId: string;
  packId: string;
  count: number;
  status: "pending" | "committed" | "aborted";
  createdAtMs: number;
  committedSerials?: readonly number[];
  requiredShard?: FactionShardId;
}

export const LEVEL_REWARD_TIERS = ["base", "advanced", "rare", "featured"] as const;
export type LevelRewardCounts = Partial<Record<typeof LEVEL_REWARD_TIERS[number], number>>;

export interface SaveStateV2 {
  schemaVersion: 2;
  updatedAtMs: number;
  xp: number;
  level: number;
  /** Absent in older saves whose level rewards were already put in inventory. */
  pendingLevelRewards?: LevelRewardCounts;
  nextSerialSeq: number;
  wallets: WalletBalances;
  inventory: readonly PackInventoryEntry[];
  cards: readonly FrozenCardRecord[];
  recent5: readonly RecentDrawKey[];
  timedBase: TimedFreeClaimState;
  market: MarketShelfState;
  daily: DailyProgressState;
  achievements: AchievementProgressState;
  streamerMode: boolean;
  genderFilter: GenderFilter;
  giftClaimsToday: {
    dateKey: string;
    count: number;
    claimedCodes: readonly string[];
  };
  pendingTransactions: readonly PendingDrawTx[];
}

export interface DrawBatchResult {
  cards: readonly FrozenCardRecord[];
  xpGained: number;
  levelsGained: number;
  newAchievements: readonly string[];
  walletCredits: Partial<Record<FactionWalletId, number>>;
}
