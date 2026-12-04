<!-- synced-to: ../../SECURITY.md sha256:c93c9b9ff465723b40b9d5055a61de9032dc3222ab25022f27ac09b017a2ba4c -->

> 本文書は [英語版](../../SECURITY.md) の日本語訳です。内容に相違がある場合は英語版を正とします。

# セキュリティポリシーおよび権利者向け連絡先

[English](../../SECURITY.md) · [简体中文](../zh-CN/SECURITY.md) · **日本語** · [한국어](../ko/SECURITY.md) · [Français](../fr/SECURITY.md)

## セキュリティアーキテクチャ

AstraV Gacha はクライアント側のみで動作する静的 PWA です：

- **バックエンドデータベース**、**ユーザーアカウント機能**、および**サーバー側のプレイヤーデータ保存**は一切ありません。
- セーブデータ、お気に入り、設定はすべて利用者のブラウザ内（`localStorage`、IndexedDB、Cache Storage）にのみ保存されます。
- ランタイムコンテンツパックは、`release/content.lock.json` および `public/content/index.json` に固定された SHA-256 ダイジェストで検証されます。

本プロジェクトで対象となる主なセキュリティ領域：

- クロスサイトスクリプティング（XSS）、またはインポートされたセーブ文字列・ギフトコードの不安全な処理
- Service Worker のキャッシュ汚染または整合性検証の回避
- ビルド、依存関係、または CI/CD サプライチェーンに関する脆弱性

## サポート対象バージョン

セキュリティ修正は `main` ブランチの最新リリースに対して提供されます。

| バージョン | サポート状況 |
| --- | --- |
| 最新版（`main`） | サポート対象 |
| 過去のスナップショット | 対象外 |

## 脆弱性の報告方法

**セキュリティ上の脆弱性を公開 GitHub Issue に投稿しないでください。**

リポジトリの **Security** タブにある GitHub の **Private Vulnerability Reporting**（`Security → Advisories → Report a vulnerability`）から非公開でご報告ください。

ご報告の際は可能な限り以下を含めてください：

- 脆弱性の明確な説明と想定される影響
- 最小限の再現手順または検証用入力
- 該当する場合はブラウザや実行環境のバージョン

メンテナーは有効な報告について **7 日以内**の一次返信を目指し、修正の検証完了後に公開タイミングを調整します。

## 権利者からのお問い合わせ・削除依頼

VTuber 本人、事務所担当者、その他権利者の方で、AstraV Gacha 内の表記・ピクセルスプライト・テキスト内容に関してご懸念がある場合は、リポジトリの GitHub **Security Advisory** 非公開窓口または [Content Feedback](../../.github/ISSUE_TEMPLATE/content_feedback.yml) テンプレートよりご連絡ください。正当なご要請には優先して速やかに対応いたします。
