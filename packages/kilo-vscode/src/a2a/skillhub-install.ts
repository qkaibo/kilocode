import * as fs from "node:fs"
import * as path from "node:path"
import { loadA2AConfig } from "./config"

export type LocalSkillInstall = {
  slug: string
  version: string
  path: string
  digest?: string
  installedAt: string
  name?: string
  description?: string
}

export type SkillInstallStatus = "missing" | "installed" | "update"

export type SkillHubInstallResult = {
  success: boolean
  slug: string
  error?: string
  reloadPending?: boolean
  install?: LocalSkillInstall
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
      `无法连接 SkillHub（${cfg.baseUrl}）。请先启动 BspBuddy（后端默认端口 52020），然后重试。`,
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

function authHeaders(token: string): HeadersInit {
  return {
    Accept: "application/json",
    Authorization: `Bearer ${token}`,
  }
}

export function skillsRoot(workspace: string) {
  return path.join(workspace, ".kilo", "skills")
}

export function skillDir(workspace: string, slug: string) {
  return path.join(skillsRoot(workspace), slug)
}

function safeRel(raw: string, slug: string): string | undefined {
  const cleaned = raw.replace(/\\/g, "/").replace(/^\/+/, "")
  if (!cleaned || cleaned.includes("\0")) return undefined
  const parts = cleaned.split("/").filter(Boolean)
  if (parts.some((part) => part === ".." || part === ".")) return undefined
  if (parts[0] === slug) parts.shift()
  if (parts.length === 0) return undefined
  return parts.join("/")
}

function parseFrontVersion(md: string): string {
  const match = md.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (!match?.[1]) return ""
  const line = match[1].match(/^version:\s*["']?([^\s"']+)/m)
  return line?.[1]?.trim() || ""
}

function parseFrontField(md: string, key: string): string {
  const match = md.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (!match?.[1]) return ""
  const line = match[1].match(new RegExp(`^${key}:\\s*["']?(.+?)["']?\\s*$`, "m"))
  return line?.[1]?.trim() || ""
}

export function listLocalSkillInstalls(workspace: string): LocalSkillInstall[] {
  const root = skillsRoot(workspace)
  if (!fs.existsSync(root)) return []
  const out: LocalSkillInstall[] = []
  for (const name of fs.readdirSync(root)) {
    const dir = path.join(root, name)
    let st: fs.Stats
    try {
      st = fs.statSync(dir)
    } catch {
      continue
    }
    if (!st.isDirectory()) continue
    const skillMd = path.join(dir, "SKILL.md")
    if (!fs.existsSync(skillMd)) continue
    let body = ""
    try {
      body = fs.readFileSync(skillMd, "utf8")
    } catch {
      continue
    }
    const version = parseFrontVersion(body) || "0.1.0"
    out.push({
      slug: name,
      version,
      path: dir,
      installedAt: st.mtime.toISOString(),
      name: parseFrontField(body, "name") || name,
      description: parseFrontField(body, "description"),
    })
  }
  return out
}

export function installStatus(
  storeVersion: string | undefined,
  local: LocalSkillInstall | undefined,
): SkillInstallStatus {
  if (!local) return "missing"
  const remote = (storeVersion || "").trim()
  const have = (local.version || "").trim()
  if (remote && have && remote !== have) return "update"
  return "installed"
}

type ManifestItem = {
  path: string
  sha256?: string
  size?: number
  download_url?: string
}

type RuntimePayload = {
  slug: string
  version: string
  package_digest?: string
  shortcut_skill_md?: string
  skill_markdown?: string
  manifest?: ManifestItem[]
}

async function fetchRuntime(slug: string, signal?: AbortSignal): Promise<RuntimePayload> {
  const cfg = loadA2AConfig()
  if (!cfg.token) {
    throw new Error("Missing A2A token. Set plugin token in ~/.config/kilo/kilo.jsonc or env A2A_TOKEN.")
  }
  const url = new URL(`${cfg.baseUrl}/api/enterprise/general-skills/${encodeURIComponent(slug)}/runtime`)
  url.searchParams.set("tenant_id", cfg.tenantId)
  url.searchParams.set("intent", "install")

  let res: Response
  try {
    res = await fetch(url, { headers: authHeaders(cfg.token), signal })
  } catch (err) {
    throw fetchError(cfg, err)
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "")
    throw new Error(`Skill runtime ${res.status}: ${body.slice(0, 500) || res.statusText}`)
  }
  const data = (await res.json()) as Record<string, unknown>
  const manifestRaw = Array.isArray(data.manifest) ? data.manifest : []
  const manifest = manifestRaw
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item) => ({
      path: str(item, "path"),
      sha256: str(item, "sha256") || undefined,
      size: Number(item.size) || undefined,
      download_url: str(item, "download_url", "downloadUrl") || undefined,
    }))
    .filter((item) => !!item.path)

  return {
    slug: str(data, "slug") || slug,
    version: str(data, "version") || "0.1.0",
    package_digest: str(data, "package_digest", "packageDigest") || undefined,
    shortcut_skill_md: str(data, "shortcut_skill_md", "shortcutSkillMd") || undefined,
    skill_markdown: str(data, "skill_markdown", "skillMarkdown") || undefined,
    manifest,
  }
}

