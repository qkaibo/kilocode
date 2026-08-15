---
id: multica-03
title: 任务 Tab 个人看板视图
type: plan
related: [multica-003, multica-001, multica-002]
---

# Plan: 任务 Tab 个人看板视图

## 目标

落地 PRD `multica-003`：在现有任务 Tab 增加看板视图（状态列），复用 `requestMulticaIssues` / `updateMulticaIssueStatus`。

## 批次

| # | 内容 | 路径 |
|---|---|---|
| 1 | docs | `prd/multica-003`、本 plan、`README`、`CONTEXT` |
| 2 | mock 跨列 | `webview-ui/src/lib/multica-mock.ts` |
| 3 | inbox `setStatus` | `context/task-inbox.tsx` |
| 4 | TasksView 看板 UI + CSS + i18n | `TasksView.tsx`、`a2a-experts.css`、`zh/en.ts` |

## 验收

同 PRD `multica-003`。
