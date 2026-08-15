import * as crypto from "node:crypto"
import * as fs from "node:fs"
import * as path from "node:path"
import type { ResolvedPolicy } from "./policy"

const RULES_GLOB = ".kilo/rules/bspbuddy/*.md"
const RULES_DIR = path.join(".kilo", "rules", "bspbuddy")

export type PolicySyncResult = {
  status: "synced" | "stale" | "error"
  policyVersion?: string
  remoteVersion?: string
  projectKey?: string
  packs: Array<{ slug: string; name: string; kind: string; version: string; required?: boolean }>
  rules: Array<{
    slug: string
    title: string
    severity: string
    sourcePackSlug: string
    sourceKind: string
  }>
  syncedAt: string
  rulesDir: string
  error?: string
  missingFiles?: string[]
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

function ensureInstructions(workspaceRoot: string) {
  const kiloDir = path.join(workspaceRoot, ".kilo")
  const cfgPath = path.join(kiloDir, "kilo.jsonc")
  fs.mkdirSync(kiloDir, { recursive: true })

  let data: Record<string, unknown> = {}
  if (fs.existsSync(cfgPath)) {
    try {
      data = JSON.parse(stripJsonc(fs.readFileSync(cfgPath, "utf8"))) as Record<string, unknown>
    } catch (err) {
      console.error("[Kilo New] Failed to parse .kilo/kilo.jsonc for policy sync:", err)
      data = {}
    }
  }

  const instructions = Array.isArray(data.instructions)
    ? data.instructions.filter((item): item is string => typeof item === "string")
    : []
  if (!instructions.includes(RULES_GLOB)) instructions.push(RULES_GLOB)
  data.instructions = instructions
  fs.writeFileSync(cfgPath, `${JSON.stringify(data, null, 2)}\n`, "utf8")
}

export function safeSlug(slug: string) {
  return slug.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 80) || "rule"
}

export function listMissingPolicyFiles(workspaceRoot: string, slugs: string[]): string[] {
  const dir = path.join(workspaceRoot, RULES_DIR)
  const missing: string[] = []
  for (const slug of slugs) {
    if (!fs.existsSync(path.join(dir, `${safeSlug(slug)}.md`))) missing.push(slug)
  }
  return missing
}

function mapResult(policy: ResolvedPolicy, syncedAt: string, status: "synced" | "stale"): PolicySyncResult {
  return {
    status,
    policyVersion: policy.policy_version,
    remoteVersion: policy.policy_version,
    projectKey: policy.project_key ?? undefined,
    packs: (policy.packs ?? []).map((pack) => ({
      slug: pack.slug,
      name: pack.name,
      kind: pack.kind,
      version: pack.version,
      required: pack.kind === "org_baseline",
    })),
    rules: (policy.rules ?? []).map((rule) => ({
      slug: rule.slug,
      title: rule.title,
      severity: rule.severity,
      sourcePackSlug: rule.source_pack_slug,
      sourceKind: rule.source_kind,
    })),
    syncedAt,
    rulesDir: path.join(".kilo", "rules", "bspbuddy"),
  }
}

export function applyResolvedPolicy(workspaceRoot: string, policy: ResolvedPolicy): PolicySyncResult {
  const dir = path.join(workspaceRoot, RULES_DIR)
  fs.mkdirSync(dir, { recursive: true })

  const keep = new Set<string>(["_manifest.json"])
  for (const rule of policy.rules ?? []) {
    const file = `${safeSlug(rule.slug)}.md`
    keep.add(file)
    const header = [
      `<!-- bspbuddy-policy slug=${rule.slug} pack=${rule.source_pack_slug} hash=${rule.content_hash} -->`,
      "",
    ].join("\n")
    fs.writeFileSync(path.join(dir, file), `${header}${rule.body_md.trim()}\n`, "utf8")
  }

  for (const name of fs.readdirSync(dir)) {
    if (keep.has(name)) continue
    if (!name.endsWith(".md") && name !== "_manifest.json") continue
    // Never leave org baseline gaps: only delete files not in the new resolved set
    fs.unlinkSync(path.join(dir, name))
  }

  const syncedAt = new Date().toISOString()
  const required = (policy.packs ?? []).filter((pack) => pack.kind === "org_baseline").map((pack) => pack.slug)
  const manifest = {
    policy_version: policy.policy_version,
    tenant_id: policy.tenant_id,
    project_key: policy.project_key ?? null,
    mode: policy.mode ?? null,
    expert_id: policy.expert_id ?? null,
    synced_at: syncedAt,
    required_pack_slugs: required,
    packs: policy.packs,
    rules: (policy.rules ?? []).map((rule) => ({
      slug: rule.slug,
      title: rule.title,
      severity: rule.severity,
      content_hash: rule.content_hash,
      source_pack_slug: rule.source_pack_slug,
      source_kind: rule.source_kind,
    })),
  }
  fs.writeFileSync(path.join(dir, "_manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8")
  ensureInstructions(workspaceRoot)
  return mapResult(policy, syncedAt, "synced")
}

export function readLocalPolicyManifest(workspaceRoot: string): PolicySyncResult | undefined {
  const file = path.join(workspaceRoot, RULES_DIR, "_manifest.json")
  if (!fs.existsSync(file)) return undefined
  try {
    const data = JSON.parse(fs.readFileSync(file, "utf8")) as {
      policy_version?: string
      project_key?: string | null
      synced_at?: string
      packs?: Array<{ slug: string; name: string; kind: string; version: string }>
      rules?: Array<{
        slug: string
        title: string
        severity: string
        source_pack_slug: string
        source_kind: string
      }>
    }
    const rules = (data.rules ?? []).map((rule) => ({
      slug: rule.slug,
      title: rule.title,
      severity: rule.severity,
      sourcePackSlug: rule.source_pack_slug,
      sourceKind: rule.source_kind,
    }))
    const missing = listMissingPolicyFiles(
      workspaceRoot,
      rules.map((rule) => rule.slug),
    )
    return {
      status: missing.length > 0 ? "stale" : "synced",
      policyVersion: data.policy_version,
      projectKey: data.project_key ?? undefined,
      packs: (data.packs ?? []).map((pack) => ({
        ...pack,
        required: pack.kind === "org_baseline",
      })),
      rules,
      syncedAt: data.synced_at ?? "",
      rulesDir: path.join(".kilo", "rules", "bspbuddy"),
      missingFiles: missing.length > 0 ? missing : undefined,
      error:
        missing.length > 0
          ? `本地强制/已同步规则文件缺失（${missing.join(", ")}），请检查更新以恢复。`
          : undefined,
    }
  } catch (err) {
    console.error("[Kilo New] Failed to read policy manifest:", err)
    return undefined
  }
}

export function fallbackProjectKey(workspaceRoot: string) {
  const hash = crypto.createHash("sha256").update(workspaceRoot).digest("hex").slice(0, 12)
  return `local/${path.basename(workspaceRoot)}-${hash}`
}

export function toStalePreview(local: PolicySyncResult, remoteVersion: string): PolicySyncResult {
  return {
    ...local,
    status: "stale",
    remoteVersion,
    error: `远端策略有更新（${remoteVersion}），本地仍为 ${local.policyVersion ?? "未知"}。点击「检查更新」应用。`,
  }
}
