import type { Chat, ChatMessage, Settings } from './types'

export const CHATS_KEY = 'beyondx-chat-v1'
export const SETTINGS_KEY = 'beyondx-settings-v1'
export const QUEUE_KEY = 'beyondx-offline-queue-v1'
export const MAX_CHATS = 50
export const MAX_MSGS = 50

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

export function loadChats(): Chat[] {
  try {
    const raw = localStorage.getItem(CHATS_KEY)
    if (!raw) return []
    const list = JSON.parse(raw) as Chat[]
    return Array.isArray(list) ? list.slice(0, MAX_CHATS) : []
  } catch {
    return []
  }
}

export function saveChats(chats: Chat[]): void {
  try {
    const trimmed = chats.slice(0, MAX_CHATS).map((c) => ({
      ...c,
      messages: c.messages.slice(-MAX_MSGS),
    }))
    localStorage.setItem(CHATS_KEY, JSON.stringify(trimmed))
  } catch {
    /* storage full or unavailable — history stays in memory */
  }
}

export function titleFromText(text: string): string {
  const t = text.replace(/\s+/g, ' ').trim()
  return t.length > 42 ? t.slice(0, 42) + '…' : t || 'نوې خبرې'
}

export function newChat(firstText?: string): Chat {
  const now = Date.now()
  const messages: ChatMessage[] = firstText
    ? [{ id: uid(), role: 'user', text: firstText, createdAt: now }]
    : []
  return {
    id: uid(),
    title: firstText ? titleFromText(firstText) : 'نوې خبرې',
    messages,
    createdAt: now,
    updatedAt: now,
  }
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  language: 'ps',
  memory: true,
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return DEFAULT_SETTINGS
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s))
  } catch {
    /* ignore */
  }
}

export function loadQueue(): string[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY)
    const list = raw ? (JSON.parse(raw) as string[]) : []
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function saveQueue(q: string[]): void {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(0, 5)))
  } catch {
    /* ignore */
  }
}
