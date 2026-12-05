import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";

const hash = data => createHash("sha256").update(data).digest("hex");
const readJson = file => JSON.parse(fs.readFileSync(file));
const describe = body => ({ sha256: hash(body), bytes: body.length });
const immutable = file => /^(?:assets\/[\w.-]+|content\/v[0-9a-f]+\/(?:[\w-]+\/)*[\w.-]+\.json)$/.test(file);
const mutable = file => /^(?:index\.html|healthz|_headers|_redirects|sw\.js|sw-manifest\.json|manifest\.webmanifest|content\/index\.json|icons\/[\w.-]+)$/.test(file);
const site = "dist";
const origin = "https://vgacha.tcrn-platform.com";

function walk(root, base = "") {
  return fs.readdirSync(path.join(root, base), { withFileTypes: true }).flatMap(entry => {
    const file = base ? base + "/" + entry.name : entry.name;
    if (entry.isDirectory()) return walk(root, file);
    if (!entry.isFile()) throw new Error("Unexpected non-file " + file);
    return [file];
  });
}
function write(root, file, body) {
  const dest = path.join(root, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, body);
}

if (process.argv[2] === "pack") {
  const files = walk(site).sort().map(name => {
    if (!immutable(name) && !mutable(name)) throw new Error("Unexpected site file " + name);
    return [name, fs.readFileSync(path.join(site, name)).toString("base64")];
  });
  const blob = gzipSync(JSON.stringify(files), { level: 6 });
  blob[9] = 255; // RFC 1952, OS unspecified: identical archives on macOS and Linux.
  fs.mkdirSync(".release", { recursive: true });
  fs.writeFileSync(".release/site.json.gz", blob);
  console.log("Verified site archive: " + hash(blob));
} else {
  const release = readJson("release/release.json");
  const blob = fs.readFileSync("release/site.json.gz");
  if (!release.tag || !/^[a-f0-9]{40}$/.test(release.commit) || hash(blob) !== release.sha256) {
    throw new Error("Release archive does not match the verified commit");
  }
  const root = fs.mkdtempSync(".worker-stage-");
  try {
    const entries = JSON.parse(gunzipSync(blob, { maxOutputLength: 256 * 1024 * 1024 }));
    const seen = new Set();
    const current = {};
    for (const [file, encoded] of entries) {
      if (seen.has(file) || (!immutable(file) && !mutable(file))) throw new Error("Unexpected archive entry " + file);
      seen.add(file);
      const body = Buffer.from(encoded, "base64");
      write(root, file, body);
      if (immutable(file)) current[file] = describe(body);
    }
    const sw = readJson(path.join(root, "sw-manifest.json"));
    const index = readJson(path.join(root, "content/index.json"));
    if (sw.contentVersion !== index.contentVersion || sw.indexSha256 !== hash(fs.readFileSync(path.join(root, "content/index.json"))) ||
        !seen.has("_headers") || !seen.has("_redirects")) throw new Error("Incomplete site archive");
    const previousDir = process.argv[2] === "--previous-dir" ? process.argv[3] : null;
    async function previous(file, optional = false) {
      if (previousDir) {
        const src = path.join(previousDir, file);
        if (optional && !fs.existsSync(src)) return null;
        return fs.readFileSync(src);
      }
      for (let attempt = 1; ; attempt++) {
        try {
          const res = await fetch(new URL("/" + file, origin), { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30000) });
          if (optional && res.status === 404) return null;
          if (!res.ok) throw new Error("HTTP " + res.status);
          return Buffer.from(await res.arrayBuffer());
        } catch (error) {
          if (attempt === 3) throw new Error("Could not restore " + file, { cause: error });
          await new Promise(resolve => setTimeout(resolve, 500 * attempt));
        }
      }
    }
    const active = JSON.parse(await previous("sw-manifest.json"));
    const liveHistory = await previous("asset-history.json", true);
    const history = liveHistory ? JSON.parse(liveHistory) : readJson("release/legacy-assets.json");
    if (history.format !== 1 || history.appVersion !== active.appVersion) throw new Error("Live asset history does not match the serving application");
    const historic = Object.entries(history.files);
    let next = 0;
    async function preserve() {
      while (next < historic.length) {
        const [file, expected] = historic[next++];
        if (!immutable(file) || !/^[0-9a-f]{64}$/.test(expected.sha256) || !Number.isSafeInteger(expected.bytes) || expected.bytes < 1) {
          throw new Error("Invalid historic path or digest: " + file);
        }
        if (!current[file]) {
          const bytes = await previous(file);
          current[file] = describe(bytes);
          write(root, file, bytes);
        }
        if (current[file].sha256 !== expected.sha256 || current[file].bytes !== expected.bytes) {
          throw new Error("Immutable asset changed: " + file);
        }
      }
    }
    await Promise.all(Array.from({ length: 4 }, preserve));
    write(root, "asset-history.json", JSON.stringify({ format: 1, appVersion: sw.appVersion, files: current }));
    write(root, "worker-release.json", JSON.stringify({ tag: release.tag, commit: release.commit, sha256: release.sha256,
      appVersion: sw.appVersion, contentVersion: index.contentVersion }));
    if (fs.existsSync(site)) throw new Error("Prepare in an empty checkout; dist already exists");
    fs.renameSync(root, site);
    console.log("Prepared " + release.tag + " with " + historic.length + " previous immutable URLs intact");
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}
