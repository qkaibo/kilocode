---
id: policy-01
title: 规则策略包 — BspBuddy 绑定与 Kilo 同步
type: plan
related: [policy-001]
---

# Plan: 规则策略包 — BspBuddy 绑定与 Kilo 同步

## 目标

落地 PRD `policy-001`：以策略包绑定下发规则，Kilo 自动同步；禁止做成 RD 自选 RulesHub。

## 范围

| 包含 | 不包含 |
|---|---|
| PRD 场景与模型（本迭代文档） | SkillHub 改造 |
| BspBuddy：Rule / Pack / Binding / resolved API | 完整管理端华丽 UI（可先 API + 最小页） |
| Kilo：同步写盘 + 策略面板 | 例外申请流程 |

## 分期

### P0 — 规格对齐（本仓库，当前）

| 批次 | 内容 | 状态 |
|---|---|---|
| 1 | PRD `policy-001` + Plan + README 索引 | 已完成 |
| 2 | 与 SkillHub / A2A 边界写清 | 已完成 |

### P1 — BspBuddy 后端（`D:\work\BspBuddy`）

| 批次 | 内容 | 状态 |
|---|---|---|
| 1 | 表：rules / rule_packs / policy_bindings | ✅ Phase A |
| 2 | `GET .../policy/resolved` | ✅ |
| 3 | 管理用 CRUD（API） | ✅ 最小 POST/GET |
| 4 | 种子：租户 baseline Pack + 示例项目绑定 | ✅ |
| 5 | `scripts/selftest_policy_phase_a.py` | ✅ |

### P2 — Kilo 客户端（本仓库）

| 批次 | 内容 | 状态 |
|---|---|---|
| 1 | policy client（复用 bspbuddy config） | ✅ `src/a2a/policy.ts` |
| 2 | 工作区打开时 sync | ✅ webviewReady 自动 sync |
| 3 | 写 `.kilo/rules/bspbuddy/*` + 维护 instructions | ✅ `policy-sync.ts` |
| 4 | 「项目策略」面板（状态/清单/检查更新） | ✅ 侧栏「策略」Tab |
| 5 | Mode / Expert 变化时重新 resolve | ✅ ModeSwitcher / 专家选中联动 force sync |
| 6 | stale 检测 + 缺失文件自动恢复 | ✅ |
| 7 | 强制 Pack 标识、无卸载入口 | ✅ |

### P3 — 硬化

| 批次 | 内容 | 状态 |
|---|---|---|
| 1 | project_key 规范化（git remote） | ✅ normalizeProjectKey |
| 2 | 强制 Pack 防删、本地篡改检测 | ⏳ 缺失文件强制恢复 + required 标识；完整防删/篡改哈希后置 |
| 3 | 离线缓存与 stale 提示 | ⏳ 本地 manifest + stale UI 已有；离线专用缓存后置 |
| 4 | 未打开工作区拒绝 sync（不回落 `process.cwd()`） | ✅ `workspaceRoot()`；自动 quiet 跳过；手动可读错误 |

## 提交建议

| Commit | 说明 |
|---|---|
| `docs(policy): rule pack binding PRD and plan` | 仅文档 |
| （P1）BspBuddy 另仓提交 | `feat(policy): resolved policy API` |
| （P2）`feat(vscode): sync BspBuddy rule packs` | Kilo 同步 |

## 验收指针

以 PRD `policy-001` 验收标准为准。UI 声称通过须 L3。

## 依赖

- BspBuddy `:52020` + 租户 token  
- 明确：业务策略 ≠ `agent-rules/bspbuddy-skills.mdc`（后者仅 Skill 安装引导）  
