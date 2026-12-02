import { useCallback } from 'react'
import { speakManaged } from './speak'
import type { Chat } from './types'

/** Copy / listen / share helpers, shared by App and the views. */
export function useShare(toast: (msg: string) => void) {
  const copy = useCallback(
    async (t: string) => {
      try {
        await navigator.clipboard.writeText(t)
        toast('کاپي شو')
      } catch {
        toast('کاپي نه شو')
      }
    },
    [toast],
  )

  /** R10: one voice at a time — the manager debounces, cancels the
   *  previous voice and shows the loading state. */
  const speak = useCallback(
    async (t: string) => {
      await speakManaged(t, (msg) => toast(msg))
    },
    [toast],
  )

  const shareChat = useCallback(
    (chats: Chat[], id: string) => {
      const c = chats.find((x) => x.id === id)
      if (!c) return
      const txt = c.messages
        .map((m) => (m.role === 'user' ? 'زه: ' : 'BEYOND X: ') + m.text)
        .join('\n\n')
      void copy(txt || c.title)
    },
    [copy],
  )

  return { copy, speak, shareChat }
}
