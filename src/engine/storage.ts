import { LEVEL_REWARD_TIERS } from "./types";
import type {
  RoleIndexEntry,
  TalentStatGuard,
  UniversalTalentEntry,
} from "../lib/content-types";
import { computeTriggeredTalentIds } from "./gacha";
import { MAX_WIDE_MONTHS, WIDE_AGE_TAG } from "./card-age";
import { consumePackFromInventory, createInitialSaveState } from "./economy";
import type {
  DebutStage,
  DrawBatchResult,
  FrozenCardRecord,
  Rarity,
  SaveStateV2,
} from "./types";

const RARITY_LIST: readonly Rarity[] = ["N", "R", "SR", "SSR", "UR"];
const STAGE_LIST: readonly DebutStage[] = ["pre", "post", "unknown"];
const WIDE_AGE_FLAG = 0x40;

const DB_NAME = "astrav-gacha";
const STORE_NAME = "saves";
const DB_VERSION = 2;

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") +
    "=".repeat((4 - (text.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function crc24(bytes: Uint8Array): number {
  let crc = 0xb704ce;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i] << 16;
    for (let j = 0; j < 8; j++) {
      crc <<= 1;
      if (crc & 0x1000000) {
        crc ^= 0x1864cfb;
      }
    }
  }
  return crc & 0xffffff;
}

/**
 * Encodes a frozen card record into an exact 33-byte tuple:
 * 0..1 roleNum (u16), 2 outfitIdx (u8), 3..6 ageOrStage (u32), 7 metaBits (u8),
 * 8..13 stats[6] (6*u8), 14..15 actId (u16), 16 poseId (u8), 17 sceneId (u8),
 * 18 backingId (u8), 19..20 wishId (u16), 21..28 talentIds[4] (4*u16),
 * 29..32 serialSeq (u32).
 */
export function encodeCard33(card: FrozenCardRecord): Uint8Array {
  const buf = new Uint8Array(33);
  const view = new DataView(buf.buffer);

  view.setUint16(0, card.roleNum & 0xffff, false);
  view.setUint8(2, card.outfitIdx & 0xff);
  const wide = card.ageOrStage >= WIDE_AGE_TAG;
  const age = wide ? card.ageOrStage - WIDE_AGE_TAG : card.ageOrStage;
  if (!Number.isSafeInteger(age) || age < 0 || (wide && (age < 0x80000000 || age > MAX_WIDE_MONTHS))) {
    throw new Error("Unrepresentable card age");
  }
  view.setUint32(3, age % WIDE_AGE_TAG, false);

  const tierIdx = Math.max(0, RARITY_LIST.indexOf(card.tier)) & 0x07;
  const stageIdx = Math.max(0, STAGE_LIST.indexOf(card.debutStage)) & 0x03;
  const favBit = card.favorite ? 1 : 0;
  // Six stats are always 0–100. In wide tuples their spare high bits and meta bit 7
  // carry the upper seven month bits without changing the 33-byte card or 29-byte gift.
  const high = wide ? Math.floor(age / WIDE_AGE_TAG) : 0;
  view.setUint8(7, tierIdx | (stageIdx << 3) | (favBit << 5) | (wide ? WIDE_AGE_FLAG : 0) | ((high & 0x40) << 1));

  for (let i = 0; i < 6; i++) {
    view.setUint8(8 + i, card.stats[i] | (((high >> i) & 1) << 7));
  }

  view.setUint16(14, card.actId & 0xffff, false);
  view.setUint8(16, card.poseId & 0xff);
  view.setUint8(17, card.sceneId & 0xff);
  view.setUint8(18, card.backingId & 0xff);
  view.setUint16(19, card.wishId & 0xffff, false);

  for (let i = 0; i < 4; i++) {
    view.setUint16(21 + i * 2, (card.talentIds[i] ?? 0) & 0xffff, false);
  }
  view.setUint32(29, card.serialSeq >>> 0, false);

  return buf;
}

export function decodeCard33(
  bytes: Uint8Array,
  statTriggerTalents: readonly UniversalTalentEntry[] = [],
): FrozenCardRecord {
  if (bytes.length !== 33) {
    throw new Error(`Expected 33-byte card tuple, got ${bytes.length}`);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const roleNum = view.getUint16(0, false);
  const outfitIdx = view.getUint8(2);
  const meta = view.getUint8(7);
  const wide = (meta & WIDE_AGE_FLAG) !== 0;
  const tier = RARITY_LIST[meta & 0x07] ?? "N";
  const debutStage = STAGE_LIST[(meta >> 3) & 0x03] ?? "unknown";
  const favorite = ((meta >> 5) & 0x01) === 1;

  const stats: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
  let high = (meta & 0x80) >> 1;
  for (let i = 0; i < stats.length; i++) {
    const byte = view.getUint8(8 + i);
    stats[i] = wide ? byte & 0x7f : byte;
    high |= (byte >> 7) << i;
  }
  const low = view.getUint32(3, false);
  const ageOrStage = wide ? WIDE_AGE_TAG + high * WIDE_AGE_TAG + low : low;
  const overall = Math.round(stats.reduce((a, b) => a + b, 0) / 6);

  const actId = view.getUint16(14, false);
  const poseId = view.getUint8(16);
  const sceneId = view.getUint8(17);
  const backingId = view.getUint8(18);
  const wishId = view.getUint16(19, false);
  const talentIds: readonly [number, number, number, number] = [
    view.getUint16(21, false),
    view.getUint16(23, false),
    view.getUint16(25, false),
    view.getUint16(27, false),
  ];
  const serialSeq = view.getUint32(29, false);

  const statTriggerTalentIds =
    statTriggerTalents.length > 0
      ? computeTriggeredTalentIds(stats, overall, statTriggerTalents)
      : undefined;

  return {
    roleNum,
    outfitIdx,
    ageOrStage,
    tier,
    debutStage,
    favorite,
    stats,
    overall,
    actId,
    poseId,
    sceneId,
    backingId,
    wishId,
    talentIds,
    ...(statTriggerTalentIds ? { statTriggerTalentIds } : {}),
    serialSeq,
  };
}

/**
 * Encodes first 29 bytes + 3-byte CRC24 checksum = 32 bytes -> VG2-<43 chars Base64URL>.
 */
function giftChecksum(payload: Uint8Array): number {
  // Older readers ignore the reserved flag. A distinct CRC final XOR makes them reject
  // an unfamiliar wide-age gift instead of importing a truncated age and incorrect stats.
  return crc24(payload) ^ (payload[7] & WIDE_AGE_FLAG ? 0xffffff : 0);
}

export function encodeGift29(card: FrozenCardRecord): string {
  const full33 = encodeCard33(card);
  const payload29 = full33.subarray(0, 29);
  const sum = giftChecksum(payload29);
  const packed32 = new Uint8Array(32);
  packed32.set(payload29, 0);
  packed32[29] = (sum >>> 16) & 0xff;
  packed32[30] = (sum >>> 8) & 0xff;
  packed32[31] = sum & 0xff;
  return `VG2-${toBase64Url(packed32)}`;
}

export function decodeGift29(
  code: string,
  statTriggerTalents: readonly UniversalTalentEntry[] = [],
): Omit<FrozenCardRecord, "serialSeq"> {
  const trimmed = code.trim();
  if (!trimmed.startsWith("VG2-")) {
    throw new Error("Invalid gift code prefix");
  }
  const raw = fromBase64Url(trimmed.slice(4));
  if (raw.length !== 32) {
    throw new Error("Invalid gift code length");
  }
  const payload29 = raw.subarray(0, 29);
  const actualCrc = (raw[29] << 16) | (raw[30] << 8) | raw[31];
  if (giftChecksum(payload29) !== actualCrc) {
    throw new Error("Gift code checksum mismatch");
  }
  const padded33 = new Uint8Array(33);
  padded33.set(payload29, 0);
  const { serialSeq: _ignored, ...rest } = decodeCard33(padded33, statTriggerTalents);
  return rest;
}

export function serializeSaveJson(save: SaveStateV2): string {
  return JSON.stringify({
    ...save,
    cardsCompactB64: toBase64Url(
      (() => {
        const merged = new Uint8Array(save.cards.length * 33);
        save.cards.forEach((c, idx) => merged.set(encodeCard33(c), idx * 33));
        return merged;
      })(),
    ),
  });
}

function validateParsedSave(raw: unknown): SaveStateV2 {
  if (!raw || typeof raw !== "object") {
    throw new Error("Save payload is not an object");
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== 2) {
    throw new Error("Unsupported save schemaVersion");
  }
  if (
    !obj.wallets ||
    !Array.isArray(obj.inventory) ||
    !Array.isArray(obj.cards)
  ) {
    throw new Error("Save payload missing required collections");
  }
  const pending = obj.pendingLevelRewards;
  if (pending !== undefined && (!pending || typeof pending !== "object" || Array.isArray(pending) ||
      Object.entries(pending).some(([tier, quantity]) =>
        !LEVEL_REWARD_TIERS.some(allowed => allowed === tier) ||
        !Number.isSafeInteger(quantity) || quantity < 0))) {
    throw new Error("Invalid pending level rewards");
  }
  const { cardsCompactB64: _dropped, ...clean } = obj;
  return clean as unknown as SaveStateV2;
}

export function parseSaveJson(text: string): SaveStateV2 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Invalid JSON save payload");
  }
  return validateParsedSave(parsed);
}

