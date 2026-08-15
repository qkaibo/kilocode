---
id: skillhub-01
title: SkillHub 侧边栏列表与偏好注入
type: plan
related: [skillhub-001]
---

# Plan: SkillHub 侧边栏列表与偏好注入

## 目标

落地 PRD `skillhub-001`：从 BspBuddy `general-skills/store` 拉取可用技能，侧边栏 SkillHub Tab 浏览/选择，发送时注入技能偏好。

## 分期

### P0 — 本迭代

| 批次 | 内容 | 路径 |
|---|---|---|
| 1 | 配置增 `tenantId`；SkillHub client | `src/a2a/config.ts`, `src/a2a/skillhub.ts`（或 `src/bspbuddy/`） |
| 2 | 消息类型 + KiloProvider | `requestSkillHub` / `skillHubLoaded`；send 注入 |
| 3 | UI | `SkillHubView`；`SidebarMainTabs` 第三 Tab；选中 context；Prompt 徽章 |
| 4 | i18n | `zh.ts` / `en.ts` |
| 5 | 文档索引 | `docs/README.md` |
| 6 | Prompt 上下文条 | 技能 chip 与专家共用 Composer **上方**框外轨 |
| 7 | 多选 | 专家与 Skill 均可多选；**按 session 隔离**；发送多段 preference |

### P1 — 后续（迁至 skillhub-02）

- 加入我的技能 / 排行 → 仍非本域优先
- Activity Bar 独立 SkillHub 视图
- **Skill 安装到 `.kilo/skills`（platform=`tsbuddy`）→ 见 Plan `skillhub-02` / PRD `skillhub-002`**

## 验收

同 PRD `skillhub-001` 验收标准。
