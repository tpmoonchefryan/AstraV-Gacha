import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadRuntime } from "../../scripts/runtime-content.mjs";
import { createContentLoader } from "./content-loader";
import type { ContentIndexManifest, FactionShardPack, LocaleCode } from "./content-types";

const CONTENT_DIR = path.resolve(process.cwd(), "public/content");

function createDiskFetch(requestLog: string[], failPathPrefix?: string) {
  return (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input.toString();
    const rel = url.replace(/^\/content\//, "");
    requestLog.push(rel);
    if (failPathPrefix && rel.includes(failPathPrefix)) {
      return new Response(null, { status: 503 });
    }
    const full = path.join(CONTENT_DIR, rel);
    if (!fs.existsSync(full)) {
      return new Response(null, { status: 404 });
    }
    const text = fs.readFileSync(full, "utf8");
    return new Response(text, {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }) as typeof fetch;
}

// These fixture markers exercise optional locale downloads independently of published card copy.
function createLocaleFixtureFetch(requests: string[]): typeof fetch {
  const disk = createDiskFetch(requests);
  const files = new Map<string, string>();
  return async (input, init) => {
    const rel = String(input).replace(/^\/content\//, "");
    const body = files.get(rel);
    if (body !== undefined) {
      requests.push(rel);
      return new Response(body);
    }
    const response = await disk(input, init);
    if (rel !== "index.json") return response;
    const index = await response.json() as ContentIndexManifest;
    for (const [scope, descriptor] of Object.entries({ shared: index.sharedBase, ...index.shards })) {
      descriptor.localized = {};
      for (const locale of ["en", "ja", "ko"] as const) {
        const path = `fixture/i18n/${locale}/${scope}.json`;
        const json = JSON.stringify({ "wish.10001": `${locale}-wish`, "scene.1.name": `${locale}-scene` });
        files.set(path, json);
        descriptor.localized[locale] = { path, bytes: Buffer.byteLength(json), sha256: createHash("sha256").update(json).digest("hex") };
      }
    }
    return Response.json(index);
  };
}

describe("content-pack compiler & on-demand content loader", () => {

  it("publishes unique roles, complete outfit counts, faction shards and sanitized files", () => {
    const indexPath = path.join(CONTENT_DIR, "index.json");
    const indexText = fs.readFileSync(indexPath, "utf8");
    const index = JSON.parse(indexText) as ContentIndexManifest;

    expect(index.appName).toBe("AstraV Gacha");
    expect(index.roleCount).toBeGreaterThan(0);
    expect(new Set(index.roles.map(r => r.id)).size).toBe(index.roleCount);
    expect(index.roles).toHaveLength(index.roleCount);
    expect(index.outfitCount).toBe(index.roles.reduce((n, r) => n + r.outfitCount, 0));
    expect(Object.keys(index.shards).sort()).toEqual([
      "hololive",
      "nijisanji",
      "psplive",
      "stardust",
      "vspo",
    ]);

    // vt-0413 dual shard placement
    const lingyuan = index.roles.find((r) => r.id === "vt-0413");
    expect(lingyuan?.primaryWallet).toBe("NIJISANJI");
    expect(lingyuan?.wallets).toEqual(["NIJISANJI", "繁星"]);
    expect(lingyuan?.secondaryShards).toEqual(["stardust"]);
    expect(lingyuan?.stardustLang).toBe("ZH");

    const stardustShard = JSON.parse(
      fs.readFileSync(path.join(CONTENT_DIR, index.shards.stardust.path), "utf8"),
    ) as FactionShardPack;
    expect(stardustShard.roles.some((r) => r.id === "vt-0413")).toBe(true);

    // Every published runtime JSON file passes strict public-schema allowlist validation
    expect(loadRuntime(CONTENT_DIR).size).toBeGreaterThan(0);
  });

  it("fetches only index + sharedBase + hit faction shard on first reveal and reuses cached version", async () => {
    const requests: string[] = [];
    const loader = createContentLoader({ fetchImpl: createDiskFetch(requests) });

    const index = await loader.loadIndex();
    const firstRole = index.roles.find((r) => r.id === "vt-0001")!;
    const detail = await loader.ensureRoleDetail(firstRole.roleNum);

    expect(detail.id).toBe("vt-0001");
    expect(requests.length).toBe(3);
    expect(requests[0]).toBe("index.json");
    expect(requests[1]).toContain("shared-base.json");
    expect(requests[2]).toContain("shard-nijisanji.json");
    expect(requests.some((r) => r.includes("hololive") || r.includes("vspo"))).toBe(false);

    // Drawing another NIJISANJI role causes zero extra HTTP requests
    const beforeCount = requests.length;
    const detail2 = await loader.ensureRoleDetail(2);
    expect(detail2.id).toBe("vt-0002");
    expect(requests.length).toBe(beforeCount);

    // Readiness check distinguishes ready shard vs uncached shard
    const rNiji = await loader.getReadiness({ kind: "shard", shard: "nijisanji" });
    expect(rNiji.ready).toBe(true);
    const rHolo = await loader.getReadiness({ kind: "shard", shard: "hololive" });
    expect(rHolo.ready).toBe(false);
    expect(rHolo.missingShards).toEqual(["hololive"]);

    // Full prefetch downloads remaining shards cleanly
    const allReady = await loader.prefetchAll();
    expect(allReady.ready).toBe(true);
    expect(allReady.missingPaths).toEqual([]);
  });

  it("loads only the chosen language and visited faction, then switches in place", async () => {
    const requests: string[] = [];
    let language: LocaleCode = "en";
    const loader = createContentLoader({ fetchImpl: createLocaleFixtureFetch(requests), getLocale: () => language });
    const index = await loader.loadIndex();
    const role = index.roles[0];
    const detail = await loader.ensureRoleDetail(role.roleNum);
    expect(requests).toHaveLength(5);
    const English = [index.sharedBase.localized!.en!, index.shards[role.shard].localized!.en!];
    for (const asset of English) expect(requests).toContain(asset.path);
    expect(requests.some(x => /\/i18n\/(ja|ko)\//.test(x))).toBe(false);
    const wish = detail.personalWishes[0];
    const key = `wish.${wish.wishId}`;
    const translated = loader.localizations.text("en", key, wish.text);
    expect(translated).not.toBe(wish.text);
    expect(translated).toBe("en-wish");
    language = "ja";
    await loader.localizations.refresh(language);
    expect(requests).toHaveLength(7);
    expect(loader.localizations.text("ja", key, wish.text)).not.toBe(translated);
    await loader.ensureRoleDetail(role.roleNum);
    expect(requests).toHaveLength(7);
    expect((await loader.getReadiness({ kind: "shard", shard: role.shard })).ready).toBe(true);
    expect((await loader.getReadiness({ kind: "shard", shard: role.shard }, true)).ready).toBe(false);
    await loader.prefetchScope({ kind: "shard", shard: role.shard });
    expect((await loader.getReadiness({ kind: "shard", shard: role.shard }, true)).ready).toBe(true);
  });

  it("keeps card data usable if a language file is missing offline and retries after reconnection", async () => {
    const requests: string[] = [];
    let offline = true;
    const disk = createLocaleFixtureFetch(requests);
    const loader = createContentLoader({ getLocale: () => "ko", fetchImpl: async (input, init) => {
      if (offline && String(input).includes("/i18n/ko/")) return new Response(null, { status: 503 });
      return disk(input, init);
    } });
    const shared = await loader.loadSharedBase();
    const item = shared.scenes[0];
    const key = `scene.${item.sceneId}.name`;
    expect(loader.localizations.unavailable("ko")).toBe(true);
    expect(loader.localizations.text("ko", key, item.name)).toBe(item.name);
    await expect(loader.prefetchScope({ kind: "shard", shard: "vspo" })).rejects.toThrow();
    offline = false;
    await loader.localizations.refresh("ko");
    expect(loader.localizations.unavailable("ko")).toBe(false);
    expect(loader.localizations.text("ko", key, item.name)).toBe("ko-scene");
  });

  it("reports missing offline dependency cleanly on network failure", async () => {
    const requests: string[] = [];
    const loader = createContentLoader({
      fetchImpl: createDiskFetch(requests, "shard-vspo.json"),
    });
    await loader.loadIndex();
    await expect(loader.ensureFactionShard("vspo")).rejects.toMatchObject({
      code: "MISSING_OFFLINE_DEPENDENCY",
    });
  });
});
