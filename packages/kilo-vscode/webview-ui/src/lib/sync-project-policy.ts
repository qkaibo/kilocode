import type { A2AExpertInfo } from "../types/messages/webview-messages"
import type { WebviewMessage } from "../types/messages/webview-messages"

type Post = (message: WebviewMessage) => void

/** Ask extension to resolve+apply BspBuddy policy for current mode/expert. */
export function syncProjectPolicyNow(
  post: Post,
  opts?: { mode?: string; expert?: A2AExpertInfo; force?: boolean },
) {
  post({
    type: "requestPolicySync",
    mode: opts?.mode,
    expertId: opts?.expert?.agentId,
    force: opts?.force === true,
  })
}
