# Changelog

All notable changes to AstraV Gacha are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.0] - 2026-12-05

### Changed

- Refined pixel portraits across all five factions. Compared with v1.0.1, 505 outfits
  across 328 VTubers have visible changes in their standing pose. Existing cards
  keep their role and outfit identifiers.
- Added Lorou’s feline features, twelve head accessories, and visible hair accents
  on short hair, ponytails, and face-framing locks. Outfits can now carry their own
  halo into both the game and the portal.
- Clarified the portal’s GitHub fallback when server-side proposal submission is unavailable.

## [1.0.1] - 2026-12-05

### Added

- Five-language repository documentation (`README`, `CONTRIBUTING`,
  `CODE_OF_CONDUCT`, `SECURITY`, `PRIVACY`, and `ROSTER`, with canonical English
  files at the root and translations under `translations/{zh-CN,ja,ko,fr}/`).
- Separate code ([MIT](./LICENSE)) and asset ([CC BY-NC-SA 4.0](./LICENSE-ASSETS.md))
  licenses, `NOTICE`, `THIRD_PARTY_NOTICES.md`, and GitHub issue/PR templates.
- Full 649-VTuber faction roster index (`ROSTER.md`) with Streamer Mode
  visibility annotations.
- Live application screenshots (`screenshots/`) and gameplay guide in `README`.
- Direct unauthenticated HTTPS download support in `scripts/content-release.mjs`
  for public content releases.
- Public five-language portal for browsing outfits and proposing VTubers, with
  links from the game profile and links to active VTubers’ channels.

### Changed

- Normalized packaged runtime content statuses and enforced strict
  public-schema allowlist validation in `scripts/runtime-content.mjs`.
- Expanded free market shelf variety and added bulk faction-point pack
  redemption in the Shop.
- The portal now reads role and outfit totals from the content pack in every
  language, including its HTML description.
- Shared Git ignore rules keep candidate lists and original design material local.

### Fixed

- English game sessions open the proposal form in English.
- Outfit translations now load independently of the faction data and remain
  available in the gallery and outfit viewer.

### Removed

- Legacy Kubernetes manifests (`deploy/k8s/`), internal design-system AI
  specification bundles, and unreferenced browser scratch scripts.

## [1.0.0] - 2026-12-04

### Added

- Mobile-first VTuber pixel-art gacha and card collection web application with
  649 VTubers and 1,652 outfits across five faction pools.
- Procedural 48×48 pixel diorama renderer supporting humanoid outfits,
  dedicated non-humanoid forms, dynamic poses, scenes, and 24 card backings.
- Interactive foil-pack tearing, 3D tilt and optional gyroscope parallax,
  rarity-tiered reveal animations, and Web Audio synthesized sound effects.
- Timed free pack supply, rotating 6-slot free market, faction-point store with
  2:1 cross-faction exchange, Oshi Pick packs, achievements, and level rewards.
- Paginated role/card collection viewer, shareable high-resolution PNG cards,
  compact Gift Code sharing/redemption, gzip cross-device save migration,
  Streamer Mode toggle, and Service Worker offline PWA support.
- Four-language UI and card content localization (`zh`, `en`, `ja`, `ko`).
