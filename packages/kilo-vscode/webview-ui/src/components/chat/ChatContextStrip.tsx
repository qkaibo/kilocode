import { For, Show } from "solid-js"
import { Icon } from "@kilocode/kilo-ui/icon"
import { useLanguage } from "../../context/language"
import { useExpertSelection } from "../../context/expert-selection"

/** Compact horizontal chip rail inside the composer (experts only). */
export function ChatContextStrip() {
  const language = useLanguage()
  const experts = useExpertSelection()

  return (
    <Show when={experts.experts().length > 0}>
      <div class="chat-context-strip" role="group" aria-label={language.t("prompt.context.label")}>
        <For each={experts.experts()}>
          {(item) => {
            const label = `${language.t("prompt.context.expert")}: ${item.name}`
            return (
              <span class="chat-context-chip chat-context-chip--expert" title={label}>
                <Icon name="brain" size="small" class="chat-context-chip__icon" />
                <span class="chat-context-chip__name">{item.name}</span>
                <button
                  type="button"
                  class="chat-context-chip__clear"
                  aria-label={language.t("a2a.experts.clear")}
                  onClick={() => experts.remove(item.agentId)}
                >
                  ×
                </button>
              </span>
            )
          }}
        </For>
      </div>
    </Show>
  )
}
