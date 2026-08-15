import { createContext, useContext, ParentComponent, createSignal, createEffect, onCleanup } from "solid-js"
import type { A2AExpertInfo } from "../types/messages/webview-messages"
import type { ExtensionMessage } from "../types/messages/extension-messages"
import { useVSCode } from "./vscode"
import { useSession } from "./session"
import { useLocalTabs } from "./local-tabs"
import { syncProjectPolicyNow } from "../lib/sync-project-policy"
import { chatScope, patchPersist, readPersist, rekeyMap } from "../lib/persist-webview-state"

type ExpertSelectionContextValue = {
  experts: () => A2AExpertInfo[]
  /** @deprecated use experts(); first selected for policy sync */
  expert: () => A2AExpertInfo | undefined
  toggle: (expert: A2AExpertInfo) => void
  remove: (agentId: string) => void
  clear: () => void
  has: (agentId: string) => boolean
}

const ExpertSelectionContext = createContext<ExpertSelectionContextValue>()

function validExperts(list: unknown): A2AExpertInfo[] {
  if (!Array.isArray(list)) return []
  return list.filter(
    (item): item is A2AExpertInfo =>
      !!item &&
      typeof item === "object" &&
      typeof (item as A2AExpertInfo).agentId === "string" &&
      typeof (item as A2AExpertInfo).name === "string",
  )
}

function loadMaps(api: ReturnType<typeof useVSCode>): Record<string, A2AExpertInfo[]> {
  const state = readPersist(api)
  const maps = { ...(state.a2aExpertsByScope ?? {}) }
  if (Object.keys(maps).length === 0 && state.a2aSelectedExperts?.length) {
    maps.new = validExperts(state.a2aSelectedExperts)
    patchPersist(api, { a2aExpertsByScope: maps, a2aSelectedExperts: undefined })
  }
  return maps
}

export const ExpertSelectionProvider: ParentComponent = (props) => {
  const vscode = useVSCode()
  const session = useSession()
  const tabs = useLocalTabs()
  const [maps, setMaps] = createSignal(loadMaps(vscode))
  const [experts, setExperts] = createSignal<A2AExpertInfo[]>([])

  const scope = () =>
    chatScope({
      sessionID: session.currentSessionID(),
      pendingID: tabs?.pending(),
      draftID: session.draftSessionID(),
    })

  const resync = (list: A2AExpertInfo[]) => {
    syncProjectPolicyNow(vscode.postMessage, {
      mode: session.selectedAgent(),
      expert: list[0],
      force: true,
    })
  }

  const write = (next: Record<string, A2AExpertInfo[]>, list: A2AExpertInfo[]) => {
    setMaps(next)
    setExperts(list)
    patchPersist(vscode, { a2aExpertsByScope: next, a2aSelectedExperts: undefined })
    resync(list)
  }

  const save = (list: A2AExpertInfo[]) => {
    const key = scope()
    const next = { ...maps() }
    if (list.length === 0) delete next[key]
    else next[key] = list
    write(next, list)
  }

  createEffect(() => {
    const list = validExperts(maps()[scope()])
    setExperts(list)
    resync(list)
  })

  const unsub = vscode.onMessage((message: ExtensionMessage) => {
    if (message.type !== "sessionCreated" || !message.draftID) return
    const to = message.session.id
    const from = message.draftID
    const next = rekeyMap(maps(), from, to)
    if (next === maps()) return
    write(next, validExperts(next[to] ?? next[scope()] ?? []))
  })
  onCleanup(unsub)

  const value: ExpertSelectionContextValue = {
    experts,
    expert: () => experts()[0],
    has: (agentId) => experts().some((item) => item.agentId === agentId),
    toggle: (next) => {
      const cur = experts()
      const exists = cur.some((item) => item.agentId === next.agentId)
      save(exists ? cur.filter((item) => item.agentId !== next.agentId) : [...cur, next])
    },
    remove: (agentId) => save(experts().filter((item) => item.agentId !== agentId)),
    clear: () => save([]),
  }

  return <ExpertSelectionContext.Provider value={value}>{props.children}</ExpertSelectionContext.Provider>
}

export function useExpertSelection() {
  const ctx = useContext(ExpertSelectionContext)
  if (!ctx) throw new Error("useExpertSelection must be used within ExpertSelectionProvider")
  return ctx
}
