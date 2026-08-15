---
id: multica-002
title: Multica 弱官方集成 — IDE 直连 Issue，不走 Daemon
type: tech-spec
related: [multica-001, multica-01]
---

# Multica 弱官方集成 — IDE 直连 Issue，不走 Daemon

## 概述

本 spec 定义 Kilo / TsBuddy 扩展与 **Multica** 的「弱官方」集成契约：**Multica 只做 Issue 真相源；执行全在 IDE（人 + 主模型）；IDE 扩展通过 Multica 公开 API 直接读取 / 更新 Issue，不经过 Daemon，也不调用 Agent CLI。**

它回答两个问题：

1. **背景对齐**（我们在讨论什么）：四系统融合下，Portal 已把 Multica Web 嵌进桌面，人登录后进工作台；现在要解决「IDE 的任务清单如何知道 Multica 里的任务，并把人做完的结果回写进去」。
2. **实现契约**（怎么落地）：扩展该调哪些端点、传什么认证头、状态如何流转、以及为什么这样不会触发 Daemon 自动跑。

它是 PRD `multica-001`（任务 Inbox 侧栏）P1 阶段「接真实 Multica」的实现依据。

## 设计目标

### 为什么是「弱官方」（对比三种模式）

| 模式 | Multica 职责 | 执行侧 | Daemon / Agent CLI | 代价 |
|---|---|---|---|---|
| 强官方 | Issue + Task 队列 + 调度 | Agent CLI（daemon 自动 claim） | 全用 | 最完整，但依赖本机 daemon + 绑定 runtime |
| 中 | Issue + Task 队列 | 人（daemon 只当信使） | 部分 | 需改后端状态机，短期不可行 |
| **弱官方（本 spec）** | 只 Issue | 人 + IDE 主模型 | 不用 | 最贴现有工程，零 Multica 后端改动 |

选弱官方的硬理由（已核实 Multica 后端代码）：

- `IssueService.WillEnqueueRun`（`server/internal/service/issue_trigger.go`）是「这条 issue 写操作要不要起 agent run」的唯一判定。它的 `switch` 只有两个分支：`case "agent"` 和 `case "squad"`。**`assignee_type = "member"` 永远落不到 enqueue 分支**，返回 `(trigger, false)`。
- 结论：**把 issue 指派给「人（member）」时，Multica 绝不会为它生成 Task，也不会走 Daemon / Agent CLI。** 这正是弱官方要的语义——任务交给人，人在 IDE 里做，做完回写。
- `backlog` 状态本身就是一个「手动停车场」：issue 先停在 backlog，人不 ready 就不推进，天然没有自动执行。

### 约束与非目标

- **不改 Multica 后端**：本 spec 只消费 Multica 既有公开 API。任何需要新端点 / 改 Daemon 状态机的需求（中模式）都超出范围。
- **扩展不持 Daemon 凭据**：`/api/daemon/.../tasks/{id}/complete|fail` 等 daemon 认证端点不暴露给 IDE 扩展。
- **不自动静默发送**：任务点开只预填 Composer，由用户确认后发送（延续 `multica-001`）。
- **不镜像服务端数据进本地 store**：扩展侧只做「读 → 展示 → 回写」，不本地缓存 Issue 作为真相源。

## API 契约

### 认证

每个请求三件事：

| 头 / 字段 | 值 | 说明 |
|---|---|---|
| `Authorization` | `Bearer <PAT>` | PAT 形如 `mul_…`，Multica Settings → API Token 生成 |
| `X-Workspace-ID` | 工作区 UUID | 选工作区；或 |
| `X-Workspace-Slug` | 工作区 slug | 二者择一，`X-Workspace-ID` 优先 |

**配置落点**（Kilo 侧）：`kilo.jsonc` 或扩展设置，键沿用 `multica-001` 已定义的 `baseUrl` / `token` / `workspaceSlug`（`baseUrl` 为 API 根地址，非 Web 地址）。

### 端点（全部 workspace-scoped）

| Method | Path | 用途 | 请求体 / 参数 |
|---|---|---|---|
| GET | `/api/me` | 取当前用户（拿 `id` 做 assignee 过滤） | — |
| GET | `/api/issues/` | 列 Issue | `assignee_id=<userId>`（「分配给我」） |
| GET | `/api/issues/` | 列 Issue | `involves_user_id=<userId>`（「与我相关」，含 creator / agent 持有等） |
| GET | `/api/issues/{id}` | Issue 详情 | — |
| PUT | `/api/issues/{id}` | 更新 Issue（改状态/优先级等） | `{"status":"done"}` 等 |
| POST | `/api/issues/{id}/comments` | 回写评论 / 进展 | `{"content":"…","type":"comment"}` |
| GET | `/api/issues/{id}/comments` | 列评论 | — |
| POST | `/api/issues/` | 创建 Issue（可选，IDE 侧建任务） | 见 `CreateIssueRequest` |
| GET | `/api/inbox` | 收件箱（需去重，见下） | — |

**「分配给我」语义**：`GET /api/issues/?assignee_id=<me>` 直接匹配 `assignee_id`，不做 `assignee_type` 过滤——因为 member 的 `assignee_id` 就是用户 UUID，结果天然是「指派给这个人的 issue」。