export async function exportCompressedSave(save: SaveStateV2): Promise<string> {
  const json = serializeSaveJson(save);
  let gz: Uint8Array;
  if (typeof CompressionStream === "function") {
    const compressed = new Blob([json]).stream().pipeThrough(new CompressionStream("gzip"));
    gz = new Uint8Array(await new Response(compressed).arrayBuffer());
  } else {
    const { gzip } = await import("pako");
    gz = gzip(json);
  }
  return `VTG2G.${toBase64Url(gz)}`;
}

export async function importCompressedSave(code: string): Promise<SaveStateV2> {
  const trimmed = code.trim();
  if (!trimmed.startsWith("VTG2G.")) {
    throw new Error("Invalid compressed save prefix");
  }
  const raw = fromBase64Url(trimmed.slice(6));
  if (typeof DecompressionStream === "function") {
    const decompressed = new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"));
    return parseSaveJson(await new Response(decompressed).text());
  }
  const { inflate } = await import("pako");
  return parseSaveJson(inflate(raw, { windowBits: 31, toText: true }));
}

type SaveMutation<T> = (current: SaveStateV2 | null) => { state: SaveStateV2; result: T };

export interface SaveKeyValueDriver {
  update<T>(change: SaveMutation<T>): Promise<T>;
  get(key: "current" | "backup"): Promise<SaveStateV2 | null>;
  set(key: "current" | "backup", value: SaveStateV2): Promise<void>;
}

