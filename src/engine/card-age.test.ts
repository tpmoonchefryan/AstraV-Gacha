import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { formatCardAge } from "../i18n/card-age";
import type { ContentIndexManifest, FactionShardPack, RoleAgeRule } from "../lib/content-types";
import { AGE_STAGE_CODES, decodeAgeMonths, displayedDebutStage, drawCardAge, MAX_WIDE_MONTHS, WIDE_AGE_TAG } from "./card-age";
import { ageLimitMonths, growthAtMonth, usesDebutScale } from "./age-policy";
import { resolveRenderAgeStage } from "../render/pixel-diorama";
import { decodeCard33, decodeGift29, encodeCard33, encodeGift29, exportCompressedSave, importCompressedSave, parseSaveJson, serializeSaveJson } from "./storage";
import { createInitialSaveState } from "./economy";
import type { FrozenCardRecord } from "./types";

const index: ContentIndexManifest = JSON.parse(readFileSync("public/content/index.json", "utf8"));
const catalog: Record<string, RoleAgeRule> = {};
for (const shard of Object.values(index.shards)) {
  const pack: FactionShardPack = JSON.parse(readFileSync("public/content/" + shard.path, "utf8"));
  for (const role of pack.roles) {
    if (role.ageRule) catalog[role.id] = role.ageRule;
  }
}
const last = () => 1 - Number.EPSILON;

function rollAt(month: number, cap: number) {
  const size = cap + 1;
  if (size <= WIDE_AGE_TAG) return () => (month + 0.5) / size;
  const midpoint = ((BigInt(month) * 2n + 1n) << 52n) / BigInt(size);
  const words = [Number(midpoint >> 32n) / 0x200000, Number(midpoint & 0xffffffffn) / WIDE_AGE_TAG];
  return () => words.shift()!;
}

const sampleCard: FrozenCardRecord = {
  roleNum: 187, serialSeq: 62, tier: "SSR", outfitIdx: 1, stats: [100,80,91,74,87,96],
  overall: 88, favorite: true, actId: 1, poseId: 2, sceneId: 7, backingId: 4, wishId: 3,
  talentIds: [5,9,0,0], ageOrStage: 0, debutStage: "post",
};

