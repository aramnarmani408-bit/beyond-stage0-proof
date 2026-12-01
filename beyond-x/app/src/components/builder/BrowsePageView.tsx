import type { BrowsePage } from '../../lib/cap-browse'
import { Btn, Note } from './panel-ui'

/** Fetched page: title, source citation, text (expandable), links. */

export default function BrowsePageView({
  page,
  expanded,
  shown,
  hasMore,
  onToggle,
  onOpen,
}: {
  page: BrowsePage
  expanded: boolean
  shown: string
  hasMore: boolean
  onToggle: () => void
  onOpen: (url: string) => void
}) {
  return (
    <div className="space-y-2">
      <div className="text-sm font-semibold text-ink dark:text-white">{page.title}</div>
      <Note>
        سرچینه: {page.url}
        {page.browser_ms !== undefined ? ` — ${page.browser_ms}ms` : ''}
      </Note>
      <p dir="auto" className="whitespace-pre-wrap text-sm leading-relaxed text-ink dark:text-white">
        {shown}
      </p>
      {hasMore && <Btn onClick={onToggle}>{expanded ? 'لنډ کړه' : 'نور وګوره'}</Btn>}
      {page.links && page.links.length > 0 && (
        <div className="space-y-1">
          <Note>اړیکې:</Note>
          {page.links.slice(0, 10).map((l) => (
            <button
              key={l.href}
              type="button"
              onClick={() => onOpen(l.href)}
              className="block w-full truncate text-left text-xs text-accent"
              dir="ltr"
            >
              {l.text || l.href}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
