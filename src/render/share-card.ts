import { formatCardAge } from "../i18n/card-age";
import { displayedDebutStage } from "../engine/card-age";
import type { LocaleCode, UiDictionary } from "../i18n/types";
import type { FrozenCardRecord, Rarity } from "../engine/types";
import type { RoleDetailEntry, SharedBasePack } from "../lib/content-types";
import { renderCardDioramaSurface } from "./pixel-diorama";
import type { CardText } from "../lib/card-localization";
import { ellipsize, wrapText } from "./text-fit";
import { resolveCardCopy } from "./card-copy";

const RARITY_PALETTE: Record<
  Rarity,
  { border: string; badge: string; accent: string; ink: string }
> = {
  N: { border: "#667080", badge: "#4d5563", accent: "#8c96a6", ink: "#1b1d24" },
  R: { border: "#2f6b99", badge: "#1e527a", accent: "#5ba4de", ink: "#132333" },
  SR: { border: "#7b439e", badge: "#5e2982", accent: "#b77ee0", ink: "#241433" },
  SSR: { border: "#c78b26", badge: "#96610c", accent: "#f2c66d", ink: "#2b1d07" },
  UR: { border: "#b8254d", badge: "#7a1432", accent: "#f090b8", ink: "#290c17" },
};

export interface ShareCardRenderInput {
  card: FrozenCardRecord;
  detail: RoleDetailEntry;
  shared: SharedBasePack;
  displayName: string;
  factionLabel: string;
  archiveHeader: string;
  redeemFooter: string;
  giftCode: string;
  locale: LocaleCode;
  fields: UiDictionary["cardFields"];
  cardText: CardText;
}

/**
 * Renders a 540x960 high-DPI collectible share image onto an offscreen/preview canvas.
 * Kept under src/render/ intentionally so Canvas graphics stay outside DS TSX rules.
 */
