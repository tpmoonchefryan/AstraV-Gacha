import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const portalDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(portalDir, "..");

export default defineConfig({
  root: portalDir,
  publicDir: path.join(repoRoot, "public"),
  plugins: [react()],
  resolve: {
    alias: {
      "@game": path.join(repoRoot, "src"),
      "@screenshots": path.join(repoRoot, "screenshots"),
    },
  },
  build: {
    target: "es2022",
    outDir: path.join(repoRoot, "dist-portal"),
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
