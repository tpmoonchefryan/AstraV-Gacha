import type { CollectibleEmblemKind } from "@tcrn/ui-react/approved";
import type { PackScopeKind, PackTier } from "../engine/types";
import type { FactionWalletId, StardustLangCode } from "./content-types";

export interface PackVisualStyle {
  palette: {
    base: string;
    accent: string;
    foil: string;
  };
  crest: CollectibleEmblemKind;
  topTag: string;
}

const ALL_TIER_STYLES: Record<PackTier, { base: string; accent: string; foil: string; topTag: string }> = {
  base: { base: "#133c3b", accent: "#5cb5aa", foil: "#e8d5a3", topTag: "STANDARD" },
  advanced: { base: "#143652", accent: "#80b3d4", foil: "#d8ecf8", topTag: "ALL POOL" },
  rare: { base: "#351d52", accent: "#c3a6e6", foil: "#efe6fa", topTag: "ALL POOL" },
  featured: { base: "#5c3905", accent: "#efd07e", foil: "#fff4cc", topTag: "ALL POOL" },
  special: { base: "#6b152c", accent: "#f5d896", foil: "#fff3e6", topTag: "ALL POOL" },
};

export const FACTION_PALETTE_SPECS: Record<
  FactionWalletId,
  { base: string; accent: string; foil: string; crest: CollectibleEmblemKind; topTag: string }
> = {
  NIJISANJI: {
    base: "#1b2b46",
    accent: "#d95264",
    foil: "#f0d7b8",
    crest: "prism",
    topTag: "NIJISANJI",
  },
  hololive: {
    base: "#123b58",
    accent: "#4db8e3",
    foil: "#dff5ff",
    crest: "tri_star",
    topTag: "HOLOLIVE",
  },
  "VSPO!": {
    base: "#211c37",
    accent: "#d63a7c",
    foil: "#f2cde0",
    crest: "crosshair",
    topTag: "VSPO!",
  },
  psplive: {
    base: "#252849",
    accent: "#8e73cc",
    foil: "#e8dff7",
    crest: "compass",
    topTag: "PSPLIVE",
  },
  繁星: {
    base: "#1a3833",
    accent: "#d4a64a",
    foil: "#f7ebca",
    crest: "constellation",
    topTag: "STARDUST",
  },
};

const BRANCH_PALETTES: Record<
  string,
  { base: string; accent: string; crest: CollectibleEmblemKind }
> = {
  // NIJISANJI branches
  "NIJISANJI JP": { base: "#1e3354", accent: "#e35d6a", crest: "prism" },
  "VirtuaReal Project": { base: "#14484f", accent: "#4dc4d1", crest: "prism" },
  "NIJISANJI EN": { base: "#1f2e52", accent: "#68d8c9", crest: "prism" },
  "NIJISANJI KR": { base: "#31345c", accent: "#eb8f70", crest: "prism" },
  "VirtuaReal Link": { base: "#2d4035", accent: "#dfb960", crest: "prism" },
  "NIJISANJI ID": { base: "#4d2430", accent: "#e69756", crest: "prism" },
  "NIJISANJI 上海": { base: "#233c4a", accent: "#95cbd0", crest: "prism" },
  "NIJISANJI 台北": { base: "#4e3325", accent: "#eab052", crest: "prism" },
  "VirtuaReal Star": { base: "#322650", accent: "#f2c45a", crest: "prism" },
  VOIZ: { base: "#213f38", accent: "#74d98d", crest: "prism" },
  "NIJISANJI IN": { base: "#154266", accent: "#8ac97e", crest: "prism" },
  Bilibili: { base: "#24404f", accent: "#ea8296", crest: "prism" },
  // hololive branches
  "hololive JP": { base: "#143e59", accent: "#5bb0c7", crest: "tri_star" },
  "hololive EN": { base: "#23254f", accent: "#9b8ae8", crest: "tri_star" },
  "HOLOSTARS JP": { base: "#183342", accent: "#f0c259", crest: "tri_star" },
  "HOLOSTARS EN": { base: "#341e36", accent: "#e68522", crest: "tri_star" },
  "hololive DEV_IS": { base: "#232b38", accent: "#e26549", crest: "tri_star" },
  "hololive ID": { base: "#5e2534", accent: "#e87a78", crest: "tri_star" },
  "hololive CN": { base: "#214742", accent: "#7ca198", crest: "tri_star" },
  "hololive（品牌整合后）": { base: "#1c4261", accent: "#ebe3a8", crest: "tri_star" },
  "hololive（整合后）": { base: "#1c4261", accent: "#ebe3a8", crest: "tri_star" },
  holoAN: { base: "#223242", accent: "#7cd2e3", crest: "tri_star" },
  "INoNaKa Music": { base: "#1d2240", accent: "#b874eb", crest: "tri_star" },
  // VSPO! branches
  "VSPO! JP": { base: "#2a1b3d", accent: "#eb4667", crest: "crosshair" },
  "VSPO! EN": { base: "#1e224a", accent: "#8a42d6", crest: "crosshair" },
  "VSPO! CN": { base: "#18363e", accent: "#49b9de", crest: "crosshair" },
};

