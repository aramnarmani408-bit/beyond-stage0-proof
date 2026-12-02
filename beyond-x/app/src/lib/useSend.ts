import { useCallback, useRef, useState } from 'react'
import type { Chat, ChatMessage, FailedSend, Mode, UpdateMessage } from './types'
import { makePlanMessage } from './types'
import { cancelInFlight, clearSession } from './gateway'
import { enqueueOffline, useOfflineFlush } from './offline-queue'
import { routeSend, toAssistantMessage } from './send'
import { streamSend } from './stream-send'
import { needsPlanCard } from './plan-card'
import { usePlanListener } from './usePlanListener'
import { uid } from './store'

export interface UseSendOpts {
  active: Chat | null
  create: (t?: string) => Chat
  addMessage: (id: string, m: ChatMessage) => void
  setMessages: (id: string, m: ChatMessage[]) => void
  updateMessage: UpdateMessage
  mode: Mode
  memory?: boolean
  getFile?: () => File | null
  clearFile?: () => void
}

function offlineMsg(): ChatMessage {
  return {
    id: uid(),
    role: 'assistant',
    text: 'آفلاین یې — پیغام په کتار کې وساتل شو. کله چې انټرنیټ راشي، په خپله استول کېږي.',
    createdAt: Date.now(),
  }
}

/** Send pipeline. Stop aborts; session expiry retries once. */
export function useSend(opts: UseSendOpts) {
  const optsRef = useRef(opts)
  optsRef.current = opts
  const [sending, setSending] = useState(false)
  const [sendingText, setSendingText] = useState<string | null>(null)
  const [streamId, setStreamId] = useState<string | null>(null)
  const [lastFailed, setLastFailed] = useState<FailedSend>(null)
  const genRef = useRef(0)

  const send = useCallback(async (text: string, fileOverride?: File | null) => {
    const o = optsRef.current
    const t = text.trim()
    const file = fileOverride !== undefined ? fileOverride : (o.getFile?.() ?? null)
    if (!t && !file) return
    const chat = o.active ?? o.create()
    const gen = ++genRef.current
    o.addMessage(chat.id, {
      id: uid(),
      role: 'user',
      text: t || 'انځور',
      createdAt: Date.now(),
    })
    if (fileOverride === undefined) o.clearFile?.()
    if (!file && !navigator.onLine) {
      enqueueOffline(t)
      o.addMessage(chat.id, offlineMsg())
      return
    }
    const plan = !file ? needsPlanCard(t) : null
    if (plan) {
      o.addMessage(chat.id, makePlanMessage(plan))
      return
    }
    setSending(true)
    setSendingText('ځواب لیکل کېږي…')
    const runOnce = async () => {
      // JD41: a plain question streams; no text yet = fall back below.
      if (!file && !plan && (await streamSend(t, o, chat, gen, genRef, setLastFailed)) !== 'fallback') return
      const r = await routeSend(t, o.mode, file, o.memory === false ? null : chat.messages)
      if (gen !== genRef.current) return
      const asst = toAssistantMessage(r)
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
          /* fall through */
        }
      }
      if (gen !== genRef.current) return
      if (
        !navigator.onLine ||
        e instanceof TypeError ||
        (e instanceof Error && /fetch|network|Failed to fetch/i.test(e.message))
      ) {
        enqueueOffline(t)
        o.addMessage(chat.id, offlineMsg())
        return
      }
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

  useOfflineFlush(send)

  usePlanListener(optsRef, setSending, setSendingText, setStreamId)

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
    o.setMessages(c.id, c.messages.slice(0, keep - 1))
    setStreamId(null)
    void send(lastUser.text)
  }, [sending, send])

  const retry = useCallback(() => {
    if (!lastFailed || sending) return
    setLastFailed(null)
    void send(lastFailed.text, lastFailed.file)
  }, [lastFailed, sending, send])

  return { sending, sendingText, streamId, setStreamId, send, stop, regenerate, retry }
}
