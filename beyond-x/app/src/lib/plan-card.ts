/** P1 (JD39 R1): consult-first. Creation requests show a 1-tap plan
 *  card and wait for one tap; low-impact requests answer directly.
 *  The card reaches the pipeline through window events. The idempotent
 *  retry (JD39 R5b) is NOT changed here. */

import { detectBuilderIntent } from './builder-intent'
import { routeSend, toAssistantMessage } from './send'
import { clearSession } from './gateway'
import { createRecord } from './project-record'
import { suggestStack } from './stack-select'
import { uid } from './store'
import type { Chat, ChatMessage, Mode, Plan } from './types'

export const PLAN_CONFIRM_EVENT = 'beyondx:plan-confirm'
export const PLAN_DECLINE_EVENT = 'beyondx:plan-decline'

const CREATION: Record<string, { summary: string; steps: string[] }> = {
  appbuilder: {
    summary: 'اپ جوړول',
    steps: ['لومړی ژوندی جوړېږي', 'مخکتنه', 'خوندي کول'],
  },
  website: {
    summary: 'ویب پاڼه جوړول',
    steps: ['جوړول', 'ژوندۍ مخکتنه', 'خوندي کول'],
  },
  code: {
    summary: 'کوډ لیکل',
    steps: ['لیکل', 'چلول', 'سمول'],
  },
}

/** A creation request returns its plan; anything else is direct.
 *  Workspace Prototype v1: the plan carries the suggested stack
 *  (part of the Plan) so both plain chat and the Workspace show it. */
export function needsPlanCard(text: string): Plan | null {
  const b = detectBuilderIntent(text)
  if (!b || !CREATION[b.doing]) return null
  const c = CREATION[b.doing]
  return {
    id: 'pl' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    doing: b.doing as Plan['doing'],
    prompt: text.trim().slice(0, 2000),
    summary: c.summary,
    steps: c.steps,
    stack: suggestStack(text, b.doing),
  }
}

export interface PlanSendOpts {
  active: Chat | null
  addMessage: (id: string, m: ChatMessage) => void
  setMessages: (id: string, m: ChatMessage[]) => void
  mode: Mode
  memory?: boolean
  setSending: (b: boolean) => void
  setSendingText: (t: string | null) => void
  setStreamId: (id: string | null) => void
}

function findPlan(chat: Chat, planId: string): { msg: ChatMessage; idx: number } | null {
  const idx = chat.messages.findIndex((m) => m.plan?.id === planId)
  return idx < 0 ? null : { msg: chat.messages[idx], idx }
}

/** One tap confirms: mark the plan, create the Record (v1), then run
 *  the real send for the plan's prompt — WITHOUT re-adding the user
 *  message (it is already in the chat). */
export async function confirmPlan(opts: PlanSendOpts, planId: string): Promise<boolean> {
  const chat = opts.active
  if (!chat) return false
  const found = findPlan(chat, planId)
  if (!found || !found.msg.plan || found.msg.planState !== 'pending') return false
  const plan = found.msg.plan
  const msgs = chat.messages.map((m) =>
    m.plan?.id === planId ? { ...m, planState: 'confirmed' as const } : m,
  )
  opts.setMessages(chat.id, msgs)
  createRecord(plan.summary, plan.doing === 'appbuilder' ? 'app' : plan.doing, plan.prompt)
  // History = the messages before the user message that asked for the
  // plan (the plan card itself must never reach the model).
  const history = chat.messages.slice(0, Math.max(0, found.idx - 1))
  opts.setSending(true)
  opts.setSendingText('ځواب لیکل کېږي…')
  const runOnce = async () => {
    const r = await routeSend(plan.prompt, opts.mode, null, opts.memory === false ? null : history)
    const asst = toAssistantMessage(r)
    opts.addMessage(chat.id, asst)
    opts.setStreamId(asst.id)
  }
  try {
    await runOnce()
  } catch (e) {
    if (e instanceof Error && /session|401|403/.test(e.message)) {
      clearSession()
      try { await runOnce(); return true } catch { /* fall through */ }
    }
    opts.addMessage(chat.id, {
      id: uid(), role: 'assistant',
      text: 'وبښئ — ځواب رانه غی. بیا هڅه وکړئ.',
      createdAt: Date.now(), doing: 'error',
    })
  } finally {
    opts.setSending(false)
    opts.setSendingText(null)
  }
  return true
}

export function declinePlan(opts: PlanSendOpts, planId: string): boolean {
  const chat = opts.active
  if (!chat) return false
  const found = findPlan(chat, planId)
  if (!found || !found.msg.plan || found.msg.planState !== 'pending') return false
  opts.setMessages(
    chat.id,
    chat.messages.map((m) =>
      m.plan?.id === planId ? { ...m, planState: 'declined' as const } : m,
    ),
  )
  return true
}

export function installPlanListeners(getOpts: () => PlanSendOpts): () => void {
  const onConfirm = (e: Event) => {
    void confirmPlan(getOpts(), (e as CustomEvent<string>).detail)
  }
  const onDecline = (e: Event) => {
    declinePlan(getOpts(), (e as CustomEvent<string>).detail)
  }
  window.addEventListener(PLAN_CONFIRM_EVENT, onConfirm)
  window.addEventListener(PLAN_DECLINE_EVENT, onDecline)
  return () => {
    window.removeEventListener(PLAN_CONFIRM_EVENT, onConfirm)
    window.removeEventListener(PLAN_DECLINE_EVENT, onDecline)
  }
}
