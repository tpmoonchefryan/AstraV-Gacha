# Security Policy & Rightsholder Contact

**English** · [简体中文](./translations/zh-CN/SECURITY.md) · [日本語](./translations/ja/SECURITY.md) · [한국어](./translations/ko/SECURITY.md) · [Français](./translations/fr/SECURITY.md)

## Security Architecture

AstraV Gacha is a static client-side Progressive Web App (PWA):

- There is **no backend database**, **no user account system**, and **no server-side storage** of player data.
- Player saves, favorites, and settings are stored strictly inside the user's own browser (`localStorage`, IndexedDB, and Cache Storage).
- Runtime content packs are verified by SHA-256 digests pinned in `release/content.lock.json` and `public/content/index.json`.

Security areas relevant to this project include:

- Cross-site scripting (XSS) or unsafe handling of imported save strings / Gift Codes
- Service Worker cache poisoning or integrity verification bypasses
- Build, dependency, or CI/CD supply-chain vulnerabilities

## Supported Versions

Security fixes are applied to the latest release on the `main` branch.

| Version | Supported |
| --- | --- |
| Latest (`main`) | Yes |
| Older snapshots | No |

## Reporting a Vulnerability

**Please do not report security vulnerabilities in public GitHub issues.**

Instead, please report them privately using GitHub's **Private Vulnerability Reporting** feature on the repository's **Security** tab (`Security → Advisories → Report a vulnerability`).

Please include:

- A clear description of the vulnerability and its potential impact
- Minimal reproduction steps or proof-of-concept input
- Browser/environment version if applicable

Maintainers aim to acknowledge valid reports within **7 days** and coordinate disclosure once a fix is verified.

## Rightsholder & Content Removal Inquiries

If you are a VTuber talent, agency representative, or rightsholder and have a concern regarding any name, sprite, or text entry in AstraV Gacha, please reach out via the repository's GitHub **Security Advisory** private channel or open an issue using the [Content Feedback](.github/ISSUE_TEMPLATE/content_feedback.yml) template. Valid requests are prioritized and addressed promptly.
