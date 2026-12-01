import { useState } from 'react'
import { quranSearch, quranAyah, type QuranHit, type QuranAyahResult } from '../../lib/cap-islamic'
import { Btn, Input, Err, Note } from './panel-ui'

/** Quran search + ayah (verbatim Uthmani, fetched live from the gateway). */

export default function QuranView({ initial }: { initial: string }) {
  const [q, setQ] = useState(initial)
  const [hits, setHits] = useState<QuranHit[] | null>(null)
  const [ayah, setAyah] = useState<QuranAyahResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function searchQuran() {
    if (!q.trim()) return
    setBusy(true)
    setErr('')
    setAyah(null)
    try {
      const r = await quranSearch(q)
      setHits(r.results)
      if (!r.results.length) setErr('هېڅ آیت ونه موندل شو — بله کلمه هڅه وکړه.')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  async function openAyah(h: QuranHit) {
    setBusy(true)
    setErr('')
    try {
      setAyah(await quranAyah(h.surah, h.ayah))
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input value={q} onChange={setQ} placeholder="په قرآن کې ولټوه (عربي یا پښتو)…" />
        <Btn primary onClick={searchQuran} disabled={busy}>
          لټون
        </Btn>
      </div>
      {err && <Err msg={err} />}
      {hits && !ayah && hits.map((h) => (
        <button
          key={h.ref}
          type="button"
          onClick={() => openAyah(h)}
          className="block w-full rounded-xl border border-line bg-white p-3 text-right dark:bg-[#3a3a3a] dark:border-[#555]"
        >
          <div className="text-sm text-ink dark:text-white">{h.text}</div>
          <div className="text-xs text-muted dark:text-[#a8a8a8]">{h.ref}</div>
        </button>
      ))}
      {ayah && (
        <div className="space-y-2">
          <Btn onClick={() => setAyah(null)}>← بېرته پایلو ته</Btn>
          <p className="text-right text-lg leading-loose text-ink dark:text-white">{ayah.text}</p>
          <p className="text-sm leading-relaxed text-ink dark:text-white">{ayah.translation.text}</p>
          <Note>
            {ayah.citation.surah_name} — {ayah.citation.surah}:{ayah.citation.ayah} — جزء {ayah.citation.juz}، مخ {ayah.citation.page}
          </Note>
        </div>
      )}
    </div>
  )
}
