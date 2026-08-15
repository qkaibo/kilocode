/** One-shot composer prefill when switching from Tasks → Chat (PromptInput may mount later). */
let pending: string | undefined

export function setPromptPrefill(text: string) {
  pending = text
}

export function takePromptPrefill(): string | undefined {
  const text = pending
  pending = undefined
  return text
}
