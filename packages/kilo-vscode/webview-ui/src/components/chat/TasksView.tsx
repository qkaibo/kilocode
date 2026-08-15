import { Component, For, Show, createSignal, createMemo, onMount } from "solid-js"
import { Button } from "@kilocode/kilo-ui/button"
import { useLanguage } from "../../context/language"
import { useTaskInbox } from "../../context/task-inbox"
import { useVSCode } from "../../context/vscode"
import {
  BOARD_COLUMNS,
  boardColumnsFor,
  canMarkDone,
  formatTaskPrompt,
  type MulticaTask,
} from "../../lib/multica-mock"
import { setPromptPrefill } from "../../lib/prompt-prefill"
import "../../styles/a2a-experts.css"

type Props = {
  onOpen: () => void
  /** Editor-area board panel (full width). */
  panel?: boolean
}

type Mode = "board" | "list"

function relativeTime(iso: string, language: { t: (key: string, vars?: Record<string, string>) => string }) {
  const ms = Date.now() - new Date(iso).getTime()
  const hour = 3600_000
  const day = 24 * hour
  if (Number.isNaN(ms) || ms < hour) return language.t("tasks.time.justNow")
  if (ms < day) return language.t("tasks.time.hours", { count: String(Math.max(1, Math.floor(ms / hour))) })
  return language.t("tasks.time.days", { count: String(Math.max(1, Math.floor(ms / day))) })
}

function statusLabel(language: { t: (key: string) => string }, status: string) {
  const key = `tasks.status.${status}`
  const label = language.t(key)
  return label === key ? status : label
}

