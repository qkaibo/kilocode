import type { A2AExpertInfo } from "../types/messages/webview-messages"

export type WebviewPersist = {
  sidebarSessionTabIDs?: string[]
  sidebarActiveSessionTabID?: string
  /** @deprecated migrated into a2aExpertsByScope */
  a2aSelectedExperts?: A2AExpertInfo[]
  /** Expert picks keyed by chat scope (session / pending / draft id). */
  a2aExpertsByScope?: Record<string, A2AExpertInfo[]>
}

type Api = {
  getState: <T>() => T | undefined
  setState: <T>(state: T) => void
}

export function readPersist(api: Api): WebviewPersist {
  return api.getState<WebviewPersist>() ?? {}
}

export function patchPersist(api: Api, patch: Partial<WebviewPersist>) {
  api.setState({ ...readPersist(api), ...patch })
}

export function rekeyMap<T>(map: Record<string, T>, from: string, to: string): Record<string, T> {
  if (!from || !to || from === to || !(from in map)) return map
  const next = { ...map, [to]: map[from] }
  delete next[from]
  return next
}

export function chatScope(input: {
  sessionID?: string
  pendingID?: string
  draftID?: string
}): string {
  return input.sessionID ?? input.pendingID ?? input.draftID ?? "new"
}
