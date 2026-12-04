<!-- synced-to: ../../SECURITY.md sha256:c93c9b9ff465723b40b9d5055a61de9032dc3222ab25022f27ac09b017a2ba4c -->

> 本文为 [英文正本](../../SECURITY.md) 的简体中文译本；如有差异，以英文版为准。

# 安全政策与权利人联系

[English](../../SECURITY.md) · **简体中文** · [日本語](../ja/SECURITY.md) · [한국어](../ko/SECURITY.md) · [Français](../fr/SECURITY.md)

## 安全架构边界

AstraV Gacha 是一款纯客户端静态渐进式网页应用（PWA）：

- 本项目**没有后端数据库**、**没有用户账号体系**，也**不在服务端保存任何玩家数据**。
- 玩家存档、收藏与设置仅保存在用户自己的浏览器中（`localStorage`、IndexedDB 与 Cache Storage）。
- 运行时数据包通过 `release/content.lock.json` 与 `public/content/index.json` 中锁定的 SHA-256 摘要进行完整性校验。

与本项目相关的安全范围包括：

- 跨站脚本（XSS）或对导入存档文本 / 礼码（星缄）的不安全解析
- Service Worker 缓存投毒或完整性校验绕过
- 构建流程、依赖包或 CI/CD 供应链安全漏洞

## 支持的版本

安全修复仅面向 `main` 分支上的最新发布版本提供。

| 版本 | 是否支持 |
| --- | --- |
| 最新版（`main`） | 支持 |
| 历史快照 | 不支持 |

## 报告安全漏洞

**请勿在公开的 GitHub Issue 中披露安全漏洞。**

请通过仓库 **Security** 标签页的 GitHub **私密漏洞报告（Private Vulnerability Reporting）** 功能提交（`Security → Advisories → Report a vulnerability`）。

报告时请尽量附上：

- 漏洞的清晰描述与潜在影响
- 最小复现步骤或概念验证输入
- 相关的浏览器与运行环境版本

维护者力争在 **7 天内**确认有效报告，并在修复验证完成后协调披露。

## 权利人联系与内容调整

如果你是虚拟主播本人、企划方代表或相关权利人，对 AstraV Gacha 中的任何名称、像素造型或文本条目有异议，请通过仓库 GitHub **Security Advisory** 私密渠道联系，或使用 [内容反馈模板](../../.github/ISSUE_TEMPLATE/content_feedback.yml) 提交说明。有效请求将被优先核实并及时处理。
