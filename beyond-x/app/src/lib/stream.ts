import { guestSession, inflightFetch, GATEWAY_BASE } from './gateway'

/** JD41 Stage 1: true progressive streaming (the living answer as
 *  it is written, not all at once). The gateway streams the LAE
 *  JSON (direct, then long, then each section) as SSE; this file
 *  reads it and calls the handlers as its events arrive. Deltas
 *  are batched (~60ms, so the chat does not re-render per token).
 *  The long + direct answer are ONE part: the deltas join into
 *  one continuous message.text. */

export interface StreamStart {
  lane: string
  model: string
  streamed: boolean
  budget: string
}

export interface StreamHandlers {
  onStart?: (s: StreamStart) => void
  onDelta?: (text: string) => void
  onStructured?: (lae: { doing?: { type?: string; spec?: unknown } | null; longExplanation?: unknown }) => void
  onComplete?: (text: string) => void
  onError?: (e: { reason: string; replace?: string }) => void
}

/** Read POST /living-answer/stream and call the handlers as its
 *  events arrive. Returns { emittedAny, completed }. Throws on a
 *  pre-text failure (session/401, network, non-200) so the caller
 *  can fall back to the non-streaming route. An abort (Stop) or a
 *  mid-stream failure is reported via onError, never thrown. */
 export async function streamLivingAnswer(
  q: string,
  h: StreamHandlers,
): Promise<{ emittedAny: boolean; completed: boolean }> {
  const token = await guestSession()
  const res = await inflightFetch(
    GATEWAY_BASE + '/living-answer/stream',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ message: { text: q } }),
    },
    180000,
  )
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) throw new Error('session expired (' + res.status + ')')
    throw new Error('stream route HTTP ' + res.status)
  }
  if (!res.body) throw new Error('streaming not supported')
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  let pending = ''
  let emittedAny = false
  let timer: ReturnType<typeof setInterval> | null = null
  const flush = () => {
    if (!pending) return
    const t = pending
    pending = ''
    emittedAny = true
    h.onDelta?.(t)
  }
  const stopTimer = () => {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  }
  timer = setInterval(flush, 60)
  try {
    for (;;) {
      const rd = await reader.read()
      if (rd.done) break
      buf += decoder.decode(rd.value, { stream: true })
      let idx: number
      while ((idx = buf.indexOf('\n\n')) !== -1) {
        const block = buf.slice(0, idx)
        buf = buf.slice(idx + 2)
        const m = block.match(/^data: (.*)$/s)
        if (!m) continue
        let ev: { type?: string; [k: string]: unknown }
        try {
          ev = JSON.parse(m[1]) as { type?: string; [k: string]: unknown }
        } catch {
          continue
        }
        if (ev.type === 'answer_start') {
          h.onStart?.({
            lane: String(ev.lane ?? ''),
            model: String(ev.model ?? ''),
            streamed: ev.streamed !== false,
            budget: String(ev.budget ?? ''),
          })
        } else if (ev.type === 'text_delta') {
          pending += String(ev.text ?? '')
          if (pending.length > 400) flush()
        } else if (ev.type === 'structured_block') {
          h.onStructured?.(ev.lae as { doing?: { type?: string; spec?: unknown } | null; longExplanation?: unknown })
        } else if (ev.type === 'answer_complete') {
          flush()
          stopTimer()
          h.onComplete?.(String(ev.text ?? ''))
          return { emittedAny: true, completed: true }
        } else if (ev.type === 'answer_error') {
          flush()
          stopTimer()
          h.onError?.({
            reason: String(ev.reason ?? 'error'),
            replace: typeof ev.replace === 'string' ? ev.replace : undefined,
          })
          return { emittedAny, completed: false }
        }
      }
    }
    flush()
    stopTimer()
    h.onError?.({ reason: 'aborted' })
    return { emittedAny, completed: false }
  } catch (e) {
    stopTimer()
    flush()
    if (e instanceof DOMException && e.name === 'AbortError') {
      h.onError?.({ reason: 'aborted' })
      return { emittedAny, completed: false }
    }
    if (emittedAny) {
      h.onError?.({ reason: 'aborted' })
      return { emittedAny, completed: false }
    }
    throw e
  } finally {
    stopTimer()
    try {
      await reader.cancel()
    } catch {
      /* already closed */
    }
  }
}
