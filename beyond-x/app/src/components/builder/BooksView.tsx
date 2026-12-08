import { useMemo, useState } from 'react'

import {
  booksSearch,
  booksResolve,
  booksPage,
  type BookSearchHit,
  type BookResolveResult,
  type BookPageResult,
} from '../../lib/cap-books'

import BookReader from './BookReader'
import {
  Btn,
  Area,
  Err,
  Note,
  Card,
  Chip,
  PendingNote,
} from './panel-ui'

function hamimFirst(a: BookSearchHit, b: BookSearchHit): number {
  const aText = `${a.title} ${a.author.join(' ')} ${a.source ?? ''}`
  const bText = `${b.title} ${b.author.join(' ')} ${b.source ?? ''}`

  const aHamim = /حمیم|hamim/i.test(aText)
  const bHamim = /حمیم|hamim/i.test(bText)

  if (aHamim && !bHamim) return -1
  if (!aHamim && bHamim) return 1

  return 0
}

export function BooksView({
  onBack,
  initialQuery,
}: {
  onBack: () => void
  initialQuery?: string
}) {
  const [query, setQuery] = useState(initialQuery ?? '')
  const [results, setResults] = useState<BookSearchHit[]>([])
  const [resolved, setResolved] = useState<BookResolveResult | null>(null)
  const [page, setPage] = useState<BookPageResult | null>(null)

  const [busy, setBusy] = useState(false)
  const [openingId, setOpeningId] = useState('')
  const [error, setError] = useState('')
  const [searched, setSearched] = useState(false)
  const [count, setCount] = useState(0)

  const orderedResults = useMemo(
    () => [...results].sort(hamimFirst),
    [results],
  )

  async function search() {
    const q = query.trim()

    if (!q || busy) return

    setBusy(true)
    setError('')
    setSearched(true)
    setResolved(null)
    setPage(null)
    setResults([])
    setCount(0)

    try {
      const response = await booksSearch(q)

      setResults(response.results)
      setCount(response.numFound)
    } catch (e) {
      setResults([])
      setError(
        e instanceof Error ? e.message : 'نامعلومه تېروتنه',
      )
    } finally {
      setBusy(false)
    }
  }

  async function openBook(book: BookSearchHit) {
    if (busy) return

    setBusy(true)
    setOpeningId(book.ia)
    setError('')
    setPage(null)

    try {
      const file = book.file || book.download || undefined

      const result = await booksResolve(book.ia, file)

      setResolved(result)

      try {
        const firstPage = await booksPage(
          result.ia,
          result.file,
          1,
        )

        setPage(firstPage)
      } catch (e) {
        // Keep the real resolved book open even if its first
        // page temporarily fails. The reader shows the error.
        setError(
          e instanceof Error ? e.message : 'د لومړي مخ ترلاسه کول ناکام شول',
        )
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'کتاب پرانیستل نه شول',
      )
    } finally {
      setBusy(false)
      setOpeningId('')
    }
  }

  async function goPage(number: number) {
    if (!resolved || busy) return

    const target = Math.max(1, number)

    if (page && target === page.page) return

    setBusy(true)
    setError('')

    try {
      const next = await booksPage(
        resolved.ia,
        resolved.file,
        target,
      )

      setPage(next)
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'مخ ترلاسه نه شو',
      )
    } finally {
      setBusy(false)
    }
  }

  if (resolved) {
    return (
      <BookReader
        resolved={resolved}
        page={page}
        onPage={goPage}
        onBack={() => {
          if (busy) return
          setResolved(null)
          setPage(null)
          setError('')
        }}
        busy={busy}
        error={error}
      />
    )
  }

  return (
    <section
      dir="rtl"
      className="min-w-0 space-y-3 pb-4"
      aria-label="د کتابونو کتابتون"
    >
      <div className="flex items-center justify-between gap-2">
        <Btn onClick={onBack}>← بېرته</Btn>

        <Chip>د کتابونو کتابتون</Chip>
      </div>

      <div>
        <h2 className="text-lg font-bold text-ink dark:text-white">
          کتابونه
        </h2>

        <p className="mt-1 text-sm leading-6 text-muted dark:text-[#aaa]">
          اصلي کتابونه ومومئ، ولولئ او له متن څخه پوښتنې وکړئ.
        </p>
      </div>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-ink dark:text-white">
            د کتاب لټون
          </span>

          <Chip>حمیم لومړیتوب</Chip>
        </div>

        <Area
          value={query}
          onChange={setQuery}
          placeholder="د کتاب نوم یا لیکوال ولیکئ..."
          rows={2}
          maxLength={300}
          disabled={busy}
          onKeyDown={(event) => {
            if (
              event.key === 'Enter' &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault()
              void search()
            }
          }}
        />

        <div className="flex items-center justify-between gap-2">
          <Note>د بېلګې په توګه: حمیم، خوشحال خان خټک</Note>

          <Btn
            primary
            onClick={search}
            disabled={busy || !query.trim()}
          >
            {busy ? 'لټون کېږي...' : 'لټون'}
          </Btn>
        </div>
      </Card>

      {error && <Err msg={error} />}

      {busy && (
        <PendingNote>
          د کتابونو معلومات له سرچینې ترلاسه کېږي...
        </PendingNote>
      )}

      {!busy && searched && !error && results.length > 0 && (
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-ink dark:text-white">
            د لټون پایلې
          </span>

          <Note>
            {count} موندل شوي
          </Note>
        </div>
      )}

      {orderedResults.length > 0 && (
        <div className="space-y-2">
          {orderedResults.map((book) => {
            const isOpening = openingId === book.ia

            return (
              <Card
                key={`${book.ia}:${book.id}`}
                onClick={() => void openBook(book)}
                disabled={busy}
                className="space-y-2"
              >
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="break-words text-sm font-semibold leading-6 text-ink dark:text-white">
                      {book.title}
                    </h3>

                    <p className="mt-1 break-words text-xs leading-5 text-muted dark:text-[#aaa]">
                      {book.author.length > 0
                        ? book.author.join('، ')
                        : 'لیکوال نه دی مشخص'}
                    </p>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {book.language && (
                        <Chip>{book.language}</Chip>
                      )}

                      {book.source && (
                        <Chip>{book.source}</Chip>
                      )}

                      {book.grade && (
                        <Chip>
                          {book.grade.pass
                            ? 'د کیفیت ارزونه: بریالۍ'
                            : 'د کیفیت ارزونه: کمزورې'}
                        </Chip>
                      )}

                      {book.downloads !== undefined && (
                        <Chip>
                          {book.downloads} ډاونلوډ
                        </Chip>
                      )}

                      {/حمیم|hamim/i.test(
                        `${book.title} ${book.author.join(' ')}`,
                      ) && (
                        <Chip>حمیم</Chip>
                      )}
                    </div>
                  </div>

                  <span
                    className="shrink-0 text-lg text-accent"
                    aria-hidden="true"
                  >
                    {isOpening ? '…' : '‹'}
                  </span>
                </div>

                {isOpening && (
                  <Note>کتاب پرانیستل کېږي...</Note>
                )}
              </Card>
            )
          })}
        </div>
      )}

      {!busy && searched && !error && results.length === 0 && (
        <PendingNote>
          د دې لټون لپاره کوم کتاب ونه موندل شو. د کتاب نوم یا د لیکوال نوم بدل کړئ.
        </PendingNote>
      )}

      {!searched && (
        <PendingNote>
          د کتاب نوم ولیکئ. پایلې به یوازې د حقیقي کتابونو له سرچینې څخه ترلاسه کېږي.
        </PendingNote>
      )}
    </section>
  )
}

/**
 * BuilderView adapter (#16316 reconciliation).
 * Live main renders panels as <BooksView spec={s} /> with no callback
 * (MessageBubble passes only doing + doingSpec; there is no back
 * channel for any panel). spec.prompt seeds the search box, as the
 * live panel did; the top-level back button is a no-op until a
 * back/close channel exists. The in-view back (reader -> results)
 * works: BooksView supplies it itself.
 */
export default function BooksViewPanel({
  spec,
}: {
  spec: Record<string, unknown>
}) {
  const prompt = typeof spec.prompt === 'string' ? spec.prompt : ''

  return <BooksView onBack={() => {}} initialQuery={prompt || undefined} />
}
