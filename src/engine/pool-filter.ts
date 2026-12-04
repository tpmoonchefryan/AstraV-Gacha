import type { RoleIndexEntry } from "../lib/content-types";
import type { GenderFilter, PackScopeKind, RecentDrawKey } from "./types";

export interface PoolFilterQuery {
  scope: PackScopeKind;
  genderFilter: GenderFilter;
  streamerMode: boolean;
}

export interface PoolFilterResult {
  eligible: readonly RoleIndexEntry[];
  dedupPool: readonly RoleIndexEntry[];
  excludedRecentKeys: number;
  emptyReason?: "EMPTY_POOL" | "BLOCKED_BY_STREAMER_MODE";
}

export function isRoleInScope(
  role: RoleIndexEntry,
  scope: PackScopeKind,
): boolean {
  switch (scope.type) {
    case "virtuarealWelcome":
      return role.id === "vt-0247";
    case "all":
      return true;
    case "faction":
      return role.wallets.includes(scope.wallet);
    case "branch":
      return role.wallets.includes(scope.wallet) && role.branches.includes(scope.branch);
    case "stardustLang":
      return role.wallets.includes("繁星") && role.stardustLang === scope.lang;
    case "oshi":
      return role.roleNum === scope.roleNum;
  }
}

export function filterBaseCandidates(
  roles: readonly RoleIndexEntry[],
  query: PoolFilterQuery,
): readonly RoleIndexEntry[] {
  return roles.filter((role) => {
    if (!isRoleInScope(role, query.scope)) return false;
    if (query.streamerMode && role.isSensitive) return false;
    if (query.scope.type !== "virtuarealWelcome" && query.genderFilter !== "all" && role.sex !== query.genderFilter) return false;
    return true;
  });
}

/**
 * Computes candidate pool and applies dynamic min(5, M - 1) dedup window.
 * Single-character Oshi Pick packs are exempt from recent-5 dedup, while still strictly
 * obeying Streamer Mode filtering.
 */
export function resolveEligibleCandidates(
  roles: readonly RoleIndexEntry[],
  query: PoolFilterQuery,
  recent5: readonly RecentDrawKey[],
): PoolFilterResult {
  if (query.scope.type === "oshi") {
    const oshiScope = query.scope;
    const target = roles.find((r) => r.roleNum === oshiScope.roleNum);
    if (!target || (query.streamerMode && target.isSensitive)) {
      return {
        eligible: [],
        dedupPool: [],
        excludedRecentKeys: 0,
        emptyReason: target?.isSensitive
          ? "BLOCKED_BY_STREAMER_MODE"
          : "EMPTY_POOL",
      };
    }
    return {
      eligible: [target],
      dedupPool: [target],
      excludedRecentKeys: 0,
    };
  }

  const eligible = filterBaseCandidates(roles, query);
  const M = eligible.length;
  if (M === 0) {
    return {
      eligible: [],
      dedupPool: [],
      excludedRecentKeys: 0,
      emptyReason: "EMPTY_POOL",
    };
  }
  if (M === 1) {
    return {
      eligible,
      dedupPool: eligible,
      excludedRecentKeys: 0,
    };
  }

  const maxExclude = Math.min(5, M - 1);
  const recentRoles = recent5.map((k) => k.roleNum);
  const deduped: RoleIndexEntry[] = [];
  const excludedSet = new Set<number>();

  // Walk most recent first up to maxExclude distinct candidate exclusions
  for (let i = recentRoles.length - 1; i >= 0 && excludedSet.size < maxExclude; i--) {
    const rNum = recentRoles[i];
    if (eligible.some((r) => r.roleNum === rNum)) {
      excludedSet.add(rNum);
    }
  }

  for (const r of eligible) {
    if (!excludedSet.has(r.roleNum)) deduped.push(r);
  }

  // Fallback safeguard: ensure non-empty whenever M >= 1
  return {
    eligible,
    dedupPool: deduped.length > 0 ? deduped : eligible,
    excludedRecentKeys: excludedSet.size,
  };
}

/**
 * Checks whether a candidate (roleNum, outfitIdx, ageOrStage) tuple is excluded by
 * the recent-5 window when M candidate combinations exist.
 */
export function buildMomentDedupExclusions(
  recent5: readonly RecentDrawKey[],
  totalCombinations: number,
): readonly RecentDrawKey[] {
  if (totalCombinations <= 1) return [];
  const limit = Math.min(5, totalCombinations - 1);
  return recent5.slice(-limit);
}

export function listOshiSelectableRoles(
  roles: readonly RoleIndexEntry[],
  query: { streamerMode: boolean; search?: string; wallet?: string; sex?: GenderFilter },
): readonly RoleIndexEntry[] {
  const q = query.search?.trim().toLowerCase() ?? "";
  return roles.filter((role) => {
    if (query.streamerMode && role.isSensitive) return false;
    if (query.wallet && !role.wallets.includes(query.wallet as RoleIndexEntry["primaryWallet"])) {
      return false;
    }
    if (query.sex && query.sex !== "all" && role.sex !== query.sex) return false;
    if (!q) return true;
    return Object.values(role.names).some(
      (n) => typeof n === "string" && n.toLowerCase().includes(q),
    );
  });
}
