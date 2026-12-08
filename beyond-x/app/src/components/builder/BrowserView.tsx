import { useEffect, useState } from 'react'

import {
  searchWeb,
  browsePage,
  validateBrowseUrl,
  type SearchHit,
  type BrowsePage,
} from '../../lib/cap-browse'

import BrowsePageView from './BrowsePageView'

import {
  Btn,
  Area,
  Err,
  Note,
  Card,
  Chip,
  PendingNote,
} from './panel-ui'

interface RecentPage {
  url: string
  title: string
}

export function BrowserView({
  onBack,
  initialQuery,
  initialUrl,
}: {
  onBack: () => void
  initialQuery?: string
  initialUrl?: string
}) {
  const [query, setQuery] = useState(initialUrl || initialQuery || '')
  const [results, setResults] = useState<SearchHit[]>([])
  const [page, setPage] = useState<BrowsePage | null>(null)

  const [provider, setProvider] = useState('')
  const [searchNote, setSearchNote] = useState<string | null>(null)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const [expanded, setExpanded] = useState(false)

  const [recent, setRecent] = useState<RecentPage[]>([])
  const [recentOpen, setRecentOpen] = useState(false)

  const [searched, setSearched] = useState(false)

  async function search() {
    const q = query.trim()

    if (!q || busy) return

    setBusy(true)
    setError('')
    setPage(null)
    setResults([])
    setProvider('')
    setSearchNote(null)
    setSearched(true)

    try {
      const response = await searchWeb(q)

      setResults(response.results)
      setProvider(response.provider)
      setSearchNote(response.note ?? null)
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'د ویب لټون ناکام شو',
      )
    } finally {
      setBusy(false)
    }
  }

  async function open(rawUrl: string) {
    if (busy) return

    setBusy(true)
    setError('')

    try {
      const url = validateBrowseUrl(rawUrl)

      const result = await browsePage(url)

      setPage(result)
      setExpanded(false)

      setRecent((previous) => {
        const next: RecentPage[] = [
          {
            url: result.url,
            title: result.title,
          },
          ...previous.filter((item) => item.url !== result.url),
        ]

        return next.slice(0, 10)
      })
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'ویب پاڼه پرانیستل نه شوه',
      )
    } finally {
      setBusy(false)
    }
  }

  function openDirectAddress() {
    if (!query.trim() || busy) return

    try {
      const url = validateBrowseUrl(query)

      void open(url)
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'د ویب پته ناسمه ده',
      )
    }
  }

  function openSearchResult(result: SearchHit) {
    void open(result.url)
  }

  // Preserve the live panel's mount behaviour: a spec URL opens at
  // once, otherwise a spec query searches at once. (React StrictMode
  // double-invokes this in dev only, as with the live version.)
  useEffect(() => {
    if (initialUrl) void open(initialUrl)
    else if (initialQuery) void search()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (page) {
    const text = page.text ?? ''
    const shown = expanded
      ? text
      : text.slice(0, 1600)

    const hasMore = text.length > 1600

    return (
      <div
        dir="rtl"
        className="min-w-0 space-y-3 pb-4"
      >
        <div className="flex items-center justify-between gap-2">
          <Btn
            onClick={() => {
              if (busy) return
              setPage(null)
              setError('')
            }}
            disabled={busy}
          >
            ← بېرته پایلو ته
          </Btn>

          <Chip>براوزر</Chip>
        </div>

        {error && <Err msg={error} />}

        <BrowsePageView
          page={page}
          expanded={expanded}
          shown={shown}
          hasMore={hasMore}
          onToggle={() => setExpanded((value) => !value)}
          onOpen={(url) => void open(url)}
          busy={busy}
        />

        {busy && (
          <PendingNote>
            نوې ویب پاڼه ترلاسه کېږي...
          </PendingNote>
        )}
      </div>
    )
  }

  return (
    <section
      dir="rtl"
      className="min-w-0 space-y-3 pb-4"
      aria-label="ژوندی ویب براوزر"
    >
      <div className="flex items-center justify-between gap-2">
        <Btn onClick={onBack}>
          ← بېرته
        </Btn>

        <Chip>ژوندی براوزر</Chip>
      </div>

      <div>
        <h2 className="text-lg font-bold text-ink dark:text-white">
          ویب براوزر
        </h2>

        <p className="mt-1 text-sm leading-6 text-muted dark:text-[#aaa]">
          ویب وپلټئ، حقیقي پاڼې پرانیزئ او د هغوی متن ولولئ.
        </p>
      </div>

      <Card className="space-y-3">
        <Area
          value={query}
          onChange={setQuery}
          placeholder="د موضوع نوم یا ویب پته ولیکئ..."
          rows={2}
          maxLength={2048}
          disabled={busy}
          onKeyDown={(event) => {
            if (
              event.key === 'Enter' &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault()

              if (
                /^https?:\/\//i.test(query.trim())
              ) {
                openDirectAddress()
              } else {
                void search()
              }
            }
          }}
        />

        <div className="flex flex-wrap gap-2">
          <Btn
            primary
            onClick={() => void search()}
            disabled={busy || !query.trim()}
          >
            لټون
          </Btn>

          <Btn
            onClick={openDirectAddress}
            disabled={
              busy ||
              !/^https?:\/\//i.test(query.trim())
            }
          >
            پته پرانیزه
          </Btn>

          <Btn
            onClick={() => setRecentOpen((value) => !value)}
            disabled={busy || recent.length === 0}
          >
            وروستۍ پاڼې ({recent.length})
          </Btn>
        </div>

        <Note>
          د مستقیمې پتې لپاره د https:// یا http:// سره پته ولیکئ.
        </Note>
      </Card>

      {error && <Err msg={error} />}

      {busy && (
        <PendingNote>
          غوښتنه Gateway ته لېږل شوې ده. د شبکې د سرعت له مخې لږ انتظار وکړئ...
        </PendingNote>
      )}

      {provider && (
        <div className="flex items-center gap-2">
          <Chip>لټون چمتو کوونکی</Chip>

          <Note>{provider}</Note>
        </div>
      )}

      {searchNote && (
        <PendingNote>
          {searchNote}
        </PendingNote>
      )}

      {recentOpen && recent.length > 0 && (
        <Card className="space-y-2">
          <h3 className="text-sm font-semibold text-ink dark:text-white">
            وروستۍ پاڼې
          </h3>

          {recent.map((item) => (
            <button
              key={item.url}
              type="button"
              disabled={busy}
              onClick={() => void open(item.url)}
              className="block w-full min-w-0 rounded-lg bg-surface p-2 text-right hover:bg-accent/10 disabled:opacity-50 dark:bg-[#303030]"
            >
              <span className="block truncate text-sm font-medium text-ink dark:text-white">
                {item.title}
              </span>

              <span
                dir="ltr"
                className="mt-1 block truncate text-left text-[10px] text-muted dark:text-[#aaa]"
              >
                {item.url}
              </span>
            </button>
          ))}
        </Card>
      )}

      {!busy && results.length > 0 && (
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-ink dark:text-white">
            د لټون پایلې
          </h3>

          <Note>{results.length} پایلې</Note>
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-2">
          {results.map((result, index) => (
            <Card
              key={`${result.url}:${index}`}
              onClick={() => openSearchResult(result)}
              disabled={busy}
              className="space-y-2"
            >
              <h3 className="break-words text-sm font-semibold leading-6 text-ink dark:text-white">
                {result.title}
              </h3>

              <div
                dir="ltr"
                className="break-all text-left text-xs text-accent"
              >
                {result.url}
              </div>

              {result.snippet && (
                <p
                  dir="auto"
                  className="break-words text-xs leading-6 text-muted dark:text-[#aaa]"
                >
                  {result.snippet}
                </p>
              )}

              <div className="flex flex-wrap gap-1.5">
                {result.domain && (
                  <Chip>{result.domain}</Chip>
                )}

                {result.rank > 0 && (
                  <Chip>شمېره {result.rank}</Chip>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {!busy && searched && results.length === 0 && !error && (
        <PendingNote>
          د دې لټون لپاره هېڅ حقیقي پایله نه ده ترلاسه شوې.

          {provider
            ? ' د چمتو کوونکي پایلې تشې دي.'
            : ' د لټون چمتو کوونکی ښايي لا نه وي نښلول شوی.'}

          {' '}هیڅ مصنوعي پایله نه ښودل کېږي.
        </PendingNote>
      )}

      {!searched && (
        <Card className="space-y-2">
          <h3 className="text-sm font-semibold text-ink dark:text-white">
            څنګه کار کوي؟
          </h3>

          <Note>
            د موضوع نوم ولیکئ او لټون وکړئ، یا د یوې حقیقي ویب پاڼې پته ورکړئ. د پاڼې متن د موجود Gateway له لارې ترلاسه کېږي.
          </Note>

          <Note>
            که د لټون Provider نه وي نښلول شوی، د لټون پایلې به خالي وي. د پاڼې مستقیم پرانیستل جلا فعالیت دی.
          </Note>
        </Card>
      )}
    </section>
  )
}

/**
 * BuilderView adapter (#16316 reconciliation).
 * Live main renders panels as <BrowserView spec={s} /> with no callback
 * (MessageBubble passes only doing + doingSpec; there is no back
 * channel for any panel). spec.url / spec.query seed and auto-run, as
 * the live panel did; the top-level back button is a no-op until a
 * back/close channel exists.
 */
export default function BrowserViewPanel({
  spec,
}: {
  spec: Record<string, unknown>
}) {
  const query = typeof spec.query === 'string' ? spec.query : ''
  const url = typeof spec.url === 'string' ? spec.url : ''

  return (
    <BrowserView
      onBack={() => {}}
      initialQuery={query || undefined}
      initialUrl={url || undefined}
    />
  )
}
