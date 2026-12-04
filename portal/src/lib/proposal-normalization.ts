export type ProposalPlatformId = "bilibili" | "youtube" | "twitch" | "x" | "other";

export type ProposalStatus = "pending" | "accepted" | "implemented" | "declined";

export type ProposalFactionOption =
  | "NIJISANJI"
  | "hololive"
  | "VSPO!"
  | "psplive"
  | "Stardust"
  | "Other Agency"
  | "Independent";

export interface ProposalSubmissionInput {
  name: string;
  aliases?: string[];
  faction: string;
  platforms: ProposalPlatformId[];
  channelUrl: string;
  wikiUrl?: string;
  notes?: string;
}

export interface ProposalSummary {
  issueNumber: number;
  issueUrl: string;
  name: string;
  aliases: string[];
  faction: string;
  platforms: ProposalPlatformId[];
  channelUrl: string;
  channelKey: string | null;
  nameKeys: string[];
  hasWiki: boolean;
  wikiUrl: string | null;
  status: ProposalStatus;
  votes: number;
  createdAt: string;
}

export interface RosterMatchCandidate {
  id: string;
  roleNum: number;
  primaryWallet: string;
  names: {
    native: string;
    zh?: string;
    en?: string;
    ja?: string;
    ko?: string;
  };
}

export type DuplicateMatch =
  | { kind: "roster"; role: RosterMatchCandidate; matchedKey: string }
  | { kind: "proposal"; proposal: ProposalSummary; matchBy: "name" | "channel"; matchedKey: string };

export interface ProposalValidationResult {
  ok: boolean;
  errors: Partial<Record<"name" | "faction" | "platforms" | "channelUrl" | "wikiUrl" | "notes", string>>;
  normalized?: {
    name: string;
    aliases: string[];
    faction: string;
    platforms: ProposalPlatformId[];
    channelUrl: string;
    channelKey: string | null;
    nameKeys: string[];
    wikiUrl: string | null;
    notes: string;
  };
}

export const VALID_PLATFORMS: readonly ProposalPlatformId[] = [
  "bilibili",
  "youtube",
  "twitch",
  "x",
  "other",
];

export const VALID_FACTIONS: readonly ProposalFactionOption[] = [
  "NIJISANJI",
  "hololive",
  "VSPO!",
  "psplive",
  "Stardust",
  "Other Agency",
  "Independent",
];

const METADATA_MARKER_RE = /<!--\s*astrav-proposal:v1\s*(\{[\s\S]*?\})\s*-->/;

/**
 * Normalizes a VTuber name or alias into a canonical lookup key by applying
 * Unicode NFKC, lowercasing, and removing whitespace and common punctuation.
 */
export function normalizeNameKey(raw: string): string {
  return raw
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\u3000·・•\-_'"`~!?！？()（）[\]【】{}<>《》/\\.,，。:：;；]+/g, "")
    .trim();
}

export function splitAliases(raw: string | string[] | undefined): string[] {
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : raw.split(/[,，、;\n]+/);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const clean = item.trim();
    if (!clean) continue;
    const key = normalizeNameKey(clean);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(clean.slice(0, 80));
    if (result.length >= 8) break;
  }
  return result;
}

export function parseSafeHttpUrl(raw: string | undefined | null): URL | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname || !url.hostname.includes(".")) return null;
    return url;
  } catch {
    return null;
  }
}

/**
 * Extracts a stable, platform-aware canonical channel identifier so minor URL
 * variations (mobile subdomains, trailing slashes, query strings, /live, /videos)
 * resolve to the same deduplication anchor.
 */
export function extractCanonicalChannelKey(rawUrl: string): string | null {
  const url = parseSafeHttpUrl(rawUrl);
  if (!url) return null;

  const host = url.hostname.toLowerCase().replace(/^(?:www\.|m\.|mobile\.)/, "");
  const segments = url.pathname
    .split("/")
    .map((s) => decodeURIComponent(s).trim())
    .filter(Boolean);

  // Bilibili space or live room
  if (host === "space.bilibili.com" && segments[0] && /^\d+$/.test(segments[0])) {
    return `bili:${segments[0]}`;
  }
  if (host === "live.bilibili.com" && segments[0] && /^\d+$/.test(segments[0])) {
    return `bili-live:${segments[0]}`;
  }

  // YouTube @handle, /channel/UC..., /c/..., /user/...
  if (host === "youtube.com" || host === "youtu.be") {
    if (segments[0]?.startsWith("@")) {
      return `yt:${segments[0].toLowerCase()}`;
    }
    if (segments[0]?.toLowerCase() === "channel" && segments[1]) {
      return `yt:ch:${segments[1].toLowerCase()}`;
    }
    if ((segments[0]?.toLowerCase() === "c" || segments[0]?.toLowerCase() === "user") && segments[1]) {
      return `yt:u:${segments[1].toLowerCase()}`;
    }
    if (segments[0]) {
      return `yt:${segments[0].toLowerCase()}`;
    }
  }

  // Twitch
  if (host === "twitch.tv" && segments[0]) {
    return `twitch:${segments[0].toLowerCase()}`;
  }

  // X / Twitter
  if ((host === "x.com" || host === "twitter.com") && segments[0]) {
    return `x:${segments[0].replace(/^@/, "").toLowerCase()}`;
  }

  // Kick
  if (host === "kick.com" && segments[0]) {
    return `kick:${segments[0].toLowerCase()}`;
  }

  // Generic normalized host + path
  const normalizedPath = segments.join("/").toLowerCase();
  return normalizedPath ? `${host}/${normalizedPath}` : host;
}

