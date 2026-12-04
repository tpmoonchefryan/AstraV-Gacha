import { formatCardAge } from "../i18n/card-age";
import { displayedDebutStage } from "../engine/card-age";
import { useMemo } from "react";
import { CardTalentList } from "./CardTalentDetails";
import { useGame } from "../state/GameContext";
import { resolveCardCopy } from "../render/card-copy";
import {
  Button,
  Dialog,
  type TcrnGyroController,
} from "@tcrn/ui-react/approved";
import type { FrozenCardRecord } from "../engine";
import { formatBranchLabel, formatWalletLabel, resolveCharacterName, useI18n } from "../i18n";
import type {
  RoleDetailEntry,
  RoleIndexEntry,
  SharedBasePack,
} from "../lib/content-types";
import {
  resolveCardTalents,
  VtuberCard,
} from "./VtuberCard";
import { getActiveRoleChannelUrl } from "../lib/role-channels";

export interface CardDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: FrozenCardRecord | null;
  roleIndex: RoleIndexEntry | null;
  detail: RoleDetailEntry | null;
  shared: SharedBasePack | null;
  gyroController?: TcrnGyroController | null;
  onToggleFavorite?: (serialSeq: number) => void;
  onRequestShare?: (serialSeq: number) => void;
}

export function CardDetailDialog({
  open,
  onOpenChange,
  card,
  roleIndex,
  detail,
  shared,
  gyroController,
  onToggleFavorite,
  onRequestShare,
}: CardDetailDialogProps) {
  const { locale, dict } = useI18n();
  const { cardText } = useGame();

  const talents = useMemo(() => {
    if (!card || !detail || !shared) return [];
    return resolveCardTalents(card, detail, shared, cardText);
  }, [card, cardText, detail, shared]);

  const titleName = roleIndex
    ? resolveCharacterName(roleIndex.names, locale)
    : "";

  const channelUrl =
    roleIndex && detail
      ? getActiveRoleChannelUrl(roleIndex.id, detail.dna.status)
      : null;

  const metaSummary = useMemo(() => {
    if (!card || !detail || !shared) return null;
    const copy = resolveCardCopy(card, detail, shared, cardText);
    const stage = displayedDebutStage(card.debutStage, detail.ageRule);
    const stageText =
      stage === "pre"
        ? dict.cardFields.debutPre
        : stage === "post"
          ? dict.cardFields.debutPost
          : dict.cardFields.debutUnknown;
    return {
      serial: `#${String(card.serialSeq).padStart(5, "0")}`,
      ...copy,
      stage,
      stageText,
    };
  }, [card, cardText, detail, dict.cardFields, shared]);

  return (
    <Dialog
      open={open && Boolean(card && roleIndex && detail && shared)}
      onOpenChange={onOpenChange}
      className="av-card-dialog"
      surface="stage"
      size="lg"
      title={
        card && titleName ? `${card.tier} · ${titleName}` : dict.drawStudio.zoomInspect
      }
      subtitle={
        metaSummary && roleIndex
          ? [
              metaSummary.serial,
              metaSummary.stage !== "post" ? null : roleIndex.branches[0]
                ? formatBranchLabel(roleIndex.branches[0], locale)
                : formatWalletLabel(roleIndex.primaryWallet, locale),
              metaSummary.edition,
            ].filter(Boolean).join(" · ")
          : undefined
      }
      closeLabel={dict.drawStudio.closeDialog}
    >
      {card && roleIndex && detail && shared && metaSummary && (
        <div className="av-detail-split" data-testid="zoom-dialog-card">
          <div className="av-detail-card-col">
            <VtuberCard
              card={card}
              roleIndex={roleIndex}
              detail={detail}
              shared={shared}
              size="zoom"
              flippable
              gyroController={gyroController}
              onToggleFavorite={onToggleFavorite}
            />
          </div>

          <div className="av-detail-side">
            <div className="av-detail-box">
              <div className="av-sec-head">
                <span className="av-detail-box__muted">
                  {dict.collection.cardIdLabel}
                </span>
                <span className="av-mono av-detail-box__strong">
                  {metaSummary.serial}
                </span>
              </div>
              <div className="av-detail-box__muted">
                {dict.collection.cardScoreLabel}{" "}
                <strong className="av-mono av-detail-box__strong">
                  {card.overall}
                </strong>{" "}
                · {dict.cardFields.age} {formatCardAge(card.ageOrStage, locale, detail.ageRule)} · {metaSummary.stageText} · {metaSummary.activity} ·{" "}
                {metaSummary.location}
              </div>
              <div className="av-detail-wish">
                <strong>{dict.cardFields.wishLabel}</strong>{" "}
                {metaSummary.wish}
              </div>
            </div>

            <div className="av-detail-box">
              <div className="av-detail-box__heading">
                {dict.drawStudio.allTalentsTitle}
              </div>
              <CardTalentList talents={talents} />
            </div>

            {(onRequestShare || channelUrl) && (
              <div className="av-detail-actions">
                {onRequestShare && (
                  <Button
                    variant="primary"
                    onClick={() => onRequestShare(card.serialSeq)}
                  >
                    {dict.collection.openDetailShareBtn}
                  </Button>
                )}
                {channelUrl && (
                  <a
                    href={channelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="av-stage-link-btn"
                    data-testid="go-to-channel-link"
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polygon points="6 4 20 12 6 20 6 4" />
                    </svg>
                    <span>{dict.collection.goToChannelBtn}</span>
                    <span aria-hidden="true">↗</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </Dialog>
  );
}
