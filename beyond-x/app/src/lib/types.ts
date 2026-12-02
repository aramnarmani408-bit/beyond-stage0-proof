export type Role = 'user' | 'assistant'
export type Mode = 'deep' | 'research' | 'image' | null
export type View = 'home' | 'conversation' | 'history' | 'profile'
import type { LongExplanation } from './lae-types'
import { uid } from './store'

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
  /** P1 (JD39 R1): 1-tap plan card — a creation request waits for one tap. */
  plan?: Plan | null
  planState?: PlanState
}

/** P1 (JD39 R1): the plan for a creation request. */
export interface Plan {
  id: string
  doing: 'code' | 'website' | 'appbuilder'
  prompt: string
  summary: string
  steps: string[]
}
export type PlanState = 'pending' | 'confirmed' | 'declined'

/** P1: the assistant message that carries a pending plan card. */
export function makePlanMessage(plan: Plan): ChatMessage {
  return {
    id: uid(),
    role: 'assistant',
    text: plan.summary,
    createdAt: Date.now(),
    plan,
    planState: 'pending',
  }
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
