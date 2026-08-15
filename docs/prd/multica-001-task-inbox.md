---
id: multica-001
title: 从 Multica 接收任务并在侧栏打开对话
type: prd
related: [multica-01]
---

# 从 Multica 接收任务并在侧栏打开对话

## 概述

在 TsBuddy / Kilo 侧边栏增加 **任务** Tab，从用户自己的 **Multica** 工作区拉取待跟进事项（Inbox）。用户点一条后切回 **对话** Tab，并把任务标题与正文预填进 Composer，由用户确认后发送给 Kilo 主模型处理。

本版**不**把 Multica Agent 接到 Kilo 后端自动跑；只做「收任务 → 人在 IDE 里开聊」。

## 用户场景

| 角色 | 场景 | 动机 |
|---|---|---|
| 开发者 | Multica 上被指派 / @mention / 订阅更新 | 不想离开 IDE 去网页点开再复制粘贴 |
| 开发者 | 点开一条任务开始写代码 | 对话要带上 issue 标题与描述上下文 |
| 开发者 | Multica 未配置 / token 失效 | 可读错误 + 刷新，禁止永久空列表 |

## 功能清单

| # | 功能 | 说明 |
|---|---|---|
| 1 | 任务 Tab | 侧栏主 Tab：`对话 \| 专家 \| SkillHub \| 策略 \| 任务` |
| 2 | 任务列表（P0 mock） | **本迭代不接 Multica API**；内置 ≥3 条结构正确的模拟 Inbox（含未读/已读、多类型） |
| 3 | 搜索 / 刷新 | 本地过滤；刷新可重新展示 mock（模拟加载态） |
| 4 | 未读提示 | Tab 圆点：有未读 mock 时显示 |
| 5 | 打开任务 | 点卡片 → 切到对话 Tab；Composer **预填**（不自动发送） |
| 6 | 加载 / 空态 | 有加载态；空搜索有提示；顶部标明「演示数据」 |

**本版不做：** 真实 Multica HTTP、改状态、评论回写、自动起 Agent、Webhook。  
**下一版：** 接 `GET /api/inbox` + PAT 配置（见下方配置；P1）。

## 数据模型

| 实体 | 关键字段 |
|---|---|
| MulticaInboxItem | `id`, `type`, `title`, `body?`, `read`, `issueId?`, `issueIdentifier?`, `issueTitle?`, `createdAt` |
| MulticaConfig | P1：`baseUrl`, `token`, `workspaceSlug` |

## 页面与字段（核心）

### 侧边栏 — 任务 Tab

#### 布局

```
┌─ Sidebar ──────────────────────────────────┐
│ [对话] [专家] [SkillHub] [策略] [任务]      │
├────────────────────────────────────────────┤
│ 任务 Tab:                                  │
│   [搜索…………] [刷新]                        │
│ ┌ 任务卡 ────────────────────────────────┐ │
│ │ ● 未读  TITLE                          │ │
│ │   #ABC-12 · assignment · 2h ago        │ │
│ │   摘要…                                │ │
│ └────────────────────────────────────────┘ │
│ 点击 → 切对话 + Composer 预填              │
└────────────────────────────────────────────┘
```

#### 字段

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| 搜索 | string | 否 | 过滤 title / body / issueIdentifier |
| title | string | 是 | Inbox `title` 或关联 issue 标题 |
| type | string | 否 | 通知类型（assignment / mention / …） |
| read | bool | 是 | 未读样式区分 |
| issueIdentifier | string | 否 | 如 `ABC-12`，展示用 |
| body / 摘要 | string | 否 | 列表截断；打开时用完整上下文 |

#### 交互链

1. 进入任务 Tab → `requestMulticaInbox` → 列表（loading → 数据 / 错误 / 空）
2. 点一条 → `openMulticaTask`：
   - 若有 `issueId`：可选再拉 `GET /api/issues/{id}` 补全描述
   - `mark read`（失败不阻断打开）
   - 切 `mainTab=chat`
   - Composer 预填模板（见下）
3. 用户可编辑后手动发送（**不自动 send**）

#### Composer 预填模板

```text
请根据以下 Multica 任务协助我：

- 标识: {issueIdentifier 或 issueId 或 inboxId}
- 标题: {title}
- 类型: {type}

{description 或 body}

请先确认理解与下一步，再改代码。
```

## 配置（P1，本版不启用）

| 键 | 说明 |
|---|---|
| `baseUrl` | Multica **API** 根地址，云端多为 `https://api.multica.ai`；自建为你的 API 公网地址 |
| `token` | Personal Access Token（`mul_…`，Settings → API Token） |
| `workspaceSlug` | 工作区 slug（请求头 `X-Workspace-Slug`）；若仅有 UUID 可用 `workspaceId` + `X-Workspace-ID` |

P0 无配置要求。P1 缺配置时再显示指引。

## 验收标准

- [ ] 侧栏有 **任务** Tab（与对话/专家/SkillHub/策略并列）
- [ ] 列表 ≥3 条模拟任务，含未读/已读等状态；有加载态与搜索空态
- [ ] 可搜索并刷新（刷新有短暂 loading）
- [ ] 点一条 → 回到对话，Composer 含标题与正文；**未**自动发送
- [ ] 界面标明演示/模拟数据（勿伪装成已接真实 Multica）

## 范围外

- Multica → Kilo Agent 自动执行闭环
- 写回 Multica 评论 / 改状态
- 实时 WebSocket 推送（P1 可轮询或 SSE）
