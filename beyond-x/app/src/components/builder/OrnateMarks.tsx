import { Note } from './panel-ui'

interface OrnateMarksProps {
  label?: string
}

export function OrnateMarks({
  label = 'زینتي بېلوونکی',
}: OrnateMarksProps) {
  return (
    <div
      role="img"
      aria-label={label}
      className="flex w-full items-center gap-3 py-2 text-[#c8a24a]"
    >
      <span className="h-px flex-1 bg-[#c8a24a]/60" />
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M12 1.5 L14.5 9.5 L22.5 12 L14.5 14.5 L12 22.5 L9.5 14.5 L1.5 12 L9.5 9.5 Z"
          fill="currentColor"
        />
        <circle
          cx="12"
          cy="12"
          r="2"
          fill="#f7f1dd"
        />
      </svg>
      <span className="h-px flex-1 bg-[#c8a24a]/60" />
    </div>
  )
}

/** Preserved live behaviour (not in the delivered design): Ornate-book
 *  bookmarks in localStorage, used by the preserved Ornate book panel
 *  (default export of OrnateView.tsx). Kept verbatim from live main. */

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
