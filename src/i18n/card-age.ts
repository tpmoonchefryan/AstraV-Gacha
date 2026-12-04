import type { LocaleCode } from "./types";
import { AGE_STAGE_CODES, decodeAgeMonths, MAX_WIDE_MONTHS, MINIMUM_AGE_BASE, WIDE_AGE_TAG } from "../engine/card-age";
import type { AgeStage, RoleAgeRule } from "../lib/content-types";

const ageUnits = {
  zh: { years: "岁", months: "个月", join: "", stage: "阶段" },
  en: { years: " yr", months: " mo", join: " ", stage: "Stage" },
  ja: { years: "歳", months: "か月", join: "", stage: "段階" },
  ko: { years: "세", months: "개월", join: " ", stage: "단계" },
};

const stageNames: Record<AgeStage, Record<LocaleCode, string>> = {
  undisclosed: { zh: "未公开", en: "Undisclosed", ja: "非公開", ko: "비공개" },
  unspecified: { zh: "未注明", en: "Unspecified", ja: "記載なし", ko: "미상" },
  ageless: { zh: "无年龄设定", en: "Ageless", ja: "年齢の概念なし", ko: "나이 개념 없음" },
  adult: { zh: "成年", en: "Adult", ja: "成人", ko: "성인" },
  ancient: { zh: "太古时期", en: "Primordial era", ja: "太古の時代", ko: "태고 시대" },
  unborn: { zh: "尚未出生", en: "Not yet born", ja: "誕生前", ko: "태어나기 전" },
  tensOfThousands: { zh: "数万岁", en: "Tens of thousands of years", ja: "数万歳", ko: "수만 세" },
};

export function formatCardAge(ageOrStage: number, locale: LocaleCode, rule?: RoleAgeRule): string {
  if (!Number.isSafeInteger(ageOrStage) || ageOrStage < 0 || ageOrStage > WIDE_AGE_TAG + MAX_WIDE_MONTHS) return "—";
  const units = ageUnits[locale];
  if (ageOrStage >= MINIMUM_AGE_BASE && ageOrStage < 0xb0000000) {
    const lower = formatCardAge(ageOrStage - MINIMUM_AGE_BASE, locale);
    return lower + ({ zh: "以上", en: "+", ja: "以上", ko: " 이상" }[locale]);
  }
  const age = decodeAgeMonths(ageOrStage, rule);
  if (age === undefined) {
    if (ageOrStage >= WIDE_AGE_TAG) return "—";
    const stage = (Object.keys(AGE_STAGE_CODES) as AgeStage[]).find((key) => AGE_STAGE_CODES[key] === ageOrStage);
    return stage ? stageNames[stage][locale] : `${units.stage} ${ageOrStage - 0x80000000}`;
  }
  const years = Math.floor(age / 12);
  const months = age % 12;
  if (!years) return months + units.months;
  return years + units.years + (months ? units.join + months + units.months : "");
}
