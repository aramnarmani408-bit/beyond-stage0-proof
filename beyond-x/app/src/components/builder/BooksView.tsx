import { useState } from 'react'
import {
  booksSearch,
  booksResolve,
  booksPage,
  type BookHit,
  type BookResolveResult,
  type BookPageResult,
} from '../../lib/cap-books'
import { Box, Btn, Input, Err, Note } from './panel-ui'
import BookReader from './BookReader'

/** Books: search Open Library → resolve (archive.org) → read pages →
 *  ask the book (answers cite the page + excerpt). */

export default function BooksView({ spec }: { spec: Record<string, unknown> }) {
  const [q, setQ] = useState(String(spec.prompt ?? ''))
  const [hits, setHits] = useState<BookHit[] | null>(null)
  const [numFound, setNumFound] = useState(0)
  const [resolved, setResolved] = useState<BookResolveResult | null>(null)
  const [page, setPage] = useState<BookPageResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function search() {
    if (!q.trim()) return
    setBusy(true)
    setErr('')
    setResolved(null)
    setPage(null)
    try {
      const r = await booksSearch(q)
      setHits(r.results)
      setNumFound(r.numFound)
      if (!r.results.length) setErr('هېڅ کتاب ونه موندل شو — بله کلمه هڅه وکړه.')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  async function openBook(h: BookHit) {
    const ia = h.ia?.[0]
    if (!ia) {
      setErr('د دې کتاب لپاره archive.org کاپي نشته.')
      return
    }
    setBusy(true)
    setErr('')
    try {
      const r = await booksResolve(ia, '')
      setResolved(r)
      setPage(await booksPage(r.ia, r.file, 1))
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  async function goPage(n: number) {
    if (!resolved) return
    setBusy(true)
    setErr('')
    try {
      setPage(await booksPage(resolved.ia, resolved.file, n))
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box title="کتابونه — لټون، لوستل، پوښتنه">
      <div className="flex gap-2">
        <Input value={q} onChange={setQ} placeholder="د کتاب نوم یا لیکوال…" />
        <Btn primary onClick={search} disabled={busy}>
          {busy ? '…' : 'لټون'}
        </Btn>
      </div>
      {err && <Err msg={err} />}
      {hits && !resolved && (
        <div className="space-y-2">
          {numFound > 0 && <Note>{numFound.toLocaleString('en')} پایلې</Note>}
          {hits.map((h) => (
            <button
              key={h.key}
              type="button"
              onClick={() => openBook(h)}
              className="block w-full rounded-xl border border-line bg-white p-3 text-right dark:bg-[#3a3a3a] dark:border-[#555]"
            >
              <div className="text-sm font-semibold text-ink dark:text-white">{h.title}</div>
              <div className="text-xs text-muted dark:text-[#a8a8a8]">
                {(h.author || []).join('، ')}
                {h.year ? ` — ${h.year}` : ''}
              </div>
            </button>
          ))}
        </div>
      )}
      {resolved && (
        <BookReader
          resolved={resolved}
          page={page}
          onPage={goPage}
          onBack={() => {
            setResolved(null)
            setPage(null)
          }}
          busy={busy}
        />
      )}
    </Box>
  )
}
