---
id: skillhub-001
title: Kilo SkillHub — 从 BspBuddy 浏览可用技能
type: prd
related: [skillhub-01, a2a-001]
---

# Kilo SkillHub — 从 BspBuddy 浏览可用技能

## 概述

在 Kilo 侧边栏增加 **SkillHub** 视图，从 BspBuddy 企业技能商店拉取当前租户下**已发布、可用的 General Skill** 列表。用户可搜索、选择技能；对话仍走 **Kilo 主模型**。选中后注入技能偏好提示，引导模型在合适时使用该技能（本阶段不实现安装到本地 / 绑专家）。

## 用户场景

| 角色 | 场景 | 动机 |
|---|---|---|
| 开发者 | 在 IDE 查看 BspBuddy 上有哪些技能可用 | 不必切到 BspBuddy 桌面端翻商店 |
| 开发者 | 选中某技能后继续对话 | 让主模型知道优先考虑该技能 |
| 开发者 | 后端未启动或 token/租户错误 | 需要可读错误与刷新 |

## 功能清单

| # | 功能 | 说明 |
|---|---|---|
| 1 | SkillHub 列表 | `GET /api/enterprise/general-skills/store`（published） |
| 2 | 搜索 / 刷新 | 本地过滤 name/slug/description；可重新请求 |
| 3 | 选择技能 | 可**多选**；**按对话（session）隔离**；Composer 上方芯片轨显示当前对话已选；持久化见 002（扩展 `workspaceState`，跨重启） |
| 4 | 清除技能 | 芯片 × / SkillHub Tab 清除 / 再点卡片 |
| 5 | 发消息注入偏好 | `<bspbuddy_skill_preference>`（slug/name/description） |
| 6 | 加载 / 错误 / 空态 | 与专家 Tab 同级体验 |

**本版不做：** 加入我的技能、一键安装、排行榜、导入发布、绑专家。  
**下一版：** 本地安装与脚本可用 → `skillhub-002` / Plan `skillhub-02`。

## 数据模型

| 实体 | 关键字段 |
|---|---|
| SkillHubItem | `id`, `slug`, `name`, `description`, `version`, `source`, `accessLevel`, `categoryName`, `authorDisplayName`, `downloadCount`, `invokeCount`, `starCount`, `inLibrary` |
| BspBuddyConfig | `baseUrl`, `token`, `tenantId`（复用 A2A 配置源，增 `tenantId`） |

## 页面与字段（核心）

### 侧边栏 — SkillHub Tab

#### 布局

```
┌─ Kilo Sidebar ─────────────────────────┐
│ [对话] [专家] [SkillHub]               │
├────────────────────────────────────────┤
│ 对话 Tab:                              │
│   技能 名称 ×  ← Composer 上方芯片轨（框外）
│   ┌ Composer：textarea ─────────┐      │
│   └─────────────────────────────┘      │
│ SkillHub Tab:                          │
│   已选 {name} [清除]                   │
│   [搜索…………] [刷新]                    │
│ ┌ 技能卡 ────────────────────────────┐ │
│ │ name  v1.2 · L1 · 分类             │ │
│ │ 摘要…                              │ │
│ │ slug · 作者 · 下载/调用/收藏       │ │
│ └────────────────────────────────────┘ │
│ Tab「SkillHub」有选中时显示小圆点      │
└────────────────────────────────────────┘
```

#### 字段

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| 搜索 | string | 否 | 过滤 name / slug / description |
| name | string | 是 | store `name` |
| version | string | 是 | store `version` |
| accessLevel | string | 是 | `L1`/`L2`/`L3` |
| categoryName | string | 否 | store `category_name` |
| description | string | 否 | store `description` |
| slug | string | 是 | store `slug` |
| 统计行 | string | 否 | 下载/调用/收藏 |
| 对话页附属条 | UI | 条件 | Composer **上方**芯片轨（框外、与输入同宽）；图标 + 名称 + × |

#### 交互链

- 打开 SkillHub → `requestSkillHub` → 扩展 `listSkillHub` → `skillHubLoaded`
- 点卡片 → 选中 → 切回对话 → 输入框外附属条显示名称
- 发送 → webview 附带 `skillHub` → 扩展拼接 `skillPromptHint` → 主模型
- `52020` 不可达 / 401 / 403 → 错误态文案 + 可刷新

## API 依赖

| 端点 | 触发场景 |
|---|---|
| `GET /api/enterprise/general-skills/store?tenant_id=` | 列表 / 刷新 |

认证：与 A2A 相同 Bearer（含 `bba2a_*`）。`tenant_id` 默认 `tenant_demo`，可经 `kilo.jsonc` / `A2A_TENANT_ID` 覆盖。

## 页面关系

- **From:** 侧边栏 SkillHub Tab
- **To:** 对话 Tab（选中后）
- **数据耦合:** 对话页输入框外附属条；与专家偏好可并存

## 验收标准

- [ ] 侧边栏有 SkillHub Tab；列表可搜索、刷新
- [ ] BspBuddy 正常且 token/租户正确时，能列出 published 技能（有数据时 ≥1）
- [ ] 选中 → 对话页 Composer **上方**芯片显示 **名称**（非仅 slug）；Prompt 边框内无装饰
- [ ] SkillHub Tab 有圆点与已选行；发送仍含 preference
- [ ] 发送消息含 `<bspbuddy_skill_preference>` 与 `slug`
- [ ] 清除后新消息不再含该块
- [ ] 后端未启动时错误可读
- [ ] 无空数组假 UI；加载/错误态齐全

## 相关

- Plan：`docs/plans/skillhub-01-kilo-skillhub.md`
- 下一版安装运行时：`docs/prd/skillhub-002-local-install.md`
- 专家先例：`docs/prd/a2a-001-experts-in-kilo-sidebar.md`
- BspBuddy 商店：`BspBuddy/docs/prd/skills-001-discovery-and-detail.md`