async function fetchFile(slug: string, rel: string, signal?: AbortSignal): Promise<string> {
  const cfg = loadA2AConfig()
  if (!cfg.token) {
    throw new Error("Missing A2A token. Set plugin token in ~/.config/kilo/kilo.jsonc or env A2A_TOKEN.")
  }
  const encoded = rel.split("/").map(encodeURIComponent).join("/")
  const url = new URL(
    `${cfg.baseUrl}/api/enterprise/general-skills/${encodeURIComponent(slug)}/files/${encoded}`,
  )
  url.searchParams.set("tenant_id", cfg.tenantId)

  let res: Response
  try {
    res = await fetch(url, {
      headers: {
        Accept: "*/*",
        Authorization: `Bearer ${cfg.token}`,
      },
      signal,
    })
  } catch (err) {
    throw fetchError(cfg, err)
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "")
    throw new Error(`Skill file ${rel} ${res.status}: ${body.slice(0, 300) || res.statusText}`)
  }
  return await res.text()
}

function writeSafe(dir: string, rel: string, content: string) {
  const target = path.join(dir, ...rel.split("/"))
  const resolved = path.resolve(target)
  const root = path.resolve(dir)
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new Error(`Refusing to write outside skill dir: ${rel}`)
  }
  fs.mkdirSync(path.dirname(resolved), { recursive: true })
  fs.writeFileSync(resolved, content, "utf8")
}

/** Install skill package via Buddy runtime + files into `.kilo/skills/{slug}/`. */
export async function installSkillFromHub(
  workspace: string,
  slug: string,
  signal?: AbortSignal,
): Promise<Omit<SkillHubInstallResult, "reloadPending">> {
  if (!workspace) {
    return { success: false, slug, error: "No workspace folder open" }
  }
  if (!slug || slug.includes("..") || slug.includes("/") || slug.includes("\\")) {
    return { success: false, slug, error: "Invalid skill slug" }
  }

  let runtime: RuntimePayload
  try {
    runtime = await fetchRuntime(slug, signal)
  } catch (err) {
    return {
      success: false,
      slug,
      error: err instanceof Error ? err.message : String(err),
    }
  }

  const body = (runtime.skill_markdown || runtime.shortcut_skill_md || "").trim()
  if (!body) {
    return { success: false, slug, error: "Runtime returned empty SKILL.md" }
  }

  const dir = skillDir(workspace, slug)
  fs.mkdirSync(dir, { recursive: true })
  writeSafe(dir, "SKILL.md", body.endsWith("\n") ? body : `${body}\n`)

  for (const item of runtime.manifest ?? []) {
    const rel = safeRel(item.path, slug)
    if (!rel) continue
    if (rel === "SKILL.md") continue
    try {
      const content = await fetchFile(slug, rel, signal)
      writeSafe(dir, rel, content)
    } catch (err) {
      return {
        success: false,
        slug,
        error: err instanceof Error ? err.message : String(err),
      }
    }
  }

  if (!fs.existsSync(path.join(dir, "SKILL.md"))) {
    return { success: false, slug, error: "SKILL.md missing after install" }
  }

  const version = parseFrontVersion(body) || runtime.version || "0.1.0"
  return {
    success: true,
    slug,
    install: {
      slug,
      version,
      path: dir,
      digest: runtime.package_digest,
      installedAt: new Date().toISOString(),
    },
  }
}

export function uninstallLocalSkill(workspace: string, slug: string): SkillHubInstallResult {
  if (!workspace) {
    return { success: false, slug, error: "No workspace folder open" }
  }
  if (!slug || slug.includes("..") || slug.includes("/") || slug.includes("\\")) {
    return { success: false, slug, error: "Invalid skill slug" }
  }
  const dir = skillDir(workspace, slug)
  const root = path.resolve(skillsRoot(workspace))
  const resolved = path.resolve(dir)
  if (resolved === root || !resolved.startsWith(root + path.sep)) {
    return { success: false, slug, error: "Invalid skill path" }
  }
  if (!fs.existsSync(resolved)) {
    return { success: true, slug }
  }
  fs.rmSync(resolved, { recursive: true, force: true })
  return { success: true, slug }
}
