import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { ContentIndexManifest } from "../lib/content-types";
import {
  buildMomentDedupExclusions,
  listOshiSelectableRoles,
  resolveEligibleCandidates,
} from "./pool-filter";
import type { RecentDrawKey } from "./types";

const CONTENT_DIR = path.resolve(process.cwd(), "public/content");

describe("dynamic dedup, gender filter, and streamer mode", () => {
  let index: ContentIndexManifest;

  beforeAll(() => {
    index = JSON.parse(
      fs.readFileSync(path.join(CONTENT_DIR, "index.json"), "utf8"),
    ) as ContentIndexManifest;
  });

  it("excludes min(5, M - 1) cleanly across M=6, M=3, M=1, and returns EMPTY_POOL for M=0", () => {
    const sample6 = index.roles.slice(0, 6);
    const recent: RecentDrawKey[] = sample6.map((r, i) => ({
      roleNum: r.roleNum,
      outfitIdx: 0,
      ageOrStage: 240 + i,
    }));

    // M = 6 -> excludes 5, leaves 1
    const res6 = resolveEligibleCandidates(
      sample6,
      { scope: { type: "all" }, genderFilter: "all", streamerMode: false },
      recent,
    );
    expect(res6.eligible).toHaveLength(6);
    expect(res6.excludedRecentKeys).toBe(5);
    expect(res6.dedupPool).toHaveLength(1);

    // M = 3 -> excludes 2, leaves 1
    const sample3 = index.roles.slice(0, 3);
    const res3 = resolveEligibleCandidates(
      sample3,
      { scope: { type: "all" }, genderFilter: "all", streamerMode: false },
      recent,
    );
    expect(res3.excludedRecentKeys).toBe(2);
    expect(res3.dedupPool).toHaveLength(1);

    // M = 1 -> excludes 0, keeps single item
    const sample1 = index.roles.slice(0, 1);
    const res1 = resolveEligibleCandidates(
      sample1,
      { scope: { type: "all" }, genderFilter: "all", streamerMode: false },
      recent,
    );
    expect(res1.excludedRecentKeys).toBe(0);
    expect(res1.dedupPool).toHaveLength(1);

    // M = 0 -> returns EMPTY_POOL without error
    const res0 = resolveEligibleCandidates(
      [],
      { scope: { type: "all" }, genderFilter: "all", streamerMode: false },
      recent,
    );
    expect(res0.eligible).toHaveLength(0);
    expect(res0.emptyReason).toBe("EMPTY_POOL");

    expect(buildMomentDedupExclusions(recent, 3)).toHaveLength(2);
    expect(buildMomentDedupExclusions(recent, 1)).toHaveLength(0);
  });

  it("exempts Oshi Pick from dedup while enforcing Streamer Mode across all & Oshi Pick", () => {
    const sensitiveRole = index.roles.find((r) => r.isSensitive);
    expect(sensitiveRole).toBeDefined();

    // All pool under Streamer Mode: 0 sensitive characters
    const allFiltered = resolveEligibleCandidates(
      index.roles,
      { scope: { type: "all" }, genderFilter: "all", streamerMode: true },
      [],
    );
    expect(allFiltered.eligible.some((r) => r.isSensitive)).toBe(false);
    expect(allFiltered.eligible.length).toBe(
      index.roles.filter((r) => !r.isSensitive).length,
    );

    // Oshi list hides sensitive characters
    const oshiList = listOshiSelectableRoles(index.roles, { streamerMode: true });
    expect(oshiList.some((r) => r.isSensitive)).toBe(false);

    // Oshi pick blocks opening a sensitive character
    const blockedOshi = resolveEligibleCandidates(
      index.roles,
      {
        scope: { type: "oshi", roleNum: sensitiveRole!.roleNum },
        genderFilter: "all",
        streamerMode: true,
      },
      [],
    );
    expect(blockedOshi.emptyReason).toBe("BLOCKED_BY_STREAMER_MODE");
    expect(blockedOshi.dedupPool).toHaveLength(0);

    // Non-sensitive Oshi Pick ignores recent5
    const safeRole = index.roles.find((r) => !r.isSensitive)!;
    const okOshi = resolveEligibleCandidates(
      index.roles,
      {
        scope: { type: "oshi", roleNum: safeRole.roleNum },
        genderFilter: "f",
        streamerMode: true,
      },
      [{ roleNum: safeRole.roleNum, outfitIdx: 0, ageOrStage: 240 }],
    );
    expect(okOshi.excludedRecentKeys).toBe(0);
    expect(okOshi.dedupPool).toHaveLength(1);
  });

  it("filters by gender preference intersection cleanly", () => {
    const maleOnly = resolveEligibleCandidates(
      index.roles,
      { scope: { type: "all" }, genderFilter: "m", streamerMode: false },
      [],
    );
    expect(maleOnly.eligible.length).toBeGreaterThan(0);
    expect(maleOnly.eligible.every((r) => r.sex === "m")).toBe(true);
  });
});
