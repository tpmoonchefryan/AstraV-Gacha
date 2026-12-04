import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { gzipSync, gunzipSync } from "node:zlib";
import type { ContentIndexManifest, SharedBasePack } from "../lib/content-types";
import { collectLevelRewards, createInitialSaveState } from "./economy";
import {
  SaveRepository,
  createMemorySaveDriver,
  decodeCard33,
  decodeGift29,
  encodeCard33,
  encodeGift29,
  exportCompressedSave,
  importCompressedSave,
  parseSaveJson,
  serializeSaveJson,
} from "./storage";
import type { FrozenCardRecord } from "./types";

const CONTENT_DIR = path.resolve(process.cwd(), "public/content");

describe("33/29-byte codecs, gzip migration, auto backup, & tx idempotency", () => {
  let shared: SharedBasePack;

  beforeAll(() => {
    const index = JSON.parse(
      fs.readFileSync(path.join(CONTENT_DIR, "index.json"), "utf8"),
    ) as ContentIndexManifest;
    shared = JSON.parse(
      fs.readFileSync(path.join(CONTENT_DIR, index.sharedBase.path), "utf8"),
    ) as SharedBasePack;
  });

  it("preserves unclaimed packs on transfer and spends them only once across concurrent claims", async () => {
    const source = { ...createInitialSaveState(0), pendingLevelRewards: { base: 6, rare: 1 } };
    const transferred = await importCompressedSave(await exportCompressedSave(source));
    expect(transferred.pendingLevelRewards).toEqual(source.pendingLevelRewards);
    const repo = new SaveRepository(createMemorySaveDriver());
    await repo.saveCurrent(transferred);
    await Promise.all([repo.updateCurrent(collectLevelRewards), repo.updateCurrent(collectLevelRewards)]);
    const after = await repo.loadCurrent();
    expect(after.pendingLevelRewards).toEqual({});
    expect(after.inventory.find(p => p.packId === "all:base")?.quantity).toBe(26);
    expect(after.inventory.find(p => p.packId === "all:rare")?.quantity).toBe(1);
    expect(() => parseSaveJson(JSON.stringify({ ...source, pendingLevelRewards: { rare: -1 } }))).toThrow();
  });

  it("preserves legacy inventories and allows concurrent tabs to spend the welcome pack only once", async () => {
    const driver = createMemorySaveDriver();
    const first = new SaveRepository(driver);
    const second = new SaveRepository(driver);
    const [initial] = await Promise.all([first.loadCurrent(0), second.loadCurrent(0)]);
    const pack = initial.inventory.find(p => p.scope.type === "virtuarealWelcome")!;
    const settle = (base: typeof initial) => ({
      nextState: base,
      result: { cards: [], xpGained: 0, levelsGained: 0, newAchievements: [], walletCredits: {} },
    });
    await Promise.all([first.beginDrawTransaction("first", pack.packId, 1), second.beginDrawTransaction("second", pack.packId, 1)]);
    const openings = await Promise.allSettled([first, second].map((repo, i) => repo.commitDrawTransaction({
      txId: i === 0 ? "first" : "second", packId: pack.packId, count: 1, applySettlement: settle,
    })));
    expect(openings.map(x => x.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect((await second.loadCurrent()).inventory.find(p => p.packId === pack.packId)?.quantity).toBe(0);
    const legacy = { ...initial, inventory: initial.inventory.filter(p => p.packId !== pack.packId) };
    await first.importAndBackup(JSON.stringify(legacy));
    expect((await second.loadCurrent()).inventory).toEqual(legacy.inventory);
    expect((await first.restoreBackup()).inventory.find(p => p.packId === pack.packId)?.quantity).toBe(0);
  });

  it("encodes and decodes exact 33-byte tuples including uint32 non-human ages & same-role variants", () => {
    const gura: FrozenCardRecord = {
      roleNum: 480,
      outfitIdx: 2,
      ageOrStage: 113904, // Exceeds uint16 (> 65535)
      tier: "UR",
      debutStage: "post",
      favorite: true,
      stats: [100, 100, 100, 100, 100, 100],
      overall: 100,
      actId: 88,
      poseId: 5,
      sceneId: 19,
      backingId: 11,
      wishId: 10480,
      talentIds: [106, 107, 108, 109],
      serialSeq: 90001,
    };

    const guraVariantN: FrozenCardRecord = {
      ...gura,
      outfitIdx: 0,
      ageOrStage: 210,
      tier: "N",
      debutStage: "pre",
      favorite: false,
      stats: [30, 30, 30, 30, 30, 30],
      overall: 30,
      talentIds: [0, 0, 0, 0],
      serialSeq: 90002,
    };

    const bytes1 = encodeCard33(gura);
    expect(bytes1.length).toBe(33);
    const decoded1 = decodeCard33(bytes1, shared.statTriggerTalents);
    expect(decoded1.roleNum).toBe(480);
    expect(decoded1.outfitIdx).toBe(2);
    expect(decoded1.ageOrStage).toBe(113904);
    expect(decoded1.tier).toBe("UR");
    expect(decoded1.favorite).toBe(true);
    expect(decoded1.stats).toEqual([100, 100, 100, 100, 100, 100]);
    expect(decoded1.overall).toBe(100);
    expect(decoded1.talentIds).toEqual([106, 107, 108, 109]);
    expect(decoded1.statTriggerTalentIds).toContain(536);
    expect(decoded1.serialSeq).toBe(90001);

    const decoded2 = decodeCard33(encodeCard33(guraVariantN));
    expect(decoded2.tier).toBe("N");
    expect(decoded2.debutStage).toBe("pre");
    expect(decoded2.overall).toBe(30);
    expect(decoded2.serialSeq).toBe(90002);
  });

  it("creates 29-byte VG2 gift codes and rejects tampered inputs", () => {
    const card: FrozenCardRecord = {
      roleNum: 271,
      outfitIdx: 1,
      ageOrStage: 240,
      tier: "SSR",
      debutStage: "post",
      favorite: false,
      stats: [88, 90, 92, 95, 86, 89],
      overall: 90,
      actId: 12,
      poseId: 3,
      sceneId: 7,
      backingId: 4,
      wishId: 1200,
      talentIds: [86, 87, 88, 0],
      serialSeq: 55,
    };
    const giftCode = encodeGift29(card);
    expect(giftCode.startsWith("VG2-")).toBe(true);
    expect(giftCode.slice(4).length).toBe(43);

    const unpacked = decodeGift29(giftCode, shared.statTriggerTalents);
    expect(unpacked.roleNum).toBe(271);
    expect(unpacked.stats).toEqual(card.stats);
    expect(unpacked.tier).toBe("SSR");

    const tampered =
      giftCode.slice(0, -1) + (giftCode.endsWith("A") ? "B" : "A");
    expect(() => decodeGift29(tampered)).toThrow();
  });

  it("round-trips JSON & VTG2G compressed saves, creates backup on overwrite, and rejects invalid imports", async () => {
    const repo = new SaveRepository(createMemorySaveDriver());
    const initial = await repo.loadCurrent(1000);
    const modified = {
      ...initial,
      level: 14,
      cards: [
        {
          roleNum: 1,
          outfitIdx: 0,
          ageOrStage: 240,
          tier: "SR" as const,
          debutStage: "post" as const,
          favorite: true,
          stats: [70, 72, 74, 76, 70, 70] as const,
          overall: 72,
          actId: 1,
          poseId: 0,
          sceneId: 2,
          backingId: 1,
          wishId: 10001,
          talentIds: [61, 62, 0, 0] as const,
          serialSeq: 1,
        },
      ],
    };
    await repo.saveCurrent(modified);

    const compressed = await exportCompressedSave(modified);
    expect(compressed.startsWith("VTG2G.")).toBe(true);
    const unpacked = await importCompressedSave(compressed);
    expect(unpacked.level).toBe(14);
    expect(unpacked.cards).toHaveLength(1);

    const otherSave = createInitialSaveState(2000);
    const otherJson = serializeSaveJson({ ...otherSave, level: 3 });

    // Invalid save throws and preserves current state
    await expect(repo.importAndBackup("{bad-json")).rejects.toThrow();
    expect((await repo.loadCurrent()).level).toBe(14);

    // Valid overwrite saves pre-import backup and allows one-click restore
    await repo.importAndBackup(otherJson);
    expect((await repo.loadCurrent()).level).toBe(3);
    expect(await repo.hasBackup()).toBe(true);

    const restored = await repo.restoreBackup();
    expect(restored.level).toBe(14);
    expect(restored.cards).toHaveLength(1);
    expect(parseSaveJson(serializeSaveJson(restored)).level).toBe(14);
  });

  it("exchanges standard gzip codes with browsers missing either compression API", async () => {
    const save = { ...createInitialSaveState(1000), level: 17, pendingLevelRewards: { rare: 2 } };
    const json = serializeSaveJson(save);
    const legacyCode = "VTG2G." + gzipSync(json).toString("base64url");
    try {
      vi.stubGlobal("CompressionStream", undefined);
      const code = await exportCompressedSave(save);
      expect(gunzipSync(Buffer.from(code.slice(6), "base64url")).toString()).toBe(json);
      expect(await importCompressedSave(code)).toEqual(save);
      vi.stubGlobal("DecompressionStream", undefined);
      expect(await importCompressedSave(legacyCode)).toEqual(save);
      const damaged = gzipSync(json);
      damaged[damaged.length - 8] ^= 1;
      const repo = new SaveRepository(createMemorySaveDriver(save));
      await expect(repo.importAndBackup("VTG2G." + damaged.toString("base64url"))).rejects.toThrow();
      expect(await repo.loadCurrent()).toEqual(save);
      expect(await repo.hasBackup()).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("keeps pack inventory on aborted offline draws and deduplicates committed txId retries", async () => {
    const repo = new SaveRepository(createMemorySaveDriver());
    await repo.loadCurrent(5000);

    // Abort when offline dependency missing -> inventory stays 20
    await repo.beginDrawTransaction("tx-miss-1", "all:base", 1, 5001);
    const afterAbort = await repo.abortDrawTransaction("tx-miss-1");
    expect(afterAbort.inventory.find((e) => e.packId === "all:base")?.quantity).toBe(20);
    expect(afterAbort.cards).toHaveLength(0);

    // Commit txId once -> quantity becomes 19, cards becomes 1
    await repo.beginDrawTransaction("tx-ok-1", "all:base", 1, 5002);
    const first = await repo.commitDrawTransaction({
      txId: "tx-ok-1",
      packId: "all:base",
      count: 1,
      applySettlement: (base) => {
        const card: FrozenCardRecord = {
          roleNum: 1,
          outfitIdx: 0,
          ageOrStage: 240,
          tier: "N",
          debutStage: "post",
          favorite: false,
          stats: [30, 30, 30, 30, 30, 30],
          overall: 30,
          actId: 1,
          poseId: 0,
          sceneId: 1,
          backingId: 0,
          wishId: 1,
          talentIds: [0, 0, 0, 0],
          serialSeq: base.nextSerialSeq,
        };
        return {
          nextState: {
            ...base,
            nextSerialSeq: base.nextSerialSeq + 1,
            cards: [...base.cards, card],
          },
          result: {
            cards: [card],
            xpGained: 1,
            levelsGained: 0,
            newAchievements: [],
            walletCredits: { NIJISANJI: 1 },
          },
        };
      },
    });
    expect(first.deduplicated).toBe(false);
    expect(first.state.inventory.find((e) => e.packId === "all:base")?.quantity).toBe(19);
    expect(first.state.cards).toHaveLength(1);

    // Retry same txId -> returns deduplicated=true, does NOT deduct again or append 2nd card
    const retry = await repo.commitDrawTransaction({
      txId: "tx-ok-1",
      packId: "all:base",
      count: 1,
      applySettlement: () => {
        throw new Error("Should not re-run settlement on duplicate txId");
      },
    });
    expect(retry.deduplicated).toBe(true);
    expect(retry.state.inventory.find((e) => e.packId === "all:base")?.quantity).toBe(19);
    expect(retry.state.cards).toHaveLength(1);
    expect(retry.result.cards).toHaveLength(1);
  });
});
