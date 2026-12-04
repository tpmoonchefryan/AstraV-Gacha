import type { RoleAgeRule } from "../lib/content-types";

const HUMAN_LIFESPAN_MONTHS = 100 * 12;
const HUMAN_DEBUT_MONTHS = 18 * 12;
const UNVERIFIED_ACTIVE_AGE_MONTHS = 25 * 12;

/** A profile may document a human-sized debut as well as a much longer later lifespan. */
export function usesDebutScale(rule?: RoleAgeRule): boolean {
  if (rule?.debutAgeMonths === undefined) return false;
  return rule.proportionalLifespan === true || Math.max(
    rule.debutAgeMonths, rule.settingAgeMonths ?? 0, rule.pool?.at(-1)?.[1] ?? 0,
  ) > HUMAN_LIFESPAN_MONTHS;
}

/** Every whole month from birth through this endpoint is drawable, including on older cached shards. */
export function ageLimitMonths(rule?: RoleAgeRule): number {
  const retired = rule?.activity === "graduated" || rule?.activity === "ended";
  const current = rule?.settingAgeMonths;
  const debut = rule?.debutAgeMonths;
  if (debut !== undefined && usesDebutScale(rule)) {
    return retired ? debut : Math.min(debut, current ?? debut);
  }
  // Older packs can contain a generated 100-year pool even when no age was documented.
  if (!retired) return current ?? debut ?? UNVERIFIED_ACTIVE_AGE_MONTHS;
  return Math.max(debut ?? HUMAN_LIFESPAN_MONTHS, current ?? 0, rule.pool?.at(-1)?.[1] ?? 0);
}

/** Select both the sprite and age-appropriate writing from the same drawn month. */
export function growthAtMonth(months: number, rule?: RoleAgeRule): {
  form: "infant" | "youth" | "debut";
  childhoodCopy: boolean;
} {
  const debut = rule?.debutAgeMonths ?? HUMAN_DEBUT_MONTHS;
  if (months >= debut) return { form: "debut", childhoodCopy: false };
  const humanMonths = usesDebutScale(rule) ? months * HUMAN_DEBUT_MONTHS / debut : months;
  if (humanMonths < 36) return { form: "infant", childhoodCopy: false };
  return { form: "youth", childhoodCopy: humanMonths < 132 };
}
