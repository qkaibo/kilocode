export type MulticaTask = {
  id: string
  /** issue id (same as id for live issues) */
  issueId: string
  issueIdentifier: string
  title: string
  body: string
  status: string
  priority: string
  createdAt: string
  updatedAt: string
  /** local UX only — opened in this session */
  read: boolean
  /** demo / assignment style label for mock rows */
  type?: "assignment" | "mention" | "comment" | "agent_failure" | "status" | "issue"
  demo?: boolean
}

/** Structured demo inbox — ≥3 items. Shown only when Multica is not configured. */
export const MOCK_MULTICA_TASKS: MulticaTask[] = [
  {
    id: "inbox-mock-1",
    issueId: "iss-mock-uart",
    issueIdentifier: "HW-128",
    title: "Fix UART DMA overflow on BSP bring-up",
    body: "Assignee changed to you. Board rev C hangs after 2 minutes under heavy DMA. Please reproduce with the lab fixture and propose a patch.",
    status: "todo",
    priority: "high",
    read: false,
    type: "assignment",
    demo: true,
    createdAt: "2026-08-15T02:10:00.000Z",
    updatedAt: "2026-08-15T02:10:00.000Z",
  },
  {
    id: "inbox-mock-2",
    issueId: "iss-mock-proto",
    issueIdentifier: "FW-77",
    title: "@you in protocol review notes",
    body: "Can you confirm whether the CRC framing change is still compatible with the field units we shipped last quarter?",
    status: "in_progress",
    priority: "medium",
    read: false,
    type: "mention",
    demo: true,
    createdAt: "2026-08-14T18:40:00.000Z",
    updatedAt: "2026-08-14T18:40:00.000Z",
  },
  {
    id: "inbox-mock-3",
    issueId: "iss-mock-flash",
    issueIdentifier: "PLAT-41",
    title: "New comment on flash layout migration",
    body: "QA attached logs from the overnight soak. Looks like erase latency spikes on sector 12.",
    status: "in_review",
    priority: "medium",
    read: true,
    type: "comment",
    demo: true,
    createdAt: "2026-08-14T09:05:00.000Z",
    updatedAt: "2026-08-14T09:05:00.000Z",
  },
  {
    id: "inbox-mock-4",
    issueId: "iss-mock-agent",
    issueIdentifier: "TOOL-9",
    title: "Agent run failed: codegen for register map",
    body: "Autopilot stopped after three consecutive failures while regenerating the MMIO header. Needs a human retry.",
    status: "blocked",
    priority: "urgent",
    read: false,
    type: "agent_failure",
    demo: true,
    createdAt: "2026-08-13T22:15:00.000Z",
    updatedAt: "2026-08-13T22:15:00.000Z",
  },
  {
    id: "inbox-mock-5",
    issueId: "iss-mock-power",
    issueIdentifier: "SYS-3",
    title: "Power sequencing checklist",
    body: "Moved to done after schematic sanity-check.",
    status: "done",
    priority: "low",
    read: true,
    type: "status",
    demo: true,
    createdAt: "2026-08-12T11:30:00.000Z",
    updatedAt: "2026-08-12T11:30:00.000Z",
  },
  {
    id: "inbox-mock-6",
    issueId: "iss-mock-backlog",
    issueIdentifier: "HW-200",
    title: "Backlog: sensor calibration script",
    body: "Parked until next bring-up week.",
    status: "backlog",
    priority: "none",
    read: true,
    type: "assignment",
    demo: true,
    createdAt: "2026-08-11T08:00:00.000Z",
    updatedAt: "2026-08-11T08:00:00.000Z",
  },
  {
    id: "inbox-mock-7",
    issueId: "iss-mock-cancel",
    issueIdentifier: "OPS-12",
    title: "Cancelled: duplicate bring-up checklist",
    body: "Superseded by SYS-3; kept for audit trail.",
    status: "cancelled",
    priority: "low",
    read: true,
    type: "status",
    demo: true,
    createdAt: "2026-08-10T16:00:00.000Z",
    updatedAt: "2026-08-10T16:00:00.000Z",
  },
]

export function issueToTask(issue: {
  id: string
  identifier: string
  title: string
  description: string
  status: string
  priority: string
  createdAt: string
  updatedAt: string
}): MulticaTask {
  return {
    id: issue.id,
    issueId: issue.id,
    issueIdentifier: issue.identifier,
    title: issue.title,
    body: issue.description,
    status: issue.status,
    priority: issue.priority,
    createdAt: issue.createdAt,
    updatedAt: issue.updatedAt,
    read: false,
    type: "issue",
    demo: false,
  }
}

export function formatTaskPrompt(task: MulticaTask): string {
  return [
    "请根据以下 Multica 任务协助我：",
    "",
    `- 标识: ${task.issueIdentifier || task.issueId || task.id}`,
    `- 标题: ${task.title}`,
    `- 状态: ${task.status}`,
    task.priority ? `- 优先级: ${task.priority}` : undefined,
    "",
    task.body.trim() || "（无描述）",
    "",
    "请先确认理解与下一步，再改代码。",
  ]
    .filter((line) => line !== undefined)
    .join("\n")
}

export function canMarkDone(status: string) {
  return status !== "done" && status !== "cancelled"
}

/** Always-visible board columns — Multica `ALL_STATUSES` order (7 columns). */
export const BOARD_COLUMNS = [
  "backlog",
  "todo",
  "in_progress",
  "in_review",
  "done",
  "blocked",
  "cancelled",
] as const

export type BoardColumn = (typeof BOARD_COLUMNS)[number]

/** Personal board always shows all Multica status columns (empty columns included). */
export function boardColumnsFor(_tasks?: MulticaTask[]): string[] {
  return [...BOARD_COLUMNS]
}

