import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DIST_DIR = path.resolve(ROOT, "dist");
const ASSETS_DIR = path.join(DIST_DIR, "assets");
const INDEX_PATH = path.join(DIST_DIR, "content/index.json");

function sha256Hex(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

const contentIndex = JSON.parse(fs.readFileSync(INDEX_PATH, "utf8"));
const assetFiles = fs.existsSync(ASSETS_DIR)
  ? fs
      .readdirSync(ASSETS_DIR)
      .filter((f) => /\.(js|css)$/i.test(f))
      .sort()
  : [];

const shellAssets = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/icons/icon-180.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/brand-mark.svg",
  ...assetFiles.map((f) => `/assets/${f}`),
];

// Vite copies the public directory. History is restored only in the Worker build
// and must never enter the current content release or the install-time precache.
for (const name of fs.readdirSync(path.dirname(INDEX_PATH))) {
  if (name !== "index.json" && name !== contentIndex.contentVersion) {
    fs.rmSync(path.join(path.dirname(INDEX_PATH), name), { recursive: true, force: true });
  }
}
const hasher = createHash("sha256");
for (const file of [...shellAssets.filter(p => p !== "/"), "/content/index.json", "/sw.js"]) {
  hasher.update(JSON.stringify([file, sha256Hex(fs.readFileSync(path.join(DIST_DIR, file)))]));
}
const appVersion = hasher.digest("hex").slice(0, 12);

const worker = fs.readFileSync(path.join(ROOT, "public/sw.js"), "utf8");
fs.writeFileSync(path.join(DIST_DIR, "sw.js"), worker.replace("__ASTRAV_APP_VERSION__", appVersion));

const manifest = {
  schemaVersion: "astrav.sw-manifest.v1",
  appVersion,
  contentVersion: contentIndex.contentVersion,
  contentIndexPath: "/content/index.json",
  shellAssets,
  hashAlg: "sha256",
  indexSha256: sha256Hex(fs.readFileSync(INDEX_PATH)),
};

fs.writeFileSync(
  path.join(DIST_DIR, "sw-manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
  "utf8",
);

console.log(
  JSON.stringify({
    ok: true,
    appVersion,
    contentVersion: contentIndex.contentVersion,
    shellAssetCount: shellAssets.length,
  }),
);
