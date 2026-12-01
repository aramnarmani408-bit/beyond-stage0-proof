import { useState } from 'react'
import { ChevronDown, ExternalLink } from 'lucide-react'
import type { CourseSpec } from '../../lib/lae-types'
import QuizView from './QuizView'

/** Living course: expandable lessons in-chat + the quiz + the link that
 *  opens the same course in the living-courses engine (engineUrl is
 *  injected by the gateway). */
export default function CourseView({ spec }: { spec: CourseSpec }) {
  const lessons = Array.isArray(spec.lessons) ? spec.lessons : []
  const [open, setOpen] = useState<number | null>(0)
  if (!lessons.length) return null
  return (
    <div className="my-2 rounded-xl border border-line bg-surface p-3 dark:border-dark-surface dark:bg-dark-surface">
      {spec.title ? <div className="mb-2 text-[16px] font-bold leading-7">{spec.title}</div> : null}
      <div className="space-y-2">
        {lessons.map((ls, li) => {
          const isOpen = open === li
          return (
            <div key={li} className="rounded-lg bg-white dark:bg-dark-bg">
              <button
                onClick={() => setOpen(isOpen ? null : li)}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-start text-[15px] font-medium"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent/10 text-[13px] font-semibold text-accent">
                  {li + 1}
                </span>
                <span className="flex-1">{ls.title}</span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen ? (
                <div className="border-t border-line px-3 py-2 text-[15px] leading-7 dark:border-dark-surface">
                  {ls.text ? <p>{ls.text}</p> : null}
                  {ls.bullets && ls.bullets.length ? (
                    <ul className="mt-1 list-disc space-y-0.5 ps-5">
                      {ls.bullets.map((b, bi) => <li key={bi}>{b}</li>)}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
      {spec.questions && spec.questions.length ? (
        <div className="mt-3 border-t border-line pt-2 dark:border-dark-surface">
          <div className="mb-1 text-[14px] font-semibold text-muted dark:text-dark-muted">پوښتنې</div>
          <QuizView spec={{ questions: spec.questions }} />
        </div>
      ) : null}
      {spec.engineUrl ? (
        <a
          href={spec.engineUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex items-center justify-center gap-1.5 rounded-full bg-accent px-4 py-2.5 text-[14.5px] font-medium text-white"
        >
          <ExternalLink className="h-4 w-4" /> په ژوندي کورس کې یې خلاص کړه
        </a>
      ) : null}
    </div>
  )
}
