export type Role = 'user' | 'assistant'
export type Mode = 'deep' | 'research' | 'image' | null
export type View = 'home' | 'conversation' | 'history' | 'profile'
import type { LongExplanation } from './lae-types'

export interface ChatMessage {
  id: string
  role: Role
  text: string
  createdAt: number
  doing?: string | null
  /** Full living-answer spec ({type, spec}) when doing is a doing type. */
  doingSpec?: unknown
  /** Q1 (JD35): structured long explanation, null/absent = old style. */
  longExplanation?: LongExplanation | null
  imageUrl?: string
}

export interface Chat {
  id: string
  title: string
  messages: ChatMessage[]
  createdAt: number
  updatedAt: number
  pinned?: boolean
  archived?: boolean
}

export interface GatewayStatus {
  state: 'online' | 'degraded' | 'offline' | 'connecting'
  checkedAt: number
}

export interface Settings {
  theme: 'light' | 'dark' | 'system'
  language: 'ps' | 'en'
  memory: boolean
}
