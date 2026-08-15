# Kilo Code（本仓库）文档

产品侧扩展能力与 A2A 对接的规格真相源在此目录。包内便签见 `packages/kilo-vscode/docs/`；对外站点见 `packages/kilo-docs/`。

## 文档类型说明

| 类型 | 目标读者 | 内容 |
|---|---|---|
| PRD | 产品/用户 | 功能+页面+交互 |
| Tech Spec | 开发者 | API+数据+流程 |
| Plan | 开发者 | 分期任务+改动范围+提交批次 |
| Reference | 全角色 | 清单/字典/关系 |

## Plans

| # | Plan | 状态 |
|---|---|:---:|
| a2a-01 | [A2A 专家 UI 与主模型偏好注入](./plans/a2a-01-experts-ui.md) | 方案 1 已实现 / 方案 2 暂存 |
| skillhub-01 | [SkillHub 侧边栏列表与偏好注入](./plans/skillhub-01-kilo-skillhub.md) | P0 已实现 |
| skillhub-02 | [Skill 本地安装与发现刷新](./plans/skillhub-02-local-install.md) | 🟢 P0 安装主路径已落地（runtime+files / UI / reload） |
| policy-01 | [规则策略包 — BspBuddy 绑定与 Kilo 同步](./plans/policy-01-rule-pack-sync.md) | P1 Buddy ✅ / P2 Kilo 同步 ✅ |
| multica-01 | [Multica 任务 Inbox 侧栏](./plans/multica-01-task-inbox.md) | 🟢 P0 mock ✅ |
| multica-02 | [Multica 任务 Tab 接真实数据 + 回写（弱官方 P1）](./plans/multica-02-task-inbox-live.md) | 🟢 P1 ✅ |
| multica-03 | [任务 Tab 个人看板视图](./plans/multica-03-personal-board.md) | 🟢 P0 ✅ |
| multica-04 | [任务看板编辑器中间窗口](./plans/multica-04-tasks-board-panel.md) | 🟢 P0 |

## PRD

| ID | 标题 | 关联 |
|---|---|---|
| a2a-001 | [Kilo 侧边栏选用 BspBuddy A2A 专家](./prd/a2a-001-experts-in-kilo-sidebar.md) | a2a-01 |
| skillhub-001 | [Kilo SkillHub — 从 BspBuddy 浏览可用技能](./prd/skillhub-001-kilo-skillhub.md) | skillhub-01 |
| skillhub-002 | [Skill 安装到本地并可供 Agent 调用](./prd/skillhub-002-local-install.md) | skillhub-02 |
| policy-001 | [BspBuddy 规则策略包绑定与 Kilo 自动同步](./prd/policy-001-rule-pack-binding.md) | policy-01 |
| multica-001 | [从 Multica 接收任务并在侧栏打开对话](./prd/multica-001-task-inbox.md) | multica-01, multica-02 |
| multica-003 | [IDE 个人看板（模拟 Multica 状态列）](./prd/multica-003-personal-board.md) | multica-03 |
| multica-004 | [任务看板 — 编辑器中间窗口](./prd/multica-004-tasks-board-panel.md) | multica-04 |

## Tech Spec

| ID | 标题 | 关联 |
|---|---|---|
| skillhub-002 | [SkillHub 本地安装 — Runtime / Download](./tech-spec/skillhub-002-package-install.md) | skillhub-002 |
| multica-002 | [Multica 弱官方集成 — IDE 直连 Issue，不走 Daemon](./tech-spec/multica-002-weak-official-integration.md) | multica-001, multica-01 |

## Reference

| ID | 标题 | 说明 |
|---|---|---|
| — | （暂无；配置与工具说明见 examples） | [a2a-kilo-bridge README](../examples/a2a-kilo-bridge/README.md) |

## 规范

- [STANDARD.md](./STANDARD.md)
- [WORKFLOW.md](./WORKFLOW.md)
