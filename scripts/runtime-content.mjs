import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const sha256Hex = (data) => createHash("sha256").update(data).digest("hex");

export function digestFiles(files) {
  const entries = [...files.keys()].sort().map(file => [file, sha256Hex(files.get(file))]);
  return sha256Hex(JSON.stringify(entries));
}

const VALID_ACTIVITIES = new Set(["active", "graduated", "hiatus", "ended", "unknown"]);
const DISALLOWED_TEXT = /https?:\/\/|\/Users\/|\/home\/|[A-Z]:\\|候选|待核|详情未明/;

const KEY_SETS = {
  index: new Set(["schemaVersion", "appName", "contentVersion", "roleCount", "outfitCount", "sharedBase", "shards", "roles"]),
  descriptor: new Set(["path", "sha256", "bytes", "localized", "roleCount", "outfitCount"]),
  textDescriptor: new Set(["path", "sha256", "bytes"]),
  locales: new Set(["en", "ja", "ko"]),
  shardsMap: new Set(["nijisanji", "hololive", "vspo", "psplive", "stardust"]),
  roleIndex: new Set(["roleNum", "id", "primaryWallet", "wallets", "branches", "cohorts", "affiliations", "stardustLang", "sex", "isSensitive", "defaultScene", "outfitCount", "extraOutfitCount", "shard", "secondaryShards", "names"]),
  affiliation: new Set(["project", "branch", "cohort", "wallet"]),
  names: new Set(["native", "zh", "en", "ja", "ko"]),
  shared: new Set(["schemaVersion", "contentVersion", "actions", "poses", "scenes", "universalWishes", "universalTalents", "statTriggerTalents", "namesByRoleNum"]),
  action: new Set(["actId", "code", "name", "stages", "poses", "sceneTags", "domain", "desc"]),
  pose: new Set(["poseId", "code", "name", "handSlot", "desc"]),
  scene: new Set(["sceneId", "code", "name", "pool", "stages", "tags", "skyPalette", "groundColor", "propsDesc"]),
  universalWish: new Set(["wishId", "stage", "text"]),
  universalTalent: new Set(["talentId", "name", "tier", "kind", "statGuard", "desc"]),
  statTriggerTalent: new Set(["talentId", "name", "tier", "kind", "trigger", "desc"]),
  statGuard: new Set(["stat", "min"]),
  trigger: new Set(["highMin", "highStat", "lowMax", "lowStat", "max", "maxSpread", "min", "minScore", "stat", "stats", "type", "val"]),
  shard: new Set(["schemaVersion", "contentVersion", "shard", "roles"]),
  roleDetail: new Set(["roleNum", "id", "ageRule", "dna", "visualHook", "personalWishes", "personalTalents"]),
  ageRule: new Set(["activity", "debutAgeMonths", "epochs", "pool", "proportionalLifespan", "settingAgeMonths"]),
  visualHook: new Set(["id", "roleNum", "wallet", "preferredScenes", "preferredActions"]),
  personalWish: new Set(["wishId", "roleId", "roleName", "wallet", "stage", "text"]),
  personalTalent: new Set(["talentId", "roleId", "roleName", "wallet", "name", "tier", "kind", "statGuard", "desc"]),
  dna: new Set(["id", "name", "alias", "faction", "branch", "cohort", "status", "sex", "defaultScene", "skin", "skinSh", "outline", "eyeL", "eyeR", "eyeStyle", "ear", "horns", "wings", "halo", "tail", "baseHair", "earColor", "wingColor", "mole", "earTipColor", "tailColor", "tailTipColor", "hornColor", "eyeshadow", "bodyForm", "outfitsFitYoungForms", "roleNum", "outfits"]),
  hair: new Set(["accent", "accentHi", "ahoge", "bangs", "drillBowColor", "drillSide", "hi", "main", "sh", "streakPattern", "style"]),
  outfit: new Set(["id", "name", "tag", "body", "accessories", "hairOverride", "hornsOverride", "earOverride", "earColorOverride", "wingsOverride", "wingColorOverride", "tailOverride", "tailColorOverride", "haloOverride", "bodyForm"]),
  body: new Set(["armband", "beltColor", "bottom", "collarBow", "legRing", "sashCross", "shoes", "skirtPlaid", "sleeveStyle", "sockStyle", "socks", "style", "top", "top2", "trim"]),
};

