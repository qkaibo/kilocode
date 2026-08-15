---
id: a2a-01
title: A2A 专家 UI 与主模型偏好注入
type: plan
related: [a2a-001]
---

# Plan: A2A 专家 UI 与主模型偏好注入

## 目标

落地 PRD `a2a-001`：Kilo 扩展内可选 BspBuddy 专家；聊天走主模型 + 偏好注入；实际委托依赖 `examples/a2a-kilo-bridge`。

## 范围

| 包含 | 不包含 |
|---|---|
| 扩展侧 A2A client / 配置读取 | 改造 BspBuddy 后端协议 |
| 侧边栏「对话 \| 专家」UI（方案 1） | 把聊天改成直连 A2A 会话 |
| 偏好注入 `<a2a_expert_preference>` | 强制每条消息调用专家 |
| Activity Bar 方案 2（独立分支） | 对外正式用户站（kilo-docs）首发 |

## 分期

### P0 — 方案 1（当前分支 `feat/a2a-experts-sidebar-tab`）

| 批次 | 内容 | 主要路径 |
|---|---|---|
| 1 | A2A 配置与列表 client | `packages/kilo-vscode/src/a2a/config.ts`, `client.ts` |
| 2 | IPC / 消息类型 | `webview-messages` / `extension-messages`；`KiloProvider` `requestA2AExperts` |
| 3 | 专家 UI | `ExpertsView`, `SidebarMainTabs`, `expert-selection`, `a2a-experts.css` |
| 4 | App 挂载 Tab + Prompt 徽章 | `App.tsx`, `PromptInput.tsx`, `session.tsx` |
| 5 | 发送注入 hint | `KiloProvider` send 路径 + `expertPromptHint` |
| 6 | i18n | `en.ts` / `zh.ts`（`a2a.experts.*`） |
| 7 | 联调 | BspBuddy 启 `52020`；热替换 Qoder 扩展 dist |
| 9 | 专家/Skill 多选 | 列表 toggle；**按 session 隔离**；发送多段 preference；Composer 上方框外多芯片 |

### P1 — 方案 2（分支 `feat/a2a-experts-activity-bar`）

| 批次 | 内容 | 主要路径 |
|---|---|---|
| 1 | Activity Bar contributes | `package.json` `kilo-code-a2a-experts` |
| 2 | 独立 webview | `ExpertsViewProvider`, `webview-ui/a2a-experts/` |
| 3 | 选中态广播 | `A2ASelection` + 侧边栏 `a2aExpertSelected` |
| 4 | esbuild entry | `esbuild.js` `a2a-experts` |

状态：**已实现后暂存**（`stash`：`wip activity-bar a2a experts`）；默认不合并进方案 1

### P2 — 文档与加固

| 批次 | 内容 |
|---|---|
| 1 | 正式 PRD / Plan（本文件与 `a2a-001`） |
| 2 | 连接失败可读错误（已改 client） |
| 3 | （可选）`docs/reference` 端点字典；成熟后同步 kilo-docs |

## 提交建议

| Commit | 说明 |
|---|---|
| `docs(a2a): add experts sidebar PRD and plan` | 仅文档 |
| `feat(vscode): A2A experts sidebar tab + preference inject` | 方案 1 代码 |
| （可选）`feat(vscode): A2A experts activity bar view` | 方案 2 另 PR |

## 依赖

- BspBuddy 桌面端拉起 FastAPI `:52020`
- `~/.config/kilo/kilo.jsonc` 注册 `a2a-kilo-bridge` + `A2A_TOKEN`
- 详见 `examples/a2a-kilo-bridge/README.md`

## 验收指针

以 PRD `a2a-001`「验收标准」为准；UI 声称通过须满足仓库 `acceptance-testing`（L3）。
