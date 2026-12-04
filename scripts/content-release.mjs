import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";
import { installRuntime, loadRuntime, sha256Hex, verifyRuntime } from "./runtime-content.mjs";

const root = "public/content";
const cache = ".release";
const lockPath = "release/content.lock.json";
const asset = "runtime-content.json.gz";
const repo = "tpmoonchefryan/AstraV-Gacha";
const readLock = () => JSON.parse(fs.readFileSync(lockPath, "utf8"));
fs.mkdirSync(cache, { recursive: true });

async function downloadReleaseAsset(tag, destination) {
  const directUrl = `https://github.com/${repo}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(asset)}`;
  try {
    const res = await fetch(directUrl, { redirect: "follow", signal: AbortSignal.timeout(60000) });
    if (res.ok) {
      fs.writeFileSync(destination, Buffer.from(await res.arrayBuffer()));
      return;
    }
  } catch {
    // Fall back to GitHub CLI when direct unauthenticated download is unavailable.
  }
  execFileSync("gh", ["release", "download", tag, "-R", repo, "-p", asset, "-O", destination], { stdio: "inherit" });
}

if (process.argv[2] === "package") {
  execFileSync(process.execPath, ["scripts/build-content-packs.mjs"], { stdio: "inherit" });
  const files = loadRuntime(root);
  const index = verifyRuntime(files);
  const entries = [...files.keys()].sort().map(key => [key, files.get(key)]);
  const previous = fs.existsSync(lockPath) ? readLock() : undefined;
  const sameVersion = previous?.contentVersion === index.contentVersion;
  // Byte 9 in the gzip header identifies the operating system. Preserve it for
  // existing immutable archives, and use the platform-neutral value for new ones.
  const gzipOS = sameVersion ? previous.gzipOS ?? 255 : 255;
  const archive = gzipSync(JSON.stringify(entries), { level: 9 });
  archive[9] = gzipOS;
  const lock = { format: 1, contentVersion: index.contentVersion, roleCount: index.roleCount,
    outfitCount: index.outfitCount, indexSha256: sha256Hex(files.get("index.json")), sha256: sha256Hex(archive),
    tag: "content-" + index.contentVersion, asset, gzipOS };
  if (sameVersion && previous.sha256 !== lock.sha256) {
    throw new Error("Published content version collides with different bytes");
  }
  const destination = path.join(cache, lock.tag, asset);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, archive);
  fs.mkdirSync("release", { recursive: true });
  fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + "\n");
  console.log(destination);
} else if (process.argv[2] === "restore") {
  const lock = readLock();
  if (lock.format !== 1 || !/^v[0-9a-f]{32}$/.test(lock.contentVersion) || lock.tag !== "content-" + lock.contentVersion || lock.asset !== asset) {
    throw new Error("Unsupported content lock");
  }
  let valid = false;
  if (fs.existsSync(path.join(root, "index.json"))) {
    try { valid = sha256Hex(loadRuntime(root).get("index.json")) === lock.indexSha256; }
    catch { /* Restore the exact pinned archive if the local content is older or incomplete. */ }
  }
  if (!valid) {
    const cached = path.join(cache, lock.tag, asset);
    let archiveFile = process.env.ASTRAV_CONTENT_ARCHIVE || cached;
    const temp = fs.mkdtempSync(path.join(cache, "fetch-"));
    try {
      if (!process.env.ASTRAV_CONTENT_ARCHIVE && (!fs.existsSync(cached) || sha256Hex(fs.readFileSync(cached)) !== lock.sha256)) {
        archiveFile = path.join(temp, asset);
        await downloadReleaseAsset(lock.tag, archiveFile);
      }
      const archive = fs.readFileSync(archiveFile);
      if (sha256Hex(archive) !== lock.sha256) throw new Error("Content archive SHA-256 mismatch");
      const entries = JSON.parse(gunzipSync(archive, { maxOutputLength: 128 * 1024 * 1024 }));
      const files = new Map(entries);
      if (files.size !== entries.length || sha256Hex(files.get("index.json")) !== lock.indexSha256 ||
          verifyRuntime(files).contentVersion !== lock.contentVersion) throw new Error("Content archive does not match lock");
      installRuntime(root, files);
      if (archiveFile.startsWith(temp + path.sep)) {
        fs.mkdirSync(path.dirname(cached), { recursive: true });
        fs.renameSync(archiveFile, cached);
      }
    } finally { fs.rmSync(temp, { recursive: true, force: true }); }
  }
  console.log("Verified runtime content " + lock.contentVersion);
} else {
  throw new Error("Use package or restore");
}
