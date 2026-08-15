---
id: multica-003
title: IDE 个人看板（模拟 Multica 状态列）
type: prd
related: [multica-03, multica-001, multica-002]
---

# IDE 个人看板（模拟 Multica 状态列）

## 概述

个人看板按 Multica Issue 状态分列，**固定 7 列**（与 Multica Web `ALL_STATUSES` 一致）：`backlog` / `todo` / `in_progress` / `in_review` / `done` / `blocked` / `cancelled`。体验对齐 Multica 个人看板；数据与回写走弱官方契约（IDE 直连 Issue API，不经 Daemon）。

**布局分工（见 `multica-004`）：** 看板只在**编辑器中间窗口**；侧栏 **任务** Tab 仅保留**列表** +「打开看板」入口。

未配置 Multica 时用结构正确的演示数据，标明「演示数据」。

## 用户场景

| 角色 | 场景 | 动机 |
|---|---|---|
| 开发者 | 在中间窗口一眼看到手上的活处于哪一列 | 不必切到 Multica Web |
| 开发者 | 把卡片从 todo 移到 in_progress / done | 状态回写 Multica，继续用 IDE 干活 |
| 开发者 | 点卡片开对话 | 预填 Composer，与 `multica-001` 一致 |

## 功能清单

| # | 功能 | 说明 |
|---|---|---|
| 1 | 看板位置 | 编辑器面板（`multica-004`）；侧栏无看板切换 |
| 2 | 状态列 | 固定 7 列对齐 Multica `ALL_STATUSES`：`backlog` · `todo` · `in_progress` · `in_review` · `done` · `blocked` · `cancelled`（空列也显示） |
| 3 | 卡片 | identifier、标题、优先级；点击 → 对话预填 |
| 4 | 改状态 | 卡片上「移到…」选择目标列；live 调 `PUT /api/issues/{id}`；**不做乐观更新** |
| 5 | 演示数据 | 未配置时 ≥3 条、跨 ≥3 列；顶部演示横幅 |

**本版不做：** 完整 Multica Web 看板（项目过滤、泳道、多人协同）、拖拽动画精修、创建 Issue。

## 页面布局

```
侧栏任务 Tab：列表 + [打开看板]
编辑器面板：固定 7 列看板（见 multica-004）
```

## 验收

- [x] 看板在编辑器中间窗口；侧栏仅列表
- [x] 看板固定 7 列（含空列），顺序与 Multica 一致
- [ ] 真实配置下按状态分列显示「分配给我」的 Issue
- [ ] 未配置时多列演示数据 + 横幅
- [ ] 点卡片 → 对话预填，不自动发送
- [ ] 「移到」改状态成功后刷新该卡所在列（live）；失败有错误提示
