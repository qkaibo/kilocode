import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

export type MulticaConfig = {
  baseUrl: string
  token: string
  workspaceId: string
  workspaceSlug: string
}

function stripJsonc(text: string) {
  let out = ""
  let i = 0
  let inStr = false
  let quote = ""
  while (i < text.length) {
    const c = text[i]
    const n = text[i + 1]
    if (inStr) {
      out += c
      if (c === "\\" && i + 1 < text.length) {
        out += text[++i]
        i++
        continue
      }
      if (c === quote) inStr = false
      i++
      continue
    }
    if (c === '"' || c === "'") {
      inStr = true
      quote = c
      out += c
      i++
      continue
    }
    if (c === "/" && n === "/") {
      while (i < text.length && text[i] !== "\n") i++
      continue
    }
    if (c === "/" && n === "*") {
      i += 2
      while (i + 1 < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++
      i += 2
      continue
    }
    out += c
    i++
  }
  return out
}

type FileOpts = {
  baseUrl?: string
  token?: string
  workspaceId?: string
  workspaceSlug?: string
}

function readMulticaBlock(file: string): FileOpts | undefined {
  if (!fs.existsSync(file)) return undefined
  try {
    const data = JSON.parse(stripJsonc(fs.readFileSync(file, "utf8"))) as {
      multica?: Record<string, unknown>
      plugin?: Array<string | [string, Record<string, unknown>?]>
    }
    if (data.multica && typeof data.multica === "object") {
      const m = data.multica
      return {
        baseUrl: typeof m.baseUrl === "string" ? m.baseUrl : typeof m.apiUrl === "string" ? m.apiUrl : undefined,
        token: typeof m.token === "string" ? m.token : undefined,
        workspaceId: typeof m.workspaceId === "string" ? m.workspaceId : undefined,
        workspaceSlug: typeof m.workspaceSlug === "string" ? m.workspaceSlug : undefined,
      }
    }
    const plugins = Array.isArray(data.plugin) ? data.plugin : []
    for (const entry of plugins) {
      const id = Array.isArray(entry) ? entry[0] : entry
      const opts = Array.isArray(entry) ? entry[1] : undefined
      if (typeof id !== "string") continue
      if (!id.toLowerCase().includes("multica")) continue
      if (!opts || typeof opts !== "object") return {}
      return {
        baseUrl: typeof opts.baseUrl === "string" ? opts.baseUrl : undefined,
        token: typeof opts.token === "string" ? opts.token : undefined,
        workspaceId: typeof opts.workspaceId === "string" ? opts.workspaceId : undefined,
        workspaceSlug: typeof opts.workspaceSlug === "string" ? opts.workspaceSlug : undefined,
      }
    }
  } catch (err) {
    console.error("[Kilo New] Failed to parse kilo config for Multica:", err)
  }
  return undefined
}

function stripBom(text: string) {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
}

function readCliProfile(): FileOpts | undefined {
  const home = os.homedir()
  const files = [
    path.join(home, ".multica", "config.json"),
    path.join(home, ".multica", "profiles", "default", "config.json"),
  ]
  for (const file of files) {
    if (!fs.existsSync(file)) continue
    try {
      const data = JSON.parse(stripBom(fs.readFileSync(file, "utf8"))) as Record<string, unknown>
      return {
        baseUrl:
          typeof data.server_url === "string"
            ? data.server_url
            : typeof data.api_url === "string"
              ? data.api_url
              : typeof data.baseUrl === "string"
                ? data.baseUrl
                : undefined,
        token: typeof data.token === "string" ? data.token : undefined,
        workspaceId: typeof data.workspace_id === "string" ? data.workspace_id : undefined,
        workspaceSlug: typeof data.workspace_slug === "string" ? data.workspace_slug : undefined,
      }
    } catch (err) {
      console.error("[Kilo New] Failed to parse Multica CLI config:", err)
    }
  }
  return undefined
}

export function loadMulticaConfig(): MulticaConfig {
  const home = os.homedir()
  const files = [
    path.join(home, ".config", "kilo", "kilo.jsonc"),
    path.join(home, ".config", "kilo", "kilo.json"),
  ]
  let fileOpts: FileOpts | undefined
  for (const file of files) {
    fileOpts = readMulticaBlock(file)
    if (fileOpts) break
  }
  const cli = readCliProfile()

  const raw = (
    fileOpts?.baseUrl ||
    process.env.MULTICA_API_URL ||
    process.env.MULTICA_BASE_URL ||
    cli?.baseUrl ||
    "https://api.multica.ai"
  ).replace(/\/$/, "")

  return {
    baseUrl: raw,
    token: fileOpts?.token || process.env.MULTICA_TOKEN || cli?.token || "",
    workspaceId: fileOpts?.workspaceId || process.env.MULTICA_WORKSPACE_ID || cli?.workspaceId || "",
    workspaceSlug: fileOpts?.workspaceSlug || process.env.MULTICA_WORKSPACE_SLUG || cli?.workspaceSlug || "",
  }
}

export function multicaConfigured(cfg = loadMulticaConfig()) {
  return !!(cfg.token && (cfg.workspaceId || cfg.workspaceSlug))
}
