import { useState } from 'react'
import { PLAN_CONFIRM_EVENT, PLAN_DECLINE_EVENT } from '../lib/plan-card'
import type { Plan } from '../lib/types'
import { Btn } from './builder/panel-ui'

/** P1 (JD39 R1): the 1-tap plan card. A creation request shows its
 *  plan; ONE tap confirms it and the build starts. The tap fires a
 *  window event (the COURSE_BUILD_EVENT precedent) — the card never
 *  calls the send pipeline directly. */
export default function PlanCard({ plan }: { plan: Plan }) {
  const [done, setDone] = useState(false)
  const fire = (ev: string) => {
    if (done) return
    setDone(true)
    window.dispatchEvent(new CustomEvent(ev, { detail: plan.id }))
  }
  return (
    <div className="mt-2 rounded-xl border border-line bg-surface p-3 dark:border-dark-surface dark:bg-dark-surface">
      <div className="text-[14px] font-semibold text-ink dark:text-dark-ink">
        پلان: {plan.summary}
      </div>
      <ul className="mt-1 list-disc pr-4 text-[14px] leading-6 text-muted dark:text-dark-muted">
        {plan.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
      {plan.stack ? (
        <div className="mt-2 rounded-lg bg-white p-2 text-[13.5px] leading-6 text-ink dark:bg-dark-bg dark:text-dark-ink">
          <div className="font-semibold">وړاندیز شوی سټېک: {plan.stack.framework === 'html' ? 'HTML (یوازې یوه فایل)' : 'React'}</div>
          <div>{plan.stack.reason}</div>
          <div className="text-muted dark:text-dark-muted">
            ساتنه: {plan.stack.storage === 'localStorage' ? 'localStorage (په دې پروټوټایپ کې)' : 'D1'} · اندروید: {plan.stack.android}
          </div>
          <div className="text-muted dark:text-dark-muted">{plan.stack.previewNote}</div>
        </div>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-2">
        <Btn primary onClick={() => fire(PLAN_CONFIRM_EVENT)} disabled={done}>
          {done ? 'تایید شو ✓' : plan.projectId ? 'هو، سم یې کړه' : 'هو، جوړ یې کړه'}
        </Btn>
        <Btn onClick={() => fire(PLAN_DECLINE_EVENT)} disabled={done}>
          نه
        </Btn>
      </div>
    </div>
  )
}
