import { factionCardStrings, sharedCardStrings, writeCardLocalePacks } from "./card-locale-packs.mjs";
import { compileRoleAgeRules } from "./role-age-rules.mjs";
import { digestFiles, sha256Hex, installRuntime, checkPublicJson } from "./runtime-content.mjs";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DOCS_DIR = path.join(ROOT, "docs");
const CATALOGS_DIR = path.join(DOCS_DIR, "catalogs");
const CSV_PATH = path.join(DOCS_DIR, "roster", "characters.csv");
const OUT_ROOT = path.join(ROOT, "public", "content");

const FACTION_TO_SHARD = {
  NIJISANJI: "nijisanji",
  hololive: "hololive",
  "VSPO!": "vspo",
  psplive: "psplive",
  繁星: "stardust",
};

function mapProjectToWallet(project) {
  if (project === "NIJISANJI") return "NIJISANJI";
  if (project === "hololive production" || project === "hololive") return "hololive";
  if (project === "VSPO!") return "VSPO!";
  if (project === "psplive") return "psplive";
  return "繁星";
}

function deriveStardustLang(branches) {
  for (const branch of branches) {
    if (branch === "海外 · 英语") return "EN";
    if (branch === "海外 · 日语" || branch === "Kizuna AI") return "JA";
  }
  return "ZH";
}

function parseCsvRows(csvText) {
  const lines = csvText.trim().split(/\r?\n/);
  const headers = lines[0].split(",");
  return lines.slice(1).map((line) => {
    const cols = line.split(",");
    const row = {};
    headers.forEach((h, i) => {
      row[h] = cols[i] ?? "";
    });
    return row;
  });
}

function pick(record, fields) {
  return Object.fromEntries(fields.split(" ").filter(key => Object.hasOwn(record, key)).map(key => [key, record[key]]));
}

function spriteForGame(role, roleNum, activity) {
  const fields = "id name alias faction branch cohort sex defaultScene skin skinSh outline eyeL eyeR eyeStyle ear horns wings halo tail baseHair earColor wingColor mole earTipColor tailColor tailTipColor hornColor eyeshadow bodyForm outfitsFitYoungForms";
  const outfitFields = "id name tag body accessories hairOverride hornsOverride earOverride earColorOverride wingsOverride wingColorOverride tailOverride tailColorOverride haloOverride bodyForm";
  return { ...pick(role, fields), status: activity, roleNum, outfits: role.outfits.map(outfit => pick(outfit, outfitFields)) };
}

function sanitizePersonalWish(w) {
  return {
    wishId: w.wishId,
    roleId: w.roleId,
    roleName: w.roleName,
    wallet: w.wallet,
    stage: w.stage,
    text: w.text,
  };
}

function sanitizePersonalTalent(t) {
  return {
    talentId: t.talentId,
    roleId: t.roleId,
    roleName: t.roleName,
    wallet: t.wallet,
    name: t.name,
    tier: t.tier,
    kind: t.kind,
    statGuard: t.statGuard ?? null,
    desc: t.desc,
  };
}

