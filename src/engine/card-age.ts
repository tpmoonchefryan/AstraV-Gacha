import type { AgeStage, RoleAgeRule } from "../lib/content-types";
import { randInt, type RngSource } from "./rng";
import { ageLimitMonths } from "./age-policy";
import type { DebutStage } from "./types";

// The upper half of the existing 32-bit field is reserved for stage identifiers.
// These assignments and a released role's epoch must remain stable for gifts and saves.
export const AGE_STAGE_CODES: Readonly<Record<AgeStage, number>> = {
  undisclosed: 0xbfff0000,
  ageless: 0xbfff0001,
  adult: 0xbfff0002,
  ancient: 0xbfff0003,
  unspecified: 0xbfff0004,
  unborn: 0xbfff0005,
  tensOfThousands: 0xbfff0006,
};
export const EPOCH_AGE_BASE = 0xc0000000;
const EPOCH_SIZE = 0x04000000;
export const MINIMUM_AGE_BASE = 0xa0000000;
export const WIDE_AGE_TAG = 0x100000000;
export const MAX_WIDE_MONTHS = 2 ** 39 - 1;

export function decodeAgeMonths(value: number, rule?: RoleAgeRule): number | undefined {
  if (value < 0x80000000) return value;
  if (value >= WIDE_AGE_TAG) {
    const months = value - WIDE_AGE_TAG;
    return months >= 0x80000000 && months <= MAX_WIDE_MONTHS ? months : undefined;
  }
  if (value >= EPOCH_AGE_BASE) {
    const offset = value - EPOCH_AGE_BASE;
    const origin = rule?.epochs?.[Math.floor(offset / EPOCH_SIZE)];
    if (origin !== undefined) return origin + offset % EPOCH_SIZE;
  }
  return undefined;
}

function encodeAgeMonths(months: number, rule?: RoleAgeRule): number {
  if (months < 0x80000000) return months;
  const slot = rule?.epochs?.findIndex(start => months >= start && months - start < EPOCH_SIZE) ?? -1;
  if (rule?.epochs && slot >= 0) return EPOCH_AGE_BASE + slot * EPOCH_SIZE + (months - rule.epochs[slot]);
  if (months > MAX_WIDE_MONTHS) throw new Error("Age outside the supported save range");
  return WIDE_AGE_TAG + months;
}

function monthIndex(rng: RngSource, count: number): number {
  if (count <= WIDE_AGE_TAG) return randInt(rng, 0, count - 1);
  // Two words preserve sub-year resolution even with a 32-bit random source.
  const high = Math.floor(rng() * 0x200000);
  const low = Math.floor(rng() * WIDE_AGE_TAG);
  const fraction = (high * WIDE_AGE_TAG + low) / 2 ** 53;
  return Math.min(count - 1, Math.floor(fraction * count));
}

export function drawCardAge(rule: RoleAgeRule | undefined, rng: RngSource): {
  ageOrStage: number;
  debutStage: DebutStage;
} {
  const months = monthIndex(rng, ageLimitMonths(rule) + 1);
  const debut = rule?.debutAgeMonths;
  return { ageOrStage: encodeAgeMonths(months, rule), debutStage: debut !== undefined && months < debut ? "pre" : "post" };
}

/** Old snapshots with an unverified debut keep their frozen age and use the current identity rule. */
export function displayedDebutStage(stored: DebutStage, rule?: RoleAgeRule): DebutStage {
  return stored === "unknown" && rule?.debutAgeMonths === undefined ? "post" : stored;
}