const LOCALE_KEY = /^(?:action\.\d+\.(?:name|desc)|pose\.\d+\.(?:name|desc)|scene\.\d+\.(?:name|propsDesc)|wish\.\d+|talent\.\d+\.(?:name|desc)|outfit\.\d+\.[a-z0-9_]+)$/i;

function assertKeys(file, label, obj, allowed) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    throw new Error(`Invalid object (${label}) in ${file}`);
  }
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`Unexpected field ${label}.${key} in ${file}`);
  }
}

function assertCleanStrings(file, value) {
  if (typeof value === "string") {
    if (DISALLOWED_TEXT.test(value)) throw new Error(`Disallowed public text in ${file}`);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) assertCleanStrings(file, item);
  } else if (value && typeof value === "object") {
    for (const v of Object.values(value)) assertCleanStrings(file, v);
  }
}

function validateDescriptor(file, label, desc) {
  assertKeys(file, label, desc, KEY_SETS.descriptor);
  if (desc.localized !== undefined) {
    assertKeys(file, `${label}.localized`, desc.localized, KEY_SETS.locales);
    for (const [loc, item] of Object.entries(desc.localized)) {
      assertKeys(file, `${label}.localized.${loc}`, item, KEY_SETS.textDescriptor);
    }
  }
}

export function checkPublicJson(file, body) {
  const data = JSON.parse(body);
  assertCleanStrings(file, data);

  if (file === "index.json") {
    assertKeys(file, "index", data, KEY_SETS.index);
    validateDescriptor(file, "sharedBase", data.sharedBase);
    assertKeys(file, "shards", data.shards, KEY_SETS.shardsMap);
    for (const [k, d] of Object.entries(data.shards)) validateDescriptor(file, `shards.${k}`, d);
    for (const role of data.roles) {
      assertKeys(file, "role", role, KEY_SETS.roleIndex);
      assertKeys(file, "role.names", role.names, KEY_SETS.names);
      for (const aff of role.affiliations) assertKeys(file, "role.affiliation", aff, KEY_SETS.affiliation);
    }
    return;
  }

  if (file.endsWith("/shared-base.json")) {
    assertKeys(file, "shared", data, KEY_SETS.shared);
    for (const a of data.actions) assertKeys(file, "action", a, KEY_SETS.action);
    for (const p of data.poses) assertKeys(file, "pose", p, KEY_SETS.pose);
    for (const s of data.scenes) assertKeys(file, "scene", s, KEY_SETS.scene);
    for (const w of data.universalWishes) assertKeys(file, "universalWish", w, KEY_SETS.universalWish);
    for (const t of data.universalTalents) {
      assertKeys(file, "universalTalent", t, KEY_SETS.universalTalent);
      if (t.statGuard) assertKeys(file, "universalTalent.statGuard", t.statGuard, KEY_SETS.statGuard);
    }
    for (const t of data.statTriggerTalents) {
      assertKeys(file, "statTriggerTalent", t, KEY_SETS.statTriggerTalent);
      if (t.trigger) assertKeys(file, "statTriggerTalent.trigger", t.trigger, KEY_SETS.trigger);
    }
    for (const names of Object.values(data.namesByRoleNum)) assertKeys(file, "namesByRoleNum", names, KEY_SETS.names);
    return;
  }

  if (/\/shard-[a-z]+\.json$/.test(file)) {
    assertKeys(file, "shard", data, KEY_SETS.shard);
    for (const role of data.roles) {
      assertKeys(file, "roleDetail", role, KEY_SETS.roleDetail);
      assertKeys(file, "ageRule", role.ageRule, KEY_SETS.ageRule);
      if (!VALID_ACTIVITIES.has(role.ageRule.activity)) throw new Error(`Invalid activity in ${file}`);
      assertKeys(file, "visualHook", role.visualHook, KEY_SETS.visualHook);
      assertKeys(file, "dna", role.dna, KEY_SETS.dna);
      if (!VALID_ACTIVITIES.has(role.dna.status)) throw new Error(`Unnormalized dna.status in ${file}`);
      assertKeys(file, "dna.baseHair", role.dna.baseHair, KEY_SETS.hair);
      for (const outfit of role.dna.outfits) {
        assertKeys(file, "outfit", outfit, KEY_SETS.outfit);
        assertKeys(file, "outfit.body", outfit.body, KEY_SETS.body);
        if (outfit.hairOverride) assertKeys(file, "outfit.hairOverride", outfit.hairOverride, KEY_SETS.hair);
      }
      for (const w of role.personalWishes) assertKeys(file, "personalWish", w, KEY_SETS.personalWish);
      for (const t of role.personalTalents) {
        assertKeys(file, "personalTalent", t, KEY_SETS.personalTalent);
        if (t.statGuard) assertKeys(file, "personalTalent.statGuard", t.statGuard, KEY_SETS.statGuard);
      }
    }
    return;
  }

  if (/\/i18n\/(?:en|ja|ko)\/[a-z]+\.[0-9a-f]+\.json$/.test(file)) {
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(`Invalid locale pack in ${file}`);
    for (const [k, v] of Object.entries(data)) {
      if (!LOCALE_KEY.test(k) || typeof v !== "string") throw new Error(`Unexpected locale key ${k} in ${file}`);
    }
    return;
  }

  throw new Error(`Unrecognized public content file: ${file}`);
}

