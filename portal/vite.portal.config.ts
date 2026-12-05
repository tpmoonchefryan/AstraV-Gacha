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

const PORTAL_ORIGIN = "https://index.vgacha.tcrn-platform.com";

function escapeHtmlAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function replaceMetaTag(html: string, pattern: RegExp, replacement: string, label: string): string {
  if (!pattern.test(html)) {
    throw new Error(`Expected ${label} in built portal HTML`);
  }
  return html.replace(pattern, replacement);
}

function emitPortalSeoFiles() {
  return {
    name: "emit-portal-seo-files",
    closeBundle() {
      const baseHtmlPath = path.join(outDir, "index.html");
      const baseHtml = fs.readFileSync(baseHtmlPath, "utf8");
      const index = JSON.parse(
        fs.readFileSync(path.join(repoRoot, "public/content/index.json"), "utf8"),
      ) as { roleCount: number; outfitCount: number };
      const roleCount = index.roleCount.toLocaleString("en");
      const outfitCount = index.outfitCount.toLocaleString("en");

      const subRoutes = [
        {
          route: "/gameplay",
          relHtml: "gameplay/index.html",
          title: "Gameplay & Modules — AstraV Gacha",
          description:
            "Explore AstraV Gacha gameplay, foil pack tearing, pixel diorama engine, cross-faction shop, and offline PWA features.",
        },
        {
          route: "/roster",
          relHtml: "roster/index.html",
          title: `VTuber Pixel Roster (${roleCount} VTubers) — AstraV Gacha`,
          description: `Browse all ${roleCount} VTubers and ${outfitCount} transparent pixel-art outfits organized by faction and branch in AstraV Gacha.`,
        },
        {
          route: "/proposals",
          relHtml: "proposals/index.html",
          title: "Propose a VTuber — AstraV Gacha",
          description:
            "Browse existing VTuber proposals and submit a new VTuber candidate to the AstraV Gacha roster.",
        },
      ] as const;

      for (const item of subRoutes) {
        const canonical = `${PORTAL_ORIGIN}${item.route}`;
        let pageHtml = replaceMetaTag(
          baseHtml,
          /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
          `<link rel="canonical" href="${escapeHtmlAttr(canonical)}" />`,
          `canonical link for ${item.route}`,
        );
        pageHtml = replaceMetaTag(
          pageHtml,
          /<title>[^<]*<\/title>/i,
          `<title>${escapeHtmlAttr(item.title)}</title>`,
          `title tag for ${item.route}`,
        );
        pageHtml = replaceMetaTag(
          pageHtml,
          /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/is,
          `<meta name="description" content="${escapeHtmlAttr(item.description)}" />`,
          `description meta for ${item.route}`,
        );

        const targetPath = path.join(outDir, item.relHtml);
        fs.mkdirSync(path.dirname(targetPath), { recursive: true });
        fs.writeFileSync(targetPath, pageHtml, "utf8");
      }

      const sitemapUrls = [
        `${PORTAL_ORIGIN}/`,
        ...subRoutes.map((item) => `${PORTAL_ORIGIN}${item.route}`),
      ]
        .map(
          (loc) => `  <url>
    <loc>${escapeHtmlAttr(loc)}</loc>
  </url>`,
        )
        .join("\n");

      fs.writeFileSync(
        path.join(outDir, "sitemap.xml"),
        `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls}
</urlset>
`,
        "utf8",
      );

      fs.writeFileSync(
        path.join(outDir, "robots.txt"),
        `User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${PORTAL_ORIGIN}/sitemap.xml
`,
        "utf8",
      );
    },
  };
}

export default defineConfig({
  root: portalDir,
  publicDir: path.join(repoRoot, "public"),
  plugins: [react(), portalContentCounts(), stripGameOnlyPublicFiles(), emitPortalSeoFiles()],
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