**Inbox 去重**：`GET /api/inbox` 返回的是原始行，含已归档项 + 同一 issue 的多条通知（一条评论 / 一次改状态 / 一次指派各一行）。扩展必须复刻 web 端的 `deduplicateInboxItems`（`packages/core/inbox/queries.ts`）：① 过滤 `archived=true`；② 按 `issue_id` 分组取最新一条；③ 按 `created_at` 降序。**不要直接渲染原始列表**，否则同一 issue 会显示多行未读。

### 枚举（回写时用，勿自造值）

```text
IssueStatus:  backlog | todo | in_progress | in_review | done | blocked | cancelled
IssuePriority: urgent | high | medium | low | none
IssueAssigneeType: member | agent | squad
CommentType (client 可发): comment | progress_update   （默认 comment）
```

来源：`packages/core/types/issue.ts`、`packages/core/issues/config/status.ts`、`server/internal/handler/comment.go`。

### Issue 关键字段

`id`、`identifier`（如 `ABC-12`，展示用）、`title`、`description`、`status`、`priority`、`assignee_type`、`assignee_id`、`creator_type`、`creator_id`、`project_id`、`parent_issue_id`、`start_date` / `due_date`（`YYYY-MM-DD`）、`labels`、`created_at` / `updated_at`。

## 核心流程

```
人在 Multica（或 Portal 内嵌 Web）建 Issue
        │  assignee_type = "member", assignee_id = 人
        ▼
WillEnqueueRun → false（member 不触发 Task，不走 Daemon）
        │
        ▼
Kilo 扩展「任务」Tab ──GET /api/issues/?assignee_id=<me>──▶ 列出「我的待办」
        │
        ▼
点一条 → 切「对话」Tab，Composer 预填（标题 + 描述 + 标识），用户确认后发送
        │
        ▼
人在 IDE 用主模型 / 手写完成
        │
        ▼
扩展回写：
  ① 完成 → PUT /api/issues/{id}  {"status":"done"}
  ② 进展 → POST /api/issues/{id}/comments  {"content":"…","type":"progress_update"}
  ③ 卡住 → PUT /api/issues/{id}  {"status":"blocked"}
```

### 状态流转建议

| 事件 | 回写 |
|---|---|
| 人开始做 | `todo` → `in_progress` |
| 做完待验收 | `in_progress` → `in_review` 或直接 `done` |
| 验收通过 | → `done` |
| 被阻塞 | → `blocked` |
| 不做了 | → `cancelled` |

## 安全

- **PAT 存储**：Kilo 侧存 `expo-secure-store` 等价的系统安全存储（桌面为 Electron `safeStorage` / OS keychain），**不落明文到仓库或 `kilo.jsonc` 的可提交部分**。
- **工作区隔离**：每次请求显式带 `X-Workspace-ID`；跨工作区切换时换头而非共用一个「默认工作区」。
- **错误处理**：401 视为 PAT 失效，清空本地凭据并提示重新配置，禁止进入「永久空列表」静默失败。
- **只写用户可见字段**：`content` 的 `type` 仅允许 `comment` / `progress_update`，不要伪造 `system` / `status_change`（后端会拒绝非客户端可发类型）。

## 与 PRD 的差异

`multica-001` P0 是纯 mock（不接 API）。本 spec 是 P1「接真实 Multica」的契约，差异点：

- P0 用 `MulticaInboxItem` 模拟结构；P1 直接映射 `GET /api/issues/` 的 `Issue` 响应，`identifier` 展示、`title` / `description` 进预填模板。
- P0 无认证；P1 增加 `Authorization: Bearer <PAT>` + `X-Workspace-ID` 三件套。
- P0 无回写；P1 增加 `PUT /api/issues/{id}`（状态）与 `POST /api/issues/{id}/comments`（进展）。
- 若 P1 仍走 `GET /api/inbox` 而非 `GET /api/issues/?assignee_id=`，**必须复刻 `deduplicateInboxItems`**，否则计数组件（未读圆点）会与 web 不一致（历史教训见 `apps/mobile/CLAUDE.md` 2026-05-09 inbox 事件）。

## 落地步骤（Kilo 侧）

1. `src/multica/config.ts`：读 `baseUrl` / `token` / `workspaceSlug`，缺配置给可读指引（沿用 `multica-001` P1 配置表）。
2. `src/multica/client.ts`：封装上述端点；统一带认证头；`GET /api/issues/` 返回前过 schema（Multica API 兼容规则：用 zod `parseWithFallback`，不要 `as T` 强转网络 JSON）。
3. IPC：`requestMulticaIssues` / `multicaIssuesLoaded` / `updateMulticaIssueStatus` / `postMulticaComment`。
4. UI：任务 Tab 接真实数据替换 mock；点开预填 Composer；加「标记完成 / 评论回写」动作。
5. 回写动作等待服务器返回后再更新本地列表（创建/改状态/导航类不做乐观更新，遵循 Multica 状态规则）。

## 范围外

- Daemon / Agent CLI 自动执行闭环（强官方）
- Daemon 当信使的「claim → 通知 IDE → 人完成 → 回调 complete/fail」中模式（需后端状态机改动）
- 自动静默发送、Webhook 推送
