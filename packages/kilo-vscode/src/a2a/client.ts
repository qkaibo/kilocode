import { loadA2AConfig } from "./config"

export type A2AExpert = {
  agentId: string
  name: string
  description: string
  url: string
  skills: Array<{ id: string; name: string; description: string; type?: string }>
}

function agentIdFromUrl(url: unknown) {
  if (typeof url !== "string") return ""
  const m = url.match(/\/a2a\/agents\/([^/?#]+)/)
  return m?.[1] ?? ""
}

function mapCard(card: Record<string, unknown>): A2AExpert {
  const skills = Array.isArray(card.skills)
    ? card.skills
        .map((s) => {
          if (!s || typeof s !== "object") return null
          const skill = s as Record<string, unknown>
          return {
            id: String(skill.id ?? ""),
            name: String(skill.name ?? ""),
            description: String(skill.description ?? ""),
            type: typeof skill.type === "string" ? skill.type : undefined,
          }
        })
        .filter((s): s is NonNullable<typeof s> => !!s && !!s.id)
    : []

  return {
    agentId: agentIdFromUrl(card.url) || String(card.id ?? card.name ?? ""),
    name: String(card.name ?? ""),
    description: String(card.description ?? ""),
    url: String(card.url ?? ""),
    skills,
  }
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
      `无法连接 A2A 服务 ${cfg.baseUrl}。请先启动 BspBuddy（后端默认端口 52020），然后点击刷新。`,
    )
  }
  return err instanceof Error ? err : new Error(msg)
}

export async function listA2AExperts(signal?: AbortSignal): Promise<A2AExpert[]> {
  const cfg = loadA2AConfig()
  if (!cfg.token) {
    throw new Error("Missing A2A token. Set plugin token in ~/.config/kilo/kilo.jsonc or env A2A_TOKEN.")
  }

  let res: Response
  try {
    res = await fetch(`${cfg.baseUrl}/a2a/agents`, {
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
    throw new Error(`A2A ${res.status}: ${body.slice(0, 500) || res.statusText}`)
  }

  const data = (await res.json()) as { agents?: unknown } | unknown
  const list = data && typeof data === "object" && Array.isArray((data as { agents?: unknown }).agents)
    ? ((data as { agents: unknown[] }).agents)
    : Array.isArray(data)
      ? data
      : []

  return list
    .map((item) => (item && typeof item === "object" ? mapCard(item as Record<string, unknown>) : null))
    .filter((item): item is A2AExpert => !!item && !!item.agentId)
}

export function expertPromptHint(expert: { agentId: string; name: string; description?: string }) {
  const desc = expert.description?.trim()
  return [
    "<a2a_expert_preference>",
    `agent_id: ${expert.agentId}`,
    `name: ${expert.name}`,
    desc ? `description: ${desc}` : undefined,
    "Instruction: The user selected this A2A expert. When the task benefits from an external expert, prefer calling a2a_delegate_task with this agent_id. Keep using local tools for normal coding work.",
    "</a2a_expert_preference>",
  ]
    .filter(Boolean)
    .join("\n")
}
