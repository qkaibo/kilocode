---
id: multica-02
title: Multica 任务 Tab 接真实数据 + 回写（弱官方 P1）
type: plan
related: [multica-001, multica-002, multica-01]
---

# Plan: Multica 任务 Tab 接真实数据 + 回写（弱官方 P1）

## 目标

把 PRD `multica-001` 的 P0 mock 升级为真实 Multica：按 tech-spec `multica-002`（弱官方集成）从 Multica API 拉「分配给我的 Issue」并在侧栏展示，支持「标记完成 / 回写评论」把人做完的结果写回 Multica。不经 Daemon、不调 Agent CLI。

## 现状（P0 已落地）

| 文件 | 现状 |
|---|---|
| `webview-ui/src/lib/multica-mock.ts` | `MulticaTask` 类型 + `MOCK_MULTICA_TASKS` + `formatTaskPrompt` |
| `webview-ui/src/context/task-inbox.tsx` | SolidJS `createSignal` 持有 mock 列表；`useTaskInbox()` |
| `webview-ui/src/components/chat/TasksView.tsx` | 任务 Tab UI（读 `useTaskInbox`） |
| `webview-ui/src/components/chat/SidebarMainTabs.tsx` | 侧栏 Tab 入口 |
| extension `src/` | **无任何 multica 引用**（IPC 未建） |

**参考模式（照搬，勿另起）**：`src/a2a/` 的 `config.ts`（stripJsonc + `loadA2AConfig()` 读 `~/.config/kilo/kilo.jsonc` + env fallback）与 `client.ts`（原生 `fetch` + `Authorization: Bearer` + `AbortSignal` + 中文错误归一化）；`src/KiloProvider.ts` 的 `case "requestA2AExperts"` → `fetchAndSendA2AExperts()` → `postMessage({ type: "a2aExpertsLoaded" })` 桥。

## 分期

### P1 — 接真实 Multica（本 plan）

| 批次 | 内容 | 路径 |
|---|---|---|
| 1 | 配置 + 客户端 | `src/multica/config.ts`、`src/multica/client.ts` |
| 2 | IPC 桥 | `src/KiloProvider.ts`；`webview-ui/src/types/messages/{webview-messages,extension-messages}.ts` |
| 3 | Webview 接真实数据 | `webview-ui/src/context/task-inbox.tsx`、`components/chat/TasksView.tsx`、`lib/multica-mock.ts`、`i18n/{zh,en}.ts` |
| 4 | 回写动作 | `TasksView.tsx` 增加「标记完成 / 评论」；走批次 2 的 IPC |
| 5 | 文档 | `docs/README.md`、`docs/CONTEXT.md`、本 plan |

### 批次 1 — `src/multica/config.ts` + `client.ts`

照搬 `src/a2a/config.ts` 的 stripJsonc / `readPluginOpts` / `loadA2AConfig` 结构，读 `~/.config/kilo/kilo.jsonc` 的 plugin 条目（本地用户文件，不进 git）+ 环境变量 fallback：

```text
MulticaConfig = {
  baseUrl: string       // Multica API 根地址（非 Web 地址）
  token: string         // PAT，形如 mul_…
  workspaceId: string   // 工作区 UUID（X-Workspace-ID；优先于 slug）
  workspaceSlug: string // 工作区 slug（X-Workspace-Slug，二者择一）
}
```

env fallback：`MULTICA_API_URL` / `MULTICA_TOKEN` / `MULTICA_WORKSPACE_ID` / `MULTICA_WORKSPACE_SLUG`（命名对齐 A2A 的 `A2A_*` 风格）。

`client.ts` 用原生 `fetch`，每个请求统一带：

```
Authorization: Bearer <token>
X-Workspace-ID: <workspaceId>        # 或 X-Workspace-Slug
```

方法（返回前过 zod `parseWithFallback`，不 `as T` 强转，遵循 Multica API 兼容规则）：

| 方法 | 端点 |
|---|---|
| `getMe()` | `GET /api/me` |
| `listAssignedIssues()` | `GET /api/issues/?assignee_id=<me>`（主路径，避免 inbox 去重） |
| `getIssue(id)` | `GET /api/issues/{id}` |
| `updateIssueStatus(id, status)` | `PUT /api/issues/{id}` `{"status":…}` |
| `postComment(id, content)` | `POST /api/issues/{id}/comments` `{"content":…,"type":"comment"}` |

