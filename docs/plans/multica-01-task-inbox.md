---
id: multica-01
title: Multica 任务 Inbox 侧栏
type: plan
related: [multica-001]
---

# Plan: Multica 任务 Inbox 侧栏

## 目标

落地 PRD `multica-001`：**P0 仅 mock**——侧栏「任务」Tab 展示模拟 Inbox；点击后切对话并预填 Composer。不接 Multica HTTP。

## 分期

### P0 — 本迭代（mock）

| 批次 | 内容 | 路径 |
|---|---|---|
| 1 | mock 数据 + 预填模板 | `webview-ui/.../multica-mock.ts`、`prompt-prefill.ts` |
| 2 | UI | `TasksView.tsx`；`SidebarMainTabs` / `App.tsx` 任务 Tab |
| 3 | Composer 预填 | `PromptInput` 消费 `prefillPrompt` / pending prefill |
| 4 | i18n | `zh.ts` / `en.ts` |
| 5 | 文档 | `docs/README.md`、`CONTEXT.md`、本 Plan |

### P1 — 接真实 Multica

按 tech-spec `multica-002`（弱官方集成）实现，不经 Daemon / Agent CLI。

- `src/multica/config.ts` + `client.ts`（`GET /api/me`、`GET /api/issues/?assignee_id=<me>`、`PUT /api/issues/{id}`、`POST /api/issues/{id}/comments`；统一 `Authorization: Bearer <PAT>` + `X-Workspace-ID`）
- IPC：`requestMulticaIssues` / `multicaIssuesLoaded` / `updateMulticaIssueStatus` / `postMulticaComment`
- 设置或 `kilo.jsonc` 配置 PAT（安全存储，不落明文）
- 回写动作 await 服务器后再刷新列表（不做乐观更新）

## 验收

同 PRD `multica-001`（P0 条款）。

## 提交批次（建议）

1. `docs: Multica task inbox mock PRD/plan`
2. `feat(vscode): Multica tasks tab with mock inbox`
