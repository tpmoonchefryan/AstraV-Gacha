import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  FIVE_MINUTES_MS,
  FIFTEEN_MINUTES_MS,
  claimMarketSlot,
  collectLevelRewards,
  type LevelRewardCounts,
  claimTimedBasePacks,
  createIndexedDbSaveDriver,
  createMemorySaveDriver,
  decodeGift29,
  drawSingleCard,
  evaluateAchievements,
  exchangeFactionPoints,
  exportCompressedSave,
  redeemShopPack,
  resolveCreditedWallet,
  resolveEligibleCandidates,
  SaveRepository,
  serializeSaveJson,
  settleDrawnCards,
  tickEconomy,
  validateBatchDrawCount,
  type DrawBatchResult,
  type FrozenCardRecord,
  type GenderFilter,
  type PackScopeKind,
  type PackTier,
  type RecentDrawKey,
  type SaveStateV2,
} from "../engine";
import {
  ContentLoadError,
  createContentLoader,
  type CacheReadinessState,
  type ContentIndexManifest,
  type ContentLoader,
  type FactionShardId,
  type FactionWalletId,
  type PackDependencyScope,
  type RoleDetailEntry,
  type RoleIndexEntry,
  type SharedBasePack,
} from "../lib";

import { useI18n } from "../i18n";
import type { CardText } from "../lib/card-localization";

export interface OpenPackRequest {
  packId: string;
  count: number;
  oshiRoleNum?: number;
}

export type OpenPackResponse =
  | {
      ok: true;
      cards: readonly FrozenCardRecord[];
      detailsByRole: ReadonlyMap<number, RoleDetailEntry>;
      result: DrawBatchResult;
      scope: PackScopeKind;
    }
  | {
      ok: false;
      errorCode:
        | "NOT_READY"
        | "PACK_NOT_FOUND"
        | "INSUFFICIENT_STOCK"
        | "EMPTY_POOL"
        | "BLOCKED_BY_STREAMER_MODE"
        | "OFFLINE_MISSING_DEPENDENCY"
        | "INVALID_COUNT";
      message: string;
      missingPaths?: readonly string[];
    };

export interface OfflineMissingState {
  missingPaths: readonly string[];
  message: string;
  retryRequest: OpenPackRequest;
}

export type GiftPreviewResult =
  | {
      ok: true;
      draft: Omit<FrozenCardRecord, "serialSeq">;
      roleIndex: RoleIndexEntry;
      detail: RoleDetailEntry;
    }
  | {
      ok: false;
      reason:
        | "DAILY_LIMIT"
        | "ALREADY_CLAIMED"
        | "INVALID_CODE"
        | "UNKNOWN_ROLE"
        | "NETWORK_ERROR";
      message?: string;
    };

export type OfflineReadinessMap = Record<"all" | FactionShardId, CacheReadinessState | null>;

