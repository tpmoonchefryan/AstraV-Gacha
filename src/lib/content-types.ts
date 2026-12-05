export type FactionWalletId = "NIJISANJI" | "hololive" | "VSPO!" | "psplive" | "繁星";

export type FactionShardId = "nijisanji" | "hololive" | "vspo" | "psplive" | "stardust";

export type StardustLangCode = "ZH" | "JA" | "EN";

export type CharacterSex = "m" | "f";

export type LocaleCode = "zh" | "en" | "ja" | "ko";

export type LocalizedNameMap = {
  native: string;
  zh?: string;
  en?: string;
  ja?: string;
  ko?: string;
};

export interface RoleAffiliation {
  project: string;
  branch: string;
  cohort: string;
  wallet: FactionWalletId;
}

export interface RoleIndexEntry {
  roleNum: number;
  id: string;
  primaryWallet: FactionWalletId;
  wallets: readonly FactionWalletId[];
  branches: readonly string[];
  cohorts: readonly string[];
  affiliations: readonly RoleAffiliation[];
  stardustLang?: StardustLangCode;
  sex: CharacterSex;
  isSensitive: boolean;
  defaultScene: string;
  outfitCount: number;
  extraOutfitCount: number;
  shard: FactionShardId;
  secondaryShards?: readonly FactionShardId[];
  names: LocalizedNameMap;
}

export interface TextArtifactDescriptor {
  path: string;
  sha256: string;
  bytes: number;
}

export interface ResourceArtifactDescriptor extends TextArtifactDescriptor {
  localized?: Partial<Record<Exclude<LocaleCode, "zh">, TextArtifactDescriptor>>;
  roleCount?: number;
  outfitCount?: number;
}

export interface ContentIndexManifest {
  schemaVersion: "astrav.content-index.v2";
  appName: "AstraV Gacha";
  contentVersion: string;
  roleCount: number;
  outfitCount: number;
  sharedBase: ResourceArtifactDescriptor;
  shards: Record<FactionShardId, ResourceArtifactDescriptor>;
  roles: readonly RoleIndexEntry[];
}

export interface ActionCatalogEntry {
  actId: number;
  code: string;
  name: string;
  stages: readonly string[];
  poses: readonly number[];
  sceneTags: readonly string[];
  domain: string;
  desc: string;
}

export interface PoseCatalogEntry {
  poseId: number;
  code: string;
  name: string;
  handSlot: string;
  desc: string;
}

export interface SceneCatalogEntry {
  sceneId: number;
  code: string;
  name: string;
  pool: string;
  stages: readonly string[];
  tags: readonly string[];
  skyPalette: readonly [string, string];
  groundColor: string;
  propsDesc: string;
}

export interface UniversalWishEntry {
  wishId: number;
  stage: string;
  text: string;
}

export interface PersonalWishEntry {
  wishId: number;
  roleId: string;
  roleName: string;
  wallet: FactionWalletId;
  stage: string;
  text: string;
}

export interface TalentStatGuard {
  stat: string;
  min: number;
}

export interface TalentTriggerCondition {
  type: string;
  stat?: string;
  val?: number;
  min?: number;
  max?: number;
  count?: number;
  [key: string]: unknown;
}

export interface UniversalTalentEntry {
  talentId: number;
  name: string;
  tier: "N" | "R" | "SR" | "SSR" | "UR";
  kind: "universal" | "stat_trigger";
  statGuard?: TalentStatGuard | null;
  trigger?: TalentTriggerCondition | null;
  desc: string;
}

export interface PersonalTalentEntry {
  talentId: number;
  roleId: string;
  roleName: string;
  wallet: FactionWalletId;
  name: string;
  tier: "N" | "R" | "SR" | "SSR" | "UR";
  kind: "personal";
  statGuard?: TalentStatGuard | null;
  desc: string;
}

export interface SharedBasePack {
  schemaVersion: "astrav.shared-base.v2";
  contentVersion: string;
  actions: readonly ActionCatalogEntry[];
  poses: readonly PoseCatalogEntry[];
  scenes: readonly SceneCatalogEntry[];
  universalWishes: readonly UniversalWishEntry[];
  universalTalents: readonly UniversalTalentEntry[];
  statTriggerTalents: readonly UniversalTalentEntry[];
  namesByRoleNum: Record<string, LocalizedNameMap>;
}

export interface SpriteOutfitDna {
  id: string;
  name: string;
  tag: string;
  bodyForm?: string;
  body: Record<string, unknown>;
  accessories: readonly unknown[];
  hairOverride?: Record<string, unknown>;
  haloOverride?: string;
}

export interface SpriteRoleDna {
  id: string;
  roleNum: number;
  /** The outfit artwork supports the shorter silhouettes on already-debuted cards. */
  outfitsFitYoungForms?: boolean;
  bodyForm?: string;
  name: string;
  alias?: string;
  faction: FactionWalletId;
  branch: string;
  cohort: string;
  status: "active" | "graduated" | "hiatus" | "ended" | "unknown";
  sex: CharacterSex;
  defaultScene: string;
  skin: string;
  skinSh: string;
  outline: string;
  eyeL: string;
  eyeR: string;
  eyeStyle: string;
  ear: string;
  horns: string;
  wings: string;
  halo: string;
  tail: string;
  baseHair: Record<string, unknown>;
  outfits: readonly SpriteOutfitDna[];
}

export interface RoleVisualHook {
  id: string;
  roleNum: number;
  wallet: FactionWalletId;
  preferredScenes: readonly string[];
  preferredActions: readonly string[];
}

export type AgeStage = "undisclosed" | "unspecified" | "ageless" | "adult" | "ancient" | "unborn" | "tensOfThousands";

export interface RoleAgeRule {
  activity: "active" | "graduated" | "ended" | "hiatus" | "unknown";
  settingAgeMonths?: number;
  debutAgeMonths?: number;
  /** Equate the character's documented debut age to 18 human years for growth. */
  proportionalLifespan?: true;
  /** Published lower bound when the character's exact age is open-ended. */
  minimumAgeMonths?: number;
  /** Inclusive intervals in actual months. */
  pool?: readonly (readonly [number, number])[];
  stage?: AgeStage;
  /** Append-only month origins for very large ages in this role's 32-bit save field. */
  epochs?: readonly number[];
}

export interface RoleDetailEntry {
  roleNum: number;
  id: string;
  ageRule?: RoleAgeRule;
  dna: SpriteRoleDna;
  visualHook: RoleVisualHook;
  personalWishes: readonly PersonalWishEntry[];
  personalTalents: readonly PersonalTalentEntry[];
}

export interface FactionShardPack {
  schemaVersion: "astrav.faction-shard.v2";
  contentVersion: string;
  shard: FactionShardId;
  roles: readonly RoleDetailEntry[];
}

export type PackDependencyScope =
  | { kind: "all" }
  | { kind: "shard"; shard: FactionShardId }
  | { kind: "shards"; shards: readonly FactionShardId[] };

export interface CacheReadinessState {
  ready: boolean;
  contentVersion: string;
  requiredPaths: readonly string[];
  cachedPaths: readonly string[];
  missingPaths: readonly string[];
  missingShards: readonly FactionShardId[];
  bytesLoaded: number;
  bytesTotal: number;
}
