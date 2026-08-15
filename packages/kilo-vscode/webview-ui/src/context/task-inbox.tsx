import { createSignal } from "solid-js"
import { useVSCode } from "./vscode"
import { MOCK_MULTICA_TASKS, issueToTask, type MulticaTask } from "../lib/multica-mock"
import type { ExtensionMessage } from "../types/messages/extension-messages"

type Status = "idle" | "loading" | "ready" | "error"

const [tasks, setTasks] = createSignal<MulticaTask[]>([])
const [status, setStatus] = createSignal<Status>("idle")
const [error, setError] = createSignal<string | undefined>()
const [configured, setConfigured] = createSignal(false)
const [demo, setDemo] = createSignal(false)
const [busyId, setBusyId] = createSignal<string | undefined>()
const [actionError, setActionError] = createSignal<string | undefined>()

let wired = false

function ensureWire(onMessage: (handler: (message: ExtensionMessage) => void) => () => void) {
  if (wired) return
  wired = true
  onMessage((message) => {
    if (message.type === "multicaIssuesLoaded") {
      setConfigured(message.configured !== false)
      setDemo(!!message.demo)
      setError(message.error)
      if (message.demo && (!message.issues || message.issues.length === 0)) {
        setTasks(MOCK_MULTICA_TASKS.map((item) => ({ ...item })))
        setStatus("ready")
        return
      }
      setTasks((message.issues ?? []).map(issueToTask))
      setStatus(message.error && (message.issues?.length ?? 0) === 0 ? "error" : "ready")
      return
    }
    if (message.type === "multicaIssueUpdated") {
      setBusyId(undefined)
      if (message.error) {
        setActionError(message.error)
        return
      }
      setActionError(undefined)
      if (message.issue) {
        const next = issueToTask(message.issue)
        setTasks((list) => list.map((item) => (item.id === next.id ? { ...next, read: item.read } : item)))
      }
      return
    }
    if (message.type === "multicaCommentPosted") {
      setBusyId(undefined)
      if (!message.success) {
        setActionError(message.error || "Comment failed")
        return
      }
      setActionError(undefined)
    }
  })
}

export function useTaskInbox() {
  const vscode = useVSCode()
  ensureWire(vscode.onMessage)

  const load = () => {
    setStatus("loading")
    setError(undefined)
    setActionError(undefined)
    vscode.postMessage({ type: "requestMulticaIssues" })
  }

  return {
    tasks,
    status,
    error,
    configured,
    demo,
    busyId,
    actionError,
    unread: () =>
      tasks().filter((item) => !item.read && item.status !== "done" && item.status !== "cancelled").length,
    load,
    markRead: (id: string) => {
      setTasks((list) => list.map((item) => (item.id === id ? { ...item, read: true } : item)))
    },
    markDone: (issueId: string) => {
      setActionError(undefined)
      setBusyId(issueId)
      vscode.postMessage({ type: "updateMulticaIssueStatus", issueId, status: "done" })
    },
    setStatus: (issueId: string, status: string) => {
      setActionError(undefined)
      setBusyId(issueId)
      if (demo()) {
        setTasks((list) =>
          list.map((item) => (item.issueId === issueId || item.id === issueId ? { ...item, status } : item)),
        )
        setBusyId(undefined)
        return
      }
      vscode.postMessage({ type: "updateMulticaIssueStatus", issueId, status })
    },
    comment: (issueId: string, content: string) => {
      setActionError(undefined)
      setBusyId(issueId)
      vscode.postMessage({ type: "postMulticaComment", issueId, content, commentType: "comment" })
    },
  }
}