export function collectNameKeys(name: string, aliases: readonly string[] = []): string[] {
  const keys = new Set<string>();
  const primary = normalizeNameKey(name);
  if (primary) keys.add(primary);
  for (const alias of aliases) {
    const k = normalizeNameKey(alias);
    if (k) keys.add(k);
  }
  return [...keys];
}

export function validateProposalInput(input: ProposalSubmissionInput): ProposalValidationResult {
  const errors: ProposalValidationResult["errors"] = {};

  const name = (input.name ?? "").trim();
  if (!name || name.length < 1 || name.length > 80 || !normalizeNameKey(name)) {
    errors.name = "invalid_name";
  }

  const faction = (input.faction ?? "").trim();
  if (!faction || faction.length > 60) {
    errors.faction = "invalid_faction";
  }

  const platforms = [...new Set((input.platforms ?? []).filter((p): p is ProposalPlatformId =>
    (VALID_PLATFORMS as readonly string[]).includes(p)
  ))];
  if (platforms.length === 0) {
    errors.platforms = "missing_platforms";
  }

  const parsedChannel = parseSafeHttpUrl(input.channelUrl);
  if (!parsedChannel) {
    errors.channelUrl = "invalid_channel_url";
  }

  let parsedWiki: URL | null = null;
  if (input.wikiUrl && input.wikiUrl.trim()) {
    parsedWiki = parseSafeHttpUrl(input.wikiUrl);
    if (!parsedWiki) {
      errors.wikiUrl = "invalid_wiki_url";
    }
  }

  const notes = (input.notes ?? "").trim();
  if (notes.length > 500) {
    errors.notes = "notes_too_long";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  const aliases = splitAliases(input.aliases);
  const channelUrl = parsedChannel!.toString();
  const channelKey = extractCanonicalChannelKey(channelUrl);
  const nameKeys = collectNameKeys(name, aliases);

  return {
    ok: true,
    errors: {},
    normalized: {
      name,
      aliases,
      faction,
      platforms,
      channelUrl,
      channelKey,
      nameKeys,
      wikiUrl: parsedWiki ? parsedWiki.toString() : null,
      notes,
    },
  };
}

export function findDuplicateMatch(
  candidate: { name?: string; aliases?: string[]; channelUrl?: string },
  roster: readonly RosterMatchCandidate[],
  proposals: readonly ProposalSummary[],
): DuplicateMatch | null {
  const candidateNameKeys = new Set(
    collectNameKeys(candidate.name ?? "", candidate.aliases ?? []).filter((k) => k.length >= 2),
  );
  const candidateChannelKey = candidate.channelUrl
    ? extractCanonicalChannelKey(candidate.channelUrl)
    : null;

  // 1. Check against the 649 already-included VTubers first
  if (candidateNameKeys.size > 0) {
    for (const role of roster) {
      const roleNames = [
        role.names.native,
        role.names.zh,
        role.names.en,
        role.names.ja,
        role.names.ko,
      ].filter((v): v is string => Boolean(v));
      for (const rn of roleNames) {
        const key = normalizeNameKey(rn);
        if (key.length >= 2 && candidateNameKeys.has(key)) {
          return { kind: "roster", role, matchedKey: rn };
        }
      }
    }
  }

  // 2. Check against existing community proposals (channel key OR name/alias key)
  for (const proposal of proposals) {
    if (candidateChannelKey && proposal.channelKey && proposal.channelKey === candidateChannelKey) {
      return { kind: "proposal", proposal, matchBy: "channel", matchedKey: candidateChannelKey };
    }
    if (candidateNameKeys.size > 0) {
      for (const pk of proposal.nameKeys) {
        if (pk.length >= 2 && candidateNameKeys.has(pk)) {
          return { kind: "proposal", proposal, matchBy: "name", matchedKey: proposal.name };
        }
      }
    }
  }

  return null;
}

export function formatProposalIssueTitle(name: string, faction: string): string {
  return `[VTuber Proposal] ${name} (${faction})`;
}

export function formatProposalIssueBody(normalized: NonNullable<ProposalValidationResult["normalized"]>): string {
  const meta = {
    v: 1,
    name: normalized.name,
    aliases: normalized.aliases,
    faction: normalized.faction,
    platforms: normalized.platforms,
    channelUrl: normalized.channelUrl,
    channelKey: normalized.channelKey,
    nameKeys: normalized.nameKeys,
    wikiUrl: normalized.wikiUrl,
  };

  const lines = [
    "## VTuber Proposal",
    "",
    `- **Name**: ${normalized.name}`,
    ...(normalized.aliases.length > 0 ? [`- **Aliases**: ${normalized.aliases.join(", ")}`] : []),
    `- **Faction / Affiliation**: ${normalized.faction}`,
    `- **Active Platforms**: ${normalized.platforms.join(", ")}`,
    `- **Channel URL**: ${normalized.channelUrl}`,
    `- **Wiki Page**: ${normalized.wikiUrl ?? "_Not provided_"}`,
  ];

  if (normalized.notes) {
    lines.push("", "### Notes", "", normalized.notes);
  }

  lines.push("", `<!-- astrav-proposal:v1 ${JSON.stringify(meta)} -->`);
  return lines.join("\n");
}

export interface GitHubIssueLike {
  number: number;
  html_url: string;
  title: string;
  body?: string | null;
  state: "open" | "closed" | string;
  created_at: string;
  labels?: Array<{ name?: string } | string>;
  reactions?: { "+1"?: number };
  pull_request?: unknown;
}

export function deriveProposalStatus(issue: GitHubIssueLike): ProposalStatus {
  const labelNames = (issue.labels ?? [])
    .map((l) => (typeof l === "string" ? l : l.name ?? "").toLowerCase());
  if (labelNames.includes("status:implemented") || labelNames.includes("implemented")) {
    return "implemented";
  }
  if (labelNames.includes("status:declined") || labelNames.includes("declined") || labelNames.includes("wontfix")) {
    return "declined";
  }
  if (labelNames.includes("status:accepted") || labelNames.includes("accepted")) {
    return "accepted";
  }
  if (issue.state === "closed") {
    return "implemented";
  }
  return "pending";
}

export function parseProposalIssue(issue: GitHubIssueLike): ProposalSummary | null {
  if (issue.pull_request) return null;
  const body = issue.body ?? "";
  const match = METADATA_MARKER_RE.exec(body);

  if (match) {
    try {
      const parsed = JSON.parse(match[1]) as Partial<{
        name: string;
        aliases: string[];
        faction: string;
        platforms: ProposalPlatformId[];
        channelUrl: string;
        channelKey: string | null;
        nameKeys: string[];
        wikiUrl: string | null;
      }>;
      if (typeof parsed.name === "string" && parsed.name.trim()) {
        const aliases = Array.isArray(parsed.aliases) ? parsed.aliases.filter((s) => typeof s === "string") : [];
        const channelUrl = typeof parsed.channelUrl === "string" ? parsed.channelUrl : "";
        const channelKey = parsed.channelKey ?? extractCanonicalChannelKey(channelUrl);
        const nameKeys = Array.isArray(parsed.nameKeys) && parsed.nameKeys.length > 0
          ? parsed.nameKeys
          : collectNameKeys(parsed.name, aliases);
        const platforms = Array.isArray(parsed.platforms)
          ? parsed.platforms.filter((p): p is ProposalPlatformId => (VALID_PLATFORMS as readonly string[]).includes(p))
          : [];
        const wikiUrl = typeof parsed.wikiUrl === "string" && parseSafeHttpUrl(parsed.wikiUrl)
          ? parsed.wikiUrl
          : null;
        return {
          issueNumber: issue.number,
          issueUrl: issue.html_url,
          name: parsed.name.trim(),
          aliases,
          faction: typeof parsed.faction === "string" && parsed.faction.trim() ? parsed.faction.trim() : "Other",
          platforms: platforms.length > 0 ? platforms : ["other"],
          channelUrl,
          channelKey,
          nameKeys,
          hasWiki: Boolean(wikiUrl),
          wikiUrl,
          status: deriveProposalStatus(issue),
          votes: issue.reactions?.["+1"] ?? 0,
          createdAt: issue.created_at,
        };
      }
    } catch {
      // Fall through to title-based parsing
    }
  }

  // Fallback for manually opened issues tagged `vtuber-proposal`
  const titleMatch = /^\[VTuber Proposal\]\s*(.+?)(?:\s*\(([^)]+)\))?$/i.exec(issue.title.trim());
  const name = (titleMatch?.[1] ?? issue.title.replace(/^\[.*?\]\s*/, "")).trim();
  if (!name) return null;
  const faction = titleMatch?.[2]?.trim() || "Other";
  return {
    issueNumber: issue.number,
    issueUrl: issue.html_url,
    name,
    aliases: [],
    faction,
    platforms: ["other"],
    channelUrl: "",
    channelKey: null,
    nameKeys: collectNameKeys(name),
    hasWiki: false,
    wikiUrl: null,
    status: deriveProposalStatus(issue),
    votes: issue.reactions?.["+1"] ?? 0,
    createdAt: issue.created_at,
  };
}
