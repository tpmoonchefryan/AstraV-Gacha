import { formatCardAge } from "../i18n/card-age";
import { displayedDebutStage } from "../engine/card-age";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CardTalentButton, type ResolvedTalentEntry } from "./CardTalentDetails";
import { useGame } from "../state/GameContext";
import type { CardText } from "../lib/card-localization";
import { fitCardFrameText } from "../render/card-text";
import { resolveCardCopy } from "../render/card-copy";
import { fitCardWish } from "../render/card-wish";
import {
  IconButton,
  renderCollectibleCardBackSvg,
  TactileCard,
  tcrnCollectibleBackingSpecs,
  tcrnCollectibleCardBackSpecs,
  type CardDeckItem,
  type CollectibleRarity,
  type TactileCardProps,
  type TcrnGyroController,
} from "@tcrn/ui-react/approved";
import { RARITY_ORDER, type FrozenCardRecord, type Rarity } from "../engine";
import { formatBranchLabel, resolveCharacterName, useI18n, type UiDictionary } from "../i18n";
import type {
  FactionWalletId,
  LocaleCode,
  RoleDetailEntry,
  RoleIndexEntry,
  SharedBasePack,
} from "../lib/content-types";
import { drawDioramaToCanvas, PIXEL_H, PIXEL_W } from "../render/pixel-diorama";

export function toCollectibleRarity(tier: Rarity): CollectibleRarity {
  return tier.toLowerCase() as CollectibleRarity;
}

const BACK_SLUG_BY_WALLET: Record<FactionWalletId, string> = {
  NIJISANJI: "obsidian-star",
  hololive: "celestial-navy",
  "VSPO!": "velvet-amethyst",
  psplive: "rose-wax",
  繁星: "imperial-vermilion",
};

const backImages = new Map<string, string>();
function cardBackImage(spec: (typeof tcrnCollectibleCardBackSpecs)[number]) {
  let src = backImages.get(spec.slug);
  if (!src) {
    src = "data:image/svg+xml," + encodeURIComponent(renderCollectibleCardBackSvg(spec, "back"));
    backImages.set(spec.slug, src);
  }
  return <img className="av-card-back-image" alt="" src={src} decoding="async" />;
}

export function resolveCardTalents(
  card: FrozenCardRecord,
  detail: RoleDetailEntry,
  shared: SharedBasePack,
  text: CardText,
): readonly ResolvedTalentEntry[] {
  const seen = new Set<number>();
  const out: ResolvedTalentEntry[] = [];

  for (const tid of card.statTriggerTalentIds ?? []) {
    if (!tid || seen.has(tid)) continue;
    const found = shared.statTriggerTalents.find((t) => t.talentId === tid);
    if (found) {
      seen.add(tid);
      out.push({
        talentId: found.talentId,
        name: text(`talent.${found.talentId}.name`, found.name),
        tier: found.tier,
        desc: text(`talent.${found.talentId}.desc`, found.desc),
        isTrigger: true,
      });
    }
  }

  for (const tid of card.talentIds) {
    if (!tid || seen.has(tid)) continue;
    const p = detail.personalTalents.find((t) => t.talentId === tid);
    if (p) {
      seen.add(tid);
      out.push({
        talentId: p.talentId,
        name: text(`talent.${p.talentId}.name`, p.name),
        tier: p.tier,
        desc: text(`talent.${p.talentId}.desc`, p.desc),
        isTrigger: false,
      });
      continue;
    }
    const u = shared.universalTalents.find((t) => t.talentId === tid);
    if (u) {
      seen.add(tid);
      out.push({
        talentId: u.talentId,
        name: text(`talent.${u.talentId}.name`, u.name),
        tier: u.tier,
        desc: text(`talent.${u.talentId}.desc`, u.desc),
        isTrigger: false,
      });
    }
  }

  return out.sort((a, b) => RARITY_ORDER.indexOf(b.tier) - RARITY_ORDER.indexOf(a.tier));
}

