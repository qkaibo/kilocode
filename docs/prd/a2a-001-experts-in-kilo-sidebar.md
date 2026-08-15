---
id: a2a-001
title: Kilo 侧边栏选用 BspBuddy A2A 专家
type: prd
related: [a2a-01]
---

# Kilo 侧边栏选用 BspBuddy A2A 专家

## 概述

在 Kilo VS Code / Qoder 扩展侧边栏中浏览并选择 BspBuddy A2A 专家；对话仍由 **Kilo 主模型** 处理。选中专家后，扩展在用户消息前注入偏好提示，引导主模型在需要时调用 `a2a_delegate_task` 委托给该专家，而不是把聊天切成直连 A2A 会话。

## 用户场景

| 角色 | 场景 | 动机 |
|---|---|---|
| 开发者 | 在 IDE 里写代码，需要某领域专家（硬件/协议等）辅助 | 不想离开 IDE，也不想自己记 agent_id |
| 开发者 | 已选专家后继续普通编码问答 | 专家只是偏好，不应强制每条消息都打 A2A |
| 开发者 | BspBuddy 未启动或 token 失效 | 需要可读错误，而不是裸 `fetch failed` |

## 功能清单

| # | 功能 | 说明 |
|---|---|---|
| 1 | 专家列表 | 从 BspBuddy `GET /a2a/agents` 拉取，支持搜索与刷新 |
| 2 | 选择专家 | 可**多选**；**按对话（session）隔离**；Composer 上方芯片轨显示当前对话已选；webview state 持久化（Reload 后按对话恢复） |
| 3 | 清除专家 | 芯片 × / 专家 Tab「清除」/ 再点卡片；后续消息不再注入该项 |
| 4 | 主模型发消息注入偏好 | 注入 `<a2a_expert_preference>`（含 agent_id / name / description） |
| 5 | 工具委托（依赖 plugin） | 主模型按需调用 `a2a_delegate_task` → BspBuddy tasks SSE |
| 6 | 加载/错误态 | 加载中、连接失败、空列表均有可见反馈 |

## 数据模型

| 实体 | 关键字段 |
|---|---|
| A2AExpert | `agentId`, `name`, `description`, `url`, `skills[]` |
| A2AExpertSkill | `id`, `name`, `description`, `type?` |
| A2AConfig | `baseUrl`, `token`（来自 `kilo.jsonc` plugin 或 env） |

## 页面与字段（核心）

### 侧边栏主区 — 对话 | 专家（方案 1，当前）

#### 布局

```
┌─ Kilo Sidebar ─────────────────────┐
│ [对话] [专家]                       │
├────────────────────────────────────┤
│ 对话 Tab:                          │
│   ┌ 消息流 ──────────────────────┐ │
│   └──────────────────────────────┘ │
│   专家 名称 ×  技能 名称 ×  ← 输入框上方芯片轨（框外）
│   ┌ Prompt Composer ─────────────────┐ │
│   │ textarea …                       │ │
│   │ Mode · Model · Thinking          │ │
│   └──────────────────────────────────┘ │
│ 专家 Tab:                          │
│   已选 {name} [清除]               │
│   [搜索…………] [刷新]                │
│   ┌ 专家卡（高亮）───────────────┐ │
│   │ 名称 / 描述 / agentId / skills│ │
│   └──────────────────────────────┘ │
│ Tab「专家」有选中时显示小圆点        │
└────────────────────────────────────┘
```

#### 字段

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| 搜索关键词 | string | 否 | 过滤 name / description / agentId；本地过滤 |
| 专家名称 | string | 是 | 来源 Agent Card `name` |
| 专家描述 | string | 否 | 来源 `description` |
| agentId | string | 是 | 从 card `url` 解析或 `id`/`name` 回退 |
| skills | array | 否 | 卡片最多展示前 4 个 skill 名 |
| 对话页附属条 | UI | 条件 | Composer **上方**芯片轨（框外、与输入同宽）；图标 + 名称 + × |

#### 交互链

- 打开专家 Tab → `requestA2AExperts` → 扩展 `listA2AExperts` → `a2aExpertsLoaded` → 渲染列表
- 点击专家卡 → 本地选中（再点同一卡则取消）→ 切回对话 Tab → 输入框外附属条显示名称
- 发送消息 → webview 附带 `a2aExpert` → 扩展拼接 `expertPromptHint` → 主模型 prompt
- 主模型决定委托 → plugin `a2a_delegate_task` → `POST /a2a/agents/{id}/tasks` (SSE) → 结果回灌主模型
- 附属条 × / 专家 Tab「清除」/ 再点已选卡 → 清除选中 → 后续消息不再注入
- Tab「专家」在有选中时显示圆点
- 连接失败 → 错误文案提示启动 BspBuddy（默认 `http://127.0.0.1:52020`）

### Activity Bar 独立专家视图（方案 2，备选分支）

#### 布局

```
Activity Bar: [Kilo] [A2A Experts]
A2A Experts 面板: 同「专家 Tab」列表
选中 → focus Kilo 侧边栏对话 → 徽章同步
```

#### 说明

与方案 1 同一产品目标；实现落在分支 `feat/a2a-experts-activity-bar`（工作区暂存）。当前默认方案为侧边栏 Tab。

## API 依赖

| 端点 | 触发场景 |
|---|---|
| `GET /a2a/agents` | 专家列表加载 / 刷新 |
| `GET /a2a/agents/{agent_id}` | plugin `a2a_get_agent`（对话内工具，非列表 UI 必需） |
| `POST /a2a/agents/{agent_id}/tasks` | plugin `a2a_delegate_task` SSE 委托 |
| `POST /api/auth/login` | 获取/刷新 Bearer（配置侧，非扩展 UI） |

认证：`Authorization: Bearer <token>`。配置：`~/.config/kilo/kilo.jsonc` 中 `a2a-kilo-bridge` 的 `baseUrl`/`token`，或 env `A2A_BASE_URL` / `A2A_TOKEN`。

## 页面关系

- **From:** Kilo 侧边栏（方案 1 Tab）或 Activity Bar「A2A Experts」（方案 2）
- **To:** 始终回到 Kilo 对话发送；不进入独立 A2A 聊天页
- **数据耦合:** 对话页输入框外附属条、发送消息文本前缀、CLI plugin 工具可用性

## 验收标准

- [ ] 侧边栏可见「对话 | 专家」；专家 Tab 可搜索、刷新
- [ ] BspBuddy `52020` 正常且 token 有效时，列表 ≥1 条（有真实专家时）
- [ ] 选中专家 → 回对话 → Composer **上方**芯片显示名称（非裸 ID）；与输入同宽对齐
- [ ] 「专家」Tab 有圆点；专家 Tab 内可见已选/可清除
- [ ] 发送消息后，扩展发出的用户文本含 `<a2a_expert_preference>` 与对应 `agent_id`
- [ ] 清除后，新消息不再含该偏好块
- [ ] `52020` 未启动时，错误提示可读（含 baseUrl / 启动指引），非仅 `fetch failed`
- [ ] 对话主体仍为 Kilo 主模型；委托经 `a2a_delegate_task`（需已加载 `a2a-kilo-bridge`）

## 相关实现备忘

- 包内便签：`packages/kilo-vscode/docs/a2a-experts-sidebar-tab.md`
- Plugin 配置与工具：`examples/a2a-kilo-bridge/README.md`
- 实现计划：`docs/plans/a2a-01-experts-ui.md`
