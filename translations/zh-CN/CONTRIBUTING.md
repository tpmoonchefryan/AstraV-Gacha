<!-- synced-to: ../../CONTRIBUTING.md sha256:b7694e43ddbec229f11cce20f18a511e66acaa1b39586c4a41271928fe6295a3 -->

> 本文为 [英文正本](../../CONTRIBUTING.md) 的简体中文译本；如有差异，以英文版为准。

# 参与贡献指南

[English](../../CONTRIBUTING.md) · **简体中文** · [日本語](../ja/CONTRIBUTING.md) · [한국어](../ko/CONTRIBUTING.md) · [Français](../fr/CONTRIBUTING.md)

感谢你对 **AstraV Gacha** 的关注与支持！提交 Issue 或 Pull Request 前，请先阅读以下说明。

## 行为准则

本仓库的所有交流与协作均须遵守 [行为准则](./CODE_OF_CONDUCT.md)。

## 欢迎贡献的方向

- **缺陷修复与移动端体验优化**（Chromium、Safari/WebKit、触控手势、无障碍）
- **像素渲染引擎改进**（`src/render/pixel-diorama-core.ts`）
- **界面与文档本地化**（应用内支持 `zh`、`en`、`ja`、`ko` 四语；仓库根目录文档支持 `en`、`zh-CN`、`ja`、`ko`、`fr` 五语）
- **测试与性能优化**（Vitest 单元测试与 Playwright 浏览器回归测试）
- **内容勘误反馈**（像素造型还原度、译名或卡面本地化修正，请使用 [内容反馈模板](../../.github/ISSUE_TEMPLATE/content_feedback.yml)）

## 开发环境准备

1. Fork 本仓库并基于 `main` 创建工作分支。
2. 确认已安装 **Node.js 24.16+** 与 **pnpm 10.12.1**。
3. 安装依赖并启动开发服务器：

```sh
pnpm install --frozen-lockfile
pnpm dev
```

首次运行 `pnpm dev` 会自动下载并校验 `release/content.lock.json` 中锁定的公开运行时数据包。

## 提交 Pull Request 前的本地检查

请先在本地完整通过以下检查：

```sh
pnpm run typecheck
pnpm test
pnpm build
pnpm exec playwright-core install chromium webkit
pnpm run test:mobile
```

## 五语文档同步规则

仓库内面向人类阅读的根目录文档（`README`、`CONTRIBUTING`、`CODE_OF_CONDUCT`、`SECURITY`、`PRIVACY`、`ROSTER`）采用五语维护：

- 英文版（`*.md`）为权威正本。
- 各语言译本存放在 `translations/zh-CN/`、`translations/ja/`、`translations/ko/`、`translations/fr/` 目录下（使用同名文件名），顶部均带有与英文正本匹配的 `<!-- synced-to: ../../<FILE> sha256:<HEX> -->` 摘要。

若你修改了英文根目录文档，请在同一 Pull Request 中同步更新四语译本及 `synced-to` SHA-256 摘要。

## 内容、许可与隐私规范

- **仅限原创贡献**：严禁提交第三方受版权保护的美术素材、官方原画、网页抓取存档或私有参考资料。
- **不得引入敏感元数据**：请勿在代码、测试、数据或提交说明中加入争议原因说明、个人隐私、本机绝对路径、凭据或内部追踪编号。
- **代码与资产分开授权**：提交 Pull Request 即表示你同意：你贡献的源代码、配置与文档文字采用 [MIT License](../../LICENSE) 发布；原创视觉、音效或游戏内容资产采用 [CC BY-NC-SA 4.0](../../LICENSE-ASSETS.md) 发布。

## Pull Request 流程

1. 保持每个 Pull Request 聚焦单一清晰的目标。
2. 如实填写 PR 模板并说明本地运行的验证命令。
3. 等待 GitHub Actions 中的 `Verify` 工作流全部通过。
