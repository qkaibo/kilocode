import { Component, For, Show, createSignal, createMemo, onMount, onCleanup } from "solid-js"
import { Button } from "@kilocode/kilo-ui/button"
import { useVSCode } from "../../context/vscode"
import { useLanguage } from "../../context/language"
import type { SkillHubInfo } from "../../types/messages/webview-messages"
import type { ExtensionMessage } from "../../types/messages/extension-messages"
import "../../styles/a2a-experts.css"

type Pane = "store" | "installed"

export const SkillHubView: Component = () => {
  const vscode = useVSCode()
  const language = useLanguage()
  const [skills, setSkills] = createSignal<SkillHubInfo[]>([])
  const [error, setError] = createSignal<string | undefined>()
  const [loading, setLoading] = createSignal(true)
  const [query, setQuery] = createSignal("")
  const [busySlug, setBusySlug] = createSignal<string | undefined>()
  const [actionError, setActionError] = createSignal<string | undefined>()
  const [pane, setPane] = createSignal<Pane>("store")
  const [paneReady, setPaneReady] = createSignal(false)

  const load = () => {
    setLoading(true)
    setError(undefined)
    vscode.postMessage({ type: "requestSkillHub" })
  }

  onMount(() => {
    load()
  })

  const unsub = vscode.onMessage((message: ExtensionMessage) => {
    if (message.type === "skillHubLoaded") {
      const list = message.skills ?? []
      setSkills(list)
      setError(message.error)
      setLoading(false)
      if (!paneReady()) {
        const hasLocal = list.some((skill) => (skill.installStatus ?? "missing") !== "missing")
        setPane(hasLocal ? "installed" : "store")
        setPaneReady(true)
      }
      return
    }
    if (message.type !== "skillHubInstallResult") return
    setBusySlug(undefined)
    if (message.error === "cancelled") return
    if (!message.success) {
      setActionError(message.error || language.t("skillhub.installFailed"))
      return
    }
    setActionError(undefined)
    if (message.installStatus !== "missing") setPane("installed")
  })
  onCleanup(unsub)

  const installed = createMemo(() =>
    skills().filter((skill) => (skill.installStatus ?? "missing") !== "missing"),
  )
  const storeList = createMemo(() => skills().filter((skill) => skill.origin !== "local"))

  const filtered = createMemo(() => {
    const q = query().trim().toLowerCase()
    const source = pane() === "installed" ? installed() : storeList()
    if (!q) return source
    return source.filter((skill) => {
      const hay = `${skill.name} ${skill.description} ${skill.slug} ${skill.categoryName ?? ""}`.toLowerCase()
      return hay.includes(q)
    })
  })

  const statusLabel = (skill: SkillHubInfo) => {
    const status = skill.installStatus ?? "missing"
    if (status === "installed") return language.t("skillhub.statusInstalled")
    if (status === "update") return language.t("skillhub.statusUpdate")
    return language.t("skillhub.statusMissing")
  }

  const install = (slug: string) => {
    setActionError(undefined)
    setBusySlug(slug)
    vscode.postMessage({ type: "installSkillHub", slug })
  }

  const uninstall = (slug: string) => {
    setActionError(undefined)
    setBusySlug(slug)
    vscode.postMessage({ type: "uninstallSkillHub", slug })
  }

  return (
    <div class="a2a-experts-view">
      <div class="a2a-experts-panes" role="tablist" aria-label={language.t("skillhub.panes")}>
        <button
          type="button"
          role="tab"
          class="a2a-experts-panes__tab"
          classList={{ "a2a-experts-panes__tab--on": pane() === "store" }}
          aria-selected={pane() === "store"}
          onClick={() => setPane("store")}
        >
          {language.t("skillhub.tabStore")}
        </button>
        <button
          type="button"
          role="tab"
          class="a2a-experts-panes__tab"
          classList={{ "a2a-experts-panes__tab--on": pane() === "installed" }}
          aria-selected={pane() === "installed"}
          onClick={() => setPane("installed")}
        >
          {language.t("skillhub.tabInstalled")}
          <Show when={installed().length > 0}>
            <span class="a2a-experts-panes__count">{installed().length}</span>
          </Show>
        </button>
      </div>

      <div class="a2a-experts-toolbar">
        <input
          class="a2a-experts-search"
          type="search"
          value={query()}
          placeholder={
            pane() === "installed" ? language.t("skillhub.searchInstalled") : language.t("skillhub.search")
          }
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
        <Button variant="secondary" size="small" onClick={load} disabled={loading()}>
          {language.t("skillhub.refresh")}
        </Button>
      </div>

      <Show when={loading()}>
        <div class="a2a-experts-status">{language.t("common.loading")}</div>
      </Show>

      <Show when={!loading() && error() && pane() === "store"}>
        <div class="a2a-experts-status a2a-experts-status--error">{error()}</div>
      </Show>

      <Show when={!loading() && error() && pane() === "installed" && installed().length > 0}>
        <div class="a2a-experts-status a2a-experts-status--warn">{error()}</div>
      </Show>

      <Show when={actionError()}>
        <div class="a2a-experts-status a2a-experts-status--error">{actionError()}</div>
      </Show>

      <Show when={!loading() && pane() === "installed" && installed().length === 0}>
        <div class="a2a-experts-status">
          {language.t("skillhub.emptyInstalled")}{" "}
          <button type="button" class="a2a-experts-selected__link" onClick={() => setPane("store")}>
            {language.t("skillhub.goStore")}
          </button>
        </div>
      </Show>

      <Show when={!loading() && pane() === "store" && !error() && filtered().length === 0}>
        <div class="a2a-experts-status">{language.t("skillhub.empty")}</div>
      </Show>

      <Show when={!loading() && pane() === "installed" && installed().length > 0 && filtered().length === 0}>
        <div class="a2a-experts-status">{language.t("skillhub.empty")}</div>
      </Show>

      <div class="a2a-experts-list" role="list">
        <For each={filtered()}>
          {(skill) => {
            const status = () => skill.installStatus ?? "missing"
            const installing = () => busySlug() === skill.slug
            const onInstalled = () => pane() === "installed"
            return (
              <div class="a2a-expert-card a2a-expert-card--skill a2a-expert-card--static" role="listitem">
                <div class="a2a-expert-card__head">
                  <div class="a2a-expert-card__title">
                    <span class="a2a-expert-card__name">{skill.name || skill.slug}</span>
                    <Show when={skill.version}>
                      <span class="a2a-expert-skill">v{skill.version}</span>
                    </Show>
                    <span
                      class="a2a-expert-skill"
                      classList={{
                        "a2a-expert-skill--ok": status() === "installed",
                        "a2a-expert-skill--warn": status() === "update",
                      }}
                    >
                      {statusLabel(skill)}
                    </span>
                  </div>
                  <div class="a2a-expert-card__ops">
                    <Show when={!onInstalled() && status() === "missing"}>
                      <button
                        type="button"
                        class="a2a-expert-card__link"
                        disabled={installing()}
                        onClick={() => install(skill.slug)}
                      >
                        {installing() ? language.t("skillhub.installing") : language.t("skillhub.install")}
                      </button>
                    </Show>
                    <Show when={!onInstalled() && status() === "update"}>
                      <button
                        type="button"
                        class="a2a-expert-card__link a2a-expert-card__link--accent"
                        disabled={installing()}
                        onClick={() => install(skill.slug)}
                      >
                        {installing() ? language.t("skillhub.installing") : language.t("skillhub.update")}
                      </button>
                    </Show>
                    <Show when={!onInstalled() && status() === "installed"}>
                      <button type="button" class="a2a-expert-card__link" onClick={() => setPane("installed")}>
                        {language.t("skillhub.openInstalled")}
                      </button>
                    </Show>
                    <Show when={onInstalled()}>
                      <Show when={status() === "update"}>
                        <button
                          type="button"
                          class="a2a-expert-card__link a2a-expert-card__link--accent"
                          disabled={installing()}
                          onClick={() => install(skill.slug)}
                        >
                          {installing() ? language.t("skillhub.installing") : language.t("skillhub.update")}
                        </button>
                      </Show>
                      <button
                        type="button"
                        class="a2a-expert-card__link a2a-expert-card__link--muted"
                        disabled={installing()}
                        onClick={() => uninstall(skill.slug)}
                      >
                        {language.t("skillhub.uninstall")}
                      </button>
                    </Show>
                  </div>
                </div>
                <Show when={skill.description}>
                  <div class="a2a-expert-card__desc">{skill.description}</div>
                </Show>
                <div class="a2a-expert-card__meta">
                  {[
                    skill.accessLevel,
                    skill.categoryName,
                    skill.localVersion && status() !== "missing"
                      ? language.t("skillhub.localVersion", { version: skill.localVersion })
                      : undefined,
                    skill.slug,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </div>
            )
          }}
        </For>
      </div>
    </div>
  )
}
