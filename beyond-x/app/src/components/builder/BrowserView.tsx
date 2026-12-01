import { useEffect, useState } from 'react'
import { searchWeb, browsePage, type SearchHit, type BrowsePage } from '../../lib/cap-browse'
import { Box, Btn, Input, Err, Note, PendingNote } from './panel-ui'
import BrowsePageView from './BrowsePageView'

/** Browser: live web search + page fetch, in-chat, with sources cited.
 *  Needs the app-facing /api/v1/x/search|browse routes (spec
 *  jd38-browse-gateway-spec.md); until the parent deploys them the
 *  view shows the honest "not wired yet" state. */

function isPending(e: unknown): boolean {
  return e instanceof Error && /NotFound|404/.test(e.message)
}

export default function BrowserView({ spec }: { spec: Record<string, unknown> }) {
  const [query, setQuery] = useState(String(spec.query ?? ''))
  const [url, setUrl] = useState(String(spec.url ?? ''))
  const [hits, setHits] = useState<SearchHit[] | null>(null)
  const [provider, setProvider] = useState('')
  const [page, setPage] = useState<BrowsePage | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [pending, setPending] = useState(false)
  const [expanded, setExpanded] = useState(false)

  async function doSearch(q: string) {
    if (!q.trim()) return
    setBusy(true)
    setErr('')
    setPending(false)
    try {
      const r = await searchWeb(q)
      setHits(r.results)
      setProvider(r.provider)
      if (!r.results.length) setErr(r.note || 'هېڅ پایله ونه موندل شوه.')
    } catch (e) {
      if (isPending(e)) setPending(true)
      else setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  async function openUrl(u: string) {
    if (!u.trim()) return
    setBusy(true)
    setErr('')
    setPending(false)
    setExpanded(false)
    try {
      const p = await browsePage(u, 'text')
      setPage(p)
      setUrl(p.url)
    } catch (e) {
      if (isPending(e)) setPending(true)
      else setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    const u = String(spec.url ?? '')
    const q = String(spec.query ?? '')
    if (u) openUrl(u)
    else if (q) doSearch(q)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const text = page?.text ?? ''
  const shown = expanded || text.length <= 4000 ? text : text.slice(0, 4000) + '…'

  return (
    <Box title="انټرنېټ — لټون او پاڼې">
      <div className="flex gap-2">
        <Input value={query} onChange={setQuery} placeholder="په انټرنېټ کې څه ولټوې؟" />
        <Btn primary onClick={() => doSearch(query)} disabled={busy}>
          {busy ? '…' : 'لټون'}
        </Btn>
      </div>
      <div className="flex gap-2">
        <Input value={url} onChange={setUrl} placeholder="https://…" />
        <Btn onClick={() => openUrl(url)} disabled={busy}>
          خلاص کړه
        </Btn>
      </div>
      {err && <Err msg={err} />}
      {pending && (
        <PendingNote>
          د انټرنېټ شاته سیستم لا نښلول شوی نه دی — دا تڼۍ به هغه وخت کار
          وکړي چې مور (parent) یې شاته سیستم ولګوي (ګیټوې ځانګړتیا:
          jd38-browse-gateway-spec.md).
        </PendingNote>
      )}
      {hits && (
        <div className="space-y-2">
          {provider && (
            <Note>سرچینه: {provider === 'none' ? 'لا کومه پلټونکې سرچینه نشته' : provider}</Note>
          )}
          {hits.map((h) => (
            <button
              key={h.url}
              type="button"
              onClick={() => openUrl(h.url)}
              className="block w-full rounded-xl border border-line bg-white p-3 text-right dark:bg-[#3a3a3a] dark:border-[#555]"
            >
              <div className="text-sm font-semibold text-accent">{h.title}</div>
              <div className="text-xs text-muted dark:text-[#a8a8a8]">{h.domain}</div>
              <div className="text-xs text-ink dark:text-white">{h.snippet}</div>
            </button>
          ))}
          {!hits.length && <Note>هېڅ پایله نشته — یوه URL په مستقیم ډول خلاصه کړه.</Note>}
        </div>
      )}
      {page && (
        <BrowsePageView
          page={page}
          expanded={expanded}
          shown={shown}
          hasMore={text.length > 4000}
          onToggle={() => setExpanded(!expanded)}
          onOpen={openUrl}
        />
      )}
    </Box>
  )
}
