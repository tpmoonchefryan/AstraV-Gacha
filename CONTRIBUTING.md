# Contributing to AstraV Gacha

**English** · [简体中文](./translations/zh-CN/CONTRIBUTING.md) · [日本語](./translations/ja/CONTRIBUTING.md) · [한국어](./translations/ko/CONTRIBUTING.md) · [Français](./translations/fr/CONTRIBUTING.md)

Thank you for your interest in contributing to **AstraV Gacha**! Please read these guidelines before opening an issue or pull request.

## Code of Conduct

All participation in this repository is governed by our [Code of Conduct](./CODE_OF_CONDUCT.md).

## What You Can Contribute

- **Bug fixes & mobile UX improvements** (Chromium, Safari/WebKit, touch ergonomics, accessibility)
- **Pixel renderer improvements** (`src/render/pixel-diorama-core.ts`)
- **UI & documentation localization** (app UI supports `zh`, `en`, `ja`, `ko`; root repository docs support `en`, `zh-CN`, `ja`, `ko`, `fr`)
- **Tests & performance enhancements** (Vitest unit tests and Playwright browser regressions)
- **Content feedback** (pixel-sprite accuracy, naming, or localization corrections via the [Content Feedback](.github/ISSUE_TEMPLATE/content_feedback.yml) issue template)

## Development Setup

1. Fork this repository and create a branch from `main`.
2. Ensure you have **Node.js 24.16+** and **pnpm 10.12.1**.
3. Install dependencies and start the development server:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

On first run, `pnpm dev` automatically fetches and verifies the pinned public runtime content archive listed in `release/content.lock.json`.

## Verification Before Opening a Pull Request

Run all checks locally and make sure they pass:

```sh
pnpm run typecheck
pnpm test
pnpm build
pnpm exec playwright-core install chromium webkit
pnpm run test:mobile
```

## Five-Language Documentation Policy

Human-readable root documentation (`README`, `CONTRIBUTING`, `CODE_OF_CONDUCT`, `SECURITY`, `PRIVACY`, and `ROSTER`) is maintained in five languages:

- English (`*.md`) is the authoritative source.
- Translations live under `translations/zh-CN/`, `translations/ja/`, `translations/ko/`, and `translations/fr/` using matching filenames (`README.md`, `CONTRIBUTING.md`, etc.), each carrying a top `<!-- synced-to: ../../<FILE> sha256:<HEX> -->` digest matching the English file.

When modifying an English root document, please update all four translations and their `synced-to` SHA-256 digests in the same pull request.

## Content, Licensing & Privacy Rules

- **Original contributions only**: Never commit third-party copyrighted artwork, official illustrations, scraped web archives, or private reference notes.
- **No sensitive metadata**: Do not add controversy explanations, personal information, private local file paths, credentials, or internal tracking IDs to code, tests, data, or commit messages.
- **Dual licensing**: By submitting a pull request, you agree that your source code, configuration, and documentation contributions are licensed under the [MIT License](./LICENSE), and any original visual, audio, or game-content asset contributions are licensed under [CC BY-NC-SA 4.0](./LICENSE-ASSETS.md).

## Pull Request Process

1. Keep pull requests focused on one clear change.
2. Fill out the pull request template and note which checks you ran.
3. Wait for the `Verify` GitHub Actions workflow to pass.
