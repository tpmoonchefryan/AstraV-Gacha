import { GuidedCardDeck } from "../components/GuidedCardDeck";
import { SupplyCountdown } from "../components/SupplyCountdown";
import { omitEmptyCutInCaption, visualOnlyCutIn } from "../components/reveal-effects";
import { PackThumbnail, TearablePack } from "../components/PackArtwork";
import { useGyroPreference } from "../shell/GyroContext";
import { useSound } from "../shell/SoundContext";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
  CollectibleStage,
  Dialog,
  IconButton,
  InlineAlert,
  RarityBadge,
  Text,
  Toast,
  type CollectibleRarity,
  type CollectibleStageHandle,
} from "@tcrn/ui-react/approved";
import type { FrozenCardRecord, PackTier, Rarity } from "../engine";
import {
  formatPackDisplay,
  resolveCharacterName,
  useI18n,
  type AppPageId,
} from "../i18n";
import { resolvePackVisual } from "../lib";
import type { FactionWalletId, RoleDetailEntry } from "../lib/content-types";
import { CardDetailDialog } from "../components/CardDetailDialog";
import { OshiPickDialog } from "../components/OshiPickDialog";
import { ShareCardDialog } from "../components/ShareCardDialog";
import {
  buildCardDeckItem,
  toCollectibleRarity,
  VtuberCard,
} from "../components/VtuberCard";
import { getActiveRoleChannelUrl } from "../lib/role-channels";
import { useGame } from "../state/GameContext";

const RARITY_RANK: Record<Rarity, number> = {
  N: 0,
  R: 1,
  SR: 2,
  SSR: 3,
  UR: 4,
};

const MIN_CARD_TURN_MS = 900;

function paceCardTurn(event: TransitionEvent) {
  const face = event.target;
  if (event.propertyName !== "transform" || !(face instanceof Element) ||
      !face.matches(".tcrn-tactile-card__inner") ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Stretch only the card's existing flip. Tilt, particles and the longer UR turn keep their timing.
  const turn = face.getAnimations().find(animation =>
    "transitionProperty" in animation && animation.transitionProperty === "transform");
  const effect = turn?.effect;
  const duration = Number(effect?.getTiming().duration);
  if (effect && duration > 0 && duration < MIN_CARD_TURN_MS) {
    effect.updateTiming({ duration: MIN_CARD_TURN_MS });
  }
}

function observeCardTurns(container: HTMLDivElement | null) {
  if (!container) return;
  container.addEventListener("transitionrun", paceCardTurn);
  return () => container.removeEventListener("transitionrun", paceCardTurn);
}

const TIER_TO_PREVIEW_RARITY: Record<PackTier, CollectibleRarity> = {
  base: "n",
  advanced: "r",
  rare: "sr",
  featured: "ssr",
  special: "ur",
};

interface CardDiscoveryFlags {
  isNewRole: boolean;
  isNewOutfit: boolean;
  hasPerfectStat: boolean;
  isNewRecord: boolean;
}

interface RevealFeedbackSummary {
  discoveriesBySeq: ReadonlyMap<number, CardDiscoveryFlags>;
  newRolesCount: number;
  newOutfitsCount: number;
  xpGained: number;
  levelsGained: number;
  newLevel: number;
  walletCredits: Partial<Record<FactionWalletId, number>>;
}

interface OverlaySessionState {
  phase: "single" | "batch";
  packId: string;
  count: number;
  isOshi: boolean;
  oshiRoleNum: number | null;
  serialSeqs: readonly number[];
  detailsByRole: ReadonlyMap<number, RoleDetailEntry>;
  feedback: RevealFeedbackSummary;
}

function BatchSummaryCue({ onEnter, onVisible }: { onEnter: () => void; onVisible: (visible: boolean) => void }) {
  useLayoutEffect(() => {
    onVisible(true);
    return () => onVisible(false);
  }, [onVisible]);
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current) return;
    fired.current = true;
    onEnter();
  }, [onEnter]);
  return null;
}

export interface DrawPageProps {
  onNavigate?: (page: AppPageId) => void;
  onRevealChange: (revealing: boolean) => void;
}

