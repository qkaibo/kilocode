import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

export type A2AConfig = {
  baseUrl: string
  token: string
  tenantId: string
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

function readPluginOpts(file: string): { baseUrl?: string; token?: string; tenantId?: string } | undefined {
  if (!fs.existsSync(file)) return undefined
  try {
    const data = JSON.parse(stripJsonc(fs.readFileSync(file, "utf8"))) as {
      plugin?: Array<string | [string, Record<string, unknown>?]>
    }
    const plugins = Array.isArray(data.plugin) ? data.plugin : []
    for (const entry of plugins) {
      const id = Array.isArray(entry) ? entry[0] : entry
      const opts = Array.isArray(entry) ? entry[1] : undefined
      if (typeof id !== "string") continue
      if (!id.replace(/\\/g, "/").includes("a2a-kilo-bridge")) continue
      if (!opts || typeof opts !== "object") return {}
      return {
        baseUrl: typeof opts.baseUrl === "string" ? opts.baseUrl : undefined,
        token: typeof opts.token === "string" ? opts.token : undefined,
        tenantId: typeof opts.tenantId === "string" ? opts.tenantId : undefined,
      }
    }
  } catch (err) {
    console.error("[Kilo New] Failed to parse kilo config for A2A:", err)
  }
  return undefined
}

export function loadA2AConfig(): A2AConfig {
  const home = os.homedir()
  const files = [
    path.join(home, ".config", "kilo", "kilo.jsonc"),
    path.join(home, ".config", "kilo", "kilo.json"),
  ]
  let fileOpts: { baseUrl?: string; token?: string; tenantId?: string } | undefined
  for (const file of files) {
    fileOpts = readPluginOpts(file)
    if (fileOpts) break
  }

  const raw = (fileOpts?.baseUrl || process.env.A2A_BASE_URL || "http://127.0.0.1:52020").replace(/\/$/, "")
  const baseUrl = raw.replace(/\/a2a\/agents\/?$/, "")
  const token = fileOpts?.token || process.env.A2A_TOKEN || process.env.A2A_AUTH_TOKEN || ""
  const tenantId =
    fileOpts?.tenantId || process.env.A2A_TENANT_ID || process.env.BSPBUDDY_TENANT_ID || "tenant_demo"
  return { baseUrl, token, tenantId }
}
