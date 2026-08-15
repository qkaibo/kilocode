import { Component, Show } from "solid-js"
import { useLanguage } from "../../context/language"
import { useExpertSelection } from "../../context/expert-selection"
import { useTaskInbox } from "../../context/task-inbox"

type Tab = "chat" | "experts" | "skillhub" | "policy" | "tasks"

type Props = {
  tab: Tab
  onTab: (tab: Tab) => void
}

export const SidebarMainTabs: Component<Props> = (props) => {
  const language = useLanguage()
  const experts = useExpertSelection()
  const inbox = useTaskInbox()

  return (
    <div class="sidebar-main-tabs" role="tablist" aria-label={language.t("a2a.tabs.label")}>
      <button
        type="button"
        class="sidebar-main-tab"
        classList={{ "sidebar-main-tab--active": props.tab === "chat" }}
        role="tab"
        aria-selected={props.tab === "chat"}
        onClick={() => props.onTab("chat")}
      >
        {language.t("a2a.tabs.chat")}
      </button>
      <button
        type="button"
        class="sidebar-main-tab"
        classList={{ "sidebar-main-tab--active": props.tab === "experts" }}
        role="tab"
        aria-selected={props.tab === "experts"}
        onClick={() => props.onTab("experts")}
      >
        {language.t("a2a.tabs.experts")}
        <Show when={experts.experts().length > 0}>
          <span class="sidebar-main-tab__dot" aria-hidden="true" />
        </Show>
      </button>
      <button
        type="button"
        class="sidebar-main-tab"
        classList={{ "sidebar-main-tab--active": props.tab === "skillhub" }}
        role="tab"
        aria-selected={props.tab === "skillhub"}
        onClick={() => props.onTab("skillhub")}
      >
        {language.t("a2a.tabs.skillhub")}
      </button>
      <button
        type="button"
        class="sidebar-main-tab"
        classList={{ "sidebar-main-tab--active": props.tab === "policy" }}
        role="tab"
        aria-selected={props.tab === "policy"}
        onClick={() => props.onTab("policy")}
      >
        {language.t("a2a.tabs.policy")}
      </button>
      <button
        type="button"
        class="sidebar-main-tab"
        classList={{ "sidebar-main-tab--active": props.tab === "tasks" }}
        role="tab"
        aria-selected={props.tab === "tasks"}
        onClick={() => props.onTab("tasks")}
      >
        {language.t("a2a.tabs.tasks")}
        <Show when={inbox.unread() > 0}>
          <span class="sidebar-main-tab__dot" aria-hidden="true" />
        </Show>
      </button>
    </div>
  )
}
