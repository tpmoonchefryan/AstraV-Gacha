<!-- synced-to: ../../README.md sha256:8ef9cd7be667c46ffdd95f5ee9f614314fb5b8f4b3e90f52e1187f52042f7ffa -->

> 本文为 [英文正本](../../README.md) 的简体中文译本；如有差异，以英文版为准。

<div align="center">

<img src="../../public/icons/brand-mark.svg" width="88" alt="AstraV Gacha 徽标">

# AstraV Gacha

**移动端优先的开源 VTuber 像素抽卡与图鉴收藏网页游戏**

[English](../../README.md) · **简体中文** · [日本語](../ja/README.md) · [한국어](../ko/README.md) · [Français](../fr/README.md)

[![代码许可: MIT](https://img.shields.io/badge/code-MIT-3DA639?style=flat-square)](../../LICENSE)
[![资产许可: CC BY-NC-SA 4.0](https://img.shields.io/badge/assets-CC%20BY--NC--SA%204.0-EF9421?style=flat-square)](../../LICENSE-ASSETS.md)
[![在线游玩](https://img.shields.io/badge/play-vgacha.tcrn--platform.com-0b6b65?style=flat-square)](https://vgacha.tcrn-platform.com/)
[![CI](https://img.shields.io/github/actions/workflow/status/tpmoonchefryan/AstraV-Gacha/verify.yml?style=flat-square&label=verify)](https://github.com/tpmoonchefryan/AstraV-Gacha/actions/workflows/verify.yml)

[在线游玩](https://vgacha.tcrn-platform.com/) · [界面截图](#screenshots) · [玩法说明](#how-to-play) · [主播清单](./ROSTER.md) · [本地开发](#local-development) · [自托管部署](#self-hosting) · [许可说明](#license)

</div>

---

## 简介

**AstraV Gacha** 是一款在 [Einzbern](https://github.com/tpmoonchefryan/einzbern) + [Mana Orchestrate](https://github.com/tpmoonchefryan/mana-orchestrate) 框架下完全由大语言模型（LLM）开发的非营利、完全免费、移动端优先的 VTuber 像素风抽卡与图鉴收藏网页游戏。

项目基于 React、TypeScript、Vite、HTML5 Canvas 与 Web Audio 构建，以可离线运行的纯静态 PWA 形式在浏览器内完整运行。玩家的所有进度、卡册与设置均仅保存在本地设备上——零账号、零内购、零数据追踪。

| 收录主播 | 造型总数 | 阵营池 | 游戏内语言 | 运行方式 |
| :---: | :---: | :---: | :---: | :---: |
| `649` 位 | `1,652` 套 | `5` 大阵营 | `zh · en · ja · ko` | `100% 纯前端 PWA` |

> [!IMPORTANT]
> **非官方、非营利同人开源项目。** 本项目与任何虚拟主播本人、企划、运营公司或直播平台均无官方隶属、合作、赞助或背书关系。所有角色名称、团体名称与商标权益归其各自合法权利人所有。本仓库与内容发行包内的全部代码、像素渲染素材、图标、合成音效与游戏文案均为项目原创内容。

---

<a id="screenshots"></a>

## 界面截图

| 抽卡工坊（拟真锡箔卡包） | 开包演出（UR 像素小剧场卡面） |
| :---: | :---: |
| <img src="../../screenshots/draw-studio.png" width="460" alt="AstraV Gacha 抽卡工坊"> | <img src="../../screenshots/card-reveal.png" width="460" alt="AstraV Gacha UR 开包演出"> |
| **图鉴系统（按主播 / 全部卡片）** | **商店（15 分钟免费集市与阵营积分兑换）** |
| <img src="../../screenshots/collection.png" width="460" alt="AstraV Gacha 图鉴浏览"> | <img src="../../screenshots/shop.png" width="460" alt="AstraV Gacha 商店与积分兑换"> |

---

<a id="how-to-play"></a>

## 玩法说明

1. **领取免费卡包**
   - **定时补给**：每 **5 分钟**自动补充基础卡包，最多可累计 **30 包**。
   - **15 分钟免费集市**：每 **15 分钟**刷新 **6 格随机免费卡包**，涵盖基础、进阶、稀有三种品级以及单阵营、分部与全图鉴卡池。
2. **撕封开包与鉴赏卡面**
   - 在**抽卡**页面选择卡包，可按需开启性别筛选，支持**单抽**或**十连**。
   - 拖拽或点击撕开锡箔包装，体验 3D 倾角（移动端支持可选陀螺仪视差）、分稀有度（`N` / `R` / `SR` / `SSR` / `UR`）的光效演出与 Web Audio 实时合成音效。
   - 每张卡均在浏览器中实时渲染 48×48 像素小剧场，包含多套造型（SR 及以上有 70% 概率抽到额外衣装）、年龄与出道阶段、在做的事、场景、六维雷达图（`体能`、`智力`、`快乐`、`人气`、`气场`、`运气`）、第一人称愿望与随机天赋词条。
3. **累积阵营积分、互兑与单推定向**
   - 每次抽卡都会按稀有度结算**经验值**与对应**阵营积分**（`N: 1`、`R: 2`、`SR: 4`、`SSR: 8`、`UR: 16`）。
   - 在**商店**中可使用阵营积分兑换**阵营包**、**分部包**或**单推指定包**（最高至典藏品级，支持批量兑换），也可在任意两大阵营间按 **2∶1** 互换积分。
   - 达成**成就**里程碑将自动发放经验值；升级后可领取奖励卡包，并随等级持续提升 **SR / SSR / UR** 的幸运概率加成。
4. **收藏、分享与离线游玩**
   - 在**图鉴**中可按**主播归档**或**全部卡片**分页浏览（默认每页 20 项），支持四语检索、收藏加星、导出高清分享卡 PNG，或生成紧凑**礼码（星缄）**赠予好友拆封。
   - 直播时可在**档案**页面开启**主播模式**；也可随时导出/导入压缩存档跨设备迁移，或一键缓存全部分片实现完全离线游玩。

---

## 收录主播清单

AstraV Gacha 当前收录五大阵营共 **649 位虚拟主播**与 **1,652 套造型**：

| 阵营 | 收录人数 | 造型总数 |
| --- | ---: | ---: |
| NIJISANJI（彩虹社 / VirtuaReal） | 431 | 932 |
| hololive production | 120 | 414 |
| VSPO! | 37 | 129 |
| psplive | 39 | 104 |
| 繁星（Stardust） | 22 | 73 |

完整按阵营分类的收录名单（含主播模式隐藏标注）请参阅 [**translations/zh-CN/ROSTER.md**](./ROSTER.md)。

---

<a id="local-development"></a>

## 本地开发

### 环境要求

- **Node.js** `24.16+`
- **pnpm** `10.12.1`

### 快速启动

```sh
pnpm install --frozen-lockfile
pnpm dev
```

首次运行 `pnpm dev`、`pnpm test` 或 `pnpm build` 时，构建脚本会自动下载并校验 [`release/content.lock.json`](../../release/content.lock.json) 中锁定的公开运行时数据包 SHA-256，之后直接复用本地缓存。

如需离线构建，可将环境变量 `ASTRAV_CONTENT_ARCHIVE` 指向本地已下载的 `runtime-content.json.gz`：

```sh
ASTRAV_CONTENT_ARCHIVE=/path/to/runtime-content.json.gz pnpm build
```

### 验证与测试

```sh
# TypeScript 类型检查
pnpm run typecheck

# 单元测试（Vitest）
pnpm test

# 生产构建与 Service Worker 清单生成
pnpm build

# 移动端与多浏览器回归测试（Playwright：Chromium + WebKit）
pnpm exec playwright-core install chromium webkit
pnpm run test:mobile
```

---

<a id="self-hosting"></a>

## 自托管部署

`pnpm build` 会在 `dist/` 生成独立的纯静态站点，可部署至 Cloudflare Workers / Pages、Nginx、Caddy 或任意静态托管平台。

### 使用 Docker（Nginx）

可使用仓库内置的 [`deploy/Dockerfile`](../../deploy/Dockerfile) 与 [`deploy/nginx.conf`](../../deploy/nginx.conf)：

```sh
pnpm build
docker build -f deploy/Dockerfile -t astrav-gacha .
docker run --rm -p 8080:80 astrav-gacha
```

建议保留如下缓存头策略（已在 [`public/_headers`](../../public/_headers) 与 [`deploy/nginx.conf`](../../deploy/nginx.conf) 中配置）：

- `/assets/*` 与 `/content/v*/**`：`public, max-age=31536000, immutable`
- `/index.html`、`/sw.js`、`/sw-manifest.json`、`/manifest.webmanifest`、`/content/index.json`：`no-cache, must-revalidate`

---

## 目录结构

```text
.
├── public/           # PWA 清单、应用图标、Service Worker 与静态头/路由配置
├── screenshots/      # 主界面预览截图
├── src/
│   ├── audio/        # Web Audio 程序化音效合成器
│   ├── components/   # 卡面、卡包、弹窗与分享导出组件
│   ├── engine/       # 抽卡概率、经济循环、成就、筛选器与压缩存档/礼码编解码
│   ├── i18n/         # 四语界面词典与角色名解析
│   ├── lib/          # 版本化阵营分片按需加载器与内容类型
│   ├── pages/        # 抽卡、商店、图鉴、成就、档案五大页面
│   ├── render/       # 48×48 像素小剧场渲染核心、卡面排版与 PNG 导出
│   ├── shell/        # 应用外壳、主题、音效与陀螺仪状态上下文
│   └── styles/       # 应用样式表
├── scripts/          # 运行时数据包获取与白名单校验、SW 清单生成与测试脚本
├── release/          # 内容锁文件与 Cloudflare Worker 打包脚本
├── tests/            # Playwright（Chromium / WebKit）浏览器回归测试集
├── translations/     # 多语根目录文档译本（zh-CN、ja、ko、fr）
└── deploy/           # 通用 Docker + Nginx 静态托管配置
```

---

## 隐私与社区文档

AstraV Gacha 的所有存档数据仅保存在你的浏览器本地（`localStorage`、IndexedDB 与 Cache Storage），不会向任何服务器发送个人数据。

- [收录主播清单（`translations/zh-CN/ROSTER.md`）](./ROSTER.md)
- [贡献指南（`translations/zh-CN/CONTRIBUTING.md`）](./CONTRIBUTING.md)
- [行为准则（`translations/zh-CN/CODE_OF_CONDUCT.md`）](./CODE_OF_CONDUCT.md)
- [安全政策与权利人联系（`translations/zh-CN/SECURITY.md`）](./SECURITY.md)
- [隐私政策（`translations/zh-CN/PRIVACY.md`）](./PRIVACY.md)
- [更新日志（`CHANGELOG.md`）](../../CHANGELOG.md)

---

<a id="license"></a>

## 许可说明

本仓库采用**代码与资产分开授权**：

- **源代码、项目原创配置与文档文字**：[MIT License](../../LICENSE)
- **项目原创视觉、音效与打包游戏内容资产**：[CC BY-NC-SA 4.0](../../LICENSE-ASSETS.md)
- **第三方软件声明与商标权属边界**：[`NOTICE`](../../NOTICE) · [`THIRD_PARTY_NOTICES.md`](../../THIRD_PARTY_NOTICES.md)