const STARDUST_LANG_PALETTES: Record<
  StardustLangCode,
  { base: string; accent: string }
> = {
  ZH: { base: "#24404f", accent: "#ea8296" },
  JA: { base: "#31344d", accent: "#e3be80" },
  EN: { base: "#172d4a", accent: "#95cbd0" },
};

export function resolvePackVisual(
  tier: PackTier,
  scope: PackScopeKind,
  opts?: {
    isOshiPick?: boolean;
    isFree?: boolean;
    walletHint?: FactionWalletId;
  },
): PackVisualStyle {
  const isOshi = opts?.isOshiPick || scope.type === "oshi";
  if (isOshi) {
    if (opts?.walletHint) {
      const f = FACTION_PALETTE_SPECS[opts.walletHint];
      return {
        palette: { base: f.base, accent: f.accent, foil: f.foil },
        crest: "crown",
        topTag: "OSHI PICK",
      };
    }
    return {
      palette: { base: "#45182d", accent: "#e06d88", foil: "#f7dfad" },
      crest: "crown",
      topTag: "OSHI PICK",
    };
  }

  if (scope.type === "all") {
    const s = ALL_TIER_STYLES[tier];
    return {
      palette: { base: s.base, accent: s.accent, foil: s.foil },
      crest: "radio",
      topTag: opts?.isFree ? "FREE" : s.topTag,
    };
  }

  if (scope.type === "faction") {
    const f = FACTION_PALETTE_SPECS[scope.wallet];
    return {
      palette: { base: f.base, accent: f.accent, foil: f.foil },
      crest: f.crest,
      topTag: opts?.isFree ? "FREE" : f.topTag,
    };
  }

  if (scope.type === "virtuarealWelcome") {
    const { base, accent, crest } = BRANCH_PALETTES["VirtuaReal Project"];
    return { palette: { base, accent, foil: FACTION_PALETTE_SPECS.NIJISANJI.foil }, crest, topTag: "VirtuaReal" };
  }
  if (scope.type === "branch") {
    const f = FACTION_PALETTE_SPECS[scope.wallet];
    const b = BRANCH_PALETTES[scope.branch];
    return {
      palette: {
        base: b?.base ?? f.base,
        accent: b?.accent ?? f.accent,
        foil: "#efe8d8",
      },
      crest: b?.crest ?? f.crest,
      topTag: opts?.isFree ? "FREE" : f.topTag,
    };
  }

  if (scope.type === "stardustLang") {
    const sl = STARDUST_LANG_PALETTES[scope.lang];
    return {
      palette: { base: sl.base, accent: sl.accent, foil: "#f7ebca" },
      crest: "constellation",
      topTag: opts?.isFree ? "FREE" : "STARDUST",
    };
  }

  const fallback = ALL_TIER_STYLES[tier];
  return {
    palette: { base: fallback.base, accent: fallback.accent, foil: fallback.foil },
    crest: "radio",
    topTag: opts?.isFree ? "FREE" : fallback.topTag,
  };
}
