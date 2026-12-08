import { useMemo, useState } from 'react'
import { Check, RotateCcw, X } from 'lucide-react'
import type { QuizSpec } from '../../lib/lae-types'

export default function QuizView({ spec }: { spec: QuizSpec }) {
  const questions = useMemo(() => {
    if (!Array.isArray(spec?.questions)) return []

    return spec.questions
      .filter((question) =>
        question &&
        typeof question.q === 'string' &&
        Array.isArray(question.options) &&
        question.options.length >= 2 &&
        question.options.length <= 8 &&
        Number.isInteger(question.answer) &&
        question.answer >= 0 &&
        question.answer < question.options.length,
      )
      .slice(0, 50)
  }, [spec])

  const [index, setIndex] = useState(0)
  const [answered, setAnswered] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [finished, setFinished] = useState(false)

  if (!questions.length) return null

  const question = questions[index]
  const reset = () => {
    setIndex(0)
    setAnswered(null)
    setScore(0)
    setFinished(false)
  }

  const choose = (optionIndex: number) => {
    if (answered !== null || finished) return

    setAnswered(optionIndex)
    if (optionIndex === question.answer) {
      setScore((value) => value + 1)
    }
  }

  const next = () => {
    if (index + 1 >= questions.length) {
      setFinished(true)
      return
    }
    setIndex((value) => value + 1)
    setAnswered(null)
  }

  return (
    <section className="my-2 rounded-xl border border-line bg-surface p-3 dark:border-dark-surface dark:bg-dark-surface">
      {finished ? (
        <div className="text-center">
          <h3 className="text-[16px] font-bold">
            پایله: {score} / {questions.length}
          </h3>
          <p className="mt-1 text-[13px] text-muted dark:text-dark-muted">
            {score === questions.length
              ? 'عالي! ټول ځوابونه سم دي.'
              : score >= questions.length / 2
                ? 'ښه کار دی! تمرین ته دوام ورکړه.'
                : 'بیا هڅه وکړه؛ له تمرین سره به ښه شې.'}
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[13px] dark:border-dark-surface"
          >
            <RotateCcw className="h-4 w-4" />
            بیا پیل
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2 text-[13px] text-muted dark:text-dark-muted">
            <span>پوښتنه {index + 1} / {questions.length}</span>
            <span>نمرې: {score}</span>
          </div>

          <div
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/10 dark:bg-white/10"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={questions.length}
            aria-valuenow={index + 1}
          >
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${((index + 1) / questions.length) * 100}%` }}
            />
          </div>

          <h3 className="mt-3 text-[15px] font-semibold leading-7">
            {question.q}
          </h3>

          <div className="mt-3 space-y-2">
            {question.options.map((option, optionIndex) => {
              const correct = optionIndex === question.answer
              const selected = answered === optionIndex
              const disabled = answered !== null

              const style = !disabled
                ? 'border-line bg-white hover:border-accent dark:border-dark-surface dark:bg-dark-bg'
                : correct
                  ? 'border-green-500 bg-green-50 dark:bg-green-950/30'
                  : selected
                    ? 'border-red-500 bg-red-50 dark:bg-red-950/30'
                    : 'border-line bg-white opacity-60 dark:border-dark-surface dark:bg-dark-bg'

              return (
                <button
                  key={optionIndex}
                  type="button"
                  disabled={disabled}
                  onClick={() => choose(optionIndex)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-start text-[14px] ${style}`}
                >
                  <span>{option}</span>
                  {disabled && correct && <Check className="h-4 w-4 shrink-0 text-green-600" />}
                  {disabled && selected && !correct && <X className="h-4 w-4 shrink-0 text-red-600" />}
                </button>
              )
            })}
          </div>

          {answered !== null && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-medium">
                {answered === question.answer
                  ? 'سم ځواب!'
                  : `سم ځواب: ${question.options[question.answer]}`}
              </p>
              <button
                type="button"
                onClick={next}
                className="rounded-full bg-black px-4 py-1.5 text-[13px] font-medium text-white dark:bg-white dark:text-black"
              >
                {index + 1 === questions.length ? 'پایله وګوره' : 'بله پوښتنه'}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
