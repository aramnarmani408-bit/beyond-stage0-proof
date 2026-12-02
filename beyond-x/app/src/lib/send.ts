import type { Mode } from './types'
import type { LongExplanation } from './lae-types'
import { livingAnswer } from './gateway'
import { analyzeImage, fileToB64, generateImage } from './gateway-extra'
import { detectBuilderIntent } from './builder-intent'

export interface SendResult {
  text: string
  doing: { type: string; spec?: unknown } | null
  /** Q1 (JD35): structured long explanation, null when absent. */
  longExplanation?: LongExplanation | null
  imageUrl?: string
}

/** Send router (old router.js sendQuestion → handleRequest, rebuilt).
 *  Mode is a prompt prefix only — no separate backend route (Phase 0 finding).
 *  Image mode and attached images use the real /images/* routes. */
export async function routeSend(
  text: string,
  mode: Mode,
  file?: File | null,
): Promise<SendResult> {
  if (file) {
    const { b64, mimeType } = await fileToB64(file)
    const answer = await analyzeImage(b64, mimeType, text || 'دا انځور تشریح کړه')
    return { text: answer || 'انځور وڅېړل شو.', doing: { type: 'image-analyze' } }
  }
  if (mode === 'image') {
    const url = await generateImage(text)
    return { text: 'انځور جوړ شو.', doing: { type: 'image' }, imageUrl: url }
  }
  // Builder intents (code / website / app → APK / browser / panels)
  // route to their views; everything else is a living answer.
  const b = detectBuilderIntent(text)
  if (b) return { text: b.reply, doing: { type: b.doing, spec: b.spec } }
  const prefix =
    mode === 'deep'
      ? 'ژور فکر وکړه او په تفصیل سره ځواب راکړه: '
      : mode === 'research'
        ? 'څېړنه وکړه او له سرچینو سره ځواب راکړه: '
        : ''
  const r = await livingAnswer(prefix + text)
  return { text: r.text, doing: r.doing ?? null, longExplanation: r.longExplanation ?? null }
}
