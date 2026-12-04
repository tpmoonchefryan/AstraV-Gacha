import { useEffect, useRef, useState } from "react";
import type { SpriteRoleDna } from "../../../src/lib/content-types";
import { PixelSurface, renderCharacterToLayer } from "../../../src/render/pixel-diorama-core";

const MAX_SPRITE_CACHE = 480;
const spriteSurfaceCache = new Map<string, PixelSurface>();

function renderOutlinedTransparentSprite(
  role: SpriteRoleDna,
  outfitId: string,
  poseId: number,
): PixelSurface {
  const key = `${role.id}|${outfitId}|${poseId}`;
  const cached = spriteSurfaceCache.get(key);
  if (cached) {
    // Refresh LRU order
    spriteSurfaceCache.delete(key);
    spriteSurfaceCache.set(key, cached);
    return cached;
  }

  const sprite = renderCharacterToLayer(role, {
    outfitId,
    ageStage: "adult",
    wearDrawnOutfit: true,
    poseId,
    blink: false,
  });
  const surface = new PixelSurface(sprite.w, sprite.h);
  surface.blitWithOutline(sprite, 0, 0, role.outline);

  if (spriteSurfaceCache.size >= MAX_SPRITE_CACHE) {
    const oldest = spriteSurfaceCache.keys().next().value;
    if (oldest !== undefined) spriteSurfaceCache.delete(oldest);
  }
  spriteSurfaceCache.set(key, surface);
  return surface;
}

export interface PixelSpriteProps {
  role: SpriteRoleDna;
  outfitId: string;
  poseId?: number;
  size?: number;
  eager?: boolean;
  label?: string;
  className?: string;
}

export function PixelSprite({
  role,
  outfitId,
  poseId = 0,
  size = 96,
  eager = false,
  label,
  className = "",
}: PixelSpriteProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [visible, setVisible] = useState<boolean>(eager);

  useEffect(() => {
    if (eager || visible) return;
    const node = canvasRef.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "220px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [eager, visible]);

  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const surface = renderOutlinedTransparentSprite(role, outfitId, poseId);
    surface.drawToCanvas(canvas);
  }, [visible, role, outfitId, poseId]);

  return (
    <canvas
      ref={canvasRef}
      width={48}
      height={48}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`ap-pixel-canvas ${className}`.trim()}
      style={{ inlineSize: size, blockSize: size }}
    />
  );
}