export function createMemorySaveDriver(
  initialCurrent: SaveStateV2 | null = null,
): SaveKeyValueDriver {
  const store = new Map<"current" | "backup", SaveStateV2>();
  if (initialCurrent) store.set("current", initialCurrent);
  return {
    async update(change) {
      const current = store.get("current") ?? null;
      const { state, result } = change(current);
      if (state !== current) store.set("current", structuredClone(state));
      return result;
    },
    async get(key) {
      return store.get(key) ?? null;
    },
    async set(key, value) {
      store.set(key, structuredClone(value));
    },
  };
}

export function createIndexedDbSaveDriver(): SaveKeyValueDriver {
  let connection: Promise<IDBDatabase> | undefined;
  const openDb = () => connection ??= new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => { db.close(); connection = undefined; };
        resolve(db);
      };
      req.onerror = () => { connection = undefined; reject(req.error); };
    });

  return {
    async update<T>(change: SaveMutation<T>) {
      const db = await openDb();
      return new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        const req = store.get("current");
        let result: T;
        req.onsuccess = () => {
          try {
            const current: SaveStateV2 | null = req.result ?? null;
            const next = change(current);
            result = next.result;
            if (next.state !== current) store.put(next.state, "current");
          } catch (error) {
            tx.abort();
            reject(error);
          }
        };
        tx.oncomplete = () => resolve(result);
        tx.onabort = () => reject(tx.error ?? new Error("Save transaction aborted"));
      });
    },
    async get(key) {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve((req.result as SaveStateV2) ?? null);
        req.onerror = () => reject(req.error);
      });
    },
    async set(key, value) {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },
  };
}

export interface DrawTxCommitInput {
  txId: string;
  packId: string;
  count: number;
  applySettlement: (base: SaveStateV2) => {
    nextState: SaveStateV2;
    result: DrawBatchResult;
  };
}

export class SaveRepository {
  private readonly driver: SaveKeyValueDriver;
  private readonly committedResultCache = new Map<string, DrawBatchResult>();

  constructor(driver: SaveKeyValueDriver) {
    this.driver = driver;
  }

