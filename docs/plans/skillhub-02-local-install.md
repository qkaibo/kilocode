---
id: skillhub-02
title: Skill 本地安装与发现刷新
type: plan
related: [skillhub-002, skillhub-001]
---

# Plan: Skill 本地安装与发现刷新

## 目标

落地 PRD `skillhub-002`：商店 Skill → 安装到工作区 `.kilo/skills/{slug}/` → reload 发现 → 会话启用 → Agent 用 `skill` 工具加载并可访问 `scripts/` / `references/`。

## 前置依赖

| 项 | 说明 |
|---|---|
| BspBuddy Runtime / files / download | **已对齐**（见 Tech Spec）；主路径 runtime+files |
| `platform=tsbuddy` install-prompt | Buddy 已接受；落盘文案 `.kilo/skills`；**不阻塞**本 Plan（扩展自行 runtime+files） |
| skillhub-001 | 列表 / session 芯片已就绪 |

## 分期

### P0 — 安装主路径

| 批次 | 内容 | 路径（预期） |
|---|---|---|
| 1 | Tech Spec（已完成） | `docs/tech-spec/skillhub-002-package-install.md` |
| 2 | runtime+files 下载落盘 + `SKILL.md` 校验 | `src/a2a/skillhub-install.ts` |
| 3 | IPC install / uninstall / listLocal；扫描安装态 | `KiloProvider` + messages |
| 4 | 安装后 `instance.reload`（处理 409） | CLI client |
| 5 | SkillHub UI：商店 \| 已安装；装/卸/更新（无对话启用） | `SkillHubView.tsx` |
| 6 | ~~会话启用 + preference~~ | **取消**——已装即工作区可用 |
| 6b | ~~workspaceState 启用~~ | **取消** |
| 6c | `skillHubLoaded` 合并仅本地安装项 | `KiloProvider` + `skillhub-install` |
| 7 | （可选）ZIP 快路径当 `can_download` | 同 install 模块 |
| 8 | i18n + README | — |

### P1 — 体验

| 批次 | 内容 |
|---|---|
| 9 | 版本对比「可更新」一键覆盖安装 |
| 10 | 安装进度条 / 取消 |
| 11 | 可选：工作区外全局 `~/.kilo/skills` 安装目标 |

### P2 — 真·文件热加载（可选）

| 批次 | 内容 |
|---|---|
| 12 | 监视 `.kilo/skills` 变更 → 防抖 reload（非 busy） |
| 13 | 与 `packages/kilo-vscode/docs/non-agent-features/skills-system.md` 对齐「Hot-reload」剩余项 |

## 明确不做（本 Plan）

- BspBuddy 远端代跑脚本
- 仅 preference、不落盘却声称「能跑脚本」
- Activity Bar 独立 SkillHub 视图

## 验收

同 PRD `skillhub-002` 验收标准；至少 1 个含 `scripts/` 的真实 Skill 端到端抽测。

## 与 skillhub-01 关系

`skillhub-01` P1 条目「安装到 `.kilo/skills`」迁入本 Plan；001 保持 preference-only 能力，002 叠加安装运行时。
