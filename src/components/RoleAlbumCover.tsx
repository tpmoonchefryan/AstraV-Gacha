import { useEffect, useRef } from "react";
import type { RoleDetailEntry } from "../lib/content-types";
import { drawOriginalOutfitCover } from "../render/pixel-diorama";

const coverLoads = new WeakMap<Element, () => void>();
let observer: IntersectionObserver | undefined;

function observeCover(canvas: HTMLCanvasElement, load: () => void) {
  if (typeof IntersectionObserver === "undefined") {
    load();
    return;
  }
  observer ??= new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer?.unobserve(entry.target);
      coverLoads.get(entry.target)?.();
      coverLoads.delete(entry.target);
    }
  }, { rootMargin: "96px" });
  coverLoads.set(canvas, load);
  observer.observe(canvas);
}

export function RoleAlbumCover({ roleNum, ensureDetail }: {
  roleNum: number;
  ensureDetail: (num: number) => Promise<RoleDetailEntry | null>;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let active = true;
    async function load() {
      try {
        const detail = await ensureDetail(roleNum);
        if (active && canvas && detail) drawOriginalOutfitCover(canvas, detail.dna);
      } catch {
        if (active) window.addEventListener("online", load, { once: true });
      }
    }
    observeCover(canvas, load);
    return () => {
      active = false;
      observer?.unobserve(canvas);
      coverLoads.delete(canvas);
      window.removeEventListener("online", load);
    };
  }, [ensureDetail, roleNum]);
  return <canvas ref={ref} width={48} height={48} data-album-role={roleNum} aria-hidden="true" />;
}
