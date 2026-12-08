import { useState } from 'react'

import {
  booksAsk,
  type BookResolveResult,
  type BookPageResult,
  type BookAskResult,
} from '../../lib/cap-books'

import {
  Btn,
  Area,
  Err,
  Note,
  Card,
  Chip,
  PendingNote,
} from './panel-ui'

interface BookReaderProps {
  resolved: BookResolveResult
  page: BookPageResult | null
  onPage: (page: number) => Promise<void>
  onBack: () => void
  busy: boolean
  error?: string
}

export default function BookReader({
  resolved,
  page,
  onPage,
  onBack,
  busy,
  error = '',
}: BookReaderProps) {
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState<BookAskResult | null>(null)
  const [asking, setAsking] = useState(false)
  const [askError, setAskError] = useState('')
  const [showSources, setShowSources] = useState(true)

  async function ask() {
    const q = question.trim()

    if (!q || asking || busy) return

    setAsking(true)
    setAskError('')
    setAnswer(null)

    try {
      const result = await booksAsk(
        q,
        resolved.ia,
        resolved.file,
      )

      setAnswer(result)
    } catch (e) {
      setAskError(
        e instanceof Error ? e.message : 'د کتاب پوښتنه ناکامه شوه',
      )
    } finally {
      setAsking(false)
    }
  }

  const totalPages = page?.totalPages || resolved.totalPagesEstimate || 0
  const currentPage = page?.page || 1

  return (
    <section
      dir="rtl"
      className="min-w-0 space-y-3 pb-5"
      aria-label="د کتاب لوستونکی"
    >
      <div className="flex items-center justify-between gap-2">
        <Btn onClick={onBack} disabled={busy}>
          ← بېرته پایلو ته
        </Btn>

        <Chip>کتاب لوستل</Chip>
      </div>

      <Card className="space-y-2">
        <h2 className="break-words text-base font-bold leading-7 text-ink dark:text-white">
          {resolved.title}
        </h2>

        <Note>
          {resolved.author.length
            ? resolved.author.join('، ')
            : 'لیکوال نه دی مشخص'}

          {resolved.language
            ? ` · ${resolved.language}`
            : ''}
        </Note>

        <div className="flex flex-wrap gap-1.5">
          {resolved.grade && (
            <Chip>
              {resolved.grade.pass
                ? 'د کیفیت ارزونه بریالۍ'
                : 'د کیفیت ارزونه کمزورې'}
            </Chip>
          )}

          {resolved.totalPagesEstimate > 0 && (
            <Chip>
              نږدې {resolved.totalPagesEstimate} مخونه
            </Chip>
          )}
        </div>
      </Card>

      {error && <Err msg={error} />}

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-ink dark:text-white">
            د کتاب اصلي متن
          </h3>

          {page && (
            <Chip>
              مخ {currentPage}
            </Chip>
          )}
        </div>

        {page ? (
          <>
            {page.chapter && (
              <div className="rounded-lg bg-surface px-3 py-2 text-xs font-semibold text-muted dark:bg-[#303030] dark:text-[#ccc]">
                {page.chapter}
              </div>
            )}

            <article
              dir="auto"
              lang="ps"
              className={[
                'select-text overflow-wrap-anywhere',
                'whitespace-pre-wrap break-words',
                'text-[15px] leading-8 text-ink',
                'dark:text-[#e8e8e8]',
              ].join(' ')}
            >
              {page.text || 'په دې مخ کې د لوستلو متن نشته.'}
            </article>

            <div className="border-t border-border pt-3 dark:border-[#444]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <Note>
                  مخ {currentPage}
                  {totalPages > 0 ? ` / ${totalPages}` : ''}
                </Note>

                <Note>
                  {busy ? 'مخ ترلاسه کېږي...' : 'اصلي سرچینه'}
                </Note>
              </div>

              <div className="flex items-center justify-between gap-2">
                <Btn
                  onClick={() => void onPage(currentPage + 1)}
                  disabled={
                    busy ||
                    (totalPages > 0 && currentPage >= totalPages)
                  }
                >
                  بل مخ ←
                </Btn>

                <Btn
                  onClick={() => void onPage(currentPage - 1)}
                  disabled={busy || currentPage <= 1}
                >
                  → مخکېنی مخ
                </Btn>
              </div>
            </div>
          </>
        ) : (
          <PendingNote>
            {busy
              ? 'د کتاب متن ترلاسه کېږي...'
              : 'د کتاب مخ تر اوسه نه دی ترلاسه شوی. بیا هڅه وکړئ.'}
          </PendingNote>
        )}
      </Card>

      <Card className="space-y-3">
        <div>
          <h3 className="text-sm font-bold text-ink dark:text-white">
            له کتاب څخه پوښتنه
          </h3>

          <Note>
            د همدې کتاب د محتوا په اړه پوښتنه وکړئ. ځواب به د ترلاسه شویو حوالو سره ښکاره شي.
          </Note>
        </div>

        <Area
          value={question}
          onChange={setQuestion}
          placeholder="د کتاب په اړه څه پوهېدل غواړئ؟"
          rows={3}
          maxLength={2000}
          disabled={asking}
          onKeyDown={(event) => {
            if (
              event.key === 'Enter' &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault()
              void ask()
            }
          }}
        />

        <div className="flex justify-end">
          <Btn
            primary
            onClick={() => void ask()}
            disabled={asking || busy || !question.trim()}
          >
            {asking ? 'ځواب لټول کېږي...' : 'پوښتنه وکړه'}
          </Btn>
        </div>

        {asking && (
          <PendingNote>
            د کتاب متن او اړوندې حوالې ارزول کېږي...
          </PendingNote>
        )}

        {askError && <Err msg={askError} />}

        {answer && (
          <div className="space-y-3 border-t border-border pt-3 dark:border-[#444]">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <Chip>ځواب</Chip>
                <span className="text-xs text-muted dark:text-[#aaa]">
                  د کتاب پر بنسټ
                </span>
              </div>

              <p
                dir="auto"
                className="whitespace-pre-wrap break-words text-sm leading-8 text-ink dark:text-white"
              >
                {answer.answer || 'د پوښتنې لپاره ځواب نه دی ترلاسه شوی.'}
              </p>
            </div>

            {answer.sources.length > 0 && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setShowSources((v) => !v)}
                  aria-expanded={showSources}
                  className="flex w-full items-center justify-between rounded-xl bg-surface p-3 text-sm font-semibold text-ink dark:bg-[#303030] dark:text-white"
                >
                  <span>
                    سرچینې او حوالې ({answer.sources.length})
                  </span>

                  <span>{showSources ? '−' : '+'}</span>
                </button>

                {showSources && (
                  <div className="space-y-2">
                    {answer.sources.map((source, index) => (
                      <div
                        key={`${source.page}:${index}`}
                        className="rounded-xl border border-border p-3 dark:border-[#444]"
                      >
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <Chip>
                            {source.type === 'quote'
                              ? 'عیني اقتباس'
                              : 'بیا بیان'}
                          </Chip>

                          <Chip>مخ {source.page}</Chip>
                        </div>

                        <blockquote
                          dir="auto"
                          className="whitespace-pre-wrap break-words border-r-2 border-accent pr-3 text-sm leading-7 text-ink dark:text-[#ddd]"
                        >
                          {source.excerpt}
                        </blockquote>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {answer.sources.length === 0 && (
              <PendingNote>
                د دې ځواب لپاره مشخصې مخیزې حوالې نه دي ترلاسه شوې. ځواب د مستند اقتباس په توګه مه ګڼئ.
              </PendingNote>
            )}
          </div>
        )}
      </Card>
    </section>
  )
}
