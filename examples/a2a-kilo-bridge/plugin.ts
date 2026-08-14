import type { Plugin } from "@kilocode/plugin"
import { tool } from "@kilocode/plugin/tool"

type Opts = {
  /** Root like http://127.0.0.1:52020 — also accepts .../a2a/agents */
  baseUrl?: string
  token?: string
  authHeader?: string
  authScheme?: string
}

function root(opts?: Opts) {
  const raw = (opts?.baseUrl ?? process.env.A2A_BASE_URL ?? "http://127.0.0.1:52020").replace(/\/$/, "")
  return raw.replace(/\/a2a\/agents\/?$/, "")
}

function cfg(opts?: Opts) {
  const base = root(opts)
  const token = opts?.token ?? process.env.A2A_TOKEN ?? process.env.A2A_AUTH_TOKEN ?? ""
  const header = opts?.authHeader ?? process.env.A2A_AUTH_HEADER ?? "Authorization"
  const scheme = opts?.authScheme ?? process.env.A2A_AUTH_SCHEME ?? "Bearer"
  return { base, token, header, scheme }
}

function headers(opts?: Opts, extra?: HeadersInit) {
  const c = cfg(opts)
  const h = new Headers(extra)
  if (!h.has("Accept")) h.set("Accept", "application/json")
  if (c.token && !h.has(c.header)) {
    h.set(c.header, c.scheme ? `${c.scheme} ${c.token}` : c.token)
  }
  return h
}

function requireToken(opts?: Opts) {
  if (!cfg(opts).token) {
    throw new Error(
      "Missing A2A token. Set env A2A_TOKEN (Bearer from POST /api/auth/login) or pass plugin option token.",
    )
  }
}

async function readErr(res: Response) {
  const text = await res.text().catch(() => "")
  return text.slice(0, 2000) || res.statusText
}

async function getJson(url: string, opts?: Opts) {
  requireToken(opts)
  const res = await fetch(url, { headers: headers(opts) })
  if (!res.ok) throw new Error(`A2A ${res.status} ${url}: ${await readErr(res)}`)
  return res.json()
}

function agentIdFromUrl(url: unknown) {
  if (typeof url !== "string") return ""
  const m = url.match(/\/a2a\/agents\/([^/?#]+)/)
  return m?.[1] ?? ""
}

function summarizeAgents(data: unknown) {
  const root = data && typeof data === "object" ? (data as Record<string, unknown>) : {}
  const list = Array.isArray(root.agents) ? root.agents : Array.isArray(data) ? data : []
  return list.map((item) => {
    if (!item || typeof item !== "object") return { raw: item }
    const card = item as Record<string, unknown>
    const id = agentIdFromUrl(card.url) || String(card.id ?? card.name ?? "")
    const skills = Array.isArray(card.skills)
      ? card.skills.map((s) => {
          if (!s || typeof s !== "object") return s
          const skill = s as Record<string, unknown>
          return { id: skill.id, name: skill.name, description: skill.description, type: skill.type }
        })
      : []
    return {
      agent_id: id,
      name: card.name,
      description: card.description,
      url: card.url,
      skills,
    }
  })
}

function eventText(data: unknown): string {
  if (typeof data === "string") return data
  if (!data || typeof data !== "object") return ""
  const obj = data as Record<string, unknown>
  const nested = obj.data && typeof obj.data === "object" ? (obj.data as Record<string, unknown>) : obj

  if (typeof nested.content === "string") return nested.content
  if (typeof nested.message === "string" && nested.kind !== "error") return ""
  if (typeof nested.text === "string") return nested.text

  if (nested.kind === "stream_delta" && typeof nested.content === "string") return nested.content
  if (nested.kind === "error" && typeof nested.message === "string") return `\n[error] ${nested.message}\n`

  return ""
}

async function postTaskSse(url: string, body: unknown, opts?: Opts, signal?: AbortSignal) {
  requireToken(opts)
  const res = await fetch(url, {
    method: "POST",
    headers: headers(opts, {
      "Content-Type": "application/json",
      Accept: "text/event-stream, application/json",
    }),
    body: JSON.stringify(body),
    signal,
  })

  if (!res.ok) throw new Error(`A2A ${res.status} ${url}: ${await readErr(res)}`)

  const ctype = res.headers.get("content-type") ?? ""
  if (!ctype.includes("text/event-stream")) {
    const data = await res.json().catch(async () => ({ raw: await res.text() }))
    return { text: JSON.stringify(data, null, 2), events: [data] }
  }

  if (!res.body) throw new Error("A2A SSE response missing body")

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buf = ""
  let text = ""
  const events: unknown[] = []

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })

    while (true) {
      const idx = buf.indexOf("\n\n")
      if (idx < 0) break
      const chunk = buf.slice(0, idx)
      buf = buf.slice(idx + 2)

      const dataLines = chunk
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trimStart())
      if (!dataLines.length) continue
      const payload = dataLines.join("\n")
      if (payload === "[DONE]") continue

      try {
        const parsed = JSON.parse(payload) as unknown
        events.push(parsed)
        text += eventText(parsed)
      } catch {
        events.push(payload)
        text += payload
      }
    }
  }

  if (!text.trim() && events.length) text = JSON.stringify(events, null, 2)
  return { text, events }
}

