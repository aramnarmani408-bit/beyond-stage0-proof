export type Role = 'user' | 'assistant'
export type Mode = 'deep' | 'research' | 'image' | null
/** Workspace Prototype v1: Build / Chat / Plan modes. Separate from
 *  Mode above — deep/research/image are chat prompt prefixes and stay
 *  as Chat-mode options inside Chat mode; these are workspace modes. */
export type WorkspaceMode = 'build' | 'chat' | 'plan'
export type View = 'home' | 'conversation' | 'history' | 'profile' | 'workspace'
import type { LongExplanation } from './lae-types'
import type { StackSuggestion } from './stack-select'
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
  /** Workspace Prototype v1: the gateway's REAL error text (e.g. the
   *  502 "model did not generate a project"), shown under the Pashto
   *  error line instead of hiding the cause. Plain chat errors leave
   *  this unset and keep the generic line + Retry. */
  errorDetail?: string
  /** P1 (JD39 R1): 1-tap plan card — a creation request waits for one tap. */
  plan?: Plan | null
  planState?: PlanState
  /** JD41 Stage 1: true streaming. `streamed` = the text is the one
   *  continuous answer (direct + long inline) - never render the
   *  longExplanation card separately, and the voice reads text only.
   *  `streamState` tracks the live stream; 'interrupted' keeps the
   *  partial (never complete) for a fresh retry. */
  streamed?: boolean
  streamState?: 'streaming' | 'complete' | 'interrupted'
  streamError?: string
}

/** JD41 Stage 1: patch one message in place (the stream updates
 *  the growing answer without rebuilding the message list). */
export type UpdateMessage = (id: string, msgId: string, p: Partial<ChatMessage>) => void

/** A send that failed (or was interrupted mid-stream) - retry
 *  re-sends the same question, never a duplicate. */
export type FailedSend = { text: string; file: File | null } | null

/** P1 (JD39 R1): the plan for a creation request. */
export interface Plan {
  id: string
  doing: 'code' | 'website' | 'appbuilder'
  prompt: string
  summary: string
  steps: string[]
  /** Workspace Prototype v1: the suggested stack (part of the Plan). */
  stack?: StackSuggestion
  /** W-4: set only for an edit of an EXISTING project — confirm
   *  generates against this record in the Workspace and must never
   *  create a duplicate record or fall back to plain chat. */
  projectId?: string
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
