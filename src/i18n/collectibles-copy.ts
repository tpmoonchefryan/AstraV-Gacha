import type {
  FactionWalletId,
  LocaleCode,
  StardustLangCode,
} from "../lib/content-types";
import type { PackScopeKind, PackTier, Rarity } from "../engine/types";
import { UI_DICTIONARIES } from "./dictionaries";

export interface LocalizedPackDisplay {
  eyebrow: string;
  title: string;
  heading: string;
  subtitle: string;
  tierPillLabel: string;
  countLabel: string;
}

export function formatPackDisplay(
  tier: PackTier,
  scope: PackScopeKind,
  locale: LocaleCode,
  count = 1,
  resolvedRoleName?: string,
): LocalizedPackDisplay {
  const dict = UI_DICTIONARIES[locale];
  const tierName = dict.packLabels.tierNames[tier];

  // English SSR pack is specifically "Premier Pack" per acceptance rule when tier is featured (SSR)
  const tierPillLabel =
    locale === "en" && tier === "featured" ? "Premier Pack" : tierName;

  let scopeTitle = dict.packLabels.allPool;
  let eyebrow: string = dict.appName;

  if (scope.type === "faction") {
    scopeTitle = dict.packLabels.factions[scope.wallet];
    eyebrow = scopeTitle;
  } else if (scope.type === "branch") {
    scopeTitle = formatBranchLabel(scope.branch, locale);
    eyebrow = dict.packLabels.factions[scope.wallet];
  } else if (scope.type === "stardustLang") {
    const langCode: StardustLangCode = scope.lang;
    scopeTitle = `${dict.packLabels.factions["繁星"]} · ${langCode}`;
    eyebrow = dict.packLabels.factions["繁星"];
  } else if (scope.type === "oshi") {
    scopeTitle = resolvedRoleName || dict.packLabels.oshiPick;
    eyebrow = dict.packLabels.oshiPick;
  } else if (scope.type === "virtuarealWelcome") {
    scopeTitle = dict.packLabels.virtuaRealWelcome;
    eyebrow = "VirtuaReal";
  }

  const countLabel =
    locale === "zh"
      ? `${count} 张`
      : locale === "ja"
        ? `${count}枚`
        : locale === "ko"
          ? `${count}장`
          : count === 1
            ? "1 CARD"
            : `${count} CARDS`;

  return {
    eyebrow,
    title: scopeTitle,
    heading: scope.type === "virtuarealWelcome" ? scopeTitle : `${scopeTitle} · ${tierPillLabel}`,
    subtitle: scope.type === "oshi" ? `${dict.packLabels.oshiPick} · ${tierName}` : tierName,
    tierPillLabel,
    countLabel,
  };
}

export function formatRarityLabel(rarity: Rarity, locale: LocaleCode): string {
  return UI_DICTIONARIES[locale].packLabels.rarityNames[rarity];
}

const BRANCH_LABELS: Record<string, Partial<Record<LocaleCode, string>>> = {
  "NIJISANJI 上海": { en: "NIJISANJI Shanghai", ja: "NIJISANJI Shanghai", ko: "NIJISANJI 상하이" },
  "NIJISANJI 台北": { en: "NIJISANJI Taipei", ja: "NIJISANJI Taipei", ko: "NIJISANJI 타이베이" },
  "hololive（品牌整合后）": { en: "hololive (Unified)", ja: "hololive（ブランド統合後）", ko: "hololive (브랜드 통합 후)" },
  "海外 · 日语": { en: "Global · Japanese", ja: "日本語圏", ko: "해외 · 일본어" },
  "海外 · 英语": { en: "Global · English", ja: "英語圏", ko: "해외 · 영어" },
  "QQ炫舞": { en: "QQ Dance", ja: "QQ Dance", ko: "QQ 댄스" },
  "SING女团": { en: "SING Girls", ja: "SING女団", ko: "SING 걸그룹" },
};

export function formatBranchLabel(branch: string, locale: LocaleCode): string {
  if (branch === "繁星") return UI_DICTIONARIES[locale].packLabels.factions["繁星"];
  return BRANCH_LABELS[branch]?.[locale] ?? branch;
}

export function formatWalletLabel(wallet: FactionWalletId, locale: LocaleCode): string {
  return UI_DICTIONARIES[locale].packLabels.factions[wallet];
}

export function formatEnvelopeCopy(locale: LocaleCode) {
  const dict = UI_DICTIONARIES[locale];
  return {
    eyebrow: dict.appName,
    title: dict.packLabels.envelopeHeading,
    tearLabel: dict.packLabels.envelopeSealAction,
  };
}
