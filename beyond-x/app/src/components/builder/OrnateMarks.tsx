import { Note } from './panel-ui'

/** Ornate-book bookmarks (localStorage), list + open. */

export interface Mark {
  label: string
  kind: 'quran' | 'hadith'
  a: number
  b: number
  c: string
}

const MARKS_KEY = 'beyondx-bookmarks-v1'

export function loadMarks(): Mark[] {
  try {
    const raw = localStorage.getItem(MARKS_KEY)
    return raw ? (JSON.parse(raw) as Mark[]) : []
  } catch {
    return []
  }
}

export function storeMarks(marks: Mark[]): void {
  try {
    localStorage.setItem(MARKS_KEY, JSON.stringify(marks))
  } catch {
    /* ignore */
  }
}

export function MarksList({ marks, onOpen }: { marks: Mark[]; onOpen: (m: Mark) => void }) {
  if (!marks.length) return null
  return (
    <div className="space-y-1">
      <Note>نښې:</Note>
      {marks.map((m) => (
        <button
          key={m.label}
          type="button"
          onClick={() => onOpen(m)}
          className="block w-full rounded-xl border border-line bg-white p-2 text-right text-sm text-accent dark:bg-[#3a3a3a] dark:border-[#555]"
        >
          {m.label}
        </button>
      ))}
    </div>
  )
}