interface GameContextValue {
  cardText: CardText;
  cardLanguageUnavailable: boolean;
  ready: boolean;
  loadError: string | null;
  opening: boolean;
  index: ContentIndexManifest | null;
  shared: SharedBasePack | null;
  save: SaveStateV2 | null;
  rolesByNum: ReadonlyMap<number, RoleIndexEntry>;
  detailsByRoleNum: ReadonlyMap<number, RoleDetailEntry>;
  contentLoader: ContentLoader;
  offlineError: OfflineMissingState | null;
  hasBackup: boolean;
  recentAchievements: readonly string[];
  offlineReadiness: OfflineReadinessMap;
  dismissAchievements: () => void;
  markAchievementsSeen: (count: number) => Promise<void>;
  openPack: (req: OpenPackRequest) => Promise<OpenPackResponse>;
  retryOfflineOpen: () => Promise<OpenPackResponse | null>;
  dismissOfflineError: () => void;
  toggleFavorite: (serialSeq: number) => Promise<void>;
  setGenderFilter: (gender: GenderFilter) => Promise<void>;
  setStreamerMode: (enabled: boolean) => Promise<void>;
  reloadSave: () => Promise<void>;
  ensureCardDetail: (roleNum: number) => Promise<RoleDetailEntry | null>;
  claimTimedFree: () => Promise<number>;
  claimLevelRewards: () => Promise<LevelRewardCounts>;
  claimFreeSlot: (slotId: number) => Promise<void>;
  redeemPack: (params: {
    wallet: FactionWalletId;
    tier: PackTier;
    scope: PackScopeKind;
    quantity?: number;
  }) => Promise<void>;
  exchangePoints: (params: {
    from: FactionWalletId;
    to: FactionWalletId;
    pairs: number;
  }) => Promise<void>;
  exportJson: () => string;
  exportCompressed: () => Promise<string>;
  importSave: (raw: string) => Promise<void>;
  restoreBackup: () => Promise<void>;
  previewGiftCode: (code: string) => Promise<GiftPreviewResult>;
  claimGiftCard: (
    code: string,
    draft: Omit<FrozenCardRecord, "serialSeq">,
  ) => Promise<FrozenCardRecord | null>;
  refreshOfflineReadiness: () => Promise<void>;
  downloadOfflineScope: (
    scope: PackDependencyScope,
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
}

const GameContext = createContext<GameContextValue | null>(null);

function pickRandomItem<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function GameProvider({ children }: { children: ReactNode }) {
  const { locale } = useI18n();
  const localeRef = useRef(locale);
  localeRef.current = locale;
  const loaderRef = useRef<ContentLoader | null>(null);
  if (!loaderRef.current) {
    loaderRef.current = createContentLoader({ baseUrl: "/content", getLocale: () => localeRef.current });
  }
  const contentLoader = loaderRef.current;
  const translations = contentLoader.localizations;
  const copyRevision = useSyncExternalStore(translations.subscribe, translations.snapshot);
  const cardText = useMemo<CardText>(() => {
    void copyRevision;
    return (key, source) => translations.text(locale, key, source);
  }, [locale, translations, copyRevision]);

  const repoRef = useRef<SaveRepository | null>(null);
  if (!repoRef.current) {
    const driver =
      typeof indexedDB !== "undefined"
        ? createIndexedDbSaveDriver()
        : createMemorySaveDriver();
    repoRef.current = new SaveRepository(driver);
  }
  const repo = repoRef.current;

  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const [index, setIndex] = useState<ContentIndexManifest | null>(null);
  const [shared, setShared] = useState<SharedBasePack | null>(null);
  const [save, setSave] = useState<SaveStateV2 | null>(null);
  const [detailsVersion, setDetailsVersion] = useState(0);
  const detailsMapRef = useRef(new Map<number, RoleDetailEntry>());
  const [offlineError, setOfflineError] = useState<OfflineMissingState | null>(null);
  const [hasBackup, setHasBackup] = useState(false);
  const [recentAchievements, setRecentAchievements] = useState<readonly string[]>([]);
  const [offlineReadiness, setOfflineReadiness] = useState<OfflineReadinessMap>({
    all: null,
    nijisanji: null,
    hololive: null,
    vspo: null,
    psplive: null,
    stardust: null,
  });

  const dismissAchievements = useCallback(() => {
    setRecentAchievements([]);
  }, []);

  const rolesByNum = useMemo(() => {
    const map = new Map<number, RoleIndexEntry>();
    if (index) {
      for (const r of index.roles) {
        map.set(r.roleNum, r);
      }
    }
    return map;
  }, [index]);

  const detailsByRoleNum = useMemo(() => {
    void detailsVersion;
    return detailsMapRef.current as ReadonlyMap<number, RoleDetailEntry>;
  }, [detailsVersion]);

  const persistSave = useCallback(async (change: (current: SaveStateV2) => SaveStateV2) => {
    const next = await (repoRef.current ?? repo).updateCurrent(change);
    setSave(next);
  }, [repo]);

  const markAchievementsSeen = useCallback((count: number) => persistSave(current => {
    const seenCount = Math.min(count, current.achievements.claimedIds.length);
    if ((current.achievements.seenCount ?? 0) >= seenCount) return current;
    return { ...current, achievements: { ...current.achievements, seenCount } };
  }), [persistSave]);

  const reloadSave = useCallback(async () => {
    try {
      const activeRepo = repoRef.current ?? repo;
      setSave(index ? await activeRepo.updateCurrent(current => tickEconomy(current, Date.now(), index.roles))
        : await activeRepo.loadCurrent());
    } catch (err) {
      // Fallback safely to in-memory save if browser storage fails
      const mem = createMemorySaveDriver();
      repoRef.current = new SaveRepository(mem);
      const fresh = await repoRef.current.loadCurrent(Date.now(), index?.roles);
      setSave(fresh);
      console.warn("Falling back to memory save driver:", err);
    }
  }, [index, repo]);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      try {
        const [idx, base] = await Promise.all([
          contentLoader.loadIndex(),
          contentLoader.loadSharedBase(),
        ]);
        try {
          await repo.loadCurrent(Date.now(), idx.roles);
        } catch {
          repoRef.current = new SaveRepository(createMemorySaveDriver());
          await repoRef.current.loadCurrent(Date.now(), idx.roles);
        }
        const ticked = await (repoRef.current ?? repo).updateCurrent(current => {
          const updated = tickEconomy(current, Date.now(), idx.roles);
          return updated.timedBase !== current.timedBase || updated.market !== current.market ||
            updated.daily !== current.daily || updated.achievements !== current.achievements ? updated : current;
        });
        if (!cancelled) {
          const backupExists = await (repoRef.current ?? repo).hasBackup();
          if (cancelled) return;
          setHasBackup(backupExists);
          setIndex(idx);
          setShared(base);
          setSave(ticked);
          setReady(true);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError((err as Error).message || "Failed to initialize game");
        }
      }
    }
    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [contentLoader, repo]);

  // Only touch IndexedDB at the next economy boundary, including after a background pause.
  const nextTickAt = save ? Math.min(
    save.timedBase.lastTickAtMs + FIVE_MINUTES_MS,
    save.market.lastRefreshedAtMs + FIFTEEN_MINUTES_MS,
    Date.parse(save.daily.dateKey) + 86_400_000,
  ) : 0;
  useEffect(() => {
    if (!ready || !index || !nextTickAt) return;
    const tick = () => { void persistSave(current => tickEconomy(current, Date.now(), index.roles)); };
    const timer = window.setTimeout(tick, Math.max(1, nextTickAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [index, ready, nextTickAt, persistSave]);

  const ensureCardDetail = useCallback(
    async (roleNum: number): Promise<RoleDetailEntry | null> => {
      const cached = detailsMapRef.current.get(roleNum);
      if (cached) return cached;
      const roleMeta = rolesByNum.get(roleNum);
      if (!roleMeta) return null;
      const detail = await contentLoader.ensureRoleDetail(roleNum, roleMeta.shard);
      detailsMapRef.current.set(roleNum, detail);
      setDetailsVersion((v) => v + 1);
      return detail;
    },
    [contentLoader, rolesByNum],
  );

  const openPack = useCallback(
    async (req: OpenPackRequest): Promise<OpenPackResponse> => {
      const currentRepo = repoRef.current ?? repo;
      if (!index || !shared || !save) {
        return { ok: false, errorCode: "NOT_READY", message: "Content not ready" };
      }
      const pack = save.inventory.find((p) => p.packId === req.packId);
      if (!pack) {
        return {
          ok: false,
          errorCode: "PACK_NOT_FOUND",
          message: `Pack ${req.packId} not found`,
        };
      }
      try {
        validateBatchDrawCount(pack.tier, req.count);
      } catch (err) {
        return {
          ok: false,
          errorCode: "INVALID_COUNT",
          message: (err as Error).message,
        };
      }
      if (pack.quantity < req.count) {
        return {
          ok: false,
          errorCode: "INSUFFICIENT_STOCK",
          message: `Need ${req.count}, have ${pack.quantity}`,
        };
      }

      const effectiveScope: PackScopeKind =
        req.oshiRoleNum !== undefined && (pack.isOshiPick || pack.scope.type === "oshi")
          ? { type: "oshi", roleNum: req.oshiRoleNum }
          : pack.scope;

      // Resolve candidate roles upfront using rolling recent5 window without mutating save
      const rollingRecent: RecentDrawKey[] = [...save.recent5];
      const pickedRoles: RoleIndexEntry[] = [];

      for (let i = 0; i < req.count; i++) {
        const pool = resolveEligibleCandidates(
          index.roles,
          {
            scope: effectiveScope,
            genderFilter: save.genderFilter,
            streamerMode: save.streamerMode,
          },
          rollingRecent,
        );
        if (pool.dedupPool.length === 0) {
          return {
            ok: false,
            errorCode: pool.emptyReason ?? "EMPTY_POOL",
            message: pool.emptyReason ?? "EMPTY_POOL",
          };
        }
        const chosen = pickRandomItem(pool.dedupPool);
        pickedRoles.push(chosen);
        if (effectiveScope.type !== "oshi") {
          rollingRecent.push({
            roleNum: chosen.roleNum,
            outfitIdx: 0,
            ageOrStage: 0,
          });
        }
      }

      setOpening(true);
      const txId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `tx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      try {
        await currentRepo.beginDrawTransaction(
          txId,
          pack.packId,
          req.count,
          Date.now(),
        );

        // Fetch required role details on-demand BEFORE deducting inventory or mutating cards
        const neededRoleNums = [...new Set(pickedRoles.map((r) => r.roleNum))];
        const fetchedDetails = new Map<number, RoleDetailEntry>();
        try {
          for (const rNum of neededRoleNums) {
            const roleMeta = rolesByNum.get(rNum);
            const detail = await contentLoader.ensureRoleDetail(
              rNum,
              roleMeta?.shard,
            );
            fetchedDetails.set(rNum, detail);
            detailsMapRef.current.set(rNum, detail);
          }
        } catch (err) {
          const aborted = await currentRepo.abortDrawTransaction(txId);
          setSave(aborted);
          const missingPaths =
            err instanceof ContentLoadError
              ? err.missingPaths
              : neededRoleNums.map((n) => `role:${n}`);
          const message = (err as Error).message || "Offline dependency missing";
          setOfflineError({
            missingPaths,
            message,
            retryRequest: req,
          });
          return {
            ok: false,
            errorCode: "OFFLINE_MISSING_DEPENDENCY",
            message,
            missingPaths,
          };
        }

        // Draw cards deterministically from loaded details
        const committed = await currentRepo.commitDrawTransaction({
          txId,
          packId: pack.packId,
          count: req.count,
          applySettlement: (base) => {
            const drawnCards: FrozenCardRecord[] = pickedRoles.map((role, idx) => {
              const detail = fetchedDetails.get(role.roleNum)!;
              const card = drawSingleCard({
                detail,
                shared,
                packTier: pack.tier,
                level: base.level,
                serialSeq: base.nextSerialSeq + idx,
              });
              const creditedWallet = resolveCreditedWallet(role, effectiveScope);
              return { ...card, creditedWallet };
            });

            const advancedBase: SaveStateV2 = {
              ...base,
              nextSerialSeq: base.nextSerialSeq + drawnCards.length,
            };
            const settled = settleDrawnCards(
              advancedBase,
              drawnCards,
              effectiveScope,
              rolesByNum,
            );
            const walletCredits: Partial<Record<FactionWalletId, number>> = {};
            for (const key of Object.keys(settled.state.wallets) as FactionWalletId[]) {
              const delta = settled.state.wallets[key] - base.wallets[key];
              if (delta > 0) walletCredits[key] = delta;
            }
            const settledCards = settled.state.cards.slice(-drawnCards.length);
            return {
              nextState: settled.state,
              result: {
                cards: settledCards,
                xpGained: settled.xpGained,
                levelsGained: Math.max(0, settled.state.level - base.level),
                newAchievements: settled.newlyClaimedAchievements,
                walletCredits,
              },
            };
          },
        });

        setOfflineError(null);
        setSave(committed.state);
        if (committed.result.newAchievements.length > 0) {
          setRecentAchievements((prev) => [
            ...new Set([...prev, ...committed.result.newAchievements]),
          ]);
        }
        return {
          ok: true,
          cards: committed.result.cards,
          detailsByRole: fetchedDetails,
          result: committed.result,
          scope: effectiveScope,
        };
      } finally {
        setOpening(false);
      }
    },
    [contentLoader, index, repo, rolesByNum, save, shared],
  );

  const retryOfflineOpen = useCallback(async () => {
    if (!offlineError) return null;
    const req = offlineError.retryRequest;
    setOfflineError(null);
    return openPack(req);
  }, [offlineError, openPack]);

  const dismissOfflineError = useCallback(() => {
    setOfflineError(null);
  }, []);

  const toggleFavorite = useCallback((serialSeq: number) => persistSave(current => ({
    ...current,
    updatedAtMs: Date.now(),
    cards: current.cards.map(c => c.serialSeq === serialSeq ? { ...c, favorite: !c.favorite } : c),
  })), [persistSave]);

  const setGenderFilter = useCallback((gender: GenderFilter) => persistSave(current =>
    current.genderFilter === gender ? current : { ...current, updatedAtMs: Date.now(), genderFilter: gender }
  ), [persistSave]);

  const setStreamerMode = useCallback((enabled: boolean) => persistSave(current =>
    current.streamerMode === enabled ? current : { ...current, updatedAtMs: Date.now(), streamerMode: enabled }
  ), [persistSave]);

  const claimTimedFree = useCallback(async () => {
    let claimed = 0;
    await persistSave(current => {
      claimed = current.timedBase.pendingBasePacks;
      return claimed ? claimTimedBasePacks(current) : current;
    });
    return claimed;
  }, [persistSave]);

  const claimLevelRewards = useCallback(async () => {
    let received: LevelRewardCounts = {};
    await persistSave(current => {
      received = current.pendingLevelRewards ?? {};
      return collectLevelRewards(current);
    });
    return received;
  }, [persistSave]);

  const claimFreeSlot = useCallback((slotId: number) =>
    persistSave(current => claimMarketSlot(current, slotId)), [persistSave]);

  const redeemPack = useCallback<GameContextValue["redeemPack"]>(async ({ wallet, tier, scope, quantity = 1 }) => {
    try {
      await persistSave(current => redeemShopPack(current, wallet, tier, scope, quantity));
    } catch (error) {
      // A purchase in another tab may have spent the balance displayed by this shop.
      setSave(await (repoRef.current ?? repo).loadCurrent());
      throw error;
    }
  }, [persistSave, repo]);

  const exchangePoints = useCallback<GameContextValue["exchangePoints"]>(({ from, to, pairs }) =>
    persistSave(current => exchangeFactionPoints(current, from, to, pairs)), [persistSave]);

  const exportJson = useCallback(() => {
    if (!save) return "";
    return serializeSaveJson(save);
  }, [save]);

  const exportCompressed = useCallback(async () => {
    if (!save) return "";
    return exportCompressedSave(save);
  }, [save]);

  const importSave = useCallback(
    async (raw: string) => {
      const activeRepo = repoRef.current ?? repo;
      const imported = await activeRepo.importAndBackup(raw);
      const ticked = index
        ? tickEconomy(imported, Date.now(), index.roles)
        : imported;
      if (ticked !== imported) {
        await activeRepo.saveCurrent(ticked);
      }
      setSave(ticked);
      setHasBackup(await activeRepo.hasBackup());
    },
    [index, repo],
  );

  const restoreBackup = useCallback(async () => {
    const activeRepo = repoRef.current ?? repo;
    const restored = await activeRepo.restoreBackup();
    setSave(restored);
    setHasBackup(await activeRepo.hasBackup());
  }, [repo]);

  const previewGiftCode = useCallback(
    async (code: string): Promise<GiftPreviewResult> => {
      if (!save || !shared) {
        return { ok: false, reason: "NETWORK_ERROR", message: "Not ready" };
      }
      const trimmed = code.trim();
      const todayKey = new Date().toISOString().slice(0, 10);
      const todayCount =
        save.giftClaimsToday.dateKey === todayKey ? save.giftClaimsToday.count : 0;
      const claimedList =
        save.giftClaimsToday.dateKey === todayKey
          ? save.giftClaimsToday.claimedCodes
          : [];
      if (todayCount >= 5) {
        return { ok: false, reason: "DAILY_LIMIT" };
      }
      if (claimedList.includes(trimmed)) {
        return { ok: false, reason: "ALREADY_CLAIMED" };
      }

      let draft: Omit<FrozenCardRecord, "serialSeq">;
      try {
        draft = decodeGift29(trimmed, shared.statTriggerTalents);
      } catch (err) {
        return {
          ok: false,
          reason: "INVALID_CODE",
          message: (err as Error).message,
        };
      }

      const roleIndex = rolesByNum.get(draft.roleNum);
      if (!roleIndex) {
        return { ok: false, reason: "UNKNOWN_ROLE" };
      }
      try {
        const detail = await ensureCardDetail(draft.roleNum);
        if (!detail) return { ok: false, reason: "UNKNOWN_ROLE" };
        return { ok: true, draft, roleIndex, detail };
      } catch (err) {
        return {
          ok: false,
          reason: "NETWORK_ERROR",
          message: (err as Error).message,
        };
      }
    },
    [ensureCardDetail, rolesByNum, save, shared],
  );

  const claimGiftCard = useCallback(
    async (
      code: string,
      draft: Omit<FrozenCardRecord, "serialSeq">,
    ): Promise<FrozenCardRecord | null> => {
      const trimmed = code.trim();
      const todayKey = new Date().toISOString().slice(0, 10);
      const roleWalletMap = new Map<number, FactionWalletId>();
      for (const [key, role] of rolesByNum) roleWalletMap.set(key, role.primaryWallet);
      const creditedWallet = roleWalletMap.get(draft.roleNum);
      let newCard: FrozenCardRecord | null = null;
      let newAchievements: readonly string[] = [];
      await persistSave(current => {
        const claims = current.giftClaimsToday.dateKey === todayKey
          ? current.giftClaimsToday : { dateKey: todayKey, count: 0, claimedCodes: [] };
        if (claims.count >= 5 || claims.claimedCodes.includes(trimmed)) return current;
        newCard = { ...draft, serialSeq: current.nextSerialSeq, ...(creditedWallet ? { creditedWallet } : {}) };
        const after = evaluateAchievements({
          ...current,
          updatedAtMs: Date.now(),
          nextSerialSeq: current.nextSerialSeq + 1,
          cards: [...current.cards, newCard],
          giftClaimsToday: { dateKey: todayKey, count: claims.count + 1, claimedCodes: [...claims.claimedCodes, trimmed] },
        }, roleWalletMap);
        newAchievements = after.newlyClaimed;
        return after.state;
      });
      if (newAchievements.length) setRecentAchievements(prev => [...new Set([...prev, ...newAchievements])]);
      return newCard;
    },
    [persistSave, rolesByNum],
  );

  const refreshOfflineReadiness = useCallback(async () => {
    const [rAll, rNiji, rHolo, rVspo, rPsp, rStar] = await Promise.all([
      contentLoader.getReadiness({ kind: "all" }, true),
      contentLoader.getReadiness({ kind: "shard", shard: "nijisanji" }, true),
      contentLoader.getReadiness({ kind: "shard", shard: "hololive" }, true),
      contentLoader.getReadiness({ kind: "shard", shard: "vspo" }, true),
      contentLoader.getReadiness({ kind: "shard", shard: "psplive" }, true),
      contentLoader.getReadiness({ kind: "shard", shard: "stardust" }, true),
    ]);
    setOfflineReadiness({
      all: rAll,
      nijisanji: rNiji,
      hololive: rHolo,
      vspo: rVspo,
      psplive: rPsp,
      stardust: rStar,
    });
  }, [contentLoader]);

  const downloadOfflineScope = useCallback(
    async (
      scope: PackDependencyScope,
    ): Promise<{ ok: true } | { ok: false; message: string }> => {
      try {
        if (scope.kind === "all") {
          await contentLoader.prefetchAll();
        } else {
          await contentLoader.prefetchScope(scope);
        }
        await refreshOfflineReadiness();
        return { ok: true };
      } catch (err) {
        await refreshOfflineReadiness().catch(() => undefined);
        return {
          ok: false,
          message: (err as Error).message || "Download failed",
        };
      }
    },
    [contentLoader, refreshOfflineReadiness],
  );

  useEffect(() => {
    if (!ready) return;
    const refresh = () => {
      void translations.refresh(locale).catch(() => {
        // The current copy stays readable. A reconnect retries the selected language.
      });
    };
    refresh();
    window.addEventListener("online", refresh);
    return () => window.removeEventListener("online", refresh);
  }, [locale, ready, translations]);

  const value: GameContextValue = {
    cardText,
    cardLanguageUnavailable: translations.unavailable(locale),
    ready,
    loadError,
    opening,
    index,
    shared,
    save,
    rolesByNum,
    detailsByRoleNum,
    contentLoader,
    offlineError,
    hasBackup,
    recentAchievements,
    offlineReadiness,
    dismissAchievements,
    markAchievementsSeen,
    openPack,
    retryOfflineOpen,
    dismissOfflineError,
    toggleFavorite,
    setGenderFilter,
    setStreamerMode,
    reloadSave,
    ensureCardDetail,
    claimTimedFree,
    claimLevelRewards,
    claimFreeSlot,
    redeemPack,
    exchangePoints,
    exportJson,
    exportCompressed,
    importSave,
    restoreBackup,
    previewGiftCode,
    claimGiftCard,
    refreshOfflineReadiness,
    downloadOfflineScope,
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error("useGame must be used inside <GameProvider>");
  }
  return ctx;
}
