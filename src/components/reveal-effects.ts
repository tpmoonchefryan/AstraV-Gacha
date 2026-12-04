import type { AnimationEvent } from "react";

// Omitted labels fall back to the design system's demo copy.
export const visualOnlyCutIn = { sr: "", ssr: "", ur: "" } as const;

export function omitEmptyCutInCaption(event: AnimationEvent<HTMLElement>) {
  if (event.animationName === "tcrnStampBanner" && event.target instanceof HTMLElement && !event.target.textContent) {
    event.target.remove();
  }
}
