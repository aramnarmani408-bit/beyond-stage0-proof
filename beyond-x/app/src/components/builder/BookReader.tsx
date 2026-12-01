import { useState } from 'react'
import { booksAsk, type BookResolveResult, type BookPageResult, type BookAskResult } from '../../lib/cap-books'
import { Btn, Area, Err, Note } from './panel-ui'

/** Open book: page reader (prev/next) + ask the book (cited). */

export default function BookReader({
  resolved,
  page,
  onPage,
  onBack,
  busy,
}: {
  resolved: BookResolveResult
  page: BookPageResult | null
  onPage: (n: number) => Promise<void>
  onBack: () => void
  busy: boolean
}) {
  const [askQ, setAskQ] = useState('')
  const [askR, setAskR] = useState<BookAskResult | null>(null)
  const [askBusy, setAskBusy] = useState(false)
  const [err, setErr] = useState('')

  async function ask() {
    if (!askQ.trim()) return
    setAskBusy(true)
    setErr('')
    try {
      setAskR(await booksAsk(askQ, resolved.ia, resolved.file))
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setAskBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <Btn onClick={onBack}>← بېرته پایلو ته</Btn>
      <div className="text-sm font-semibold text-ink dark:text-white">{resolved.title}</div>
      <Note>
        {(resolved.author || []).join('، ')} — {resolved.language}
        {resolved.grade ? ` — درجه: ${resolved.grade.pass ? 'سم' : 'کمزوری'}` : ''}
        {resolved.totalPagesEstimate ? ` — ~${resolved.totalPagesEstimate} مخونه` : ''}
      </Note>
      {page && (
        <div className="space-y-2">
          <p dir="auto" className="whitespace-pre-wrap text-sm leading-relaxed text-ink dark:text-white">
            {page.text}
          </p>
          <div className="flex items-center gap-2">
            <Btn onClick={() => onPage(page.page - 1)} disabled={busy || page.page <= 1}>
              مخکې
            </Btn>
            <Note>
              مخ {page.page} / {page.totalPages}
              {page.chapter ? ` — ${page.chapter}` : ''}
            </Note>
            <Btn onClick={() => onPage(page.page + 1)} disabled={busy || page.page >= page.totalPages}>
              بل
            </Btn>
          </div>
        </div>
      )}
      <Area value={askQ} onChange={setAskQ} placeholder="له کتابه پوښتنه وکړه…" rows={2} />
      <Btn primary onClick={ask} disabled={askBusy || !askQ.trim()}>
        پوښتنه وکړه
      </Btn>
      {err && <Err msg={err} />}
      {askR && (
        <div className="space-y-1">
          <p className="text-sm leading-relaxed text-ink dark:text-white">{askR.text}</p>
          {askR.sources.map((s, i) => (
            <div key={i} className="rounded-xl bg-surface p-2 text-xs text-muted dark:bg-[#3a3a3a] dark:text-[#a8a8a8]">
              {s.type} — {s.page}: {s.excerpt}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
