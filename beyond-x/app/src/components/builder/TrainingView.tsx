import { useState } from 'react'
import { Box, Btn, Note } from './panel-ui'

/** Training: adaptive Pashto drills (3 levels; 3 correct in a row →
 *  level up, a wrong answer → level down). Local only. */

interface Drill {
  q: string
  options: string[]
  a: number
}

const DRILLS: Drill[][] = [
  [
    { q: 'کتاب', options: ['book', 'pen', 'house', 'water'], a: 0 },
    { q: 'اوبه', options: ['fire', 'water', 'earth', 'sky'], a: 1 },
    { q: 'لمر', options: ['moon', 'star', 'sun', 'cloud'], a: 2 },
    { q: 'مور', options: ['father', 'mother', 'brother', 'sister'], a: 1 },
  ],
  [
    { q: 'زده کړه', options: ['learning', 'sleeping', 'eating', 'running'], a: 0 },
    { q: 'مینه', options: ['hate', 'love', 'anger', 'fear'], a: 1 },
    { q: 'ملګری', options: ['enemy', 'friend', 'teacher', 'student'], a: 1 },
    { q: 'ښوونځی', options: ['school', 'hospital', 'market', 'mosque'], a: 0 },
  ],
  [
    { q: 'پوهه', options: ['ignorance', 'knowledge', 'wealth', 'power'], a: 1 },
    { q: 'هڅه', options: ['effort', 'laziness', 'sleep', 'food'], a: 0 },
    { q: 'بریالیتوب', options: ['failure', 'success', 'beginning', 'end'], a: 1 },
    { q: 'زړورتیا', options: ['cowardice', 'bravery', 'silence', 'speed'], a: 1 },
  ],
]

export default function TrainingView() {
  const [level, setLevel] = useState(1)
  const [streak, setStreak] = useState(0)
  const [score, setScore] = useState(0)
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)

  const drill = DRILLS[level - 1][idx % 4]

  function pick(i: number) {
    if (picked !== null) return
    setPicked(i)
    if (i === drill.a) {
      setScore(score + 1)
      const s = streak + 1
      setStreak(s)
      if (s >= 3 && level < 3) {
        setLevel(level + 1)
        setStreak(0)
      }
    } else {
      setStreak(0)
      if (level > 1) setLevel(level - 1)
    }
  }

  return (
    <Box title="تمرین — پښتو زده کړه">
      <Note>
        کچه: {level} / 3 — پرله‌پسې سم: {streak} — نمرې: {score}
      </Note>
      <div className="text-center text-2xl font-bold text-ink dark:text-white">{drill.q}</div>
      <div className="grid grid-cols-2 gap-2">
        {drill.options.map((o, i) => (
          <button
            key={i}
            type="button"
            onClick={() => pick(i)}
            className={
              'rounded-xl border px-3 py-3 text-sm ' +
              (picked === null
                ? 'border-line bg-white text-ink dark:bg-[#3a3a3a] dark:text-white dark:border-[#555]'
                : i === drill.a
                  ? 'border-accent bg-accent text-white'
                  : i === picked
                    ? 'border-red-500 bg-red-100 text-red-700'
                    : 'border-line bg-white text-muted opacity-60 dark:bg-[#3a3a3a]')
            }
          >
            {o}
          </button>
        ))}
      </div>
      {picked !== null && (
        <div className="flex items-center gap-2">
          <Note>{picked === drill.a ? 'سم دی ✓' : 'غلط — سم ځواب: ' + drill.options[drill.a]}</Note>
          <Btn
            onClick={() => {
              setIdx(idx + 1)
              setPicked(null)
            }}
          >
            بله پوښتنه
          </Btn>
        </div>
      )}
    </Box>
  )
}
