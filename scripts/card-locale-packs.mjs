import { createHash } from "node:crypto";

function fields(kind, id, entry, names) {
  return names.map(key => [`${kind}.${id}.${key}`, entry[key]]);
}

function talents(entries) {
  return entries.flatMap(x => fields("talent", x.talentId, x, ["name", "desc"]));
}

export function sharedCardStrings(pack) {
  return [
    ...pack.actions.flatMap(x => fields("action", x.actId, x, ["name", "desc"])),
    ...pack.poses.flatMap(x => fields("pose", x.poseId, x, ["name", "desc"])),
    ...pack.scenes.flatMap(x => fields("scene", x.sceneId, x, ["name", "propsDesc"])),
    ...pack.universalWishes.map(x => [`wish.${x.wishId}`, x.text]),
    ...talents([...pack.universalTalents, ...pack.statTriggerTalents]),
  ];
}

export function factionCardStrings(roles) {
  return roles.flatMap(role => [
    ...role.dna.outfits.map(x => [`outfit.${role.roleNum}.${x.id}`, x.name]),
    ...role.personalWishes.map(x => [`wish.${x.wishId}`, x.text]),
    ...talents(role.personalTalents),
  ]);
}

/** Only publish game copy for this scope. Editorial notes stay outside the language files. */
export function writeCardLocalePacks(files, version, scope, source, dictionaries) {
  if (Object.keys(dictionaries).length === 0) return undefined;
  const results = {};
  const fields = new Map(source);
  for (const [locale, dictionary] of Object.entries(dictionaries)) {
    const translated = Object.create(null);
    for (const [key, original] of fields) {
      const value = dictionary[key] ?? dictionary[original];
      if (typeof value !== "string" || !value.trim()) {
        throw new Error(`Missing ${locale} card translation in ${scope}: ${key}`);
      }
      translated[key] = value.trim();
    }
    const json = JSON.stringify(translated);
    const sha256 = createHash("sha256").update(json).digest("hex");
    const rel = `${version}/i18n/${locale}/${scope}.${sha256.slice(0, 12)}.json`;
    files.set(rel, json);
    results[locale] = { path: rel, sha256, bytes: Buffer.byteLength(json) };
  }
  return results;
}
