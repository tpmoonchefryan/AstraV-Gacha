<div align="center">

<img src="./public/icons/brand-mark.svg" width="88" alt="AstraV Gacha emblem">

# AstraV Gacha

**Mobile-first open-source VTuber pixel-art gacha & card collection web game**

**English** · [简体中文](./translations/zh-CN/README.md) · [日本語](./translations/ja/README.md) · [한국어](./translations/ko/README.md) · [Français](./translations/fr/README.md)

[![Code License: MIT](https://img.shields.io/badge/code-MIT-3DA639?style=flat-square)](./LICENSE)
[![Assets License: CC BY-NC-SA 4.0](https://img.shields.io/badge/assets-CC%20BY--NC--SA%204.0-EF9421?style=flat-square)](./LICENSE-ASSETS.md)
[![Live](https://img.shields.io/badge/play-vgacha.tcrn--platform.com-0b6b65?style=flat-square)](https://vgacha.tcrn-platform.com/)
[![CI](https://img.shields.io/github/actions/workflow/status/tpmoonchefryan/AstraV-Gacha/verify.yml?style=flat-square&label=verify)](https://github.com/tpmoonchefryan/AstraV-Gacha/actions/workflows/verify.yml)

[Play Online](https://vgacha.tcrn-platform.com/) · [Screenshots](#screenshots) · [How to Play](#how-to-play) · [VTuber Roster](./ROSTER.md) · [Development](#local-development) · [Self-Hosting](#self-hosting) · [License](#license)

</div>

---

## Overview

**AstraV Gacha** is a non-profit, free-to-play, mobile-first VTuber pixel-art gacha and card collection web app developed entirely by LLMs under the [Einzbern](https://github.com/tpmoonchefryan/einzbern) + [Mana Orchestrate](https://github.com/tpmoonchefryan/mana-orchestrate) framework.

Built with React, TypeScript, Vite, HTML5 Canvas, and Web Audio, it runs completely in the browser as an offline-capable static PWA. All player progress, card collections, and settings stay on your device—with zero accounts, zero monetization, and zero telemetry.

| Roster | Outfits | Factions | Game Languages | Runtime Model |
| :---: | :---: | :---: | :---: | :---: |
| `649` VTubers | `1,652` outfits | `5` pools | `zh · en · ja · ko` | `100% client-side PWA` |

> [!IMPORTANT]
> **Unofficial, non-profit fan project.** AstraV Gacha has no official affiliation, sponsorship, or endorsement from any VTuber talent, agency, or platform. All character names, group names, and trademarks belong to their respective rightsholders. All code, pixel art sprites, icons, synthesized audio, and game copy in this repository are original project creations.

---

<a id="screenshots"></a>

## Screenshots

| Draw Studio (Foil Pack) | Card Reveal (UR Pixel Diorama) |
| :---: | :---: |
| <img src="./screenshots/draw-studio.png" width="460" alt="AstraV Gacha Draw Studio"> | <img src="./screenshots/card-reveal.png" width="460" alt="AstraV Gacha UR Card Reveal"> |
| **Collection (By VTuber / All Cards)** | **Shop (15-Minute Free Market & Faction Store)** |
| <img src="./screenshots/collection.png" width="460" alt="AstraV Gacha Collection Gallery"> | <img src="./screenshots/shop.png" width="460" alt="AstraV Gacha Shop"> |

---

<a id="how-to-play"></a>

## How to Play

1. **Collect Free Packs**
   - **Timed Base Supply**: Generates free packs every **5 minutes** (stacking up to **30 packs**).
   - **15-Minute Free Market**: Refreshes **6 randomized free slots** every **15 minutes** across Base, Advanced, and Rare tiers covering individual factions, branches, and full-roster pools.
2. **Tear Open Packs & Inspect Cards**
   - Choose a pack in **Draw**, filter by gender if desired, and open **1×** or **10×**.
   - Drag or tap to tear the foil pack, flip cards with 3D tilt (or optional mobile gyroscope parallax), and experience rarity-tiered visuals and Web Audio sound effects (`N` / `R` / `SR` / `SSR` / `UR`).
   - Every card renders a live 48×48 pixel diorama with outfit variants (higher tiers unlock extra outfits at a 70% rate), age/debut stage, activity, scene, a 6-attribute radar chart (`Body`, `Intellect`, `Joy`, `Fame`, `Aura`, `Luck`), a first-person wish, and rolled talents.
3. **Earn Faction Points, Exchange & Target Your Oshi**
   - Every drawn card grants **XP** and **Faction Points** (`N: 1`, `R: 2`, `SR: 4`, `SSR: 8`, `UR: 16`) to its matching faction wallet.
   - Spend points in **Shop** to redeem **Faction**, **Branch**, or **Oshi Pick** packs (up to **Special** tier, with bulk quantity purchase), or convert points **2:1** between any two factions.
   - Milestones in **Trophies** automatically award bonus XP. Leveling up grants reward packs and gradually raises your **SR / SSR / UR** luck bonus.
4. **Curate, Share & Play Offline**
   - Browse your **Collection** grouped **By VTuber** or **All Cards** (20 items per page), search in any of the 4 game languages, favorite cards, export high-resolution PNG share cards, or generate compact **Gift Codes** for friends to redeem.
   - Toggle **Streamer Mode** in **Profile** when broadcasting; export/import compressed saves to move between devices, or download all faction shards for complete offline play.

---

## Included VTuber Roster

AstraV Gacha includes **649 VTubers** and **1,652 outfits** across five primary faction pools:

| Faction | VTubers | Outfits |
| --- | ---: | ---: |
| NIJISANJI (NIJISANJI / VirtuaReal) | 431 | 932 |
| hololive production | 120 | 414 |
| VSPO! | 37 | 129 |
| psplive | 39 | 104 |
| Stardust | 22 | 73 |

See the complete faction-by-faction roster—including Streamer Mode visibility notes—in [**ROSTER.md**](./ROSTER.md).

---

<a id="local-development"></a>

## Local Development

### Prerequisites

- **Node.js** `24.16+`
- **pnpm** `10.12.1`

### Run Locally

```sh
pnpm install --frozen-lockfile
pnpm dev
```

`pnpm dev`, `pnpm test`, and `pnpm build` automatically fetch and SHA-256 verify the pinned runtime content archive defined in [`release/content.lock.json`](./release/content.lock.json) on first run, then reuse the local cache.

For offline environments, point `ASTRAV_CONTENT_ARCHIVE` to a local copy of `runtime-content.json.gz`:

```sh
ASTRAV_CONTENT_ARCHIVE=/path/to/runtime-content.json.gz pnpm build
```

### Verification & Tests

```sh
# TypeScript type check
pnpm run typecheck

# Unit tests (Vitest)
pnpm test

# Production build & Service Worker manifest
pnpm build

# Mobile & cross-browser regressions (Playwright: Chromium + WebKit)
pnpm exec playwright-core install chromium webkit
pnpm run test:mobile
```

---

<a id="self-hosting"></a>

## Self-Hosting

`pnpm build` outputs a standalone static site in `dist/` that can be served by Cloudflare Workers / Pages, Nginx, Caddy, or any static host.

### Docker (Nginx)

Use the included [`deploy/Dockerfile`](./deploy/Dockerfile) and [`deploy/nginx.conf`](./deploy/nginx.conf):

```sh
pnpm build
docker build -f deploy/Dockerfile -t astrav-gacha .
docker run --rm -p 8080:80 astrav-gacha
```

Recommended cache headers (configured in [`public/_headers`](./public/_headers) and [`deploy/nginx.conf`](./deploy/nginx.conf)):

- `/assets/*` and `/content/v*/**`: `public, max-age=31536000, immutable`
- `/index.html`, `/sw.js`, `/sw-manifest.json`, `/manifest.webmanifest`, `/content/index.json`: `no-cache, must-revalidate`

---

## Project Structure

```text
.
├── public/           # PWA manifest, app icons, Service Worker, static headers/redirects
├── screenshots/      # Application interface previews
├── src/
│   ├── audio/        # Procedural Web Audio SFX synthesizer
│   ├── components/   # Cards, foil packs, dialogs, share-card export
│   ├── engine/       # Gacha math, economy, achievements, filters, save/gift codecs
│   ├── i18n/         # 4-language UI dictionaries & character name resolution
│   ├── lib/          # On-demand versioned faction shard loader & content types
│   ├── pages/        # Draw, Shop, Collection, Trophies, Profile views
│   ├── render/       # 48×48 pixel diorama renderer, card layout & PNG export
│   ├── shell/        # App shell, theme, audio & gyroscope contexts
│   └── styles/       # Application stylesheets
├── scripts/          # Runtime content fetch/verify, SW manifest & test runner
├── release/          # Pinned content lockfile & Cloudflare Worker staging scripts
├── tests/            # Playwright Chromium/WebKit browser regression suite
├── translations/     # Localized root documentation (zh-CN, ja, ko, fr)
└── deploy/           # Generic Docker + Nginx static hosting config
```

---

## Privacy & Community Documentation

AstraV Gacha stores all save data locally in your browser (`localStorage`, IndexedDB, and Cache Storage) and transmits no personal data to any server.

- [VTuber Roster (`ROSTER.md`)](./ROSTER.md)
- [Contributing Guide (`CONTRIBUTING.md`)](./CONTRIBUTING.md)
- [Code of Conduct (`CODE_OF_CONDUCT.md`)](./CODE_OF_CONDUCT.md)
- [Security & Rightsholder Contact (`SECURITY.md`)](./SECURITY.md)
- [Privacy Policy (`PRIVACY.md`)](./PRIVACY.md)
- [Changelog (`CHANGELOG.md`)](./CHANGELOG.md)

---

<a id="license"></a>

## License

Code and assets are licensed separately:

- **Source code, configuration, and documentation**: [MIT License](./LICENSE)
- **Project-authored original visual, audio, and packaged game content assets**: [CC BY-NC-SA 4.0](./LICENSE-ASSETS.md)
- **Third-party software notices & trademark boundaries**: [`NOTICE`](./NOTICE) · [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md)
