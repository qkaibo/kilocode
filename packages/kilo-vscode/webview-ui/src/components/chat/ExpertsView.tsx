import { Component, For, Show, createSignal, onMount, onCleanup } from "solid-js"
import { Button } from "@kilocode/kilo-ui/button"
import { useVSCode } from "../../context/vscode"
import { useLanguage } from "../../context/language"
import { useExpertSelection } from "../../context/expert-selection"
import type { A2AExpertInfo } from "../../types/messages/webview-messages"
import type { ExtensionMessage } from "../../types/messages/extension-messages"
import "../../styles/a2a-experts.css"

export const ExpertsView: Component = () => {
  const vscode = useVSCode()
  const language = useLanguage()
  const selection = useExpertSelection()
  const [experts, setExperts] = createSignal<A2AExpertInfo[]>([])
  const [error, setError] = createSignal<string | undefined>()
  const [loading, setLoading] = createSignal(true)
  const [query, setQuery] = createSignal("")

  const load = () => {
    setLoading(true)
    setError(undefined)
    vscode.postMessage({ type: "requestA2AExperts" })
  }

  onMount(() => {
    load()
  })

  const unsub = vscode.onMessage((message: ExtensionMessage) => {
    if (message.type !== "a2aExpertsLoaded") return
    setExperts(message.experts ?? [])
    setError(message.error)
    setLoading(false)
  })
  onCleanup(unsub)

  const filtered = () => {
    const q = query().trim().toLowerCase()
    if (!q) return experts()
    return experts().filter((expert) => {
      const hay = `${expert.name} ${expert.description} ${expert.agentId}`.toLowerCase()
      return hay.includes(q)
    })
  }

  const picked = () => selection.experts()
  const names = () => picked().map((item) => item.name || item.agentId).join(" · ")

  return (
    <div class="a2a-experts-view">
      <Show when={picked().length > 0}>
        <div class="a2a-experts-selected">
          <span class="a2a-experts-selected__label">{language.t("a2a.experts.selected")}</span>
          <span class="a2a-experts-selected__name" title={names()}>
            {names()}
          </span>
          <Button variant="ghost" size="small" onClick={() => selection.clear()}>
            {language.t("a2a.experts.clear")}
          </Button>
        </div>
      </Show>
      <div class="a2a-experts-toolbar">
        <input
          class="a2a-experts-search"
          type="search"
          value={query()}
          placeholder={language.t("a2a.experts.search")}
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
        <Button variant="secondary" size="small" onClick={load} disabled={loading()}>
          {language.t("a2a.experts.refresh")}
        </Button>
      </div>

      <Show when={loading()}>
        <div class="a2a-experts-status">{language.t("common.loading")}</div>
      </Show>

      <Show when={!loading() && error()}>
        <div class="a2a-experts-status a2a-experts-status--error">{error()}</div>
      </Show>

      <Show when={!loading() && !error() && filtered().length === 0}>
        <div class="a2a-experts-status">{language.t("a2a.experts.empty")}</div>
      </Show>

      <div class="a2a-experts-list" role="list">
        <For each={filtered()}>
          {(expert) => {
            const active = () => selection.has(expert.agentId)
            return (
              <button
                type="button"
                class="a2a-expert-card"
                classList={{ "a2a-expert-card--active": active() }}
                role="listitem"
                aria-pressed={active()}
                onClick={() => selection.toggle(expert)}
              >
                <div class="a2a-expert-card__title">{expert.name || expert.agentId}</div>
                <Show when={expert.description}>
                  <div class="a2a-expert-card__desc">{expert.description}</div>
                </Show>
                <div class="a2a-expert-card__meta">{expert.agentId}</div>
                <Show when={(expert.skills?.length ?? 0) > 0}>
                  <div class="a2a-expert-card__skills">
                    <For each={expert.skills?.slice(0, 4) ?? []}>
                      {(skill) => <span class="a2a-expert-skill">{skill.name || skill.id}</span>}
                    </For>
                  </div>
                </Show>
              </button>
            )
          }}
        </For>
      </div>
    </div>
  )
}