function build() {
  const readJson = (name) =>
    JSON.parse(fs.readFileSync(path.join(CATALOGS_DIR, name), "utf8"));

  const cardDictionaries = Object.fromEntries(["en", "ja", "ko"]
    .filter(locale => fs.existsSync(path.join(CATALOGS_DIR, `card-content-${locale}.json`)))
    .map(locale => [locale, readJson(`card-content-${locale}.json`)]));

  const csvRows = parseCsvRows(fs.readFileSync(CSV_PATH, "utf8"));
  const dna = readJson("sprites-dna.json");
  const i18n = readJson("roster-names-i18n.json");
  const hooks = readJson("role-visual-hooks.json");
  const actionsCat = readJson("actions.json");
  const scenesCat = readJson("scenes.json");
  const wishesUniversalCat = readJson("wishes-universal.json");
  const wishesPersonalCat = readJson("wishes-personal.json");
  const talentsUniversalCat = readJson("talents-universal.json");
  const talentsPersonalCat = readJson("talents-personal.json");

  const csvById = new Map();
  for (const row of csvRows) {
    if (!row.id) continue;
    if (!csvById.has(row.id)) csvById.set(row.id, []);
    csvById.get(row.id).push(row);
  }
  if (!csvById.size) throw new Error("The published roster is empty");
  const publishedIds = new Set();
  const publishedNumbers = new Set();

  const i18nById = new Map(i18n.roles.map((r) => [r.id, r.names]));
  const ages = compileRoleAgeRules(readJson("role-ages.json"), csvById);
  const hooksById = new Map(hooks.roles.map((r) => [r.id, r]));

  const wishesByRoleId = new Map();
  for (const w of wishesPersonalCat.wishes) {
    if (!wishesByRoleId.has(w.roleId)) wishesByRoleId.set(w.roleId, []);
    wishesByRoleId.get(w.roleId).push(sanitizePersonalWish(w));
  }

  const talentsByRoleId = new Map();
  for (const t of talentsPersonalCat.talents) {
    if (!talentsByRoleId.has(t.roleId)) talentsByRoleId.set(t.roleId, []);
    talentsByRoleId.get(t.roleId).push(sanitizePersonalTalent(t));
  }

  const namesByRoleNum = {};
  const shardBuckets = {
    nijisanji: [],
    hololive: [],
    vspo: [],
    psplive: [],
    stardust: [],
  };
  const roleIndexEntries = [];
  let totalOutfits = 0;

  for (const dnaRole of dna.roles) {
    const id = dnaRole.id;
    const rows = csvById.get(id);
    if (!rows || rows.length === 0) {
      throw new Error(`Missing CSV rows for ${id}`);
    }
    const hook = hooksById.get(id);
    if (!hook) throw new Error(`Missing visual hook for ${id}`);

    const roleNum = hook.roleNum;
    if (publishedIds.has(id) || !Number.isSafeInteger(roleNum) || roleNum < 1 || roleNum > 65535 || publishedNumbers.has(roleNum)) {
      throw new Error("Duplicate role or invalid save ID: " + id);
    }
    publishedIds.add(id);
    publishedNumbers.add(roleNum);
    const outfits = dnaRole.outfits;
    if (!outfits?.length || outfits.length > 256 || outfits.some(o => !o.id) || new Set(outfits.map(o => o.id)).size !== outfits.length) {
      throw new Error("Invalid outfit IDs for " + id);
    }
    const isSensitive = rows.some((r) => r.isSensitive === "true");

    const affiliations = rows.map((r) => ({
      project: r.project,
      branch: r.branch,
      cohort: r.cohort,
      wallet: mapProjectToWallet(r.project),
    }));

    const primaryWallet = dnaRole.faction;
    const wallets = [];
    for (const w of [primaryWallet, ...affiliations.map((a) => a.wallet)]) {
      if (!wallets.includes(w)) wallets.push(w);
    }

    const branches = [...new Set(affiliations.map((a) => a.branch).filter(Boolean))];
    const cohorts = [...new Set(affiliations.map((a) => a.cohort).filter(Boolean))];

    const primaryShard = FACTION_TO_SHARD[primaryWallet];
    if (!primaryShard) throw new Error(`Unknown primary wallet: ${primaryWallet}`);

    const secondaryShards = [];
    for (const w of wallets) {
      const sh = FACTION_TO_SHARD[w];
      if (sh && sh !== primaryShard && !secondaryShards.includes(sh)) {
        secondaryShards.push(sh);
      }
    }

    const stardustLang = wallets.includes("繁星")
      ? deriveStardustLang(branches)
      : undefined;

    const names = pick(i18nById.get(id) ?? { native: dnaRole.name }, "native zh en ja ko");
    namesByRoleNum[String(roleNum)] = names;

    const outfitCount = dnaRole.outfits.length;
    totalOutfits += outfitCount;

    const indexEntry = {
      roleNum,
      id,
      primaryWallet,
      wallets,
      branches,
      cohorts,
      affiliations,
      ...(stardustLang ? { stardustLang } : {}),
      sex: dnaRole.sex,
      isSensitive,
      defaultScene: dnaRole.defaultScene,
      outfitCount,
      extraOutfitCount: Math.max(0, outfitCount - 1),
      shard: primaryShard,
      ...(secondaryShards.length > 0 ? { secondaryShards } : {}),
      names,
    };
    roleIndexEntries.push(indexEntry);

    const detailEntry = {
      roleNum,
      id,
      ageRule: ages[id],
      dna: spriteForGame(dnaRole, roleNum, ages[id].activity),
      visualHook: {
        id: hook.id,
        roleNum,
        wallet: hook.wallet,
        preferredScenes: hook.preferredScenes,
        preferredActions: hook.preferredActions,
      },
      personalWishes: wishesByRoleId.get(id) ?? [],
      personalTalents: talentsByRoleId.get(id) ?? [],
    };

    shardBuckets[primaryShard].push(detailEntry);
    for (const sec of secondaryShards) {
      shardBuckets[sec].push(detailEntry);
    }
  }

  if (publishedIds.size !== csvById.size) throw new Error("Some roster IDs have no published sprite");
  const shared = {
    actions: actionsCat.actions.map(a => pick(a, "actId code name stages poses sceneTags domain desc")),
    poses: actionsCat.poses.map(p => pick(p, "poseId code name handSlot desc")),
    scenes: scenesCat.scenes.map(s => pick(s, "sceneId code name pool stages tags skyPalette groundColor propsDesc")),
    universalWishes: wishesUniversalCat.wishes.map(w => pick(w, "wishId stage text")),
    universalTalents: talentsUniversalCat.universal.map(t => pick(t, "talentId name tier kind statGuard desc")),
    statTriggerTalents: talentsUniversalCat.statTriggers.map(t => pick(t, "talentId name tier kind trigger desc")),
    namesByRoleNum,
  };

  // Hash the complete output with a neutral version, including names and every translated byte.
  function render(contentVersion) {
    const files = new Map();
    function emit(name, payload, localized) {
      const body = JSON.stringify(payload);
      const file = contentVersion + "/" + name + ".json";
      files.set(file, body);
      return { path: file, sha256: sha256Hex(body), bytes: Buffer.byteLength(body), localized };
    }
    function locales(scope, fields) {
      return writeCardLocalePacks(files, contentVersion, scope, fields, cardDictionaries);
    }
    const sharedBase = emit("shared-base", { schemaVersion: "astrav.shared-base.v2", contentVersion, ...shared },
      locales("shared", sharedCardStrings(shared)));
    const shards = {};
    for (const [shard, roles] of Object.entries(shardBuckets)) {
      shards[shard] = {
        ...emit("shard-" + shard, { schemaVersion: "astrav.faction-shard.v2", contentVersion, shard, roles },
          locales(shard, factionCardStrings(roles))),
        roleCount: roles.length,
        outfitCount: roles.reduce((sum, role) => sum + role.dna.outfits.length, 0),
      };
    }
    files.set("index.json", JSON.stringify({ schemaVersion: "astrav.content-index.v2", appName: "AstraV Gacha",
      contentVersion, roleCount: publishedIds.size, outfitCount: totalOutfits, sharedBase, shards, roles: roleIndexEntries }));
    return files;
  }

  const version = "v" + digestFiles(render("v0")).slice(0, 32);
  const files = render(version);
  for (const [file, body] of files) checkPublicJson(file, body);
  installRuntime(OUT_ROOT, files);
  console.log("Compiled " + publishedIds.size + " roles, " + totalOutfits + " outfits: " + version);
}

build();
