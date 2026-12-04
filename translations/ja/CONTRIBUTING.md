<!-- synced-to: ../../CONTRIBUTING.md sha256:b7694e43ddbec229f11cce20f18a511e66acaa1b39586c4a41271928fe6295a3 -->

> 本文書は [英語版](../../CONTRIBUTING.md) の日本語訳です。内容に相違がある場合は英語版を正とします。

# コントリビュートガイド

[English](../../CONTRIBUTING.md) · [简体中文](../zh-CN/CONTRIBUTING.md) · **日本語** · [한국어](../ko/CONTRIBUTING.md) · [Français](../fr/CONTRIBUTING.md)

**AstraV Gacha** へのコントリビュートにご関心をお寄せいただきありがとうございます。Issue や Pull Request を作成する前に、以下のガイドラインをご確認ください。

## 行動規範

本リポジトリでのすべての参加は [行動規範](./CODE_OF_CONDUCT.md) に従います。

## 歓迎するコントリビューション

- **バグ修正とモバイル UX の改善**（Chromium、Safari/WebKit、タッチ操作、アクセシビリティ）
- **ピクセル描画エンジンの改善**（`src/render/pixel-diorama-core.ts`）
- **UI およびドキュメントの多言語化**（アプリ UI は `zh` / `en` / `ja` / `ko`、ルート文書は `en` / `zh-CN` / `ja` / `ko` / `fr` に対応）
- **テストおよびパフォーマンスの改善**（Vitest 単体テスト、Playwright 回帰テスト）
- **コンテンツに関するフィードバック**（ドット絵の再現度、表記、翻訳修正などは [Content Feedback](../../.github/ISSUE_TEMPLATE/content_feedback.yml) テンプレートをご利用ください）

## 開発環境の準備

1. 本リポジトリをフォークし、`main` から作業ブランチを作成します。
2. **Node.js 24.16+** と **pnpm 10.12.1** を用意します。
3. 依存パッケージをインストールして開発サーバーを起動します：

```sh
pnpm install --frozen-lockfile
pnpm dev
```

初回実行時、`pnpm dev` は `release/content.lock.json` に固定された公開ランタイムデータパックを自動で取得・検証します。

## Pull Request 作成前の検証

ローカルで以下のチェックをすべて通過させてください：

```sh
pnpm run typecheck
pnpm test
pnpm build
pnpm exec playwright-core install chromium webkit
pnpm run test:mobile
```

## 5 言語ドキュメント同期ルール

ルートディレクトリの人間向け文書（`README`、`CONTRIBUTING`、`CODE_OF_CONDUCT`、`SECURITY`、`PRIVACY`、`ROSTER`）は 5 言語で管理しています：

- 英語版（`*.md`）を正本とします。
- 各言語の訳文は `translations/zh-CN/`・`translations/ja/`・`translations/ko/`・`translations/fr/` 配下に同名ファイルとして配置され、先頭に英語版と一致する `<!-- synced-to: ../../<FILE> sha256:<HEX> -->` を記載します。

英語のルート文書を変更する際は、同じ Pull Request 内で 4 言語の訳文と `synced-to` SHA-256 を更新してください。

## コンテンツ・ライセンス・プライバシー規則

- **オリジナル制作物のみ**：第三者の著作物であるイラスト・公式立ち絵・Web スクレイピングアーカイブ・非公開参照メモは一切コミットしないでください。
- **機密・センシティブ情報の禁止**：コード、テスト、データ、コミットメッセージに炎上・論争の理由説明、個人情報、ローカル絶対パス、認証情報、内部管理 ID を含めないでください。
- **分離ライセンス**：Pull Request を提出することで、ソースコード・設定・ドキュメント文章は [MIT License](../../LICENSE)、オリジナルの画像・音声・ゲームコンテンツ資産は [CC BY-NC-SA 4.0](../../LICENSE-ASSETS.md) の下で提供することに同意したものとみなされます。

## Pull Request の手順

1. 1 つの Pull Request は 1 つの明確な変更に絞ってください。
2. PR テンプレートに記入し、実行した検証コマンドを明記してください。
3. GitHub Actions の `Verify` ワークフローがすべて通過するのを確認してください。
