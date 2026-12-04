import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { ContentIndexManifest, FactionShardPack } from "../lib/content-types";
import { PIXEL_H, PIXEL_W, renderCardDioramaSurface, SCENE_META } from "./pixel-diorama";

const CONTENT_DIR = resolve(process.cwd(), "public/content");

describe("HD-2D pixel diorama renderer", () => {
  it("shows Joi's drawn outfits at drawable ages and keeps pre-debut clothing separate", () => {
    const index: ContentIndexManifest = JSON.parse(readFileSync(resolve(CONTENT_DIR, "index.json"), "utf8"));
    const pack: FactionShardPack = JSON.parse(readFileSync(resolve(CONTENT_DIR, index.shards.nijisanji.path), "utf8"));
    const joi = pack.roles.find(entry => entry.id === "vt-0247")!;
    expect(joi.dna.outfits.map(outfit => outfit.id)).toEqual(expect.arrayContaining(["orig", "winter_glasses", "green_romper", "berry_dress"]));
    function frames(months: number, stage: "post" | "pre" | "unknown") {
      return joi.dna.outfits.map((_, outfitIdx) => renderCardDioramaSurface({
        role: joi.dna, ageRule: joi.ageRule, outfitIdx, sceneCode: "classroom", poseId: 0,
        ageOrStage: months, debutStage: stage,
      }).buf.join(","));
    }
    for (const month of [0, 35, 36, 120, 168]) {
      const dressed = frames(month, "post");
      expect(new Set(dressed).size).toBe(joi.dna.outfits.length);
      const casual = frames(month, "pre");
      expect(new Set(casual).size).toBe(1);
      expect(casual[0]).not.toBe(dressed[0]);
      expect(frames(month, "unknown")).toEqual(dressed);
    }
    expect(frames(35, "post")[0]).not.toBe(frames(36, "post")[0]);
  });

  it("renders every published role and outfit at 144x76 without errors", () => {
    const index = JSON.parse(
      readFileSync(resolve(CONTENT_DIR, "index.json"), "utf8"),
    ) as ContentIndexManifest;

    const shardNames = Object.keys(index.shards) as Array<keyof typeof index.shards>;
    const seenRoleNums = new Set<number>();
    let totalRenderedOutfits = 0;

    for (const shardKey of shardNames) {
      const shardPath = resolve(CONTENT_DIR, index.shards[shardKey].path);
      const shard = JSON.parse(readFileSync(shardPath, "utf8")) as FactionShardPack;

      for (const entry of shard.roles) {
        if (seenRoleNums.has(entry.roleNum)) continue;
        seenRoleNums.add(entry.roleNum);

        for (let outfitIdx = 0; outfitIdx < entry.dna.outfits.length; outfitIdx++) {
          const surface = renderCardDioramaSurface({
            role: entry.dna,
            outfitIdx,
            sceneCode: entry.dna.defaultScene || "stage",
            poseId: outfitIdx % 10,
            ageOrStage: outfitIdx === 0 ? 228 : 204,
            debutStage: outfitIdx === 0 ? "post" : "pre",
          });

          expect(surface.w).toBe(PIXEL_W);
          expect(surface.h).toBe(PIXEL_H);
          expect(surface.buf.length).toBe(PIXEL_W * PIXEL_H);
          // Verify non-empty rendered frame (contains painted pixels)
          let painted = 0;
          for (let i = 0; i < surface.buf.length; i++) {
            if (surface.buf[i] !== null) painted++;
          }
          expect(painted).toBeGreaterThan(PIXEL_W * 20);
          totalRenderedOutfits++;
        }
      }
    }

    expect(seenRoleNums.size).toBe(index.roleCount);
    expect(totalRenderedOutfits).toBe(index.outfitCount);
    expect(SCENE_META.length).toBe(48);
  });
});