export function DioramaCanvas({
  card,
  detail,
  sceneCode,
  wishLabel,
  wishText,
  talentLabels,
  talents,
  moreLabel,
  displayName,
  sceneName,
}: {
  card: FrozenCardRecord;
  detail: RoleDetailEntry;
  sceneCode: string;
  wishLabel: string;
  wishText: string;
  talentLabels: readonly string[];
  talents: readonly ResolvedTalentEntry[];
  moreLabel: string;
  displayName: string;
  sceneName: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [controlsHost, setControlsHost] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    // A nested 3D flip can route taps to its rotating inner layer on WebKit.
    // Keep the control on the tilt plane, as a sibling of that layer, or on the flat thumbnail.
    const host = canvasRef.current?.closest<HTMLElement>(".tcrn-tactile-card__tilt, .tcrn-card-deck__summary-slot");
    setControlsHost(moreLabel ? host ?? null : null);
  }, [moreLabel]);

  useLayoutEffect(() => {
    // The scene slot and the vector frame are siblings in cards and deck summaries.
    const frame = canvasRef.current?.parentElement?.nextElementSibling;
    if (!frame) return;
    const fit = () => {
      fitCardFrameText(frame, talentLabels);
      fitCardWish(frame, wishLabel, wishText);
    };
    fit();
    const observer = new MutationObserver(fit);
    observer.observe(frame, { childList: true });
    document.fonts?.addEventListener("loadingdone", fit);
    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener("loadingdone", fit);
    };
  }, [wishLabel, wishText, talentLabels]);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    drawDioramaToCanvas(el, {
      role: detail.dna,
      outfitIdx: card.outfitIdx,
      sceneCode,
      poseId: card.poseId,
      ageOrStage: card.ageOrStage,
      debutStage: card.debutStage,
      ageRule: detail.ageRule,
    });
  }, [
    card.ageOrStage,
    card.debutStage,
    card.outfitIdx,
    card.poseId,
    detail,
    sceneCode,
  ]);

  return (
    <>
      <canvas
        ref={canvasRef}
        width={PIXEL_W}
        height={PIXEL_H}
        className="av-diorama-canvas"
        aria-label={`${displayName} · ${sceneName}`}
      />
      {controlsHost && moreLabel && createPortal(
        <CardTalentButton
          label={moreLabel}
          talents={talents}
          subtitle={`${displayName} · #${String(card.serialSeq).padStart(5, "0")}`}
          thumbnail={Boolean(controlsHost.closest("button"))}
        />,
        controlsHost,
      )}
    </>
  );
}

export interface BuildVtuberCardInput {
  card: FrozenCardRecord;
  roleIndex: RoleIndexEntry;
  detail: RoleDetailEntry;
  shared: SharedBasePack;
  locale: LocaleCode;
  dict: UiDictionary;
  cardText: CardText;
  onToggleFavorite?: (serialSeq: number) => void;
}

