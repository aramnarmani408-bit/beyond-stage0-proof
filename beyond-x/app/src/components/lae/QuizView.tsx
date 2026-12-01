import { useState } from 'react'
import { Check, RotateCcw, X } from 'lucide-react'
import type { QuizSpec } from '../../lib/lae-types'

/** Interactive quiz: tap an option → immediate feedback (correct green,
 *  wrong red + the correct answer shown). Score counts at the bottom. */
export default function QuizView({ spec }: { spec: QuizSpec }) {
  const qs = Array.isArray(spec.questions) ? spec.questions : []
  const [picked, setPicked] = useState<Record<number, number>>({})
  if (!qs.length) return null
  const done = Object.keys(picked).length
  const correct = qs.filter((q, i) => picked[i] === q.answer).length
  return (
    <div className="my-2 space-y-3">
      {qs.map((q, qi) => {
        const p = picked[qi]
        const answered = p !== undefined
        return (
          <div key={qi} className="rounded-xl border border-line bg-surface p-3 dark:border-dark-surface dark:bg-dark-surface">
            <div className="mb-2 text-[15px] font-medium leading-7">{q.q}</div>
            <div className="space-y-1.5">
              {q.options.map((opt, oi) => {
                const isRight = oi === q.answer
                const isPicked = oi === p
                const cls = answered
                  ? isRight
                    ? 'border-accent bg-accent/10 text-accent-deep dark:text-accent'
                    : isPicked
                      ? 'border-red-400 bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300'
                      : 'border-line bg-white dark:border-dark-surface dark:bg-dark-bg'
                  : 'border-line bg-white hover:border-accent dark:border-dark-surface dark:bg-dark-bg dark:hover:border-accent'
                return (
                  <button
                    key={oi}
                    disabled={answered}
                    onClick={() => setPicked((prev) => ({ ...prev, [qi]: oi }))}
                    className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-start text-[15px] ${cls}`}
                  >
                    <span className="flex-1">{opt}</span>
                    {answered && isRight ? <Check className="h-4 w-4 shrink-0" /> : null}
                    {answered && isPicked && !isRight ? <X className="h-4 w-4 shrink-0" /> : null}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
      <div className="flex items-center justify-between text-[14px] text-muted dark:text-dark-muted">
        <span>
          سم ځوابونه: {correct} / {qs.length}
          {done === qs.length ? ' — بشپړ شو' : ` — ${done} ځواب شوي`}
        </span>
        {done > 0 ? (
          <button
            onClick={() => setPicked({})}
            className="flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-[13px] dark:border-dark-surface"
          >
            <RotateCcw className="h-3.5 w-3.5" /> بیا پیل کړه
          </button>
        ) : null}
      </div>
    </div>
  )
}