const A2APlugin: Plugin = async (_ctx, opts?: Opts) => {
  const c = cfg(opts)

  return {
    tool: {
      a2a_list_agents: tool({
        description:
          "List BspBuddy A2A expert agents. Returns agent_id (use this for delegation), name, description, skills.",
        args: {},
        async execute() {
          const data = await getJson(`${c.base}/a2a/agents`, opts)
          const agents = summarizeAgents(data)
          return {
            title: "A2A agents",
            output: JSON.stringify({ agents }, null, 2),
            metadata: { baseUrl: c.base, count: agents.length },
          }
        },
      }),

      a2a_get_agent: tool({
        description: "Fetch one A2A Agent Card by agent_id.",
        args: {
          agent_id: tool.schema.string().describe("Agent id from a2a_list_agents (path id, not display name)"),
        },
        async execute(args) {
          const data = await getJson(`${c.base}/a2a/agents/${encodeURIComponent(args.agent_id)}`, opts)
          const summary = summarizeAgents({ agents: [data] })[0] ?? data
          return {
            title: `A2A agent ${args.agent_id}`,
            output: JSON.stringify(summary, null, 2),
            metadata: { agent_id: args.agent_id },
          }
        },
      }),

      a2a_delegate_task: tool({
        description:
          "Delegate a task to a BspBuddy A2A expert (SSE). Call a2a_list_agents first, then pass agent_id + message.",
        args: {
          agent_id: tool.schema.string().describe("Target agent id from a2a_list_agents"),
          message: tool.schema.string().describe("Task text for the expert"),
          session_id: tool.schema.string().optional().describe("Optional existing BspBuddy chat session id"),
        },
        async execute(args, ctx) {
          const body = {
            message: {
              role: "user",
              parts: [{ text: args.message }],
            },
            metadata: args.session_id ? { session_id: args.session_id } : {},
          }

          ctx.metadata({
            title: `A2A → ${args.agent_id}`,
            metadata: { agent_id: args.agent_id },
          })

          const url = `${c.base}/a2a/agents/${encodeURIComponent(args.agent_id)}/tasks`
          const { text, events } = await postTaskSse(url, body, opts, ctx.abort)

          return {
            title: `A2A task ${args.agent_id}`,
            output: text || "(empty A2A response)",
            metadata: { agent_id: args.agent_id, event_count: events.length },
          }
        },
      }),
    },
  }
}

export default {
  id: "a2a-kilo-bridge",
  server: A2APlugin,
}