export function buildVtuberCardData(input: BuildVtuberCardInput): {
  cardProps: Omit<
    TactileCardProps,
    "size" | "flippable" | "flipped" | "urSpin" | "reducedMotion" | "showSweep" | "gyroController"
  >;
  talents: readonly ResolvedTalentEntry[];
  displayName: string;
  edition: string;
} {
  const { card, roleIndex, detail, shared, locale, dict, cardText, onToggleFavorite } = input;
  const displayName = resolveCharacterName(roleIndex.names, locale);
  const { edition, activity, location, sceneCode, wish: quote } = resolveCardCopy(card, detail, shared, cardText);

  const stage = displayedDebutStage(card.debutStage, detail.ageRule);
  const debutLabel =
    stage === "pre"
      ? dict.cardFields.debutPre
      : stage === "post"
        ? dict.cardFields.debutPost
        : dict.cardFields.debutUnknown;

  const orgLabel = detail.dna.branch
    ? formatBranchLabel(detail.dna.branch, locale)
    : dict.packLabels.factions[detail.dna.faction] ?? detail.dna.faction;
  const metaLine = stage === "post" ? `${orgLabel} · ${debutLabel}` : debutLabel;
  const serial = `#${String(card.serialSeq).padStart(5, "0")}`;

  const quoteBrackets = locale === "en" ? ['"', '"'] as const : ["「", "」"] as const;

  const talents = resolveCardTalents(card, detail, shared, cardText);
  const topTags = talents
    .slice(0, 2)
    .map((t) => [t.tier, t.name] as [string, string]);
  const extraCount = Math.max(0, talents.length - topTags.length);
  const moreLabel =
    extraCount > 0 ? `${dict.cardFields.moreTalents} ${extraCount}` : "";

  const backingSpec =
    tcrnCollectibleBackingSpecs[
      Math.abs(card.backingId) % tcrnCollectibleBackingSpecs.length
    ];
  const targetSlug = BACK_SLUG_BY_WALLET[roleIndex.primaryWallet];
  const cardBackSpec =
    tcrnCollectibleCardBackSpecs.find((s) => s.slug === targetSlug) ??
    tcrnCollectibleCardBackSpecs[0];

  const cornerAction: ReactNode = onToggleFavorite ? (
    <IconButton
      size="sm"
      variant="quiet"
      ariaLabel={
        card.favorite
          ? dict.drawStudio.favoriteRemove
          : dict.drawStudio.favoriteAdd
      }
      aria-pressed={card.favorite}
      icon={<span className="av-fav-glyph">{card.favorite ? "★" : "☆"}</span>}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onToggleFavorite(card.serialSeq);
      }}
    />
  ) : undefined;

  const sceneContent = (
    <DioramaCanvas
      card={card}
      detail={detail}
      sceneCode={sceneCode}
      talents={talents}
      moreLabel={moreLabel}
      talentLabels={topTags.map(([tier, name]) => `${tier} ${name}`)}
      wishLabel={dict.cardFields.wishLabel}
      wishText={quoteBrackets[0] + quote + quoteBrackets[1]}
      sceneName={location}
      displayName={displayName}
    />
  );

  return {
    displayName,
    edition,
    talents,
    cardProps: {
      rarity: toCollectibleRarity(card.tier),
      title: displayName,
      edition,
      metaLine,
      serial,
      backingSpec,
      cardBackSpec,
      backContent: cardBackImage(cardBackSpec),
      snapshot: [
        { label: dict.cardFields.age, value: formatCardAge(card.ageOrStage, locale, detail.ageRule) },
        { label: dict.cardFields.doingPrefix, value: activity },
        { label: dict.cardFields.wherePrefix, value: location },
      ],
      quoteLabel: dict.cardFields.wishLabel,
      quote,
      quoteBrackets,
      statLabels: dict.cardFields.stats,
      stats: card.stats,
      tagLabel: dict.cardFields.talentLabel,
      tags: topTags,
      moreLabel,
      sceneContent,
      cornerAction,
    },
  };
}

export function buildCardDeckItem(input: BuildVtuberCardInput): CardDeckItem {
  const { cardProps } = buildVtuberCardData(input);
  return {
    id: `card-${input.card.serialSeq}`,
    ...cardProps,
  };
}

export function VtuberCard({
  card,
  roleIndex,
  detail,
  shared,
  size = "md",
  flippable = true,
  flipped,
  onFlipChange,
  urSpin,
  showSweep,
  gyroController,
  onToggleFavorite,
}: {
  card: FrozenCardRecord;
  roleIndex: RoleIndexEntry;
  detail: RoleDetailEntry;
  shared: SharedBasePack;
  size?: TactileCardProps["size"];
  flippable?: boolean;
  flipped?: boolean;
  onFlipChange?: (flipped: boolean) => void;
  urSpin?: boolean;
  showSweep?: boolean;
  gyroController?: TcrnGyroController | null;
  onToggleFavorite?: (serialSeq: number) => void;
}) {
  const { locale, dict } = useI18n();
  const { cardText } = useGame();

  const { cardProps } = useMemo(
    () =>
      buildVtuberCardData({
        card,
        roleIndex,
        detail,
        shared,
        locale,
        dict,
        cardText,
        onToggleFavorite,
      }),
    [card, cardText, detail, dict, locale, onToggleFavorite, roleIndex, shared],
  );

  return (
    <TactileCard
      {...cardProps}
      size={size}
      flippable={flippable}
      flipped={flipped}
      onFlipChange={onFlipChange}
      flipLabel={dict.drawStudio.flipCard}
      urSpin={urSpin}
      showSweep={showSweep}
      gyroController={gyroController}
    />
  );
}
