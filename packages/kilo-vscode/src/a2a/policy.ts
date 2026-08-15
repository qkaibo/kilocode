import { loadA2AConfig } from "./config"

export type ResolvedPack = {
  id: string
  slug: string
  name: string
  kind: string
  version: string
}

export type ResolvedRule = {
  id: string
  slug: string
  title: string
  body_md: string
  severity: string
  content_hash: string
  source_pack_slug: string
  source_kind: string
}

export type ResolvedPolicy = {
  tenant_id: string
  project_key?: string | null
  mode?: string | null
  expert_id?: string | null
  policy_version: string
  packs: ResolvedPack[]
  rules: ResolvedRule[]
}

function fetchError(cfg: { baseUrl: string }, err: unknown) {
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
    detail.includes("network")
  ) {
    return new Error(
      `无法连接策略服务（${cfg.baseUrl}）。请先启动 BspBuddy（默认 52020），然后检查更新。`,
    )
  }
  return err instanceof Error ? err : new Error(msg)
}

export async function fetchResolvedPolicy(opts: {
  projectKey?: string
  mode?: string
  expertId?: string
  signal?: AbortSignal
}): Promise<ResolvedPolicy> {
  const cfg = loadA2AConfig()
  if (!cfg.token) {
    throw new Error("Missing A2A token. Set plugin token in ~/.config/kilo/kilo.jsonc or env A2A_TOKEN.")
  }

  const url = new URL(`${cfg.baseUrl}/api/enterprise/policy/resolved`)
  url.searchParams.set("tenant_id", cfg.tenantId)
  if (opts.projectKey) url.searchParams.set("project_key", opts.projectKey)
  if (opts.mode) url.searchParams.set("mode", opts.mode)
  if (opts.expertId) url.searchParams.set("expert_id", opts.expertId)

  let res: Response
  try {
    res = await fetch(url, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${cfg.token}`,
      },
      signal: opts.signal,
    })
  } catch (err) {
    throw fetchError(cfg, err)
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "")
    throw new Error(`Policy ${res.status}: ${body.slice(0, 500) || res.statusText}`)
  }
  return (await res.json()) as ResolvedPolicy
}

/** Normalize git remote URL to host/path without .git */
export function normalizeProjectKey(remoteOrPath: string): string {
  const raw = remoteOrPath.trim()
  if (!raw) return ""
  let s = raw
  if (s.startsWith("git@")) {
    s = s.replace(/^git@([^:]+):/, "$1/")
  } else {
    s = s.replace(/^https?:\/\//, "").replace(/^ssh:\/\//, "")
  }
  s = s.replace(/\.git$/i, "")
  return s.replace(/\\/g, "/").replace(/\/+$/, "")
}
