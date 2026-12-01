import { useCallback } from 'react'
import { speakText } from './gateway-extra'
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

  const speak = useCallback(
    async (t: string) => {
      try {
        const url = await speakText(t.slice(0, 500))
        await new Audio(url).play()
      } catch {
        toast('غږ نه شو غږېدلای')
      }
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
