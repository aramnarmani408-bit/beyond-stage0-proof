import { useState } from 'react'
import { Box, Btn } from './panel-ui'

/** Lesson: a blackboard lesson with steps + a quiz at the end. */

const STEPS = [
  { t: 'اندازه څه ده؟', x: 'اندازه کول یعنې د یو څیز مقدار معلومول — لکه اوږدوالی، وزن، وخت.' },
  { t: 'د اوږدوالي واحدونه', x: 'متر (m) اصلي واحد دی؛ ۱ کیلومتر = ۱۰۰۰ متر؛ ۱ سانتي متر = ۰.۰۱ متر.' },
  { t: 'د وزن واحدونه', x: 'کیلوګرام (kg) اصلي واحد دی؛ ۱ کیلوګرام = ۱۰۰۰ ګرام.' },
  { t: 'د وخت واحدونه', x: 'ثانیه (s) اصلي واحد دی؛ ۱ دقیقه = ۶۰ ثانیې؛ ۱ ساعت = ۳۶۰۰ ثانیې.' },
]

const QUIZ = [
  { q: '۱ کیلومتر څو متره دی؟', options: ['100', '1000', '10', '10000'], a: 1 },
  { q: '۱ کیلوګرام څو ګرام دی؟', options: ['100', '10', '1000', '10000'], a: 2 },
  { q: '۱ ساعت څو ثانیې دی؟', options: ['60', '600', '3600', '360'], a: 2 },
]

export default function LessonView() {
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<number[]>([])
  const [done, setDone] = useState(false)

  const score = answers.reduce((s, a, i) => s + (a === QUIZ[i].a ? 1 : 0), 0)

  return (
    <Box title="درس — د فزیک اندازه کول">
      <div className="rounded-2xl bg-[#263238] p-4 text-white">
        <div className="mb-1 text-xs text-[#b0bec5]">
          لوح — ګام {Math.min(step + 1, STEPS.length)} / {STEPS.length}
        </div>
        {step < STEPS.length ? (
          <div className="space-y-2">
            <div className="text-lg font-bold">{STEPS[step].t}</div>
            <p className="text-sm leading-relaxed">{STEPS[step].x}</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="text-lg font-bold">پوښتنې</div>
            {QUIZ.map((qq, i) => (
              <div key={i} className="space-y-1">
                <div className="text-sm">{qq.q}</div>
                <div className="flex flex-wrap gap-1">
                  {qq.options.map((o, j) => (
                    <button
                      key={j}
                      type="button"
                      disabled={done}
                      onClick={() => setAnswers([...answers.slice(0, i), j, ...answers.slice(i + 1)])}
                      className={
                        'rounded-full px-3 py-1 text-xs ' +
                        (answers[i] === j ? 'bg-white text-[#263238]' : 'border border-[#78909c] text-white')
                      }
                    >
                      {o}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {done && (
              <div className="text-sm">
                نمرې: {score} / {QUIZ.length}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <Btn onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>
          مخکې
        </Btn>
        {step < STEPS.length - 1 && (
          <Btn primary onClick={() => setStep(step + 1)}>
            بل ګام
          </Btn>
        )}
        {step === STEPS.length - 1 && (
          <Btn primary onClick={() => setStep(STEPS.length)}>
            پوښتنو ته لاړ شه
          </Btn>
        )}
        {step >= STEPS.length && !done && (
          <Btn primary onClick={() => setDone(true)} disabled={answers.length < QUIZ.length}>
            وګوره
          </Btn>
        )}
        {done && (
          <Btn
            onClick={() => {
              setStep(0)
              setAnswers([])
              setDone(false)
            }}
          >
            بیا پیل کړه
          </Btn>
        )}
      </div>
    </Box>
  )
}