export function DrawPage({ onNavigate, onRevealChange }: DrawPageProps) {
  const { locale, dict } = useI18n();
  const {
    cardText,
    ready,
    loadError,
    opening,
    index,
    shared,
    save,
    rolesByNum,
    detailsByRoleNum,
    offlineError,
    openPack,
    dismissOfflineError,
    toggleFavorite,
    setGenderFilter,
    claimTimedFree,
  } = useGame();

  const [summaryVisible, setSummaryVisible] = useState(false);
  const stageRef = useRef<CollectibleStageHandle | null>(null);
  const packRef = useRef<{ triggerAutoTear: () => void } | null>(null);
  const intent = useRef<{ packId: string; count: number; role: number | null } | null>(null);
  const settling = useRef(false);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const [tearing, setTearing] = useState(false);

  const { controller: gyroController } = useGyroPreference();
  const { enabled: soundEnabled, toggle: toggleSound, sfx } = useSound();
  const [supplyToast, setSupplyToast] = useState<string | null>(null);
  const cueTimersRef = useRef<number[]>([]);

  const clearCueTimers = useCallback(() => {
    for (const id of cueTimersRef.current) window.clearTimeout(id);
    cueTimersRef.current = [];
  }, []);

  useEffect(() => clearCueTimers, [clearCueTimers]);

  useEffect(() => {
    if (!supplyToast) return;
    const t = window.setTimeout(() => setSupplyToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [supplyToast]);

  const inStockPacks = useMemo(
    () => (save?.inventory ?? []).filter((entry) => entry.quantity > 0),
    [save?.inventory],
  );

  const [selectedPackId, setSelectedPackId] = useState<string>("");
  const [selectedOshiRoleNum, setSelectedOshiRoleNum] = useState<number | null>(
    null,
  );
  const [packSessionKey, setPackSessionKey] = useState<number>(0);
  const [overlay, setOverlay] = useState<OverlaySessionState | null>(null);
  const [enteringStage, setEnteringStage] = useState(false);
  const [singleFlipped, setSingleFlipped] = useState<boolean>(true);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const [oshiModalOpen, setOshiModalOpen] = useState<boolean>(false);
  const [pendingOshiCount, setPendingOshiCount] = useState<number>(1);
  const [detailSeq, setDetailSeq] = useState<number | null>(null);
  const [shareSeq, setShareSeq] = useState<number | null>(null);
  const [batchActiveIndex, setBatchActiveIndex] = useState<number>(0);
  const [batchRevealedSeqs, setBatchRevealedSeqs] = useState<ReadonlySet<number>>(() => new Set());
  const firstOverlaySeq = overlay?.serialSeqs[0] ?? null;

  useEffect(() => {
    setBatchActiveIndex(0);
    setBatchRevealedSeqs(new Set());
  }, [firstOverlaySeq]);
  const selectedPack = useMemo(() => {
    if (inStockPacks.length === 0) return null;
    return (
      inStockPacks.find((p) => p.packId === selectedPackId) ?? inStockPacks[0]
    );
  }, [inStockPacks, selectedPackId]);

  useEffect(() => {
    if (!selectedPack) {
      if (selectedPackId !== "") setSelectedPackId("");
      return;
    }
    if (selectedPack.packId !== selectedPackId) {
      setSelectedPackId(selectedPack.packId);
    }
    if (selectedPack.scope.type === "oshi") {
      setSelectedOshiRoleNum(selectedPack.scope.roleNum);
    } else if (!selectedPack.isOshiPick) {
      setSelectedOshiRoleNum(null);
    }
  }, [selectedPack, selectedPackId]);

  const isOshiPack = Boolean(
    selectedPack &&
      (selectedPack.isOshiPick || selectedPack.scope.type === "oshi"),
  );

  const activeOshiRoleNum = useMemo(() => {
    if (!selectedPack) return null;
    if (selectedPack.scope.type === "oshi") return selectedPack.scope.roleNum;
    if (selectedPack.isOshiPick) return selectedOshiRoleNum;
    return null;
  }, [selectedOshiRoleNum, selectedPack]);

  const activeOshiName = useMemo(() => {
    if (activeOshiRoleNum === null) return undefined;
    const role = rolesByNum.get(activeOshiRoleNum);
    return role ? resolveCharacterName(role.names, locale) : undefined;
  }, [activeOshiRoleNum, locale, rolesByNum]);

  const executeOpen = useCallback(
    async (
      packIdToOpen: string,
      countToOpen: number,
      oshiOverride?: number | null,
    ) => {
      if (settling.current) return;
      settling.current = true;
      setFeedbackError(null);
      clearCueTimers();

      // Snapshot pre-draw ownership so we can surface NEW role / NEW outfit / NEW BEST badges immediately.
      const ownedRoles = new Set<number>();
      const ownedOutfits = new Set<string>();
      const bestScoreByRole = new Map<number, number>();
      for (const existing of save?.cards ?? []) {
        ownedRoles.add(existing.roleNum);
        ownedOutfits.add(`${existing.roleNum}:${existing.outfitIdx}`);
        const prevBest = bestScoreByRole.get(existing.roleNum) ?? -1;
        if (existing.overall > prevBest) bestScoreByRole.set(existing.roleNum, existing.overall);
      }
      const prevLevel = save?.level ?? 1;

      try {
        const res = await openPack({ packId: packIdToOpen, count: countToOpen, oshiRoleNum: oshiOverride ?? undefined });
        if (!res.ok) {
          setPackSessionKey((k) => k + 1);
          if (res.errorCode === "OFFLINE_MISSING_DEPENDENCY") {
            return;
          }
          setOverlay(null);
          onRevealChange(false);
          if (res.errorCode === "BLOCKED_BY_STREAMER_MODE") {
            setFeedbackError(dict.drawStudio.blockedStreamerError);
          } else if (res.errorCode === "EMPTY_POOL") {
            setFeedbackError(dict.drawStudio.emptyPoolError);
          } else {
            setFeedbackError(res.message);
          }
          return;
        }

        const discoveriesBySeq = new Map<number, CardDiscoveryFlags>();
        let newRolesCount = 0;
        let newOutfitsCount = 0;
        for (const card of res.cards) {
          const isNewRole = !ownedRoles.has(card.roleNum);
          const outfitKey = `${card.roleNum}:${card.outfitIdx}`;
          const isNewOutfit = !isNewRole && card.outfitIdx > 0 && !ownedOutfits.has(outfitKey);
          const hasPerfectStat = card.stats.some((v) => v === 100);
          const prevBest = bestScoreByRole.get(card.roleNum);
          const isNewRecord = !isNewRole && prevBest !== undefined && card.overall > prevBest;
          discoveriesBySeq.set(card.serialSeq, {
            isNewRole,
            isNewOutfit,
            hasPerfectStat,
            isNewRecord,
          });
          if (isNewRole) {
            newRolesCount += 1;
            ownedRoles.add(card.roleNum);
          }
          if (isNewOutfit) newOutfitsCount += 1;
          ownedOutfits.add(outfitKey);
          if (prevBest === undefined || card.overall > prevBest) {
            bestScoreByRole.set(card.roleNum, card.overall);
          }
        }

        setSingleFlipped(true);
        setEnteringStage(stageRef.current === null &&
          !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
        onRevealChange(true);
        setOverlay({
          phase: res.cards.length > 1 ? "batch" : "single",
          packId: packIdToOpen,
          count: res.cards.length,
          isOshi: res.scope.type === "oshi",
          oshiRoleNum: res.scope.type === "oshi" ? res.scope.roleNum : null,
          serialSeqs: res.cards.map((c) => c.serialSeq),
          detailsByRole: res.detailsByRole,
          feedback: {
            discoveriesBySeq,
            newRolesCount,
            newOutfitsCount,
            xpGained: res.result.xpGained,
            levelsGained: res.result.levelsGained,
            newLevel: prevLevel + res.result.levelsGained,
            walletCredits: res.result.walletCredits,
          },
        });
      } catch (error) {
        setOverlay(null);
        onRevealChange(false);
        setPackSessionKey(k => k + 1);
        setFeedbackError(error instanceof Error ? error.message : String(error));
      } finally {
        settling.current = false;
        intent.current = null;
        setTearing(false);
      }
    },
    [
      clearCueTimers,
      dict.drawStudio.blockedStreamerError,
      dict.drawStudio.emptyPoolError,
      openPack,
      onRevealChange,
      save?.cards,
      save?.level,
    ],
  );

  const closeOverlay = useCallback(() => {
    clearCueTimers();
    stageRef.current?.clearEffects();
    onRevealChange(false);
    setEnteringStage(false);
    setOverlay(null);
    setSingleFlipped(true);
    setPackSessionKey((k) => k + 1);
  }, [clearCueTimers, onRevealChange]);

  const launchPrepToTear = useCallback(
    (count: number, oshiOverride?: number | null) => {
      if (!selectedPack || opening) return;
      const targetOshi =
        oshiOverride !== undefined ? oshiOverride : activeOshiRoleNum;
      if (isOshiPack && targetOshi === null) {
        setPendingOshiCount(count);
        setOshiModalOpen(true);
        return;
      }
      if (intent.current || settling.current || !packRef.current) return;
      intent.current = { packId: selectedPack.packId, count, role: targetOshi };
      setTearing(true);
      packRef.current.triggerAutoTear();
    },
    [activeOshiRoleNum, isOshiPack, opening, selectedPack],
  );

  const handleTearComplete = () => {
    if (!selectedPack || settling.current || opening) return;
    const request = intent.current ?? { packId: selectedPack.packId, count: 1, role: activeOshiRoleNum };
    if (isOshiPack && request.role === null) {
      setPendingOshiCount(request.count);
      setOshiModalOpen(true);
      setPackSessionKey(key => key + 1);
      return;
    }
    sfx.playTearSnap(TIER_TO_PREVIEW_RARITY[selectedPack.tier]);
    intent.current = request;
    setTearing(true);
    void executeOpen(request.packId, request.count, request.role);
  };

  const handleOpenAnother = () => {
    if (!overlay || !save) return;
    const samePack = save.inventory.find((p) => p.packId === overlay.packId && p.quantity > 0);
    if (!samePack) return closeOverlay();
    sfx.playTearSnap(TIER_TO_PREVIEW_RARITY[samePack.tier]);
    const nextCount = samePack.tier === "base" ? 1 : Math.min(overlay.count, samePack.quantity);
    void executeOpen(samePack.packId, nextCount, overlay.oshiRoleNum);
  };

  const handleRepeatOshi = () => {
    if (!overlay || !save) return;
    const samePack = save.inventory.find(p => p.packId === overlay.packId && p.quantity > 0);
    if (!samePack) return closeOverlay();
    sfx.playTearSnap(TIER_TO_PREVIEW_RARITY[samePack.tier]);
    void executeOpen(samePack.packId, Math.min(overlay.count, samePack.quantity), overlay.oshiRoleNum);
  };

  const handleRepickOshi = useCallback(() => {
    if (!overlay) return;
    setPendingOshiCount(overlay.count);
    closeOverlay();
    setOshiModalOpen(true);
  }, [closeOverlay, overlay]);

  const revealedCards = useMemo(() => {
    if (!overlay || !save || overlay.serialSeqs.length === 0) return [];
    const bySeq = new Map<number, FrozenCardRecord>();
    for (const c of save.cards) bySeq.set(c.serialSeq, c);
    return overlay.serialSeqs
      .map((seq) => bySeq.get(seq))
      .filter((c): c is FrozenCardRecord => Boolean(c));
  }, [overlay, save]);

  const topTier = revealedCards.reduce<Rarity | undefined>((top, card) =>
    !top || RARITY_RANK[card.tier] > RARITY_RANK[top] ? card.tier : top, undefined);
  const revealedSession = useRef<OverlaySessionState | null>(null);
  const beginReveal = useCallback(() => {
    if (!overlay || !topTier || revealedSession.current === overlay) return;
    revealedSession.current = overlay;
    if (overlay.phase === "single") {
      setSingleFlipped(false);
      // Audio runs regardless of reduced-motion preference and syncs with DS cut-in keyframes.
      sfx.playReveal(topTier);
      const seq = overlay.serialSeqs[0];
      const flags = seq !== undefined ? overlay.feedback.discoveriesBySeq.get(seq) : undefined;
      const hasDiscovery = Boolean(flags && (flags.isNewRole || flags.isNewOutfit || flags.hasPerfectStat));
      const baseDelay = topTier === "UR" ? 1380 : topTier === "SSR" ? 960 : topTier === "SR" ? 680 : 340;
      if (hasDiscovery) {
        cueTimersRef.current.push(window.setTimeout(() => sfx.playNewDiscovery(), baseDelay));
      }
      if (overlay.feedback.levelsGained > 0) {
        cueTimersRef.current.push(window.setTimeout(() => sfx.playLevelUp(), baseDelay + (hasDiscovery ? 260 : 80)));
      }
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rarity = toCollectibleRarity(topTier);
    stageRef.current?.triggerTearSlash(rarity);
    if (RARITY_RANK[topTier] >= RARITY_RANK.SR) {
      stageRef.current?.fireParticles(rarity, 0.36, "burst");
      if (overlay.phase === "single") {
        stageRef.current?.triggerBurst(rarity);
        stageRef.current?.playCutIn(rarity, visualOnlyCutIn);
      }
    } else if (topTier === "R" && overlay.phase === "single") {
      stageRef.current?.fireParticles("r", 0.44, "burst");
    }
  }, [overlay, sfx, topTier]);

  useLayoutEffect(() => {
    if (!overlay || !topTier) return;
    if (overlay.phase === "batch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      beginReveal();
      return;
    }
    // Paint the new card back once; the flip runs during the stage fade.
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(beginReveal); });
    return () => cancelAnimationFrame(frame);
  }, [beginReveal, overlay, topTier]);

  function handleSingleFlip(backVisible: boolean) {
    beginReveal();
    setSingleFlipped(backVisible);
  }

  const findCardAndMeta = useCallback(
    (seq: number | null) => {
      if (seq === null || !save || !shared) {
        return { card: null, roleIndex: null, detail: null };
      }
      const card = save.cards.find((c) => c.serialSeq === seq) ?? null;
      if (!card) return { card: null, roleIndex: null, detail: null };
      const roleIndex = rolesByNum.get(card.roleNum) ?? null;
      const detail =
        overlay?.detailsByRole.get(card.roleNum) ??
        detailsByRoleNum.get(card.roleNum) ??
        null;
      return { card, roleIndex, detail };
    },
    [detailsByRoleNum, overlay?.detailsByRole, rolesByNum, save, shared],
  );

  const handleToggleFavorite = useCallback(
    (seq: number) => {
      const current = save?.cards.find((c) => c.serialSeq === seq);
      sfx.playFavorite(!current?.favorite);
      void toggleFavorite(seq);
    },
    [save?.cards, sfx, toggleFavorite],
  );

  const handleBatchSummaryEnter = useCallback(() => {
    if (!overlay || !topTier) return;
    sfx.playBatchSummary(topTier);
    if (overlay.feedback.levelsGained > 0) {
      cueTimersRef.current.push(window.setTimeout(() => sfx.playLevelUp(), 420));
    }
  }, [overlay, sfx, topTier]);

  const deckItems = useMemo(() => {
    if (!shared || revealedCards.length <= 1) return [];
    return revealedCards
      .map((card) => {
        const roleIndex = rolesByNum.get(card.roleNum);
        const detail =
          overlay?.detailsByRole.get(card.roleNum) ??
          detailsByRoleNum.get(card.roleNum);
        if (!roleIndex || !detail) return null;
        return buildCardDeckItem({
          card,
          roleIndex,
          detail,
          shared,
          locale,
          dict,
          cardText,
          onToggleFavorite: handleToggleFavorite,
        });
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [
    cardText,
    detailsByRoleNum,
    dict,
    handleToggleFavorite,
    locale,
    overlay?.detailsByRole,
    revealedCards,
    rolesByNum,
    shared,
  ]);

  const handleRetryOffline = () => {
    const request = offlineError?.retryRequest;
    if (!request) return;
    dismissOfflineError();
    void executeOpen(request.packId, request.count, request.oshiRoleNum);
  };

  if (loadError) {
    return <InlineAlert tone="danger">{loadError}</InlineAlert>;
  }

  if (!ready || !save || !index || !shared) {
    return (
      <section className="av-prep-stage">
        <Text size="reading">{dict.pages.draw.subtitle}</Text>
      </section>
    );
  }

  const totalStock = inStockPacks.reduce((sum, p) => sum + p.quantity, 0);
  const selectedVisual = selectedPack
    ? resolvePackVisual(
        selectedPack.tier,
        isOshiPack && activeOshiRoleNum !== null
          ? { type: "oshi", roleNum: activeOshiRoleNum }
          : selectedPack.scope,
        {
          isOshiPick: isOshiPack,
          walletHint:
            selectedPack.scope.type === "faction" ||
            selectedPack.scope.type === "branch"
              ? selectedPack.scope.wallet
              : activeOshiRoleNum !== null
                ? rolesByNum.get(activeOshiRoleNum)?.primaryWallet
                : undefined,
        },
      )
    : null;

  const selectedPackDisplay = selectedPack
    ? formatPackDisplay(
        selectedPack.tier,
        isOshiPack && activeOshiRoleNum !== null
          ? { type: "oshi", roleNum: activeOshiRoleNum }
          : selectedPack.scope,
        locale,
        1,
        activeOshiName,
      )
    : null;

  const multiCount =
    selectedPack && selectedPack.tier !== "base"
      ? Math.min(10, selectedPack.quantity)
      : 1;

  // Overlay active pack metadata
  const overlayPack = overlay
    ? save.inventory.find((p) => p.packId === overlay.packId) ?? selectedPack
    : null;
  const overlayOshiRole =
    overlay?.oshiRoleNum !== null && overlay?.oshiRoleNum !== undefined
      ? rolesByNum.get(overlay.oshiRoleNum)
      : undefined;
  const overlayOshiName = overlayOshiRole
    ? resolveCharacterName(overlayOshiRole.names, locale)
    : activeOshiName;
  const overlayPackDisplay = overlayPack
    ? formatPackDisplay(
        overlayPack.tier,
        overlay?.isOshi && overlay.oshiRoleNum !== null
          ? { type: "oshi", roleNum: overlay.oshiRoleNum }
          : overlayPack.scope,
        locale,
        overlay?.count ?? 1,
        overlayOshiName,
      )
    : null;
  const singleCard = revealedCards.length === 1 ? revealedCards[0] : null;
  const singleMeta = singleCard ? findCardAndMeta(singleCard.serialSeq) : null;
  const singleChannelUrl =
    singleMeta?.roleIndex && singleMeta.detail
      ? getActiveRoleChannelUrl(singleMeta.roleIndex.id, singleMeta.detail.dna.status)
      : null;
  const detailMeta = findCardAndMeta(detailSeq);
  const shareMeta = findCardAndMeta(shareSeq);

  const batchTopCard =
    overlay?.phase === "batch" && !summaryVisible
      ? (revealedCards[batchActiveIndex] ?? null)
      : null;
  const batchTopMeta =
    batchTopCard && batchRevealedSeqs.has(batchTopCard.serialSeq)
      ? findCardAndMeta(batchTopCard.serialSeq)
      : null;
  const batchTopChannelUrl =
    batchTopMeta?.roleIndex && batchTopMeta.detail
      ? getActiveRoleChannelUrl(batchTopMeta.roleIndex.id, batchTopMeta.detail.dna.status)
      : null;

  const packRemainingStock = overlay
    ? (save.inventory.find((p) => p.packId === overlay.packId)?.quantity ?? 0)
    : (selectedPack?.quantity ?? 0);

  const singleOshiRole = singleMeta?.roleIndex;
  const singleOshiName = singleOshiRole
    ? resolveCharacterName(singleOshiRole.names, locale)
    : overlayOshiName ?? "";

  const ambientRarity: CollectibleRarity | undefined = (() => {
    if (topTier) return toCollectibleRarity(topTier);
    return overlayPack
      ? TIER_TO_PREVIEW_RARITY[overlayPack.tier]
      : selectedPack
        ? TIER_TO_PREVIEW_RARITY[selectedPack.tier]
        : undefined;
  })();

  return (
    <>
      {feedbackError && (
        <Toast
          tone="warning"
          dismissLabel={dict.drawStudio.closeDialog}
          onDismiss={() => setFeedbackError(null)}
        >
          {feedbackError}
        </Toast>
      )}
      {supplyToast && (
        <div className="av-floating-toast">
          <Toast
            tone="positive"
            dismissLabel={dict.drawStudio.closeDialog}
            onDismiss={() => setSupplyToast(null)}
          >
            {supplyToast}
          </Toast>
        </div>
      )}

      {(!overlay || enteringStage) && <section className="av-prep-stage" data-testid="draw-prep-stage" inert={Boolean(overlay)}>
        {/* Top Filter & Free Supply Bar */}
        <div className="av-prep-top">
          <div className="av-prep-top__gender">
            <span className="av-prep-top__label">
              {dict.drawStudio.genderLabel}
            </span>
            <div
              className="av-gender-seg"
              role="radiogroup"
              aria-label={dict.drawStudio.genderLabel}
              data-testid="gender-filter-chips"
            >
              {(["all", "f", "m"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  role="radio"
                  aria-checked={save.genderFilter === g}
                  className={`av-gender-seg__btn ${save.genderFilter === g ? "is-on" : ""}`}
                  onClick={() => {
                    sfx.playUiTap();
                    void setGenderFilter(g);
                  }}
                >
                  {g === "all"
                    ? dict.drawStudio.genderAll
                    : g === "f"
                      ? dict.drawStudio.genderFemale
                      : dict.drawStudio.genderMale}
                </button>
              ))}
            </div>
          </div>

          {save.timedBase.pendingBasePacks > 0 ? (
            <button
              type="button"
              className="av-stage-pill av-stage-pill--ready av-mono"
              onClick={async () => {
                const n = await claimTimedFree();
                if (n > 0) {
                  sfx.playPackAcquire("base", n);
                  setSupplyToast(`${dict.shop.claimedToast} (+${n})`);
                }
              }}
            >
              {dict.shop.timedClaimBtn} (+{save.timedBase.pendingBasePacks})
            </button>
          ) : (
            <span className="av-stage-pill av-mono">
              <SupplyCountdown until={save.timedBase.lastTickAtMs + 300_000} template={dict.drawStudio.freeSoonTemplate} />
            </span>
          )}
        </div>

        {/* Center Hero Pedestal */}
        {selectedPack && selectedPackDisplay && selectedVisual ? (
          <div className="av-prep-center">
            <div className="av-prep-pedestal">
              <span className="av-prep-pack-qty">
                {dict.drawStudio.remainPrefix} ×{selectedPack.quantity}
              </span>
              <div className="av-prep-pack-wrap">
                <TearablePack
                  key={`${selectedPack.packId}-${packSessionKey}`}
                  ref={packRef}
                  variant="foil"
                  size="fluid"
                  tearable={!isOshiPack || activeOshiRoleNum !== null || tearing}
                  tearLabel={dict.drawStudio.tearLabel}
                  onTearSpark={(p) => sfx.playTearTick(p)}
                  onTearComplete={handleTearComplete}
                  onPointerDownCapture={e => { pointerStart.current = { x: e.clientX, y: e.clientY }; }}
                  onPointerMoveCapture={e => {
                    const start = pointerStart.current;
                    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) pointerStart.current = null;
                  }}
                  onPointerCancelCapture={() => { pointerStart.current = null; }}
                  onClick={e => {
                    if (pointerStart.current || e.detail === 0) launchPrepToTear(1);
                    pointerStart.current = null;
                  }}
                  rarity={TIER_TO_PREVIEW_RARITY[selectedPack.tier]}
                  previewRarity={TIER_TO_PREVIEW_RARITY[selectedPack.tier]}
                  visual={selectedVisual}
                  display={selectedPackDisplay}
                  gyroController={gyroController}
                />
              </div>
            </div>

            <div>
              <h2 className="av-prep-title">
                {selectedPackDisplay.heading}
              </h2>
              {isOshiPack && activeOshiName && (
                <p className="av-prep-sub">{activeOshiName}</p>
              )}
            </div>

            <div className="av-prep-cta-row">
              <Button
                variant="primary"
                size="lg"
                loading={tearing || opening}
                onClick={() => launchPrepToTear(1)}
              >
                {isOshiPack
                  ? dict.drawStudio.selectOshiButton
                  : dict.drawStudio.tearButton}
              </Button>
              {selectedPack.tier !== "base" && multiCount > 1 && (
                <Button
                  variant="secondary"
                  size="lg"
                  loading={tearing || opening}
                  onClick={() => launchPrepToTear(multiCount)}
                >
                  {dict.drawStudio.packCountTen} ×{multiCount}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="av-prep-center">
            <h2 className="av-prep-title">{dict.drawStudio.emptyTitle}</h2>
            <p className="av-prep-sub">{dict.drawStudio.emptyDesc}</p>
            <Button
              variant="primary"
              onClick={() => onNavigate?.("shop")}
            >
              {dict.drawStudio.goShopBtn}
            </Button>
          </div>
        )}

        {/* Bottom Horizontal Pack Switcher Rail */}
        <div className="av-switcher-wrap">
          <div className="av-switcher-head">
            <span className="av-switcher-head__title">
              {dict.drawStudio.switchPackHeading} ({inStockPacks.length})
            </span>
            <span className="av-switcher-head__total av-mono">
              {dict.drawStudio.totalStockLabel} {totalStock}{" "}
              {dict.drawStudio.packsUnit}
            </span>
          </div>

          {inStockPacks.length === 0 ? (
            <Badge tone="neutral">0</Badge>
          ) : (
            <div className="av-switcher-rail" data-testid="in-stock-packs">
              {inStockPacks.map((entry) => {
                const targetRole =
                  entry.scope.type === "oshi"
                    ? rolesByNum.get(entry.scope.roleNum)
                    : undefined;
                const resolvedName = targetRole
                  ? resolveCharacterName(targetRole.names, locale)
                  : undefined;
                const displayScope =
                  entry.isOshiPick && entry.scope.type !== "oshi"
                    ? ({ type: "oshi", roleNum: 0 } as const)
                    : entry.scope;
                const label = formatPackDisplay(
                  entry.tier,
                  displayScope,
                  locale,
                  1,
                  resolvedName,
                );
                const visual = resolvePackVisual(entry.tier, entry.scope, {
                  isOshiPick: entry.isOshiPick,
                  walletHint:
                    targetRole?.primaryWallet ??
                    (entry.scope.type === "faction" ||
                    entry.scope.type === "branch"
                      ? entry.scope.wallet
                      : undefined),
                });
                const active = selectedPack?.packId === entry.packId;
                return (
                  <button
                    key={entry.packId}
                    disabled={tearing || opening}
                    type="button"
                    className={`av-pack-switch-chip ${active ? "is-active" : ""}`}
                    onClick={() => {
                      sfx.playUiTap();
                      setSelectedPackId(entry.packId);
                      if (overlay) closeOverlay();
                    }}
                  >
                    <div className="av-pack-mini-thumb">
                      <PackThumbnail rarity={TIER_TO_PREVIEW_RARITY[entry.tier]} visual={visual} display={label} />
                    </div>
                    <div>
                      <div className="av-pack-switch-chip__name">
                        {label.heading}
                      </div>
                      <div className="av-pack-switch-chip__qty av-mono">
                        ×{entry.quantity}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>}

      {/* Fullscreen Archival Reveal Overlay */}
      {overlay && overlayPack && overlayPackDisplay && (
        <div className={summaryVisible ? "av-summary-scroll" : undefined}>
          <CollectibleStage
            ref={stageRef}
            presentation={summaryVisible ? "inline" : "fullscreen"}
            className="av-opening-stage"
            onAnimationStart={omitEmptyCutInCaption}
            reducedMotion={window.matchMedia("(prefers-reduced-motion: reduce)").matches}
            onAnimationEnd={event => {
              if (event.target === event.currentTarget && event.animationName === "av-opening-stage-in") {
                setEnteringStage(false);
              }
            }}
            data-testid="reveal-overlay"
            eyebrow={overlayPackDisplay.eyebrow}
            title={<span className="av-pack-title-text">{overlay.count > 1
              ? `×${overlay.count} · ${overlayPackDisplay.title}`
              : overlayPackDisplay.heading}</span>}
            ambientRarity={ambientRarity}
            actions={
              <div className="av-reveal-topbar-actions">
                <IconButton
                  size="sm"
                  variant="quiet"
                  ariaLabel={soundEnabled ? dict.header.soundOn : dict.header.soundOff}
                  aria-pressed={soundEnabled}
                  icon={
                    <span
                      className={`av-sound-glyph ${soundEnabled ? "" : "av-sound-glyph--off"}`}
                      aria-hidden="true"
                    >
                      ♪
                    </span>
                  }
                  onClick={toggleSound}
                />
                <Button size="sm" variant="secondary" onClick={closeOverlay}>
                  {dict.drawStudio.backBtn}
                </Button>
              </div>
            }
          >
            {overlay.phase === "single" &&
              singleCard &&
              singleMeta?.roleIndex &&
              singleMeta.detail && (
                <div className="av-single-reveal" data-testid="single-reveal" ref={observeCardTurns}>
                  <VtuberCard
                    key={singleCard.serialSeq}
                    card={singleCard}
                    roleIndex={singleMeta.roleIndex}
                    detail={singleMeta.detail}
                    shared={shared}
                    size="lg"
                    flippable
                    flipped={singleFlipped}
                    onFlipChange={handleSingleFlip}
                    urSpin={singleCard.tier === "UR"}
                    showSweep
                    gyroController={gyroController}
                    onToggleFavorite={handleToggleFavorite}
                  />

                  {(() => {
                    const flags = overlay.feedback.discoveriesBySeq.get(singleCard.serialSeq);
                    const creditEntries = Object.entries(overlay.feedback.walletCredits) as [FactionWalletId, number][];
                    const xpUnit = locale === "en" ? "XP" : "EXP";
                    return (
                      <div className="av-reveal-feedback" data-testid="reveal-feedback">
                        {flags?.isNewRole && <Badge tone="accent">{dict.drawStudio.newRoleBadge}</Badge>}
                        {flags?.isNewOutfit && <Badge tone="positive">{dict.drawStudio.newOutfitBadge}</Badge>}
                        {flags?.hasPerfectStat && <Badge tone="accent">{dict.drawStudio.perfectStatBadge}</Badge>}
                        {flags?.isNewRecord && <Badge tone="positive">{dict.drawStudio.newRecordBadge}</Badge>}
                        {overlay.feedback.xpGained > 0 && (
                          <Badge tone="neutral">+{overlay.feedback.xpGained} {xpUnit}</Badge>
                        )}
                        {creditEntries.map(([wallet, pts]) => (
                          <Badge key={wallet} tone="neutral">
                            +{pts} {dict.packLabels.factions[wallet]} {dict.shop.priceUnit}
                          </Badge>
                        ))}
                        {overlay.feedback.levelsGained > 0 && (
                          <Badge tone="accent">
                            {dict.drawStudio.levelUpBanner.replace("{level}", String(overlay.feedback.newLevel))}
                          </Badge>
                        )}
                      </div>
                    );
                  })()}

                  <div className="av-reveal-actions">
                    {overlay.isOshi && packRemainingStock > 0 ? (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          loading={opening}
                          onClick={handleRepeatOshi}
                        >
                          {dict.drawStudio.repeatOshi} ({singleOshiName} ×
                          {packRemainingStock})
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={handleRepickOshi}
                        >
                          {dict.drawStudio.repickOshi}
                        </Button>
                      </>
                    ) : packRemainingStock > 0 ? (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          loading={opening}
                          onClick={handleOpenAnother}
                        >
                          {dict.drawStudio.openAnother} ({dict.drawStudio.remainPrefix} ×{packRemainingStock})
                        </Button>
                        <Button size="sm" variant="secondary" onClick={closeOverlay}>
                          {dict.drawStudio.collectDoneBtn}
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" variant="primary" onClick={closeOverlay}>
                        {dict.drawStudio.collectDoneBtn}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setDetailSeq(singleCard.serialSeq)}
                    >
                      {dict.drawStudio.inspectDetailBtn}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setShareSeq(singleCard.serialSeq)}
                    >
                      {dict.drawStudio.shareGift}
                    </Button>
                    {singleChannelUrl && (
                      <a
                        href={singleChannelUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="av-stage-link-btn av-stage-link-btn--sm"
                        data-testid="go-to-channel-link"
                      >
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <polygon points="6 4 20 12 6 20 6 4" />
                        </svg>
                        <span>{dict.collection.goToChannelBtn}</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    )}
                  </div>
                </div>
              )}

            {overlay.phase === "batch" && deckItems.length > 1 && (
              <div className="av-batch-reveal" data-testid="batch-reveal" ref={observeCardTurns}>
                <GuidedCardDeck
                  key={overlay.serialSeqs[0]}
                  items={deckItems}
                  reducedMotion={window.matchMedia("(prefers-reduced-motion: reduce)").matches}
                  onActiveIndexChange={setBatchActiveIndex}
                  onReveal={(item) => {
                    sfx.playReveal(item.rarity);
                    const seq = Number(item.id.replace("card-", ""));
                    if (Number.isFinite(seq)) {
                      setBatchRevealedSeqs((prev) => {
                        if (prev.has(seq)) return prev;
                        const next = new Set(prev);
                        next.add(seq);
                        return next;
                      });
                    }
                    const flags = Number.isFinite(seq) ? overlay.feedback.discoveriesBySeq.get(seq) : undefined;
                    if (flags && (flags.isNewRole || flags.isNewOutfit || flags.hasPerfectStat)) {
                      const d = item.rarity === "ur" ? 1320 : item.rarity === "ssr" ? 900 : item.rarity === "sr" ? 620 : 280;
                      cueTimersRef.current.push(window.setTimeout(() => sfx.playNewDiscovery(), d));
                    }
                    if (
                      item.rarity === "sr" ||
                      item.rarity === "ssr" ||
                      item.rarity === "ur"
                    ) {
                      stageRef.current?.triggerBurst(item.rarity);
                      stageRef.current?.playCutIn(item.rarity, visualOnlyCutIn);
                    } else if (item.rarity === "r") {
                      stageRef.current?.fireParticles("r", 0.44, "burst");
                    }
                  }}
                  onInspectSummaryCard={(item) => {
                    const seq = Number(item.id.replace("card-", ""));
                    if (Number.isFinite(seq)) setDetailSeq(seq);
                  }}
                  skipLabel={dict.drawStudio.skipToSummary}
                  flipActionLabel={dict.drawStudio.flipAction}
                  nextLabel={dict.drawStudio.nextCard}
                  replayLabel={dict.drawStudio.replayDeck}
                  summaryTitle={dict.drawStudio.summaryTitle}
                  hintLabel={dict.drawStudio.deckHint}
                  deckProgressLabel={dict.drawStudio.deckProgressLabel}
                  gyroController={gyroController}
                  summaryFooter={
                    <div className="av-batch-summary-footer">
                      <BatchSummaryCue onEnter={handleBatchSummaryEnter} onVisible={setSummaryVisible} />
                      {(() => {
                        const tierCounts: Record<Rarity, number> = { UR: 0, SSR: 0, SR: 0, R: 0, N: 0 };
                        for (const c of revealedCards) tierCounts[c.tier] += 1;
                        const creditEntries = Object.entries(overlay.feedback.walletCredits) as [FactionWalletId, number][];
                        const xpUnit = locale === "en" ? "XP" : "EXP";
                        return (
                          <div className="av-reveal-feedback" data-testid="batch-reveal-feedback">
                            {(["UR", "SSR", "SR", "R", "N"] as const)
                              .filter((t) => tierCounts[t] > 0)
                              .map((t) => (
                                <span key={t} className="av-batch-tier-chip">
                                  <RarityBadge rarity={toCollectibleRarity(t)} size="sm" />
                                  <span className="av-mono">×{tierCounts[t]}</span>
                                </span>
                              ))}
                            {overlay.feedback.newRolesCount > 0 && (
                              <Badge tone="accent">
                                {dict.drawStudio.newPullsCount.replace("{count}", String(overlay.feedback.newRolesCount))}
                              </Badge>
                            )}
                            {overlay.feedback.xpGained > 0 && (
                              <Badge tone="neutral">+{overlay.feedback.xpGained} {xpUnit}</Badge>
                            )}
                            {creditEntries.map(([wallet, pts]) => (
                              <Badge key={wallet} tone="neutral">
                                +{pts} {dict.packLabels.factions[wallet]} {dict.shop.priceUnit}
                              </Badge>
                            ))}
                            {overlay.feedback.levelsGained > 0 && (
                              <Badge tone="accent">
                                {dict.drawStudio.levelUpBanner.replace("{level}", String(overlay.feedback.newLevel))}
                              </Badge>
                            )}
                          </div>
                        );
                      })()}
                      <div className="av-reveal-actions">
                        {overlay.isOshi && packRemainingStock > 0 ? (
                          <>
                            <Button
                              size="sm"
                              variant="primary"
                              loading={opening}
                              onClick={handleRepeatOshi}
                            >
                              {dict.drawStudio.repeatOshi}
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={handleRepickOshi}
                            >
                              {dict.drawStudio.repickOshi}
                            </Button>
                          </>
                        ) : packRemainingStock > 0 ? (
                          <>
                            <Button
                              size="sm"
                              variant="primary"
                              loading={opening}
                              onClick={handleOpenAnother}
                            >
                              {dict.drawStudio.openAnother} ×{Math.min(overlay.count, packRemainingStock)}
                            </Button>
                            <Button size="sm" variant="secondary" onClick={closeOverlay}>
                              {dict.drawStudio.collectDoneBtn}
                            </Button>
                          </>
                        ) : (
                          <Button size="sm" variant="primary" onClick={closeOverlay}>
                            {dict.drawStudio.collectDoneBtn}
                          </Button>
                        )}
                      </div>
                    </div>
                  }
                />
                {batchTopChannelUrl && (
                  <div className="av-batch-channel-bar">
                    <a
                      href={batchTopChannelUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="av-stage-link-btn av-stage-link-btn--sm"
                      data-testid="batch-go-to-channel-link"
                    >
                      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polygon points="6 4 20 12 6 20 6 4" />
                      </svg>
                      <span>{dict.collection.goToChannelBtn}</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                )}
              </div>
            )}
          </CollectibleStage>
        </div>
      )}

      {/* Oshi Pick Character Selector Dialog */}
      <OshiPickDialog
        open={oshiModalOpen}
        onOpenChange={setOshiModalOpen}
        roles={index.roles}
        streamerMode={save.streamerMode}
        initialRoleNum={activeOshiRoleNum}
        onSelect={(roleNum) => {
          setSelectedOshiRoleNum(roleNum);
          setFeedbackError(null);
          if (selectedPack) {
            launchPrepToTear(pendingOshiCount, roleNum);
          }
        }}
      />

      {/* Unified Darkroom Card Detail Dialog */}
      <CardDetailDialog
        open={detailSeq !== null}
        onOpenChange={(open) => {
          if (!open) setDetailSeq(null);
        }}
        card={detailMeta.card}
        roleIndex={detailMeta.roleIndex}
        detail={detailMeta.detail}
        shared={shared}
        gyroController={gyroController}
        onToggleFavorite={toggleFavorite}
        onRequestShare={(seq) => setShareSeq(seq)}
      />

      {/* Share PNG & 29-byte Gift Code Dialog */}
      <ShareCardDialog
        open={shareSeq !== null && Boolean(shareMeta.card)}
        onOpenChange={(open) => {
          if (!open) setShareSeq(null);
        }}
        card={shareMeta.card}
        roleIndex={shareMeta.roleIndex}
        detail={shareMeta.detail}
        shared={shared}
      />

      {/* Offline / Missing Content Shard Recovery Dialog */}
      <Dialog
        open={Boolean(offlineError)}
        onOpenChange={(open) => {
          if (!open) dismissOfflineError();
        }}
        surface="panel"
        size="sm"
        title={dict.offline.missingModalTitle}
        closeLabel={dict.drawStudio.closeDialog}
      >
        <div className="av-dialog-stack" data-testid="offline-missing-dialog">
          <InlineAlert tone="warning">{dict.offline.missingModalBody}</InlineAlert>
          {offlineError && offlineError.missingPaths.length > 0 && (
            <div className="av-chip-row">
              {offlineError.missingPaths.map((p) => (
                <Badge key={p} tone="neutral">
                  {p}
                </Badge>
              ))}
            </div>
          )}
          <div className="av-dialog-actions">
            <Button variant="secondary" onClick={dismissOfflineError}>
              {dict.drawStudio.closeDialog}
            </Button>
            <Button
              variant="primary"
              loading={opening}
              onClick={() => void handleRetryOffline()}
            >
              {dict.offline.retryAction}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
