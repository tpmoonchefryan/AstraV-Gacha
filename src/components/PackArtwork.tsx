import { useMemo, type ComponentPropsWithRef } from "react";
import { fitPackText } from "../render/pack-text";
import { FoilPack, renderCollectiblePackSvg, type CollectibleRarity } from "@tcrn/ui-react/approved";
import type { PackVisualStyle } from "../lib/pack-palette";
import type { LocalizedPackDisplay } from "../i18n/collectibles-copy";

interface PackArtwork {
  rarity: CollectibleRarity;
  visual: PackVisualStyle;
  display: LocalizedPackDisplay;
}

function usePackImage({ rarity, visual, display }: PackArtwork) {
  const { base, accent, foil } = visual.palette;
  const { crest, topTag } = visual;
  const { title, subtitle, countLabel, tierPillLabel } = display;
  return useMemo(() => {
    const svg = renderCollectiblePackSvg({
      uid: "pack", rarity, baseHex: base, accentHex: accent, foilHex: foil,
      crest, topTag, title, subtitle, countLabel, tierPillLabel,
    });
    return "data:image/svg+xml," + encodeURIComponent(fitPackText(svg, title, subtitle));
  }, [rarity, base, accent, foil, crest, topTag, title, subtitle, countLabel, tierPillLabel]);
}

export function PackThumbnail(props: PackArtwork) {
  const src = usePackImage(props);
  return <img className="av-pack-thumbnail" src={src} alt="" width="240" height="346" loading="lazy" decoding="async" />;
}


export function TearablePack({ rarity, visual, display, ...props }: PackArtwork & Omit<ComponentPropsWithRef<typeof FoilPack>, "title">) {
  const src = usePackImage({ rarity, visual, display });
  const surface = useMemo(() =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 346" width="100%" height="100%"><image href="${src}" width="240" height="346"/></svg>`,
  [src]);
  return <FoilPack {...props} rarity={rarity} customSvg={surface} title={display.title} />;
}