describe("character age at the moment of the draw", () => {
  it("admits each of Hazel's 193 months, including on older cached content", () => {
    const hazel = catalog["vt-0271"];
    for (const rule of [hazel, { ...hazel, pool: [[180,192]] as const }]) {
      for (let month = 0; month <= 192; month++) {
        expect(drawCardAge(rule, rollAt(month, 192))).toEqual({
          ageOrStage: month, debutStage: month < 192 ? "pre" : "post",
        });
      }
    }
    expect(formatCardAge(0, "zh", hazel)).toBe("0个月");
    expect(formatCardAge(240, "zh", hazel)).toBe("20岁"); // An older frozen card.
  });

  it("draws from birth through the applicable cap across the complete authored catalogue", () => {
    expect(Object.keys(catalog)).toHaveLength(index.roleCount);
    for (const rule of Object.values(catalog)) {
      const max = ageLimitMonths(rule);
      if (rule.activity === "active" && rule.settingAgeMonths !== undefined) expect(max).toBeLessThanOrEqual(rule.settingAgeMonths);
      for (const age of [0, Math.floor(max / 2), max]) {
        const drawn = drawCardAge(rule, rollAt(age, max));
        expect(decodeAgeMonths(drawn.ageOrStage, rule)).toBe(age);
        expect(drawn.debutStage).toBe(rule.debutAgeMonths !== undefined && age < rule.debutAgeMonths ? "pre" : "post");
      }
    }
    expect(drawCardAge({ activity: "active", settingAgeMonths: 0 }, last).ageOrStage).toBe(0);
  });

  it("caps an unverified active age at exactly 25 years, including cached and missing rules", () => {
    const oldPool = [[0, 1200]] as const;
    for (const rule of [catalog["vt-0015"], { activity: "hiatus", pool: oldPool } as const,
      { activity: "unknown", pool: oldPool } as const, undefined]) {
      for (let month = 0; month <= 300; month++) {
        expect(drawCardAge(rule, rollAt(month, 300))).toEqual({ ageOrStage: month, debutStage: "post" });
      }
      expect(drawCardAge(rule, last).ageOrStage).toBe(300);
    }
  });

  it("uses the published current age first and the debut age when the current age is unknown", () => {
    for (const [id, cap] of [["vt-0013", 324], ["vt-0247", 168], ["vt-0002", 3456],
      ["vt-0075", 180], ["vt-0251", 4], ["vt-0262", 240], ["vt-0119", 336]] as const) {
      const cached = { ...catalog[id], pool: [[0, 1200]] } as const;
      expect(drawCardAge(cached, last).ageOrStage).toBe(cap);
      expect(drawCardAge(cached, () => 0).ageOrStage).toBe(0);
    }
    expect(drawCardAge({ activity: "active", debutAgeMonths: 0 }, last)).toEqual({ ageOrStage: 0, debutStage: "post" });
  });

  it("allows retired characters to use their own lifespan beyond the active fallback", () => {
    for (const rule of [catalog["vt-0007"], catalog["vt-0136"]]) {
      for (let month = 0; month <= 1200; month++) {
        expect(drawCardAge(rule, rollAt(month, 1200))).toEqual({ ageOrStage: month, debutStage: "post" });
      }
      expect(displayedDebutStage("unknown", rule)).toBe("post");
    }
    const active = { activity: "active", settingAgeMonths: 192 } as const;
    expect(drawCardAge(active, last)).toEqual({ ageOrStage: 192, debutStage: "post" });
    expect(drawCardAge({ activity: "graduated", debutAgeMonths: 204, pool: [[204,204],[276,276]] }, rollAt(231, 276))).toEqual({ ageOrStage: 231, debutStage: "post" });
    expect(drawCardAge(catalog["vt-0026"], last).ageOrStage).toBe(60000);
    expect(drawCardAge(catalog["vt-0307"], last).ageOrStage).toBe(120000);
    expect(formatCardAge(AGE_STAGE_CODES.ageless, "en")).toBe("Ageless");
  });

  it("uses the 3/18 and 18/18 cutoffs for Gura's sprites and age-specific writing", () => {
    const gura = catalog["vt-0508"];
    expect(usesDebutScale(gura)).toBe(true);
    expect(ageLimitMonths(gura)).toBe(112332);
    for (const [month, sprite] of [[0,"infant"], [18721,"infant"], [18722,"pre"], [56166,"pre"], [112331,"pre"], [112332,"adult"]] as const) {
      const card = drawCardAge(gura, rollAt(month, 112332));
      expect(card).toEqual({ ageOrStage: month, debutStage: month < 112332 ? "pre" : "post" });
      expect(resolveRenderAgeStage(card.ageOrStage, card.debutStage, gura)).toBe(sprite);
    }
    expect(growthAtMonth(18722, gura)).toEqual({ form: "youth", childhoodCopy: true });
    expect(growthAtMonth(112331, gura)).toEqual({ form: "youth", childhoodCopy: false });
    expect(resolveRenderAgeStage(36, "post")).toBe("pre");
    expect(resolveRenderAgeStage(216, "post")).toBe("adult");
    expect(resolveRenderAgeStage(4, "post", catalog["vt-0251"])).toBe("adult");
    expect(resolveRenderAgeStage(0, "post", { activity: "active", debutAgeMonths: 0 })).toBe("adult");
  });

  it("preserves every month across the 32-bit boundary, epoch gaps, gifts and packed saves", () => {
    const rule = catalog["vt-0187"];
    expect(rule.epochs).toEqual([165816000000, 170376000000]);
    const cap = rule.debutAgeMonths!;
    for (const age of [0x7fffffff, 0x80000000, 0xffffffff, 0x100000000, 96000000001, 165839999999, 165840000000, cap - 1, cap]) {
      const moment = drawCardAge(rule, rollAt(age, cap));
      expect(decodeAgeMonths(moment.ageOrStage, rule)).toBe(age);
      expect(moment.debutStage).toBe(age < rule.debutAgeMonths! ? "pre" : "post");
      expect(resolveRenderAgeStage(moment.ageOrStage, moment.debutStage, rule)).toBe(age === cap ? "adult" : age * 6 < cap ? "infant" : "pre");
      const card = { ...sampleCard, ...moment };
      const tuple = encodeCard33(card), gift = encodeGift29(card);
      expect(tuple).toHaveLength(33);
      expect(gift).toHaveLength(47);
      expect(decodeCard33(tuple)).toMatchObject(card);
      expect(decodeGift29(gift)).toMatchObject({ ageOrStage: card.ageOrStage, stats: card.stats, debutStage: card.debutStage });
    }
    const high = { ...sampleCard, ageOrStage: MAX_WIDE_MONTHS + WIDE_AGE_TAG };
    expect(decodeCard33(encodeCard33(high))).toMatchObject(high);
    const legacyGift = "VG2-ALsBxW42ACtkUFtKV2AAAQIHBAADAAUACQAAAAAd_nw";
    const previous = decodeGift29(legacyGift);
    expect(encodeGift29({ ...previous, serialSeq: 62 })).toBe(legacyGift);
    expect(formatCardAge(previous.ageOrStage, "zh", rule)).toBe("14200000000岁");
  });

  it("keeps wide months and six stats through JSON and compressed cross-device saves", async () => {
    const card = { ...sampleCard, ageOrStage: WIDE_AGE_TAG + 96000000001 };
    const save = { ...createInitialSaveState(0), cards: [card], nextSerialSeq: 63 };
    const json = serializeSaveJson(save);
    expect(parseSaveJson(json).cards[0]).toEqual(card);
    expect(decodeCard33(Buffer.from(JSON.parse(json).cardsCompactB64, "base64url"))).toMatchObject(card);
    const imported = await importCompressedSave(await exportCompressedSave(save));
    expect(imported.cards[0]).toEqual(card);
  });
});
