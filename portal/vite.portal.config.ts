import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const portalDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(portalDir, "..");
const outDir = path.join(repoRoot, "dist-portal");

const GAME_ONLY_PUBLIC_FILES = [
  "_redirects",
  "_headers",
  "sw.js",
  "manifest.webmanifest",
  "healthz",
];

function portalContentCounts() {
  return {
    name: "portal-content-counts",
    transformIndexHtml(html: string) {
      const index = JSON.parse(fs.readFileSync(path.join(repoRoot, "public/content/index.json"), "utf8"));
      return html
        .replace("{{roleCount}}", index.roleCount.toLocaleString("en"))
        .replace("{{outfitCount}}", index.outfitCount.toLocaleString("en"));
    },
  };
}

function stripGameOnlyPublicFiles() {
  return {
    name: "strip-game-only-public-files",
    closeBundle() {
      for (const rel of GAME_ONLY_PUBLIC_FILES) {
        const target = path.join(outDir, rel);
        if (fs.existsSync(target)) {
          fs.rmSync(target, { force: true });
        }
      }
    },
  };
}

export default defineConfig({
  root: portalDir,
  publicDir: path.join(repoRoot, "public"),
  plugins: [react(), portalContentCounts(), stripGameOnlyPublicFiles()],
  resolve: {
    alias: {
      "@game": path.join(repoRoot, "src"),
      "@screenshots": path.join(repoRoot, "screenshots"),
    },
  },
  build: {
    target: "es2022",
    outDir,
    emptyOutDir: true,
    sourcemap: false,
  },
  server: {
    port: 5174,
    strictPort: false,
    fs: {
      allow: [repoRoot],
    },
  },
  preview: {
    port: 4174,
    strictPort: false,
  },
});
