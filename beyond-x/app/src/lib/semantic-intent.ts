// app/src/lib/semantic-intent.ts
// Batch 1 (JD40): Semantic Understanding Engine.
//
// No local vocabulary is allowed to determine the action. The existing
// Living Answer gateway is the intelligence boundary — understandRequest
// asks it what a request means and validates the answer against the
// allowed actions. An unknown doing type is never guessed: it yields
// intent null (the text answer still flows through).

import { livingAnswer, type LaeResult } from './gateway'
import type { LongExplanation } from './lae-types'

export type SemanticAction =
  | 'appbuilder'
  | 'website'
  | 'code'
  | 'browser'
  | 'image'
  | 'diagram'
  | 'panel'
  | 'none'

export interface SemanticIntent {
  action: SemanticAction
  spec: Record<string, unknown>
  confidence: number
  needsClarification: boolean
  explanation?: string
}

export interface SemanticResult {
  text: string
  intent: SemanticIntent | null
  /** Raw gateway doing, unfiltered (e.g. 'image-analyze'), so callers
   *  that route on doing lose nothing when the semantic layer is used. */
  doing: { type: string; spec?: unknown } | null
  longExplanation?: LongExplanation | null
  lane?: string
  model?: string
}

const ALLOWED_ACTIONS = new Set<SemanticAction>([
  'appbuilder',
  'website',
  'code',
  'browser',
  'image',
  'diagram',
  'panel',
  'none',
])

function parseIntent(result: LaeResult): SemanticIntent | null {
  const doing = result.doing

  if (!doing || !ALLOWED_ACTIONS.has(doing.type as SemanticAction)) {
    return null
  }

  const spec =
    doing.spec &&
    typeof doing.spec === 'object' &&
    !Array.isArray(doing.spec)
      ? (doing.spec as Record<string, unknown>)
      : {}

  return {
    action: doing.type as SemanticAction,
    spec,
    confidence: 1,
    needsClarification: false,
  }
}

/**
 * Semantic understanding.
 *
 * No local vocabulary is allowed to determine the action.
 * The existing Living Answer gateway is the intelligence boundary.
 *
 * `question` is the full question text the caller already built
 * (mode prefix + chat history, via buildLivingQuestion in send.ts) —
 * this function does not rebuild it.
 *
 * NOTE on confidence: 1 here is NOT a measure of the AI's real
 * confidence; it is a temporary constant for the current contract.
 * A real confidence score must come from the gateway in a future
 * contract.
 */
export async function understandRequest(
  question: string,
): Promise<SemanticResult> {
  const original = question.trim()

  if (!original) {
    return {
      text: '',
      intent: null,
      doing: null,
      longExplanation: null,
    }
  }

  const result = await livingAnswer(original)

  return {
    text: result.text,
    intent: parseIntent(result),
    doing: result.doing ?? null,
    longExplanation: result.longExplanation ?? null,
    lane: result.lane,
    model: result.model,
  }
}
