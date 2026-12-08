import { useMemo } from 'react'

import type { BrowsePage } from '../../lib/cap-browse'

import {
  Btn,
  Note,
  Card,
  Chip,
  PendingNote,
} from './panel-ui'

interface BrowsePageViewProps {
  page: BrowsePage
  expanded: boolean
  shown: string
  hasMore: boolean
  onToggle: () => void
  onOpen: (url: string) => void
  busy?: boolean
}

export default function BrowsePageView({
  page,
  expanded,
  shown,
  hasMore,
  onToggle,
  onOpen,
  busy = false,
}: BrowsePageViewProps) {
  const hostname = useMemo(() => {
    try {
      return new URL(page.url).hostname
    } catch {
      return page.url
    }
  }, [page.url])

  return (
    <section
      dir="rtl"
      className="min-w-0 space-y-3"
      aria-label="د ویب پاڼې لوستونکی"
    >
      <Card className="space-y-2">
        <h2 className="break-words text-base font-bold leading-7 text-ink dark:text-white">
          {page.title}
        </h2>

        <div className="flex flex-wrap items-center gap-1.5">
          <Chip>ژوندۍ ویب پاڼه</Chip>

          {page.browser_ms !== undefined && (
            <Chip>{page.browser_ms}ms</Chip>
          )}
        </div>

        <div className="overflow-hidden rounded-lg bg-surface p-2 dark:bg-[#303030]">
          <Note>سرچینه</Note>

          <a
            href={page.url}
            target="_blank"
            rel="noopener noreferrer"
            dir="ltr"
            className="mt-1 block break-all text-xs leading-5 text-accent underline decoration-accent/30 underline-offset-2"
          >
            {page.url}
          </a>

          <Note>{hostname}</Note>
        </div>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-ink dark:text-white">
            د پاڼې محتوا
          </h3>

          <Chip>متن</Chip>
        </div>

        {page.text ? (
          <>
            <article
              dir="auto"
              className="select-text overflow-wrap-anywhere whitespace-pre-wrap break-words text-sm leading-8 text-ink dark:text-[#e5e5e5]"
            >
              {shown}
            </article>

            {hasMore && (
              <Btn
                onClick={onToggle}
                className="w-full"
              >
                {expanded ? 'متن لنډ کړه' : 'بشپړ متن وګوره'}
              </Btn>
            )}
          </>
        ) : (
          <PendingNote>
            د دې پاڼې لپاره د لوستلو وړ متن نه دی ترلاسه شوی. کېدای شي پاڼه یوازې انځورونه، JavaScript یا د لاسرسي محدودیت ولري.
          </PendingNote>
        )}
      </Card>

      {page.links && page.links.length > 0 && (
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-ink dark:text-white">
              د پاڼې اړیکې
            </h3>

            <Chip>{page.links.length}</Chip>
          </div>

          <div className="space-y-2">
            {page.links.map((link, index) => (
              <button
                key={`${link.href}:${index}`}
                type="button"
                disabled={busy}
                onClick={() => onOpen(link.href)}
                className={[
                  'block w-full min-w-0 rounded-xl bg-surface p-3',
                  'text-right transition-colors hover:bg-accent/10',
                  'disabled:opacity-40 dark:bg-[#303030]',
                ].join(' ')}
              >
                <span className="block break-words text-sm font-medium text-accent">
                  {link.text || link.href}
                </span>

                <span
                  dir="ltr"
                  className="mt-1 block truncate text-left text-[10px] text-muted dark:text-[#aaa]"
                >
                  {link.href}
                </span>
              </button>
            ))}
          </div>
        </Card>
      )}

      {busy && (
        <PendingNote>
          بله ویب پاڼه پرانیستل کېږي...
        </PendingNote>
      )}

      <div className="px-1">
        <Note>
          د پاڼې متن د Gateway له ترلاسه شوي محتوا څخه ښودل کېږي؛ دا د اصلي ویب پاڼې د بشپړ بصري ډیزاین بدیل نه دی.
        </Note>
      </div>
    </section>
  )
}
