import { useGame } from "../state/GameContext";
import { useEffect, useMemo, useRef } from "react";
import {
  Button,
  ClipboardCopyButton,
  Dialog,
  Text,
} from "@tcrn/ui-react/approved";
import { encodeGift29, type FrozenCardRecord } from "../engine";
import { resolveCharacterName, useI18n } from "../i18n";
import type {
  RoleDetailEntry,
  RoleIndexEntry,
  SharedBasePack,
} from "../lib/content-types";
import {
  downloadShareCardPng,
  renderShareCardToCanvas,
} from "../render/share-card";

export function ShareCardDialog({
  open,
  onOpenChange,
  card,
  roleIndex,
  detail,
  shared,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: FrozenCardRecord | null;
  roleIndex: RoleIndexEntry | null;
  detail: RoleDetailEntry | null;
  shared: SharedBasePack | null;
}) {
  const { locale, bcp47, dict } = useI18n();
  const { cardText } = useGame();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const giftCode = useMemo(() => {
    if (!card) return "";
    return encodeGift29(card);
  }, [card]);

  const displayName = useMemo(() => {
    if (!roleIndex) return "";
    return resolveCharacterName(roleIndex.names, locale);
  }, [locale, roleIndex]);

  useEffect(() => {
    if (!open || !card || !detail || !shared || !giftCode) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderShareCardToCanvas(canvas, {
      card,
      detail,
      shared,
      displayName,
      factionLabel: dict.packLabels.factions[detail.dna.faction] ?? detail.dna.faction,
      archiveHeader: dict.drawStudio.shareModal.archiveHeader,
      redeemFooter: dict.drawStudio.shareModal.redeemFooter,
      cardText,
      giftCode,
      locale,
      fields: dict.cardFields,
    });
  }, [card, cardText, detail, dict, displayName, giftCode, locale, open, shared]);

  const handleDownload = () => {
    if (!canvasRef.current || !card) return;
    downloadShareCardPng(
      canvasRef.current,
      `astrav-${card.roleNum}-seq${card.serialSeq}.png`,
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      surface="panel"
      size="md"
      title={dict.drawStudio.shareModal.title}
      subtitle={dict.drawStudio.shareModal.subtitle}
      closeLabel={dict.drawStudio.closeDialog}
    >
      <div className="av-dialog-stack">
        <div className="av-share-canvas-wrap">
          <canvas
            ref={canvasRef}
            width={540}
            height={960}
            className="av-share-preview"
            aria-label={dict.drawStudio.shareModal.previewCaption}
          />
          <Text size="meta">
            {dict.drawStudio.shareModal.previewCaption}
          </Text>
        </div>

        <div className="av-share-code-box">
          <Text size="meta">
            {dict.drawStudio.shareModal.giftCodeLabel}
          </Text>
          <code className="av-share-code-text" data-testid="gift-code-value">
            {giftCode}
          </code>
        </div>

        <div className="av-dialog-actions">
          {giftCode && (
            <ClipboardCopyButton
              text={giftCode}
              locale={bcp47}
              ariaLabel={dict.drawStudio.shareModal.copyCodeAria}
              variant="secondary"
            />
          )}
          <Button
            variant="primary"
            disabled={!card}
            onClick={handleDownload}
          >
            {dict.drawStudio.shareModal.downloadPng}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
