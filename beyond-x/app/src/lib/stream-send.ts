import { asDoing, asLongExplanation } from './lae-types'
import { buildLivingQuestion } from './send'
import { detectBuilderIntent } from './builder-intent'
import { streamLivingAnswer } from './stream'
import { uid } from './store'
import type { Chat, ChatMessage, FailedSend, Mode } from './types'

/** JD41 Stage 1: drive one streamed answer for a plain question.
 *  The message is created on the first delta and grows
 *  progressively; the long + direct answer are ONE continuous
 *  message.text. */

export interface StreamSendOpts {
  active: Chat | null
  addMessage: (id: string, m: ChatMessage) => void
  updateMessage: (id: string, msgId: string, patch: Partial<ChatMessage>) => void
  mode: Mode
  memory?: boolean
}

/** Returns 'streamed' (the answer completed, or a clean fallback
 *  replaced it), 'interrupted' (cut mid-answer; the partial stays
 *  + INTERRUPTED, retry sends a fresh request), or 'fallback' (the
 *  stream failed before any text - the caller runs the
 *  non-streaming route). Throws on a session/401 error so the
 *  caller's session retry handles it. A builder intent or image
 *  mode is not a living answer - 'fallback'. */
export async function streamSend(
  text: string,
  o: StreamSendOpts,
  chat: Chat,
  gen: number,
  genRef: { current: number },
  setLastFailed: (f: FailedSend) => void,
): Promise<'streamed' | 'interrupted' | 'fallback'> {
  if (o.mode === 'image' || detectBuilderIntent(text)) return 'fallback'
  const q = buildLivingQuestion(text, o.mode, o.memory === false ? null : chat.messages)
  let msgId: string | null = null
  let acc = ''
  let errorReplace: string | undefined
  const alive = () => gen === genRef.current
  const apply = (patch: Partial<ChatMessage>) => {
    if (msgId) o.updateMessage(chat.id, msgId, patch)
  }
  try {
    const res = await streamLivingAnswer(q, {
      onDelta: (t) => {
        if (!alive()) return
        acc += t
        if (!msgId) {
          msgId = uid()
          o.addMessage(chat.id, {
            id: msgId,
            role: 'assistant',
            text: acc,
            createdAt: Date.now(),
            streamState: 'streaming',
            streamed: true,
          })
        } else apply({ text: acc })
      },
      onStructured: (lae) => {
        if (!alive() || !msgId) return
        const doing = asDoing(lae?.doing?.type ?? null, lae?.doing?.spec)
        apply({
          doing: doing?.type ?? null,
          doingSpec: doing?.spec ?? null,
          longExplanation: asLongExplanation(lae?.longExplanation ?? null),
        })
      },
      onComplete: (finalText) => {
        if (!alive()) return
        if (!msgId) {
          msgId = uid()
          o.addMessage(chat.id, {
            id: msgId,
            role: 'assistant',
            text: finalText,
            createdAt: Date.now(),
            streamState: 'complete',
            streamed: true,
          })
        } else apply({ text: finalText, streamState: 'complete' })
      },
      onError: (e) => {
        if (e.replace) errorReplace = e.replace
      },
    })
    if (!alive() && msgId) {
      apply({ streamState: 'interrupted', streamError: 'aborted' })
      setLastFailed({ text, file: null })
      return 'interrupted'
    }
    if (res.completed || errorReplace) {
      if (errorReplace) {
        if (msgId) apply({ text: errorReplace, streamState: 'complete' })
        else {
          o.addMessage(chat.id, {
            id: uid(),
            role: 'assistant',
            text: errorReplace,
            createdAt: Date.now(),
            streamState: 'complete',
            streamed: true,
          })
        }
      }
      return 'streamed'
    }
    if (res.emittedAny && msgId) {
      apply({ streamState: 'interrupted', streamError: 'aborted' })
      setLastFailed({ text, file: null })
      return 'interrupted'
    }
    return 'fallback'
  } catch (e) {
    if (e instanceof Error && /session|401|403/.test(e.message)) throw e
    return 'fallback'
  }
}
