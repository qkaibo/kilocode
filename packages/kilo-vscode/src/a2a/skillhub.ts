import { loadA2AConfig } from "./config"

export type SkillHubItem = {
  id: string
  slug: string
  name: string
  description: string
  version: string
  source: string
  accessLevel: string
  categoryName: string
  authorDisplayName: string
  downloadCount: number
  invokeCount: number
  starCount: number
  inLibrary: boolean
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
      `无法连接 SkillHub（${cfg.baseUrl}）。请先启动 BspBuddy（后端默认端口 52020），然后点击刷新。`,
    )
  }
  return err instanceof Error ? err : new Error(msg)
}

function str(row: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const val = row[key]
    if (val !== null && val !== undefined && String(val)) return String(val)
  }
  return ""
}

function num(row: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const val = Number(row[key])
    if (Number.isFinite(val)) return val
  }
  return 0
}

function mapItem(row: Record<string, unknown>): SkillHubItem | null {
  const slug = str(row, "slug")
  const id = str(row, "id") || slug
  if (!slug && !id) return null
  return {
    id: id || slug,
    slug: slug || id,
    name: str(row, "name") || slug,
    description: str(row, "description"),
    version: str(row, "version") || "0.1.0",
    source: str(row, "source") || "local",
    accessLevel: str(row, "access_level", "accessLevel") || "L1",
    categoryName: str(row, "category_name", "categoryName"),
    authorDisplayName: str(row, "author_display_name", "authorDisplayName"),
    downloadCount: num(row, "download_count", "downloadCount"),
    invokeCount: num(row, "invoke_count", "invokeCount"),
    starCount: num(row, "star_count", "starCount"),
    inLibrary: Boolean(row.in_library ?? row.inLibrary),
  }
}

export async function listSkillHub(signal?: AbortSignal): Promise<SkillHubItem[]> {
  const cfg = loadA2AConfig()
  if (!cfg.token) {
    throw new Error("Missing A2A token. Set plugin token in ~/.config/kilo/kilo.jsonc or env A2A_TOKEN.")
  }

  const url = new URL(`${cfg.baseUrl}/api/enterprise/general-skills/store`)
  url.searchParams.set("tenant_id", cfg.tenantId)
  url.searchParams.set("sort", "latest")

  let res: Response
  try {
    res = await fetch(url, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${cfg.token}`,
      },
      signal,
    })
  } catch (err) {
    throw fetchError(cfg, err)
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "")
    throw new Error(`SkillHub ${res.status}: ${body.slice(0, 500) || res.statusText}`)
  }

  const data = (await res.json()) as unknown
  const list = Array.isArray(data) ? data : []
  return list
    .map((item) => (item && typeof item === "object" ? mapItem(item as Record<string, unknown>) : null))
    .filter((item): item is SkillHubItem => !!item)
}
