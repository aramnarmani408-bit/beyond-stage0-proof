import { useState } from 'react'
import { ChevronDown, ExternalLink, Hammer } from 'lucide-react'
import type { CourseSpec } from '../../lib/lae-types'
import { COURSE_BUILD_EVENT } from '../../lib/lae-types'
import QuizView from './QuizView'

/** Living course: expandable lessons in-chat + the quiz + the link that
 *  opens the same course in the living-courses engine (engineUrl is
 *  injected by the gateway, only for a `created` course).
 *  Q2 (JD35): the three course states. A `not_created` or
 *  `available_on_request` course NEVER renders an active-execution link
 *  — it shows the build-on-request path instead (the button sends
 *  "دا کورس جوړ کړه: <title>" via the AppViews event channel). A state
 *  is absent on legacy specs, which were built courses: they count as
 *  `created`. Lessons/quiz still render when present — they are draft
 *  content, not an execution link. */
export default function CourseView({ spec }: { spec: CourseSpec }) {
  const lessons = Array.isArray(spec.lessons) ? spec.lessons : []
  const [open, setOpen] = useState<number | null>(0)
  const state = spec.state === 'not_created' || spec.state === 'available_on_request' ? spec.state : 'created'
  const isLive = state === 'created'
  const requestBuild = () => {
    window.dispatchEvent(new CustomEvent(COURSE_BUILD_EVENT, { detail: { title: spec.title } }))
  }
  if (!lessons.length && isLive) return null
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
      {isLive && spec.engineUrl ? (
        <a
          href={spec.engineUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex items-center justify-center gap-1.5 rounded-full bg-accent px-4 py-2.5 text-[14.5px] font-medium text-white"
        >
          <ExternalLink className="h-4 w-4" /> په ژوندي کورس کې یې خلاص کړه
        </a>
      ) : null}
      {!isLive ? (
        <div className="mt-3 rounded-lg bg-white p-3 dark:bg-dark-bg">
          <div className="text-[14.5px] leading-7 text-muted dark:text-dark-muted">
            {state === 'available_on_request'
              ? 'دا کورس د غوښتنې لپاره چمتو دی — لا نه دی جوړ شوی.'
              : 'دا کورس لا نه دی جوړ شوی.'}
          </div>
          <button
            onClick={requestBuild}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-full bg-accent px-4 py-2.5 text-[14.5px] font-medium text-white"
          >
            <Hammer className="h-4 w-4" /> کورس جوړ کړه
          </button>
        </div>
      ) : null}
    </div>
  )
}
