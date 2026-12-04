import { createCardLocalizations } from "./card-localization";
import type {
  CacheReadinessState,
  LocaleCode,
  ContentIndexManifest,
  FactionShardId,
  FactionShardPack,
  PackDependencyScope,
  RoleDetailEntry,
  RoleIndexEntry,
  SharedBasePack,
} from "./content-types";

export interface ContentLoaderOptions {
  baseUrl?: string;
  getLocale?: () => LocaleCode;
  fetchImpl?: typeof fetch;
}

export class ContentLoadError extends Error {
  readonly code: "NETWORK_ERROR" | "MISSING_OFFLINE_DEPENDENCY" | "INVALID_RESPONSE";
  readonly missingPaths: readonly string[];

  constructor(
    code: "NETWORK_ERROR" | "MISSING_OFFLINE_DEPENDENCY" | "INVALID_RESPONSE",
    message: string,
    missingPaths: readonly string[] = [],
  ) {
    super(message);
    this.code = code;
    this.missingPaths = missingPaths;
  }
}

export interface ContentLoader {
  readonly localizations: ReturnType<typeof createCardLocalizations>;
  loadIndex(): Promise<ContentIndexManifest>;
  loadSharedBase(): Promise<SharedBasePack>;
  ensureFactionShard(shardId: FactionShardId): Promise<FactionShardPack>;
  ensureRoleDetail(
    roleNum: number,
    preferredShard?: FactionShardId,
  ): Promise<RoleDetailEntry>;
  prefetchScope(scope: PackDependencyScope): Promise<CacheReadinessState>;
  prefetchAll(): Promise<CacheReadinessState>;
  getReadiness(scope: PackDependencyScope, allLanguages?: boolean): Promise<CacheReadinessState>;
  getCachedRoleDetail(
    roleNum: number,
    preferredShard?: FactionShardId,
  ): RoleDetailEntry | undefined;
  getCachedPaths(): readonly string[];
}