export const TasksView: Component<Props> = (props) => {
  const language = useLanguage()
  const inbox = useTaskInbox()
  const vscode = useVSCode()
  const [query, setQuery] = createSignal("")
  // Sidebar is list-only; board lives in the editor panel.
  const [mode, setMode] = createSignal<Mode>(props.panel ? "board" : "list")
  const [commentFor, setCommentFor] = createSignal<string | undefined>()
  const [commentText, setCommentText] = createSignal("")

  onMount(() => {
    if (inbox.status() === "idle") inbox.load()
  })

  const filtered = createMemo(() => {
    const q = query().trim().toLowerCase()
    const list = inbox.tasks()
    if (!q) return list
    return list.filter((task) => {
      const hay = `${task.title} ${task.body} ${task.issueIdentifier} ${task.status} ${task.priority}`.toLowerCase()
      return hay.includes(q)
    })
  })

  const columns = createMemo(() => boardColumnsFor(filtered()))
  const view = () => (props.panel ? mode() : "list")

  const open = (task: MulticaTask) => {
    inbox.markRead(task.id)
    const text = formatTaskPrompt(task)
    if (props.panel) {
      vscode.postMessage({ type: "openTaskInChat", text })
      return
    }
    setPromptPrefill(text)
    props.onOpen()
    requestAnimationFrame(() => {
      window.dispatchEvent(new CustomEvent("prefillPrompt", { detail: { text } }))
      window.dispatchEvent(new CustomEvent("focusPrompt", { detail: { restore: true } }))
    })
  }

  const submitComment = (issueId: string) => {
    const content = commentText().trim()
    if (!content) return
    inbox.comment(issueId, content)
    setCommentText("")
    setCommentFor(undefined)
  }

  const moveOptions = (current: string) => BOARD_COLUMNS.filter((col) => col !== current)

  return (
    <div class="a2a-experts-view" classList={{ "a2a-experts-view--panel": !!props.panel }}>
      <Show when={inbox.demo()}>
        <div class="a2a-experts-status a2a-experts-status--warn">{language.t("tasks.mockBanner")}</div>
      </Show>
      <Show when={!inbox.demo() && inbox.configured()}>
        <div class="a2a-experts-status">{language.t("tasks.liveBanner")}</div>
      </Show>

      <Show when={props.panel}>
        <div class="a2a-experts-panes" role="tablist" aria-label={language.t("tasks.viewMode")}>
          <button
            type="button"
            role="tab"
            class="a2a-experts-panes__tab"
            classList={{ "a2a-experts-panes__tab--on": mode() === "board" }}
            aria-selected={mode() === "board"}
            onClick={() => setMode("board")}
          >
            {language.t("tasks.mode.board")}
          </button>
          <button
            type="button"
            role="tab"
            class="a2a-experts-panes__tab"
            classList={{ "a2a-experts-panes__tab--on": mode() === "list" }}
            aria-selected={mode() === "list"}
            onClick={() => setMode("list")}
          >
            {language.t("tasks.mode.list")}
          </button>
        </div>
      </Show>

      <div class="a2a-experts-toolbar">
        <input
          class="a2a-experts-search"
          type="search"
          value={query()}
          placeholder={language.t("tasks.search")}
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
        <Button variant="secondary" size="small" onClick={() => inbox.load()} disabled={inbox.status() === "loading"}>
          {language.t("tasks.refresh")}
        </Button>
        <Show when={!props.panel}>
          <Button variant="secondary" size="small" onClick={() => vscode.postMessage({ type: "openTasksBoard" })}>
            {language.t("tasks.openInEditor")}
          </Button>
        </Show>
      </div>

      <Show when={inbox.status() === "loading"}>
        <div class="a2a-experts-status">{language.t("common.loading")}</div>
      </Show>

      <Show when={inbox.status() === "error" && inbox.error()}>
        <div class="a2a-experts-status a2a-experts-status--error">{inbox.error()}</div>
      </Show>

      <Show when={inbox.actionError()}>
        <div class="a2a-experts-status a2a-experts-status--error">{inbox.actionError()}</div>
      </Show>

      <Show when={view() === "list" && inbox.status() === "ready" && !inbox.error() && filtered().length === 0 && !query()}>
        <div class="a2a-experts-status">{language.t("tasks.emptyAssigned")}</div>
      </Show>

      <Show when={view() === "list" && inbox.status() === "ready" && filtered().length === 0 && !!query()}>
        <div class="a2a-experts-status">{language.t("tasks.empty")}</div>
      </Show>

      <Show when={view() === "board" && (inbox.status() === "ready" || inbox.status() === "idle")}>
        <div class="task-board" role="region" aria-label={language.t("tasks.mode.board")}>
          <For each={columns()}>
            {(col) => {
              const cards = () => filtered().filter((task) => (task.status || "todo") === col)
              return (
                <div class="task-board__col">
                  <div class="task-board__head">
                    <span>{statusLabel(language, col)}</span>
                    <span class="task-board__count">{cards().length}</span>
                  </div>
                  <div class="task-board__cards">
                    <For each={cards()}>
                      {(task) => {
                        const busy = () => inbox.busyId() === task.issueId
                        return (
                          <div class="task-board__card" classList={{ "task-board__card--busy": busy() }}>
                            <button type="button" class="task-board__card-main" onClick={() => open(task)}>
                              <div class="task-board__id">{task.issueIdentifier}</div>
                              <div class="task-board__title">{task.title}</div>
                              <div class="task-board__meta">
                                {[task.priority, relativeTime(task.updatedAt || task.createdAt, language)]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </div>
                            </button>
                            <label class="task-board__move">
                              <span class="sr-only">{language.t("tasks.moveTo")}</span>
                              <select
                                disabled={busy()}
                                value={task.status}
                                onChange={(e) => {
                                  const next = e.currentTarget.value
                                  if (!next || next === task.status) return
                                  inbox.setStatus(task.issueId, next)
                                }}
                              >
                                <option value={task.status}>{statusLabel(language, task.status)}</option>
                                <For each={moveOptions(task.status)}>
                                  {(opt) => <option value={opt}>{statusLabel(language, opt)}</option>}
                                </For>
                              </select>
                            </label>
                          </div>
                        )
                      }}
                    </For>
                    <Show when={cards().length === 0}>
                      <div class="task-board__empty">{language.t("tasks.columnEmpty")}</div>
                    </Show>
                  </div>
                </div>
              )
            }}
          </For>
        </div>
      </Show>

      <Show when={view() === "list"}>
        <div class="a2a-experts-list" role="list">
          <For each={filtered()}>
            {(task) => {
              const busy = () => inbox.busyId() === task.issueId
              const doneDisabled = () => !canMarkDone(task.status) || busy()
              return (
                <div
                  class="a2a-expert-card a2a-expert-card--task"
                  classList={{ "a2a-expert-card--unread": !task.read }}
                  role="listitem"
                >
                  <button type="button" class="a2a-expert-card__open" onClick={() => open(task)}>
                    <div class="a2a-expert-card__head">
                      <div class="a2a-expert-card__title">
                        <Show when={!task.read}>
                          <span class="a2a-expert-skill a2a-expert-skill--warn">{language.t("tasks.unread")}</span>
                        </Show>
                        <span class="a2a-expert-card__name">{task.title}</span>
                      </div>
                    </div>
                    <Show when={task.body}>
                      <div class="a2a-expert-card__desc">{task.body}</div>
                    </Show>
                    <div class="a2a-expert-card__meta">
                      {[
                        task.issueIdentifier,
                        statusLabel(language, task.status),
                        task.priority,
                        relativeTime(task.updatedAt || task.createdAt, language),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </button>
                  <div class="a2a-expert-card__ops">
                    <Show when={!task.demo}>
                      <button
                        type="button"
                        class="a2a-expert-card__link a2a-expert-card__link--accent"
                        disabled={doneDisabled()}
                        onClick={() => inbox.markDone(task.issueId)}
                      >
                        {busy() ? language.t("tasks.working") : language.t("tasks.markDone")}
                      </button>
                      <button
                        type="button"
                        class="a2a-expert-card__link"
                        disabled={busy()}
                        onClick={() => setCommentFor(commentFor() === task.issueId ? undefined : task.issueId)}
                      >
                        {language.t("tasks.comment")}
                      </button>
                    </Show>
                    <label class="task-board__move task-board__move--inline">
                      <select
                        disabled={busy()}
                        value={task.status}
                        onChange={(e) => {
                          const next = e.currentTarget.value
                          if (!next || next === task.status) return
                          inbox.setStatus(task.issueId, next)
                        }}
                      >
                        <option value={task.status}>{statusLabel(language, task.status)}</option>
                        <For each={moveOptions(task.status)}>
                          {(opt) => <option value={opt}>{statusLabel(language, opt)}</option>}
                        </For>
                      </select>
                    </label>
                  </div>
                  <Show when={commentFor() === task.issueId}>
                    <div class="a2a-experts-toolbar" style={{ "margin-top": "6px" }}>
                      <input
                        class="a2a-experts-search"
                        type="text"
                        value={commentText()}
                        placeholder={language.t("tasks.commentPlaceholder")}
                        onInput={(e) => setCommentText(e.currentTarget.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") submitComment(task.issueId)
                        }}
                      />
                      <Button
                        variant="secondary"
                        size="small"
                        disabled={!commentText().trim() || busy()}
                        onClick={() => submitComment(task.issueId)}
                      >
                        {language.t("tasks.commentSend")}
                      </Button>
                    </div>
                  </Show>
                </div>
              )
            }}
          </For>
        </div>
      </Show>
    </div>
  )
}
