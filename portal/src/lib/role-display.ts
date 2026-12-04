import type { FactionShardId, FactionWalletId, LocalizedNameMap, RoleIndexEntry } from "../../../src/lib/content-types";
import type { PortalLocale } from "../i18n/portal-copy";

export const PORTAL_LINKS = {
  game: "https://vgacha.tcrn-platform.com/",
  portal: "https://index.vgacha.tcrn-platform.com/",
  brand: "https://tcrn-platform.com/",
  github: "https://github.com/tpmoonchefryan/AstraV-Gacha",
  githubNewIssue: "https://github.com/tpmoonchefryan/AstraV-Gacha/issues/new/choose",
  githubIssues: "https://github.com/tpmoonchefryan/AstraV-Gacha/issues",
  githubLicense: "https://github.com/tpmoonchefryan/AstraV-Gacha/blob/main/LICENSE",
  githubPrivacy: "https://github.com/tpmoonchefryan/AstraV-Gacha/blob/main/PRIVACY.md",
  einzbern: "https://github.com/tpmoonchefryan/einzbern",
  manaOrchestrate: "https://github.com/tpmoonchefryan/mana-orchestrate",
} as const;

export const FACTION_TABS: readonly {
  wallet: FactionWalletId;
  shard: FactionShardId;
}[] = [
  { wallet: "NIJISANJI", shard: "nijisanji" },
  { wallet: "hololive", shard: "hololive" },
  { wallet: "VSPO!", shard: "vspo" },
  { wallet: "psplive", shard: "psplive" },
  { wallet: "繁星", shard: "stardust" },
];

export function walletToShard(wallet: FactionWalletId): FactionShardId {
  return FACTION_TABS.find((t) => t.wallet === wallet)?.shard ?? "nijisanji";
}

export function shardToWallet(shard: FactionShardId): FactionWalletId {
  return FACTION_TABS.find((t) => t.shard === shard)?.wallet ?? "NIJISANJI";
}

export function formatRoleDisplayName(names: LocalizedNameMap, locale: PortalLocale): string {
  if (locale === "zh-CN") return names.zh || names.native;
  if (locale === "ja") return names.ja || names.native;
  if (locale === "ko") return names.ko || names.en || names.native;
  return names.en || names.native;
}

export function formatRoleSecondaryName(names: LocalizedNameMap, locale: PortalLocale): string | null {
  const primary = formatRoleDisplayName(names, locale);
  if (names.native && names.native !== primary) return names.native;
  if (locale !== "en" && names.en && names.en !== primary) return names.en;
  if (locale !== "zh-CN" && names.zh && names.zh !== primary) return names.zh;
  return null;
}

export function roleMatchesQuery(role: RoleIndexEntry, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystacks = [
    role.id,
    role.names.native,
    role.names.zh,
    role.names.en,
    role.names.ja,
    role.names.ko,
    ...role.branches,
    ...role.cohorts,
  ]
    .filter((v): v is string => Boolean(v))
    .map((v) => v.toLowerCase());
  return haystacks.some((h) => h.includes(q));
}