export function createContentLoader(
  options: ContentLoaderOptions = {},
): ContentLoader {
  const baseUrl = (options.baseUrl ?? "/content").replace(/\/+$/, "");
  const fetchFn: typeof fetch =
    options.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));

  const getLocale = options.getLocale ?? (() => "zh" as const);
  const localizations = createCardLocalizations(async asset => {
    const values = await fetchJson<Record<string, string>>(asset.path);
    cachedPathVersions.set(asset.path, asset.sha256);
    return values;
  });

  let indexPromise: Promise<ContentIndexManifest> | null = null;
  let indexData: ContentIndexManifest | null = null;
  let sharedPromise: Promise<SharedBasePack> | null = null;
  let sharedData: SharedBasePack | null = null;

  const shardByKey = new Map<string, FactionShardPack>();
  const shardPromises = new Map<string, Promise<FactionShardPack>>();
  const cachedPathVersions = new Map<string, string>();
  const roleByNum = new Map<number, RoleIndexEntry>();
  const detailByShardAndRole = new Map<string, RoleDetailEntry>();

  async function fetchJson<T>(relPath: string): Promise<T> {
    const cleanPath = relPath.replace(/^\/+/, "");
    const url = `${baseUrl}/${cleanPath}`;
    let res: Response;
    try {
      res = await fetchFn(url);
    } catch (err) {
      throw new ContentLoadError(
        "NETWORK_ERROR",
        `Failed to fetch ${cleanPath}: ${(err as Error).message}`,
        [cleanPath],
      );
    }
    if (!res.ok) {
      const code =
        res.status === 503 || res.status === 504
          ? "MISSING_OFFLINE_DEPENDENCY"
          : "NETWORK_ERROR";
      throw new ContentLoadError(
        code,
        `HTTP ${res.status} fetching ${cleanPath}`,
        [cleanPath],
      );
    }
    const data = (await res.json()) as T;
    if (typeof caches !== "undefined") {
      try {
        const contentCache = await caches.open("astrav-content-v2");
        await contentCache.put(
          url,
          new Response(JSON.stringify(data), {
            headers: { "Content-Type": "application/json" },
          }),
        );
      } catch {
        // ignore Cache Storage errors
      }
    }
    return data;
  }

  async function loadIndex(): Promise<ContentIndexManifest> {
    if (indexData) return indexData;
    if (!indexPromise) {
      indexPromise = fetchJson<ContentIndexManifest>("index.json")
        .then((manifest) => {
          indexData = manifest;
          cachedPathVersions.set("index.json", manifest.contentVersion);
          roleByNum.clear();
          for (const role of manifest.roles) {
            roleByNum.set(role.roleNum, role);
          }
          return manifest;
        })
        .catch((err) => {
          indexPromise = null;
          throw err;
        });
    }
    return indexPromise;
  }

  async function loadSharedBase(): Promise<SharedBasePack> {
    const index = await loadIndex();
    const [pack] = await Promise.all([loadSharedData(index), localizations.loadScope(index.sharedBase, getLocale())]);
    return pack;
  }

  async function loadSharedData(index: ContentIndexManifest): Promise<SharedBasePack> {
    const { path, sha256 } = index.sharedBase;
    if (sharedData && cachedPathVersions.get(path) === sha256) {
      return sharedData;
    }
    if (!sharedPromise) {
      sharedPromise = fetchJson<SharedBasePack>(path)
        .then((pack) => {
          sharedData = pack;
          cachedPathVersions.set(path, sha256);
          return pack;
        })
        .catch((err) => {
          sharedPromise = null;
          throw err;
        });
    }
    return sharedPromise;
  }

  async function ensureFactionShard(
    shardId: FactionShardId,
  ): Promise<FactionShardPack> {
    const index = await loadIndex();
    const descriptor = index.shards[shardId];
    if (!descriptor) {
      throw new ContentLoadError(
        "INVALID_RESPONSE",
        `Unknown shard: ${shardId}`,
        [],
      );
    }
    const [pack] = await Promise.all([loadShardData(index, shardId), localizations.loadScope(descriptor, getLocale())]);
    return pack;
  }

  async function loadShardData(index: ContentIndexManifest, shardId: FactionShardId) {
    const descriptor = index.shards[shardId];
    const cacheKey = `${descriptor.path}#${descriptor.sha256}`;
    const existing = shardByKey.get(cacheKey);
    if (existing) return existing;

    let pending = shardPromises.get(cacheKey);
    if (!pending) {
      pending = fetchJson<FactionShardPack>(descriptor.path)
        .then((pack) => {
          shardByKey.set(cacheKey, pack);
          cachedPathVersions.set(descriptor.path, descriptor.sha256);
          for (const detail of pack.roles) {
            detailByShardAndRole.set(`${shardId}:${detail.roleNum}`, detail);
            detailByShardAndRole.set(`*:${detail.roleNum}`, detail);
          }
          return pack;
        })
        .finally(() => {
          shardPromises.delete(cacheKey);
        });
      shardPromises.set(cacheKey, pending);
    }
    return pending;
  }

  function resolveShardForRole(
    roleNum: number,
    preferredShard?: FactionShardId,
  ): FactionShardId {
    const entry = roleByNum.get(roleNum);
    if (!entry) {
      return preferredShard ?? "nijisanji";
    }
    if (
      preferredShard &&
      (entry.shard === preferredShard ||
        entry.secondaryShards?.includes(preferredShard))
    ) {
      return preferredShard;
    }
    return entry.shard;
  }

  async function ensureRoleDetail(
    roleNum: number,
    preferredShard?: FactionShardId,
  ): Promise<RoleDetailEntry> {
    await Promise.all([loadIndex(), loadSharedBase()]);
    const targetShard = resolveShardForRole(roleNum, preferredShard);
    await ensureFactionShard(targetShard);
    const loaded =
      detailByShardAndRole.get(`${targetShard}:${roleNum}`) ??
      detailByShardAndRole.get(`*:${roleNum}`);
    if (!loaded) {
      throw new ContentLoadError(
        "INVALID_RESPONSE",
        `Role ${roleNum} missing in shard ${targetShard}`,
      );
    }
    return loaded;
  }

  function scopeToShards(
    index: ContentIndexManifest,
    scope: PackDependencyScope,
  ): FactionShardId[] {
    if (scope.kind === "all") {
      return Object.keys(index.shards) as FactionShardId[];
    }
    if (scope.kind === "shard") return [scope.shard];
    return [...new Set(scope.shards)];
  }

  async function getReadiness(
    scope: PackDependencyScope,
    allLanguages = false,
  ): Promise<CacheReadinessState> {
    const index = await loadIndex();
    const targetShards = scopeToShards(index, scope);
    const locale = getLocale();
    const required = [ { descriptor: index.sharedBase, shard: undefined as FactionShardId | undefined },
      ...targetShards.map(shard => ({ descriptor: index.shards[shard], shard })),
    ].flatMap(({ descriptor, shard }) => {
      const active = locale === "zh" ? undefined : descriptor.localized?.[locale];
      const copies = allLanguages ? Object.values(descriptor.localized ?? {}) : active ? [active] : [];
      return [descriptor, ...copies].map(asset => ({ ...asset, shard }));
    });

    const cachedPaths: string[] = [];
    const missingPaths: string[] = [];
    const missingShards = new Set<FactionShardId>();
    let bytesLoaded = 0;
    let bytesTotal = 0;

    for (const req of required) {
      bytesTotal += req.bytes;
      let isCached = cachedPathVersions.get(req.path) === req.sha256;
      if (!isCached && typeof caches !== "undefined") {
        try {
          const contentCache = await caches.open("astrav-content-v2");
          const fullUrl = `${baseUrl}/${req.path.replace(/^\/+/, "")}`;
          const matched = await contentCache.match(fullUrl);
          if (matched) {
            isCached = true;
          }
        } catch {
          // ignore Cache Storage unavailability
        }
      }
      if (isCached) {
        cachedPaths.push(req.path);
        bytesLoaded += req.bytes;
      } else {
        missingPaths.push(req.path);
        if (req.shard) missingShards.add(req.shard);
      }
    }

    return {
      ready: missingPaths.length === 0,
      contentVersion: index.contentVersion,
      requiredPaths: required.map((r) => r.path),
      cachedPaths,
      missingPaths,
      missingShards: [...missingShards],
      bytesLoaded,
      bytesTotal,
    };
  }

  async function prefetchScope(
    scope: PackDependencyScope,
  ): Promise<CacheReadinessState> {
    const index = await loadIndex();
    await loadSharedBase();
    const targetShards = scopeToShards(index, scope);
    for (const sh of targetShards) {
      await ensureFactionShard(sh);
    }
    const scopes = [index.sharedBase, ...targetShards.map(shard => index.shards[shard])];
    for (const descriptor of scopes) {
      await Promise.all((["en", "ja", "ko"] as const).map(locale => localizations.loadScope(descriptor, locale, true)));
    }
    return getReadiness(scope, true);
  }

  async function prefetchAll(): Promise<CacheReadinessState> {
    return prefetchScope({ kind: "all" });
  }

  function getCachedRoleDetail(
    roleNum: number,
    preferredShard?: FactionShardId,
  ): RoleDetailEntry | undefined {
    if (preferredShard) {
      const exact = detailByShardAndRole.get(`${preferredShard}:${roleNum}`);
      if (exact) return exact;
    }
    return detailByShardAndRole.get(`*:${roleNum}`);
  }

  function getCachedPaths(): readonly string[] {
    return [...cachedPathVersions.keys()];
  }

  return {
    localizations,
    loadIndex,
    loadSharedBase,
    ensureFactionShard,
    ensureRoleDetail,
    prefetchScope,
    prefetchAll,
    getReadiness,
    getCachedRoleDetail,
    getCachedPaths,
  };
}
