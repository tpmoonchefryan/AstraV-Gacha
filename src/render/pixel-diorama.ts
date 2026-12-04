import type { DebutStage } from "../engine/types";
import type { RoleAgeRule, SpriteRoleDna } from "../lib/content-types";
import { decodeAgeMonths, displayedDebutStage } from "../engine/card-age";
import { growthAtMonth } from "../engine/age-policy";
import {
  GROUND_Y,
  PIXEL_H,
  PIXEL_W,
  PixelSurface,
  SCENE_META,
  renderCharacterToLayer,
  renderDiorama,
  renderScenePixels,
} from "./pixel-diorama-core";

export type RenderAgeStage = "infant" | "pre" | "adult";

export interface DioramaRenderParams {
  role: SpriteRoleDna;
  outfitIdx: number;
  sceneCode: string;
  poseId: number;
  ageOrStage: number;
  debutStage: DebutStage;
  ageRule?: RoleAgeRule;
  blink?: boolean;
}

export { GROUND_Y, PIXEL_H, PIXEL_W, PixelSurface, SCENE_META, renderCharacterToLayer, renderDiorama, renderScenePixels };

const MAX_CACHE_ENTRIES = 120;
const dioramaCache = new Map<string, PixelSurface>();

export function resolveRenderAgeStage(
  ageOrStage: number,
  debutStage: DebutStage,
  rule?: RoleAgeRule,
): RenderAgeStage {
  const months = decodeAgeMonths(ageOrStage, rule);
  if (months === undefined) return debutStage === "pre" ? "pre" : "adult";
  const form = growthAtMonth(months, rule).form;
  return form === "debut" ? "adult" : form === "youth" ? "pre" : "infant";
}

function getCacheKey(
  roleNum: number,
  outfitIdx: number,
  sceneCode: string,
  poseId: number,
  ageStage: RenderAgeStage,
  wearDrawnOutfit: boolean,
  blink: boolean,
): string {
  return `${roleNum}:${outfitIdx}:${sceneCode}:${poseId}:${ageStage}:${wearDrawnOutfit}:${blink}`;
}

/**
 * Renders a 144x76 HD-2D layered diorama surface for any character DNA & outfit.
 * Results are cached in a small LRU map so collection grids and zooms reuse buffers with 0 rAF cost.
 */
export function renderCardDioramaSurface(
  params: DioramaRenderParams,
): PixelSurface {
  const { role, outfitIdx, sceneCode, poseId, ageOrStage, debutStage, blink = false } = params;
  const safeOutfitIdx =
    outfitIdx >= 0 && outfitIdx < role.outfits.length ? outfitIdx : 0;
  const outfit = role.outfits[safeOutfitIdx];
  const outfitId = outfit?.id ?? "orig";
  const ageStage = resolveRenderAgeStage(ageOrStage, debutStage, params.ageRule);
  const wearDrawnOutfit = ageStage === "adult" ||
    (role.outfitsFitYoungForms === true && displayedDebutStage(debutStage, params.ageRule) === "post");
  const resolvedScene = sceneCode || role.defaultScene || "stage";
  const key = getCacheKey(role.roleNum, safeOutfitIdx, resolvedScene, poseId, ageStage, wearDrawnOutfit, blink);

  const hit = dioramaCache.get(key);
  if (hit) {
    // Refresh LRU order
    dioramaCache.delete(key);
    dioramaCache.set(key, hit);
    return hit;
  }

  const surface = renderDiorama({
    sceneCode: resolvedScene,
    role,
    outfitId,
    ageStage,
    wearDrawnOutfit,
    poseId,
    blink,
  }) as PixelSurface;

  if (dioramaCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = dioramaCache.keys().next().value;
    if (oldestKey !== undefined) {
      dioramaCache.delete(oldestKey);
    }
  }
  dioramaCache.set(key, surface);
  return surface;
}

export function drawOriginalOutfitCover(canvas: HTMLCanvasElement, role: DioramaRenderParams["role"]) {
  const outfit = role.outfits.find(o => o.tag === "原始造型") ?? role.outfits.find(o => o.id === "orig") ?? role.outfits[0];
  if (!outfit) return;
  const sprite = renderCharacterToLayer(role, { outfitId: outfit.id, ageStage: "adult", poseId: 0 });
  const cover = new PixelSurface(sprite.w, sprite.h);
  cover.blitWithOutline(sprite, 0, 0, role.outline);
  cover.drawToCanvas(canvas);
}

export function drawDioramaToCanvas(
  canvas: HTMLCanvasElement,
  params: DioramaRenderParams,
): void {
  const surface = renderCardDioramaSurface(params);
  surface.drawToCanvas(canvas);
}

export function clearDioramaCache(): void {
  dioramaCache.clear();
}
