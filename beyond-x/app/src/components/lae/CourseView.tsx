import { useState } from 'react'
import { BookOpen, ChevronDown, ExternalLink, GraduationCap, Play } from 'lucide-react'
import type { CourseSpec } from '../../lib/lae-types'
import { COURSE_BUILD_EVENT } from '../../lib/lae-types'
import QuizView from './QuizView'

export default function CourseView({ spec }: { spec: CourseSpec }) {
  const lessons = Array.isArray(spec?.lessons) ? spec.lessons.slice(0, 40) : []
  const [open, setOpen] = useState<number | null>(lessons.length ? 0 : null)
  const [showQuiz, setShowQuiz] = useState(false)

  if (!spec || (!lessons.length && !spec.title)) return null

  const state = spec.state ?? 'created'
  // Live-main behaviour (JD35 Q2): BOTH non-live states show the
  // build-on-request path. The delivered file only offered the button
  // for available_on_request, stranding not_created courses with no
  // action at all.
  const canRequestBuild = state === 'available_on_request' || state === 'not_created'

  const requestBuild = () => {
    if (!canRequestBuild || typeof window === 'undefined') return

    window.dispatchEvent(
      new CustomEvent(COURSE_BUILD_EVENT, {
        detail: { title: String(spec.title || '').slice(0, 200) },
      }),
    )
  }

  return (
    <section className="my-2 rounded-xl border border-line bg-surface p-3 dark:border-dark-surface dark:bg-dark-surface">
      <div className="flex items-center gap-2 text-[15.5px] font-semibold leading-7">
        <GraduationCap className="h-5 w-5 shrink-0" />
        <h3>{spec.title || 'د زده کړې کورس'}</h3>
      </div>

      {canRequestBuild && (
        <p className="mt-1 text-[13px] text-muted dark:text-dark-muted">
          دا کورس لا نه دی جوړ شوی؛ د جوړولو غوښتنه یې کولای شئ.
        </p>
      )}

      {state === 'not_created' && (
        <p className="mt-1 text-[13px] text-muted dark:text-dark-muted">
          دا کورس اوس نه دی جوړ شوی.
        </p>
      )}

      {lessons.length > 0 && (
        <div className="mt-2 space-y-2">
          {lessons.map((lesson, index) => {
            const expanded = open === index
            return (
              <article
                key={`${index}-${lesson.title}`}
                className="overflow-hidden rounded-lg border border-line bg-white dark:border-dark-surface dark:bg-dark-bg"
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpen(expanded ? null : index)}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-start text-[14px] font-medium"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <BookOpen className="h-4 w-4 shrink-0 text-muted dark:text-dark-muted" />
                    <span>{index + 1}. {lesson.title || `درس ${index + 1}`}</span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
                  />
                </button>

                {expanded && (
                  <div className="border-t border-line px-3 py-2 text-[14px] leading-7 dark:border-dark-surface">
                    {lesson.text ? (
                      <p className="whitespace-pre-wrap">{lesson.text}</p>
                    ) : null}

                    {Array.isArray(lesson.bullets) && lesson.bullets.length > 0 && (
                      <ul className="mt-1 list-disc space-y-1 ps-5">
                        {lesson.bullets.slice(0, 30).map((bullet, bulletIndex) => (
                          <li key={bulletIndex}>{bullet}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {canRequestBuild && (
        <button
          type="button"
          onClick={requestBuild}
          className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-black px-4 py-2 text-[13px] font-medium text-white dark:bg-white dark:text-black"
        >
          <Play className="h-4 w-4" />
          کورس جوړ کړه
        </button>
      )}

      {Array.isArray(spec.questions) && spec.questions.length > 0 && (
        <div className="mt-3">
          <button
            type="button"
            aria-expanded={showQuiz}
            onClick={() => setShowQuiz((value) => !value)}
            className="rounded-full border border-line px-3 py-1.5 text-[13px] dark:border-dark-surface"
          >
            {showQuiz ? 'پوښتنې پټې کړه' : 'د تمرین پوښتنې وښایه'}
          </button>

          {showQuiz && <QuizView spec={{ questions: spec.questions }} />}
        </div>
      )}

      {/* Live-main restoration: a CREATED course carries engineUrl
          (injected by the gateway) — the link that opens the same
          course in the living-courses engine. The delivered file
          dropped it entirely, so a built course had no way to open. */}
      {state === 'created' && spec.engineUrl ? (
        <a
          href={spec.engineUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex items-center justify-center gap-1.5 rounded-full bg-accent px-4 py-2.5 text-[14.5px] font-medium text-white"
        >
          <ExternalLink className="h-4 w-4" /> په ژوندي کورس کې یې خلاص کړه
        </a>
      ) : null}
    </section>
  )
}
