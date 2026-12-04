<!-- synced-to: ../../README.md sha256:8ef9cd7be667c46ffdd95f5ee9f614314fb5b8f4b3e90f52e1187f52042f7ffa -->

> 本文書は [英語版](../../README.md) の日本語訳です。内容に相違がある場合は英語版を正とします。

<div align="center">

<img src="../../public/icons/brand-mark.svg" width="88" alt="AstraV Gacha エンブレム">

# AstraV Gacha

**モバイルファーストのオープンソース VTuber ピクセルアートガチャ＆カードコレクション Web ゲーム**

[English](../../README.md) · [简体中文](../zh-CN/README.md) · **日本語** · [한국어](../ko/README.md) · [Français](../fr/README.md)

[![Code License: MIT](https://img.shields.io/badge/code-MIT-3DA639?style=flat-square)](../../LICENSE)
[![Assets License: CC BY-NC-SA 4.0](https://img.shields.io/badge/assets-CC%20BY--NC--SA%204.0-EF9421?style=flat-square)](../../LICENSE-ASSETS.md)
[![Live](https://img.shields.io/badge/play-vgacha.tcrn--platform.com-0b6b65?style=flat-square)](https://vgacha.tcrn-platform.com/)
[![CI](https://img.shields.io/github/actions/workflow/status/tpmoonchefryan/AstraV-Gacha/verify.yml?style=flat-square&label=verify)](https://github.com/tpmoonchefryan/AstraV-Gacha/actions/workflows/verify.yml)

[今すぐ遊ぶ](https://vgacha.tcrn-platform.com/) · [スクリーンショット](#screenshots) · [遊び方](#how-to-play) · [収録ライバー一覧](./ROSTER.md) · [ローカル開発](#local-development) · [セルフホスト](#self-hosting) · [ライセンス](#license)

</div>

---

## 概要

**AstraV Gacha** は、[Einzbern](https://github.com/tpmoonchefryan/einzbern) + [Mana Orchestrate](https://github.com/tpmoonchefryan/mana-orchestrate) フレームワークの下で完全に LLM によって開発された、非営利・完全無料・モバイルファーストの VTuber ピクセルアートガチャ＆カードコレクション Web アプリです。

React、TypeScript、Vite、HTML5 Canvas、Web Audio で構築され、オフライン動作可能な静的 PWA としてブラウザ上で完結します。プレイデータや図鑑コレクション、設定はすべて端末ローカルに保存され、アカウント登録・課金要素・トラッキングは一切ありません。

| 収録ライバー | 衣装数 | 陣営プール | ゲーム内言語 | 実行形態 |
| :---: | :---: | :---: | :---: | :---: |
| `649` 名 | `1,652` 着 | `5` 陣営 | `zh · en · ja · ko` | `100% クライアント側 PWA` |

> [!IMPORTANT]
> **非公式・非営利のファン作品です。** 本プロジェクトはいかなる VTuber 本人、事務所、運営会社、配信プラットフォームとも公式な提携・許諾・スポンサー関係にありません。キャラクター名、グループ名、商標等の権利は各権利者に帰属します。本リポジトリおよびコンテンツリリースに含まれるコード、ピクセルスプライト、アイコン、合成効果音、ゲーム内テキストはすべて本プロジェクトのオリジナル制作物です。

---

<a id="screenshots"></a>

## スクリーンショット

| ガチャ画面（フォイルパック開封） | カード演出（UR ピクセルジオラマ） |
| :---: | :---: |
| <img src="../../screenshots/draw-studio.png" width="460" alt="AstraV Gacha ガチャ画面"> | <img src="../../screenshots/card-reveal.png" width="460" alt="AstraV Gacha UR カード演出"> |
| **図鑑（ライバー別 / 全カード）** | **ショップ（15 分無料市場・陣営ポイント交換）** |
| <img src="../../screenshots/collection.png" width="460" alt="AstraV Gacha 図鑑"> | <img src="../../screenshots/shop.png" width="460" alt="AstraV Gacha ショップ"> |

---

<a id="how-to-play"></a>

## 遊び方

1. **無料パックを受け取る**
   - **定時補給**：**5 分ごと**に無料パックが自動で補充されます（最大 **30 パック**まで蓄積）。
   - **15 分無料マーケット**：**15 分ごと**に **6 枠**のランダム無料パック（ベーシック／アドバンス／レア、各陣営・所属・全プール対象）が更新されます。
2. **パックを開封してカードを鑑賞する**
   - **ガチャ**画面でパックを選び、必要に応じて性別フィルターを設定して **1 連** または **10 連** を開封します。
   - ドラッグまたはタップでフォイルパックを開封し、3D チルト（モバイルでは任意のジャイロ視差）とレアリティ別（`N` / `R` / `SR` / `SSR` / `UR`）の演出・Web Audio 効果音を楽しめます。
   - 各カードにはリアルタイム描画の 48×48 ピクセルジオラマ、衣装バリエーション（SR 以上は 70% で別衣装が出現）、年齢・デビュー段階、行動、シーン、6 項目のレーダーチャート、願いごと、ランダム才能が収録されます。
3. **陣営ポイントを集めて推しを狙う**
   - カードを引くたびにレアリティに応じた **XP** と所属陣営の**ポイント**（`N: 1`、`R: 2`、`SR: 4`、`SSR: 8`、`UR: 16`）を獲得できます。
   - **ショップ**で陣営パック・所属パック・**推し指定パック**（最上位スペシャルまで、まとめ買い対応）と交換でき、異なる陣営間での **2:1 ポイント交換**にも対応しています。
   - **実績**の達成で XP が自動付与され、レベルアップすると報酬パックがもらえるほか、**SR / SSR / UR** の排出補正が少しずつ上昇します。
4. **図鑑管理・共有・オフラインプレイ**
   - **図鑑**では**ライバー別**または**全カード**表示（1 ページ 20 件）を切り替えでき、4 言語検索、お気に入り登録、高解像度シェア画像（PNG）書き出し、フレンド向け**ギフトコード**の発行・受取が可能です。
   - 配信時は**プロフィール**から**配信者モード**を有効にできます。圧縮セーブデータのエクスポート／インポートによる端末移行や、全陣営シャードの事前ダウンロードによる完全オフラインプレイにも対応しています。

---

## 収録ライバー一覧

AstraV Gacha には 5 つの主要陣営プールにわたる **649 名の VTuber** と **1,652 着の衣装**が収録されています：

| 陣営 | 収録数 | 衣装数 |
| --- | ---: | ---: |
| にじさんじ（NIJISANJI / VirtuaReal） | 431 | 932 |
| ホロライブプロダクション（hololive production） | 120 | 414 |
| ぶいすぽっ！（VSPO!） | 37 | 129 |
| psplive | 39 | 104 |
| Stardust（繁星） | 22 | 73 |

陣営別の全収録リスト（配信者モードでの非表示注記を含む）は [**translations/ja/ROSTER.md**](./ROSTER.md) をご覧ください。

---

<a id="local-development"></a>

## ローカル開発

### 動作要件

- **Node.js** `24.16+`
- **pnpm** `10.12.1`

### ローカル起動

```sh
pnpm install --frozen-lockfile
pnpm dev
```

初回の `pnpm dev`・`pnpm test`・`pnpm build` 実行時、[`release/content.lock.json`](../../release/content.lock.json) に固定された公開ランタイムデータパックが自動取得され、SHA-256 で検証されたうえでローカルキャッシュに保存されます。

オフライン環境でビルドする場合は、`ASTRAV_CONTENT_ARCHIVE` にローカルの `runtime-content.json.gz` を指定してください：

```sh
ASTRAV_CONTENT_ARCHIVE=/path/to/runtime-content.json.gz pnpm build
```

### 検証・テスト

```sh
# TypeScript 型チェック
pnpm run typecheck

# ユニットテスト（Vitest）
pnpm test

# 本番ビルドと Service Worker マニフェスト生成
pnpm build

# モバイル・クロスブラウザ回帰テスト（Playwright: Chromium + WebKit）
pnpm exec playwright-core install chromium webkit
pnpm run test:mobile
```

---

<a id="self-hosting"></a>

## セルフホスト

`pnpm build` で `dist/` に生成される静的サイトは、Cloudflare Workers / Pages、Nginx、Caddy などの静的ホスティングでそのまま配信できます。

### Docker（Nginx）

付属の [`deploy/Dockerfile`](../../deploy/Dockerfile) と [`deploy/nginx.conf`](../../deploy/nginx.conf) を利用できます：

```sh
pnpm build
docker build -f deploy/Dockerfile -t astrav-gacha .
docker run --rm -p 8080:80 astrav-gacha
```

推奨キャッシュヘッダー（[`public/_headers`](../../public/_headers) と [`deploy/nginx.conf`](../../deploy/nginx.conf) に設定済み）：

- `/assets/*` および `/content/v*/**`：`public, max-age=31536000, immutable`
- `/index.html`、`/sw.js`、`/sw-manifest.json`、`/manifest.webmanifest`、`/content/index.json`：`no-cache, must-revalidate`

---

## ディレクトリ構成

```text
.
├── public/           # PWA マニフェスト、アイコン、Service Worker、静的ヘッダー/リダイレクト
├── screenshots/      # 画面プレビュー画像
├── src/
│   ├── audio/        # Web Audio プロシージャル効果音シンセサイザー
│   ├── components/   # カード、パック、ダイアログ、シェア画像出力コンポーネント
│   ├── engine/       # ガチャ確率、経済・実績、プール絞り込み、セーブ/ギフトコーデック
│   ├── i18n/         # 4 言語 UI 辞書およびキャラクター名解決
│   ├── lib/          # バージョン管理された陣営シャードのオンデマンドローダーと型定義
│   ├── pages/        # ガチャ・ショップ・図鑑・実績・プロフィールの 5 画面
│   ├── render/       # 48×48 ピクセルジオラマ描画エンジン、レイアウト、PNG 書き出し
│   ├── shell/        # アプリシェル、テーマ、音声、ジャイロのコンテキスト
│   └── styles/       # スタイルシート
├── scripts/          # ランタイムコンテンツ取得・検証、SW マニフェスト生成、テストランナー
├── release/          # コンテンツロックファイルおよび Cloudflare Worker 準備スクリプト
├── tests/            # Playwright（Chromium / WebKit）ブラウザ回帰テスト
├── translations/     # 多言語ルート文書訳（zh-CN・ja・ko・fr）
└── deploy/           # 汎用 Docker + Nginx 静的ホスティング設定
```

---

## プライバシーとコミュニティ文書

AstraV Gacha のセーブデータはすべてお使いのブラウザ内（`localStorage`、IndexedDB、Cache Storage）にのみ保存され、外部サーバーへ個人情報を送信することはありません。

- [収録ライバー一覧（`translations/ja/ROSTER.md`）](./ROSTER.md)
- [コントリビュートガイド（`translations/ja/CONTRIBUTING.md`）](./CONTRIBUTING.md)
- [行動規範（`translations/ja/CODE_OF_CONDUCT.md`）](./CODE_OF_CONDUCT.md)
- [セキュリティと権利者向け連絡先（`translations/ja/SECURITY.md`）](./SECURITY.md)
- [プライバシーポリシー（`translations/ja/PRIVACY.md`）](./PRIVACY.md)
- [変更履歴（`CHANGELOG.md`）](../../CHANGELOG.md)

---

<a id="license"></a>

## ライセンス

コードとアセットは別々のライセンスで提供されています：

- **ソースコード・設定・ドキュメント文章**：[MIT License](../../LICENSE)
- **本プロジェクト制作のオリジナル画像・音声・ゲームコンテンツ資産**：[CC BY-NC-SA 4.0](../../LICENSE-ASSETS.md)
- **サードパーティ表記および商標権の境界**：[`NOTICE`](../../NOTICE) · [`THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md)
