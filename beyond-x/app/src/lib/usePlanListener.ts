import { useEffect } from 'react'
import { installPlanListeners, type PlanSendOpts } from './plan-card'
import type { Chat, ChatMessage, Mode } from './types'

/** P1: wires the plan card's taps to the send pipeline. The opts are
 *  read fresh on every tap (via the ref), so a stale closure can never
 *  confirm a plan into the wrong chat. */
export function usePlanListener(
  optsRef: { current: { active: Chat | null; addMessage: (id: string, m: ChatMessage) => void; setMessages: (id: string, m: ChatMessage[]) => void; mode: Mode; memory?: boolean } },
  setSending: (b: boolean) => void,
  setSendingText: (t: string | null) => void,
  setStreamId: (id: string | null) => void,
): void {
  useEffect(
    () =>
      installPlanListeners((): PlanSendOpts => {
        const o = optsRef.current
        return {
          active: o.active, addMessage: o.addMessage, setMessages: o.setMessages,
          mode: o.mode, memory: o.memory, setSending, setSendingText, setStreamId,
        }
      }),
    [optsRef, setSending, setSendingText, setStreamId],
  )
}
