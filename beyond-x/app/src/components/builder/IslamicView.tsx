import { useState } from 'react'
import { islamicAsk, type IslamicAskResult } from '../../lib/cap-islamic'
import { Box, Btn, Area, Err, Note } from './panel-ui'
import QuranView from './QuranView'
import HadithView from './HadithView'

/** Islamic: Quran search + ayah + Hadith by collection + number +
 *  ask (cited answers). Quran text is fetched live, never hand-typed. */

type Tab = 'quran' | 'hadith' | 'ask'
const TAB_LABEL: Record<Tab, string> = { quran: 'قرآن', hadith: 'حدیث', ask: 'پوښتنه' }

export default function IslamicView({ spec }: { spec: Record<string, unknown> }) {
  const [tab, setTab] = useState<Tab>('quran')
  const [q, setQ] = useState(String(spec.prompt ?? ''))
  const [askR, setAskR] = useState<IslamicAskResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function ask() {
    if (!q.trim()) return
    setBusy(true)
    setErr('')
    try {
      setAskR(await islamicAsk(q))
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box title="اسلامي — قرآن، حدیث، پوښتنه">
      <div className="flex flex-wrap gap-1">
        {(['quran', 'hadith', 'ask'] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={
              'rounded-full px-3 py-1.5 text-xs ' +
              (tab === t ? 'bg-accent text-white' : 'border border-line bg-white text-ink dark:bg-[#3a3a3a] dark:text-white dark:border-[#555]')
            }
          >
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>
      {tab === 'quran' && <QuranView initial={q} />}
      {tab === 'hadith' && <HadithView />}
      {tab === 'ask' && (
        <div className="space-y-2">
          <Area value={q} onChange={setQ} placeholder="اسلامي پوښتنه ولیکه…" rows={2} />
          <Btn primary onClick={ask} disabled={busy}>
            پوښتنه وکړه
          </Btn>
          {err && <Err msg={err} />}
          {askR && (
            <div className="space-y-1">
              <p className="text-sm leading-relaxed text-ink dark:text-white">{askR.text}</p>
              {askR.sources.map((s, i) => (
                <div key={i} className="text-xs text-muted dark:text-[#a8a8a8]">
                  {s}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <Note>قرآن متن د AlQuran Cloud څخه ژوندی راځي — هېڅکله په لاس نه لیکل کېږي. فقه یوازې له باوري کتابونو، X فتوا نه ورکوي.</Note>
    </Box>
  )
}
