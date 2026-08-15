import { Component, For, Show, createSignal, onMount, onCleanup } from "solid-js"
import { Button } from "@kilocode/kilo-ui/button"
import { useVSCode } from "../../context/vscode"
import { useLanguage } from "../../context/language"
import { useSession } from "../../context/session"
import { useExpertSelection } from "../../context/expert-selection"
import { syncProjectPolicyNow } from "../../lib/sync-project-policy"
import type { ExtensionMessage } from "../../types/messages/extension-messages"
import "../../styles/a2a-experts.css"

type Pack = { slug: string; name: string; kind: string; version: string; required?: boolean }
type Rule = { slug: string; title: string; severity: string; sourcePackSlug: string; sourceKind: string }

export const PolicyView: Component = () => {
  const vscode = useVSCode()
  const language = useLanguage()
  const session = useSession()
  const experts = useExpertSelection()
  const [status, setStatus] = createSignal<"loading" | "synced" | "stale" | "error">("loading")
  const [error, setError] = createSignal<string | undefined>()
  const [policyVersion, setPolicyVersion] = createSignal<string | undefined>()
  const [remoteVersion, setRemoteVersion] = createSignal<string | undefined>()
  const [projectKey, setProjectKey] = createSignal<string | undefined>()
  const [syncedAt, setSyncedAt] = createSignal("")
  const [rulesDir, setRulesDir] = createSignal(".kilo/rules/bspbuddy")
  const [packs, setPacks] = createSignal<Pack[]>([])
  const [rules, setRules] = createSignal<Rule[]>([])
  const [showRules, setShowRules] = createSignal(false)

  const load = (force = false) => {
    setStatus("loading")
    setError(undefined)
    syncProjectPolicyNow(vscode.postMessage, {
      mode: session.selectedAgent(),
      expert: experts.expert(),
      force,
    })
  }

  onMount(() => load(false))

  const unsub = vscode.onMessage((message: ExtensionMessage) => {
    if (message.type !== "projectPolicyLoaded") return
    setStatus(message.status)
    setError(message.error)
    setPolicyVersion(message.policyVersion)
    setRemoteVersion(message.remoteVersion)
    setProjectKey(message.projectKey)
    setSyncedAt(message.syncedAt)
    setRulesDir(message.rulesDir)
    setPacks(message.packs ?? [])
    setRules(message.rules ?? [])
  })
  onCleanup(unsub)

  return (
    <div class="a2a-experts-view">
      <div class="a2a-experts-toolbar">
        <div class="a2a-expert-card__title" style={{ flex: "1" }}>
          {language.t("policy.title")}
        </div>
        <Button variant="secondary" size="small" onClick={() => load(true)} disabled={status() === "loading"}>
          {language.t("policy.checkUpdate")}
        </Button>
      </div>

      <Show when={status() === "loading"}>
        <div class="a2a-experts-status">{language.t("common.loading")}</div>
      </Show>

      <Show when={status() !== "loading" && error()}>
        <div class="a2a-experts-status a2a-experts-status--error">{error()}</div>
      </Show>

      <Show when={status() === "synced" || status() === "stale"}>
        <div class="a2a-expert-card" style={{ cursor: "default" }}>
          <div class="a2a-expert-card__meta">
            {status() === "stale" ? language.t("policy.statusStale") : language.t("policy.statusSynced")}
            {syncedAt() ? ` · ${syncedAt()}` : ""}
          </div>
          <Show when={projectKey()}>
            <div class="a2a-expert-card__meta">
              {language.t("policy.projectKey")}: {projectKey()}
            </div>
          </Show>
          <Show when={policyVersion()}>
            <div class="a2a-expert-card__meta">
              {language.t("policy.version")}: {policyVersion()}
            </div>
          </Show>
          <Show when={status() === "stale" && remoteVersion()}>
            <div class="a2a-expert-card__meta">
              {language.t("policy.remoteVersion")}: {remoteVersion()}
            </div>
          </Show>
          <div class="a2a-expert-card__meta">
            {language.t("policy.rulesDir")}: {rulesDir()}
          </div>
          <div class="a2a-expert-card__meta">{language.t("policy.noUninstall")}</div>
        </div>
      </Show>

      <div class="a2a-experts-list" role="list">
        <For each={packs()}>
          {(pack) => (
            <div class="a2a-expert-card" role="listitem" style={{ cursor: "default" }}>
              <div class="a2a-expert-card__title">
                {pack.name} <span class="a2a-expert-skill">v{pack.version}</span>
                <Show when={pack.required || pack.kind === "org_baseline"}>
                  <span class="a2a-expert-skill">{language.t("policy.required")}</span>
                </Show>
              </div>
              <div class="a2a-expert-card__meta">
                {pack.kind} · {pack.slug}
              </div>
            </div>
          )}
        </For>
      </div>

      <Show when={packs().length === 0 && (status() === "synced" || status() === "stale") && !error()}>
        <div class="a2a-experts-status">{language.t("policy.empty")}</div>
      </Show>

      <Button variant="ghost" size="small" onClick={() => setShowRules(!showRules())}>
        {showRules() ? language.t("policy.hideRules") : language.t("policy.showRules")}
      </Button>

      <Show when={showRules()}>
        <div class="a2a-experts-list" role="list">
          <For each={rules()}>
            {(rule) => (
              <div class="a2a-expert-card" role="listitem" style={{ cursor: "default" }}>
                <div class="a2a-expert-card__title">{rule.title || rule.slug}</div>
                <div class="a2a-expert-card__meta">
                  {rule.slug} · {rule.severity} · {rule.sourcePackSlug} ({rule.sourceKind})
                </div>
              </div>
            )}
          </For>
        </div>
      </Show>
    </div>
  )
}