export function renderShareCardToCanvas(
  canvas: HTMLCanvasElement,
  input: ShareCardRenderInput,
): void {
  const W = 540;
  const H = 960;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const { card, detail, shared, displayName, factionLabel, archiveHeader, redeemFooter, giftCode, fields, locale, cardText } =
    input;
  const { edition, activity, location, sceneCode, wish: wishText } = resolveCardCopy(card, detail, shared, cardText);
  const pal = RARITY_PALETTE[card.tier];

  // Outer matte archival backdrop
  ctx.fillStyle = "#16171f";
  ctx.fillRect(0, 0, W, H);

  // Inner archival paper card
  ctx.fillStyle = "#f7f4eb";
  ctx.fillRect(20, 20, W - 40, H - 40);

  // Rarity metallic outer frame
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  // Top header bar
  ctx.fillStyle = pal.ink;
  ctx.font = "700 15px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(archiveHeader, 44, 62, W - 168);

  const serialStr = `#${String(card.serialSeq).padStart(5, "0")}`;
  ctx.textAlign = "right";
  ctx.fillText(serialStr, W - 44, 62);
  ctx.textAlign = "left";

  // Rarity pill badge
  ctx.fillStyle = pal.badge;
  ctx.fillRect(44, 80, 72, 30);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 16px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(card.tier, 64, 100);

  // Display character name & edition
  ctx.fillStyle = "#16171f";
  ctx.font = "700 26px system-ui, -apple-system, sans-serif";
  const score = String(card.overall);
  ctx.textAlign = "right";
  ctx.fillText(score, W - 44, 103);
  ctx.textAlign = "left";
  const nameWidth = W - 44 - ctx.measureText(score).width - 12 - 128;
  const measure = (value: string) => ctx.measureText(value).width;
  if (measure(displayName) <= nameWidth) {
    ctx.fillText(displayName, 128, 103);
  } else {
    ctx.font = "700 18px system-ui, -apple-system, sans-serif";
    const lines = wrapText(displayName, nameWidth, measure);
    lines.forEach((line, i) => ctx.fillText(line, 128, lines.length === 1 ? 103 : 89 + i * 22, nameWidth));
  }

  ctx.fillStyle = "#525666";
  ctx.font = "500 15px system-ui, -apple-system, sans-serif";
  const stage = displayedDebutStage(card.debutStage, detail.ageRule);
  ctx.fillText(ellipsize(stage === "post" ? `${factionLabel} · ${edition}` : edition, W - 88, measure), 44, 134);

  // Crisp integer-scaled 144x76 HD-2D diorama (3x -> 432x228)
  const surface = renderCardDioramaSurface({
    role: detail.dna,
    outfitIdx: card.outfitIdx,
    sceneCode,
    poseId: card.poseId,
    ageOrStage: card.ageOrStage,
    debutStage: card.debutStage,
    ageRule: detail.ageRule,
  });

  const tmp = document.createElement("canvas");
  surface.drawToCanvas(tmp);

  const stageX = 54;
  const stageY = 152;
  const stageW = 432;
  const stageH = 228;
  ctx.fillStyle = "#0e1018";
  ctx.fillRect(stageX - 4, stageY - 4, stageW + 8, stageH + 8);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tmp, stageX, stageY, stageW, stageH);

  // Snapshot bar (activity + scene)
  ctx.fillStyle = "#e8e3d5";
  ctx.fillRect(44, 398, W - 88, 52);
  const snapshot = [
    [fields.age, formatCardAge(card.ageOrStage, locale, detail.ageRule)],
    [fields.doingPrefix, activity],
    [fields.wherePrefix, location],
  ];
  const slotWidth = (W - 88) / 3;
  snapshot.forEach(([label, value], index) => {
    const x = 54 + index * slotWidth;
    const width = slotWidth - 20;
    ctx.fillStyle = "#525666";
    ctx.font = "500 12px system-ui, -apple-system, sans-serif";
    ctx.fillText(label, x, 412, width);
    ctx.fillStyle = "#16171f";
    ctx.font = "700 14px system-ui, -apple-system, sans-serif";
    wrapText(value, width, measure).forEach((line, i) => ctx.fillText(line, x, 430 + i * 15, width));
  });

  // Six-stat bars
  ctx.font = "600 14px system-ui, -apple-system, sans-serif";
  for (let i = 0; i < 6; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = 44 + col * 232;
    const by = 472 + row * 48;
    const val = card.stats[i];

    ctx.fillStyle = "#2d3140";
    ctx.fillText(`${fields.stats[i]} ${val}`, bx, by + 16);

    ctx.fillStyle = "#dcd6c8";
    ctx.fillRect(bx, by + 24, 212, 10);
    ctx.fillStyle = pal.border;
    ctx.fillRect(bx, by + 24, Math.round((212 * Math.min(100, val)) / 100), 10);
  }

  // Wish box

  ctx.fillStyle = "#ebe6d8";
  ctx.fillRect(44, 626, W - 88, 90);
  ctx.fillStyle = pal.badge;
  ctx.font = "700 13px system-ui, -apple-system, sans-serif";
  ctx.fillText(fields.wishLabel, 58, 650);
  ctx.fillStyle = "#1d202b";
  ctx.font = "500 15px system-ui, -apple-system, sans-serif";
  const textWidth = W - 2 * 58;
  const wishRows = wrapText(wishText, textWidth, measure, 3);
  wishRows.forEach((line, i) => ctx.fillText(line, 58, wishRows.length === 3 ? 669 + i * 19 : 676 + i * 22, textWidth));

  // Star-seal parity visual grid & gift code at bottom
  ctx.fillStyle = "#16171f";
  ctx.fillRect(44, 738, W - 88, 174);

  // Deterministic 29-column bit matrix representing the gift code payload
  for (let i = 0; i < Math.min(29, giftCode.length); i++) {
    const code = giftCode.charCodeAt(i);
    for (let bit = 0; bit < 6; bit++) {
      ctx.fillStyle = (code >> bit) & 1 ? pal.accent : "#2a2d3d";
      ctx.fillRect(62 + i * 14, 756 + bit * 12, 10, 9);
    }
  }

  ctx.fillStyle = "#f5f1e6";
  ctx.font = "600 13px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(giftCode.slice(0, 44), 62, 856);
  if (giftCode.length > 44) {
    ctx.fillText(giftCode.slice(44, 88), 62, 878);
  }
  ctx.fillStyle = pal.accent;
  ctx.font = "600 12px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(redeemFooter, 62, 900, W - 124);
}

export function downloadShareCardPng(
  canvas: HTMLCanvasElement,
  filename: string,
): void {
  const url = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