  async loadCurrent(
    nowMs = Date.now(),
    roles: readonly RoleIndexEntry[] = [],
  ): Promise<SaveStateV2> {
    const existing = await this.driver.get("current");
    if (existing) return existing;
    return this.driver.update(current => {
      const state = current ?? createInitialSaveState(nowMs, roles);
      return { state, result: state };
    });
  }

  updateCurrent(change: (current: SaveStateV2) => SaveStateV2): Promise<SaveStateV2> {
    return this.driver.update(current => {
      const state = change(current ?? createInitialSaveState(Date.now()));
      return { state, result: state };
    });
  }

  async saveCurrent(next: SaveStateV2): Promise<void> {
    await this.driver.set("current", next);
  }

  async hasBackup(): Promise<boolean> {
    return (await this.driver.get("backup")) !== null;
  }

  async importAndBackup(rawInput: string): Promise<SaveStateV2> {
    const incoming = rawInput.trim().startsWith("VTG2G.")
      ? await importCompressedSave(rawInput)
      : parseSaveJson(rawInput);

    const prev = await this.driver.get("current");
    if (prev) {
      await this.driver.set("backup", prev);
    }
    await this.driver.set("current", incoming);
    return incoming;
  }

  async restoreBackup(): Promise<SaveStateV2> {
    const backup = await this.driver.get("backup");
    if (!backup) {
      throw new Error("No backup snapshot available");
    }
    await this.driver.set("current", backup);
    return backup;
  }

  async beginDrawTransaction(
    txId: string,
    packId: string,
    count: number,
    nowMs = Date.now(),
  ): Promise<SaveStateV2> {
    return this.updateCurrent(current => {
      if (current.pendingTransactions.some(tx => tx.txId === txId)) return current;
      const inv = current.inventory.find(i => i.packId === packId);
      if (!inv || inv.quantity < count) throw new Error(`Insufficient pack inventory for ${packId}`);
      return {
        ...current,
        pendingTransactions: [
          ...current.pendingTransactions.slice(-20),
          { txId, packId, count, status: "pending", createdAtMs: nowMs },
        ],
      };
    });
  }

  async abortDrawTransaction(txId: string): Promise<SaveStateV2> {
    return this.updateCurrent(current => ({
      ...current,
      pendingTransactions: current.pendingTransactions.map(tx =>
        tx.txId === txId && tx.status === "pending" ? { ...tx, status: "aborted" } : tx
      ),
    }));
  }

  async commitDrawTransaction(
    input: DrawTxCommitInput,
  ): Promise<{ state: SaveStateV2; result: DrawBatchResult; deduplicated: boolean }> {
    const committed = await this.driver.update<{ state: SaveStateV2; result: DrawBatchResult; deduplicated: boolean }>(stored => {
      const current = stored ?? createInitialSaveState(Date.now());
      const tx = current.pendingTransactions.find((t) => t.txId === input.txId);

      // Idempotent retry: if txId already committed, return cached/stored result without re-settling
      if (tx?.status === "committed") {
        const committedCards = current.cards.filter((c) =>
          tx.committedSerials?.includes(c.serialSeq),
        );
        const cached = this.committedResultCache.get(input.txId);
        return { state: current, result: {
          state: current,
          deduplicated: true,
          result: cached ?? {
            cards: committedCards,
            xpGained: 0,
            levelsGained: 0,
            newAchievements: [],
            walletCredits: {},
          },
        } };
      }

      const deductedInv = consumePackFromInventory(
        current.inventory,
        input.packId,
        input.count,
      );
      const baseForSettlement: SaveStateV2 = {
        ...current,
        inventory: deductedInv,
      };
      const { nextState, result } = input.applySettlement(baseForSettlement);
      const committedSerials = result.cards.map((c) => c.serialSeq);

      const finalized: SaveStateV2 = {
        ...nextState,
        pendingTransactions: [
          ...nextState.pendingTransactions.filter((t) => t.txId !== input.txId),
          {
            txId: input.txId,
            packId: input.packId,
            count: input.count,
            status: "committed",
            createdAtMs: tx?.createdAtMs ?? Date.now(),
            committedSerials,
          },
        ],
      };

      return { state: finalized, result: { state: finalized, result, deduplicated: false } };
    });
    this.committedResultCache.set(input.txId, committed.result);
    return committed;
  }
}

export type _TalentGuardRef = TalentStatGuard;
