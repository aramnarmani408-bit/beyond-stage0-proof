import { useCallback, useEffect, useState } from 'react'
import type { Chat, ChatMessage } from './types'
import { loadChats, newChat, saveChats, titleFromText } from './store'

export function useChats() {
  const [chats, setChats] = useState<Chat[]>(() => loadChats())
  const [activeId, setActiveId] = useState<string | null>(null)

  useEffect(() => saveChats(chats), [chats])

  const active = chats.find((c) => c.id === activeId) ?? null

  const create = useCallback((firstText?: string): Chat => {
    const c = newChat(firstText)
    setChats((p) => [c, ...p])
    setActiveId(c.id)
    return c
  }, [])

  const select = useCallback((id: string) => setActiveId(id), [])

  const remove = useCallback((id: string) => {
    setChats((p) => p.filter((c) => c.id !== id))
    setActiveId((cur) => (cur === id ? null : cur))
  }, [])

  const patch = useCallback((id: string, fn: (c: Chat) => Chat) => {
    setChats((p) => p.map((c) => (c.id === id ? fn(c) : c)))
  }, [])

  const pin = useCallback(
    (id: string) => patch(id, (c) => ({ ...c, pinned: !c.pinned })),
    [patch],
  )
  const archive = useCallback(
    (id: string) => patch(id, (c) => ({ ...c, archived: !c.archived })),
    [patch],
  )
  const rename = useCallback(
    (id: string, title: string) => patch(id, (c) => ({ ...c, title })),
    [patch],
  )
  const setMessages = useCallback(
    (id: string, messages: ChatMessage[]) =>
      patch(id, (c) => ({ ...c, messages, updatedAt: Date.now() })),
    [patch],
  )

  /** JD41 Stage 1: patch one message in place (the stream updates
   *  the growing answer without rebuilding the message list). */
  const updateMessage = useCallback(
    (id: string, msgId: string, p: Partial<ChatMessage>) =>
      patch(id, (c) => ({
        ...c,
        messages: c.messages.map((m) => (m.id === msgId ? { ...m, ...p } : m)),
        updatedAt: Date.now(),
      })),
    [patch],
  )

  const addMessage = useCallback(
    (id: string, m: ChatMessage) => {
      patch(id, (c) => ({
        ...c,
        messages: [...c.messages, m],
        updatedAt: Date.now(),
        title:
          c.messages.length === 0 && m.role === 'user'
            ? titleFromText(m.text)
            : c.title,
      }))
    },
    [patch],
  )

  return {
    chats,
    active,
    activeId,
    create,
    select,
    remove,
    pin,
    archive,
    rename,
    setMessages,
    addMessage,
    updateMessage,
  }
}