错误归一化成中文可读（照搬 `a2a/client.ts` 的 `fetchError` 风格）；401 视为 PAT 失效 → 提示重配，禁止静默空列表。

### 批次 2 — IPC 桥

沿用 A2A 桥模式：

- `webview-ui/src/types/messages/webview-messages.ts`：加请求消息
  - `requestMulticaIssues`
  - `updateMulticaIssueStatus`（带 `issueId` + `status`）
  - `postMulticaComment`（带 `issueId` + `content`）
- `webview-ui/src/types/messages/extension-messages.ts`：加响应 + 联合类型
  - `multicaIssuesLoaded`（`issues` | `error`）
  - `multicaIssueUpdated`（`issueId` + 新状态，或 `error`）
  - `multicaCommentPosted`（或 `error`）
- `src/KiloProvider.ts`：加 `case` 分支 → 调 `src/multica/client.ts` → `postMessage` 回 webview

### 批次 3 — Webview 接真实数据

- `context/task-inbox.tsx`：把 `MOCK_MULTICA_TASKS` 默认值换成 `loading / error / empty / data` 四态；提供 `loadIssues()` / `updateStatus()` / `addComment()`；请求走 `vscode.postMessage({ type: "requestMulticaIssues" })`。
- `components/chat/TasksView.tsx`：消费真实数据；补齐**加载态**（spinner）、**错误态**（含「配置 PAT」指引，非永久空列表）、**空态**（「暂无分配给我的任务」+ 跳 Multica 指引）。
- `lib/multica-mock.ts`：`formatTaskPrompt` 保留（预填模板复用）；`MOCK_MULTICA_TASKS` 仅作 dev fallback（缺配置或请求失败时展示，仍标注「演示数据」），或删除。
- `i18n/zh.ts` / `en.ts`：新增任务 Tab 真实数据的文案（加载/错误/空态/标记完成/评论）。

**映射**：`Issue` → `MulticaTask`，`identifier`（如 `ABC-12`）展示、`title` / `description` 进 `formatTaskPrompt`、`status` 驱动「完成」动作是否可用（`done` / `cancelled` 时禁用「标记完成」）。

### 批次 4 — 回写动作

在任务行增加两个动作（延续 `multica-001` 交互链，**不自动发送**）：

- **标记完成**：`PUT /api/issues/{id}` `{"status":"done"}`（或先 `in_progress` 再 `done`，见 tech-spec 状态流转建议）。
- **回写评论**：`POST /api/issues/{id}/comments`（`type:"comment"`，可填 `progress_update`）。

**约束**：回写 await 服务器成功后再刷新本地列表（**不做乐观更新**，遵循 Multica 状态规则）；失败弹可读错误并保留原状态。

### 批次 5 — 文档

- `docs/README.md`：plans 表加 `multica-02`。
- `docs/CONTEXT.md`：Multica Task Inbox 状态推进（P0 mock → P1 真实）。
- 本 plan。

## 验收

同 tech-spec `multica-002` + PRD `multica-001`（P1 条款）：

- [ ] 配置 `kilo.jsonc` PAT + workspace 后，任务 Tab 显示「分配给我」的真实 Issue（非 mock）
- [ ] 有加载态 / 错误态（含 PAT 配置指引）/ 空态，禁止永久空列表
- [ ] 点一条 → 切对话，Composer 含标题与正文，未自动发送
- [ ] 「标记完成」成功 → 本地列表刷新，Multica Web 侧状态变 `done`
- [ ] 「回写评论」成功 → Multica 该 issue 出现新评论
- [ ] 回写失败有可读错误，本地不出现虚假的完成态
- [ ] 未配置 PAT 时展示指引，不伪装成已接真实 API

## 提交批次（建议）

1. `feat(vscode): multica config + client (weak-official)`
2. `feat(vscode): multica IPC bridge + message types`
3. `feat(vscode): multica tasks tab live data`
4. `feat(vscode): multica issue status/comment write-back`
5. `docs: multica weak-official plan/tech-spec`