export function descriptors(index) {
  return [index.sharedBase, ...Object.values(index.shards)].flatMap(d => [d, ...Object.values(d.localized ?? {})]);
}

export function loadRuntime(root) {
  const indexBody = fs.readFileSync(path.join(root, "index.json"), "utf8");
  const files = new Map([["index.json", indexBody]]);
  const index = JSON.parse(indexBody);
  for (const { path: name } of descriptors(index)) {
    checkPath(index.contentVersion, name);
    files.set(name, fs.readFileSync(path.join(root, name), "utf8"));
  }
  verifyRuntime(files);
  return files;
}

function checkPath(version, name) {
  if (!/^v[0-9a-f]{32}$/.test(version) || !name.startsWith(version + "/") ||
      !/^(?:[a-z0-9-]+\/)*[a-z0-9.-]+\.json$/.test(name)) throw new Error("Invalid content path: " + name);
}

export function verifyRuntime(files) {
  const index = JSON.parse(files.get("index.json"));
  if (index.schemaVersion !== "astrav.content-index.v2" || !index.roles?.length ||
      index.roles.length !== index.roleCount || new Set(index.roles.map(r => r.roleNum)).size !== index.roleCount ||
      index.roles.reduce((sum, r) => sum + r.outfitCount, 0) !== index.outfitCount) throw new Error("Invalid roster totals");
  checkPublicJson("index.json", files.get("index.json"));
  const expected = new Set(["index.json"]);
  for (const descriptor of descriptors(index)) {
    const name = descriptor.path;
    checkPath(index.contentVersion, name);
    expected.add(name);
    const body = files.get(name);
    if (typeof body !== "string" || sha256Hex(body) !== descriptor.sha256 || Buffer.byteLength(body) !== descriptor.bytes) {
      throw new Error("Content integrity mismatch: " + name);
    }
    checkPublicJson(name, body);
  }
  if (files.size !== expected.size) throw new Error("Unexpected archive entries");
  return index;
}

export function installRuntime(root, files) {
  const index = verifyRuntime(files);
  const version = index.contentVersion;
  fs.mkdirSync(root, { recursive: true });
  const temp = fs.mkdtempSync(path.join(root, ".install-"));
  const target = path.join(root, version);
  const indexTemp = path.join(root, ".index-" + randomUUID());
  try {
    for (const [file, body] of files) {
      if (file === "index.json") continue;
      const dest = path.join(temp, file.slice(version.length + 1));
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, body);
    }
    try {
      fs.renameSync(temp, target);
    } catch (error) {
      if (!["ENOTEMPTY", "EEXIST"].includes(error.code)) throw error;
      for (const { path: name, sha256 } of descriptors(index)) {
        if (sha256Hex(fs.readFileSync(path.join(root, name))) !== sha256) throw new Error("Immutable path collision: " + name);
      }
    }
    fs.writeFileSync(indexTemp, files.get("index.json"));
    fs.renameSync(indexTemp, path.join(root, "index.json"));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
    fs.rmSync(indexTemp, { force: true });
  }
}
