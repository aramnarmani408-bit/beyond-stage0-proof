import { useCallback, useRef, useState } from 'react'
import type { Chat, ChatMessage, Mode } from './types'
import { cancelInFlight, clearSession } from './gateway'
import { routeSend } from './send'
import { uid } from './store'

export interface UseSendOpts {
  active: Chat | null
  create: (t?: string) => Chat
  addMessage: (id: string, m: ChatMessage) => void
  setMessages: (id: string, m: ChatMessage[]) => void
  mode: Mode
  getFile?: () => File | null
  clearFile?: () => void
}

/** Send pipeline: user message → routeSend (gateway) → assistant message.
 *  Stop aborts the in-flight request (AbortController). A session expiry
 *  clears the cached token and retries once. Errors render as a retryable
 *  message, never as a silent failure. */
export function useSend(opts: UseSendOpts) {
  const optsRef = useRef(opts)
  optsRef.current = opts
  const [sending, setSending] = useState(false)
  const [sendingText, setSendingText] = useState<string | null>(null)
  const [streamId, setStreamId] = useState<string | null>(null)
  const [lastFailed, setLastFailed] = useState<{ text: string; file: File | null } | null>(
    null,
  )
  const genRef = useRef(0)

  const send = useCallback(async (text: string, fileOverride?: File | null) => {
    const o = optsRef.current
    const t = text.trim()
    const file = fileOverride !== undefined ? fileOverride : (o.getFile?.() ?? null)
    if (!t && !file) return
    const chat = o.active ?? o.create(t || 'انځور')
    const gen = ++genRef.current
    o.addMessage(chat.id, {
      id: uid(),
      role: 'user',
      text: t || 'انځور',
      createdAt: Date.now(),
    })
    if (fileOverride === undefined) o.clearFile?.()
    setSending(true)
    setSendingText('ځواب لیکل کېږي…')
    const runOnce = async () => {
      const r = await routeSend(t, o.mode, file)
      if (gen !== genRef.current) return
      const asst: ChatMessage = {
        id: uid(),
        role: 'assistant',
        text: r.text,
        createdAt: Date.now(),
        doing: r.doing,
        imageUrl: r.imageUrl,
      }
      o.addMessage(chat.id, asst)
      setStreamId(asst.id)
    }
    try {
      await runOnce()
    } catch (e) {
      if (gen !== genRef.current) return
      if (e instanceof Error && /session|401|403/.test(e.message)) {
        clearSession()
        try {
          await runOnce()
          return
        } catch {
          /* fall through to the error message */
        }
      }
      if (gen !== genRef.current) return
      o.addMessage(chat.id, {
        id: uid(),
        role: 'assistant',
        text: 'وبښئ — ځواب رانه غی. بیا هڅه وکړئ.',
        createdAt: Date.now(),
        doing: 'error',
      })
      setLastFailed({ text: t, file })
    } finally {
      if (gen === genRef.current) {
        setSending(false)
        setSendingText(null)
      }
    }
  }, [])

  const stop = useCallback(() => {
    genRef.current++
    cancelInFlight()
    setSending(false)
    setSendingText(null)
    setStreamId(null)
  }, [])

  const regenerate = useCallback(() => {
    const o = optsRef.current
    const c = o.active
    if (!c || sending) return
    const idx = [...c.messages].reverse().findIndex((m) => m.role === 'user')
    if (idx < 0) return
    const keep = c.messages.length - idx
    const lastUser = c.messages[keep - 1]
    o.setMessages(c.id, c.messages.slice(0, keep))
    setStreamId(null)
    void send(lastUser.text)
  }, [sending, send])

  const retry = useCallback(() => {
    if (!lastFailed || sending) return
    const f = lastFailed
    setLastFailed(null)
    void send(f.text, f.file)
  }, [lastFailed, sending, send])

  return { sending, sendingText, streamId, setStreamId, send, stop, regenerate, retry }
}
