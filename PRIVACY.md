# Privacy Policy

**English** · [简体中文](./translations/zh-CN/PRIVACY.md) · [日本語](./translations/ja/PRIVACY.md) · [한국어](./translations/ko/PRIVACY.md) · [Français](./translations/fr/PRIVACY.md)

## Summary

**AstraV Gacha does not collect, track, store, or sell personal data.**

The application runs entirely in your browser as a static web application with no user accounts, no analytics scripts, no advertising SDKs, and no backend telemetry.

## Data Stored Locally on Your Device

To make the game playable offline and preserve your progress, your browser stores the following data locally on your device only:

- **IndexedDB (`astrav-gacha`)**: Your card collection, pack inventory, faction points, achievements, progression, and local backup snapshots created during save import.
- **`localStorage`**: UI preferences such as selected language (`astrav-gacha.locale`), theme preference, sound mute setting, gyroscope preference, and Streamer Mode toggle.
- **Cache Storage (Service Worker)**: Static application shell files and downloaded faction content shards so the game works offline.

None of this data is transmitted to any project server.

## Save Export, Import & Gift Codes

- **Save Migration**: Exporting your save generates a compressed string locally in your browser; importing a save reads the text you paste locally and never uploads it.
- **Gift Codes & Share PNGs**: Generated completely offline on your device via client-side encoding and Canvas rendering.

## Static Hosting & Network Requests

When you load the live site (`https://vgacha.tcrn-platform.com/`), your browser makes standard HTTPS requests to fetch static files (HTML, JavaScript, CSS, fonts, icons, and versioned content JSON shards). The hosting provider (Cloudflare) may process standard network connection metadata (such as IP address and request timestamps) required to deliver static files and protect against abuse, subject to Cloudflare's own privacy policy. AstraV Gacha itself configures no custom tracking cookies or analytics.

## Deleting Your Data

You can clear all locally stored game data at any time by:

1. Clearing site data / storage for the site in your browser settings, or
2. Using the reset / cache controls available in your browser's PWA settings.

## Contact

For privacy questions regarding this repository or live site, please use the contact channels listed in [`SECURITY.md`](./SECURITY.md).
