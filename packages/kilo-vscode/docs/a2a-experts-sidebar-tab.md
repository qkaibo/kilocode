# A2A Experts — Sidebar Tabs（实现备忘）

> 正式规格：[`docs/prd/a2a-001-experts-in-kilo-sidebar.md`](../../../docs/prd/a2a-001-experts-in-kilo-sidebar.md) · Plan：[`docs/plans/a2a-01-experts-ui.md`](../../../docs/plans/a2a-01-experts-ui.md)

Branch: `feat/a2a-experts-sidebar-tab`

## What this branch does

- Adds **对话 | 专家** tabs in the Kilo sidebar
- Expert list loads from BspBuddy `GET /a2a/agents`
- Selecting an expert returns to Chat and shows a badge
- Sends still go through the **Kilo main model**; extension injects an `<a2a_expert_preference>` hint so the model prefers `a2a_delegate_task` for that expert

## Sibling branch

- `feat/a2a-experts-activity-bar` — Activity Bar 方案；实现曾落地，当前在 git stash `wip activity-bar a2a experts`

## Config

Uses `~/.config/kilo/kilo.jsonc` plugin options / `A2A_TOKEN`（见 `examples/a2a-kilo-bridge`）。
