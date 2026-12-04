import activeChannelsJson from "../data/active-channels.json";
import type { LocaleCode, SpriteRoleDna } from "./content-types";

const ACTIVE_CHANNEL_BY_ROLE_ID: Readonly<Record<string, string>> = activeChannelsJson;

export const GAME_COMMUNITY_LINKS = {
  githubRepo: "https://github.com/tpmoonchefryan/AstraV-Gacha",
  portalBase: "https://index.vgacha.tcrn-platform.com/",
} as const;

export function getActiveRoleChannelUrl(
  roleId: string,
  status?: SpriteRoleDna["status"],
): string | null {
  if (status !== "active") return null;
  const raw = ACTIVE_CHANNEL_BY_ROLE_ID[roleId];
  if (!raw || !raw.startsWith("https://")) return null;
  return raw;
}

export function getPortalProposalUrl(locale: LocaleCode): string {
  const params = new URLSearchParams();
  if (locale === "zh") params.set("lang", "zh-CN");
  else if (locale === "ja") params.set("lang", "ja");
  else if (locale === "ko") params.set("lang", "ko");
  params.set("propose", "1");
  return `${GAME_COMMUNITY_LINKS.portalBase}?${params.toString()}`;
}
