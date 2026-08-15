---
id: multica-04
title: 任务看板编辑器面板
type: plan
related: [multica-004, multica-003]
---

# Plan: 任务看板编辑器面板

## 目标

将 Multica 个人看板放到 VS Code **编辑器中间区** WebviewPanel，缓解侧栏过窄。

## 分期

### P0（本批）

| 任务 | 改动 |
|---|---|
| Docs | `prd/multica-004`、本 plan、README 索引 |
| Panel | `TasksBoardPanelProvider`：`createWebviewPanel` + `KiloProvider`（`surface: tasks-board`、`hideTopBar`） |
| 命令 | `tsbuddy.new.tasksBoardOpen` + package.json |
| HTML | `buildWebviewHtml` 注入 `window.KILO_SURFACE` |
| UI | App 在 `tasks-board` 只渲染 `TasksView`；侧栏「打开看板」 |
| 预填 | 面板点卡片 → `openTaskInChat` → 聚焦侧栏 + `setChatBoxMessage` |
| 样式 | `.tasks-board-panel` 加宽列、撑满高度 |
| 分工 | 侧栏仅列表（无看板切换）；看板只在中间面板 |

### P1（后续）

- 面板标题栏原生按钮 / 恢复序列化

## 提交批次

1. docs
2. provider + IPC + App/TasksView/css/i18n
3. bundle 热替换验证
