import { z } from "zod"
import { loadMulticaConfig, type MulticaConfig } from "./config"

export const IssueStatus = z.enum([
  "backlog",
  "todo",
  "in_progress",
  "in_review",
  "done",
  "blocked",
  "cancelled",
])
export type IssueStatus = z.infer<typeof IssueStatus>

const IssueSchema = z
  .object({
    id: z.string(),
    identifier: z.string().optional().nullable(),
    title: z.string(),
    description: z.string().optional().nullable(),
    status: z.string().optional().nullable(),
    priority: z.string().optional().nullable(),
    assignee_type: z.string().optional().nullable(),
    assignee_id: z.string().optional().nullable(),
    created_at: z.string().optional().nullable(),
    updated_at: z.string().optional().nullable(),
  })
  .passthrough()

export type MulticaIssue = {
  id: string
  identifier: string
  title: string
  description: string
  status: string
  priority: string
  createdAt: string
  updatedAt: string
}

const MeSchema = z
  .object({
    id: z.string(),
    email: z.string().optional().nullable(),
    name: z.string().optional().nullable(),
  })
  .passthrough()

function parseWithFallback<T>(raw: unknown, schema: z.ZodType<T>, fallback: T): T {
  const result = schema.safeParse(raw)
  if (result.success) return result.data
  return fallback
}

function mapIssue(raw: z.infer<typeof IssueSchema>): MulticaIssue {
  return {
    id: raw.id,
    identifier: raw.identifier?.trim() || raw.id.slice(0, 8),
    title: raw.title,
    description: raw.description?.trim() || "",
    status: raw.status?.trim() || "todo",
    priority: raw.priority?.trim() || "none",
    createdAt: raw.created_at || raw.updated_at || new Date().toISOString(),
    updatedAt: raw.updated_at || raw.created_at || new Date().toISOString(),
  }
}

function fetchError(cfg: MulticaConfig, err: unknown) {
  const msg = err instanceof Error ? err.message : String(err)
  const cause =
    err instanceof Error && err.cause instanceof Error
      ? err.cause.message
      : err instanceof Error && err.cause
        ? String(err.cause)
        : ""
  const detail = `${msg}${cause ? ` (${cause})` : ""}`.toLowerCase()
  if (
    detail.includes("fetch failed") ||
    detail.includes("econnrefused") ||
    detail.includes("enotfound") ||
    detail.includes("etimedout") ||
    detail.includes("timeout") ||
    detail.includes("aborted") ||
    detail.includes("network")
  ) {
    const hint = detail.includes("econnrefused")
      ? "端口拒绝连接（服务可能未启动）。"
      : detail.includes("etimedout") || detail.includes("timeout")
        ? "连接超时（常见于未连 VPN / 内网不通 / 防火墙拦截）。"
        : "网络不可达。"
    return new Error(`无法连接 Multica ${cfg.baseUrl}。${hint}请检查 API 地址与网络后重试。`)
  }
  return err instanceof Error ? err : new Error(msg)
}

function authHeaders(cfg: MulticaConfig): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    Authorization: `Bearer ${cfg.token}`,
  }
  if (cfg.workspaceId) headers["X-Workspace-ID"] = cfg.workspaceId
  else if (cfg.workspaceSlug) headers["X-Workspace-Slug"] = cfg.workspaceSlug
  return headers
}

function requireCfg(): MulticaConfig {
  const cfg = loadMulticaConfig()
  if (!cfg.token) {
    throw new Error(
      "未配置 Multica PAT。请在 ~/.config/kilo/kilo.jsonc 的 multica.token 设置，或环境变量 MULTICA_TOKEN（Settings → API Token 生成 mul_…）。",
    )
  }
  if (!cfg.workspaceId && !cfg.workspaceSlug) {
    throw new Error(
      "未配置 Multica 工作区。请设置 multica.workspaceId 或 multica.workspaceSlug（或 MULTICA_WORKSPACE_ID / MULTICA_WORKSPACE_SLUG）。",
    )
  }
  return cfg
}

async function api<T>(
  cfg: MulticaConfig,
  path: string,
  init?: RequestInit & { json?: unknown },
): Promise<T> {
  const headers = {
    ...authHeaders(cfg),
    ...(init?.json !== undefined ? { "Content-Type": "application/json" } : {}),
    ...(init?.headers as Record<string, string> | undefined),
  }
  let res: Response
  try {
    res = await fetch(`${cfg.baseUrl}${path}`, {
      ...init,
      headers,
      body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
    })
  } catch (err) {
    throw fetchError(cfg, err)
  }
  if (res.status === 401) {
    throw new Error("Multica PAT 无效或已过期（401）。请重新生成 token 并更新配置。")
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "")
    throw new Error(`Multica ${res.status}: ${body.slice(0, 500) || res.statusText}`)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export async function getMe(signal?: AbortSignal) {
  const cfg = requireCfg()
  const raw = await api<unknown>(cfg, "/api/me", { signal })
  const me = parseWithFallback(raw, MeSchema, null as never)
  if (!me?.id) throw new Error("Multica /api/me 返回无效用户")
  return me
}

function extractIssues(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>
    if (Array.isArray(obj.issues)) return obj.issues
    if (Array.isArray(obj.items)) return obj.items
    if (Array.isArray(obj.data)) return obj.data
  }
  return []
}

export async function listAssignedIssues(signal?: AbortSignal): Promise<MulticaIssue[]> {
  const cfg = requireCfg()
  const me = await getMe(signal)
  const search = new URLSearchParams({
    assignee_id: me.id,
    open_only: "true",
    limit: "50",
  })
  const raw = await api<unknown>(cfg, `/api/issues?${search}`, { signal })
  return extractIssues(raw)
    .map((item) => {
      const parsed = IssueSchema.safeParse(item)
      return parsed.success ? mapIssue(parsed.data) : null
    })
    .filter((item): item is MulticaIssue => !!item)
}

export async function getIssue(id: string, signal?: AbortSignal): Promise<MulticaIssue> {
  const cfg = requireCfg()
  const raw = await api<unknown>(cfg, `/api/issues/${encodeURIComponent(id)}`, { signal })
  const parsed = IssueSchema.safeParse(raw)
  if (!parsed.success) throw new Error("Multica issue 响应无效")
  return mapIssue(parsed.data)
}

export async function updateIssueStatus(id: string, status: IssueStatus, signal?: AbortSignal): Promise<MulticaIssue> {
  const cfg = requireCfg()
  const raw = await api<unknown>(cfg, `/api/issues/${encodeURIComponent(id)}`, {
    method: "PUT",
    json: { status },
    signal,
  })
  const parsed = IssueSchema.safeParse(raw)
  if (!parsed.success) throw new Error("Multica 更新状态响应无效")
  return mapIssue(parsed.data)
}

export async function postComment(
  id: string,
  content: string,
  type: "comment" | "progress_update" = "comment",
  signal?: AbortSignal,
): Promise<void> {
  const cfg = requireCfg()
  await api(cfg, `/api/issues/${encodeURIComponent(id)}/comments`, {
    method: "POST",
    json: { content, type },
    signal,
  })
}
