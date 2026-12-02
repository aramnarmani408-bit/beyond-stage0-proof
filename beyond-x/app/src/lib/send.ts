import type { ChatMessage, Mode } from './types'
import type { LongExplanation } from './lae-types'
import { livingAnswer } from './gateway'
import { analyzeImage, fileToB64, generateImage } from './gateway-extra'
import { detectBuilderIntent } from './builder-intent'
import { buildHistoryText } from './history'
import { uid } from './store'

export interface SendResult {
  text: string
  doing: { type: string; spec?: unknown } | null
  /** Q1 (JD35): structured long explanation, null when absent. */
  longExplanation?: LongExplanation | null
  imageUrl?: string
}

/** Shared assistant-message construction (useSend + plan confirm). */
export function toAssistantMessage(r: SendResult): ChatMessage {
  return {
    id: uid(),
    role: 'assistant',
    text: r.text,
    createdAt: Date.now(),
    doing: r.doing?.type ?? null,
    doingSpec: r.doing?.spec ?? null,
    longExplanation: r.longExplanation ?? null,
    imageUrl: r.imageUrl,
  }
}

/** JD41 Stage 1: the living-answer question text — the mode prefix
 *  + the chat history (JD39 P0), exactly as routeSend builds it.
 *  Shared by routeSend (non-streaming) and the stream path, so a
 *  streamed answer sees the same context as a normal one. */
export function buildLivingQuestion(
  text: string,
  mode: Mode,
  history?: ChatMessage[] | null,
): string {
  const prefix =
    mode === 'deep'
      ? 'ژور فکر وکړه او په تفصیل سره ځواب راکړه: '
      : mode === 'research'
        ? 'څېړنه وکړه او له سرچینو سره ځواب راکړه: '
        : ''
  const q = prefix + text
  return history?.length ? buildHistoryText(history, q) : q
}

/** Send router (old router.js sendQuestion → handleRequest, rebuilt).
 *  Mode is a prompt prefix only — no separate backend route (Phase 0 finding).
 *  Image mode and attached images use the real /images/* routes. */
export async function routeSend(
  text: string,
  mode: Mode,
  file?: File | null,
  /** (c) JD39 P0: the chat BEFORE the current question (useSend passes
   *  the pre-add snapshot); null/empty = no history (memory toggle off). */
  history?: ChatMessage[] | null,
): Promise<SendResult> {
  if (file) {
    const { b64, mimeType } = await fileToB64(file)
    const answer = await analyzeImage(b64, mimeType, text || 'دا انځور تشریح کړه')
    return { text: answer || 'انځور وڅېړل شو.', doing: { type: 'image-analyze' } }
  }
  // (b) JD39 P0: builder intents are checked BEFORE image mode — with
  // image mode left on, a program/website/app request must still reach
  // the builder; only a non-builder request falls through to image mode.
  const b = detectBuilderIntent(text)
  if (b) {
    // (d) JD39 P0: an icon/logo intent generates an image — 'image' is
    // not a builder doing (BuilderView only handles code/website/
    // appbuilder/browser/panel), so it renders via the living-answer
    // path like image mode, and MessageBubble shows message.imageUrl.
    if (b.doing === 'image') {
      const url = await generateImage(String(b.spec.prompt ?? text))
      return { text: 'انځور جوړ شو.', doing: { type: 'image' }, imageUrl: url }
    }
    return { text: b.reply, doing: { type: b.doing, spec: b.spec } }
  }
  if (mode === 'image') {
    const url = await generateImage(text)
    return { text: 'انځور جوړ شو.', doing: { type: 'image' }, imageUrl: url }
  }
  const r = await livingAnswer(buildLivingQuestion(text, mode, history))
  return { text: r.text, doing: r.doing ?? null, longExplanation: r.longExplanation ?? null }
}
