import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { ContentIndexManifest, FactionShardPack } from "./content-types";
import { getActiveRoleChannelUrl, getPortalProposalUrl } from "./role-channels";

describe("role-channels", () => {
  it("provides a valid https official channel URL for every active VTuber across all shards", () => {
    const contentRoot = path.resolve(process.cwd(), "public/content");
    const index = JSON.parse(
      fs.readFileSync(path.join(contentRoot, "index.json"), "utf8"),
    ) as ContentIndexManifest;

    const checkedActiveIds = new Set<string>();
    const missing: string[] = [];

    for (const shard of Object.values(index.shards)) {
      const pack = JSON.parse(
        fs.readFileSync(path.join(contentRoot, shard.path), "utf8"),
      ) as FactionShardPack;
      for (const role of pack.roles) {
        if (role.dna.status === "active") {
          checkedActiveIds.add(role.id);
          const url = getActiveRoleChannelUrl(role.id, role.dna.status);
          if (!url || !url.startsWith("https://")) {
            missing.push(role.id);
          }
        } else {
          expect(getActiveRoleChannelUrl(role.id, role.dna.status)).toBeNull();
        }
      }
    }

    expect(checkedActiveIds.size).toBeGreaterThanOrEqual(420);
    expect(missing).toEqual([]);
  });

  it("never exposes a channel link for non-active statuses", () => {
    expect(getActiveRoleChannelUrl("vt-0001", "active")).toMatch(/^https:\/\/www\.youtube\.com\//);
    expect(getActiveRoleChannelUrl("vt-0001", "graduated")).toBeNull();
    expect(getActiveRoleChannelUrl("vt-0001", "hiatus")).toBeNull();
    expect(getActiveRoleChannelUrl("vt-0001", "ended")).toBeNull();
    expect(getActiveRoleChannelUrl("vt-0001", "unknown")).toBeNull();
    expect(getActiveRoleChannelUrl("vt-0001", undefined)).toBeNull();
  });

  it("builds localized deep-link URLs to the portal VTuber proposal form", () => {
    expect(getPortalProposalUrl("zh")).toBe("https://index.vgacha.tcrn-platform.com/?lang=zh-CN&propose=1");
    expect(getPortalProposalUrl("en")).toBe("https://index.vgacha.tcrn-platform.com/?lang=en&propose=1");
    expect(getPortalProposalUrl("ja")).toBe("https://index.vgacha.tcrn-platform.com/?lang=ja&propose=1");
    expect(getPortalProposalUrl("ko")).toBe("https://index.vgacha.tcrn-platform.com/?lang=ko&propose=1");
  });
});
