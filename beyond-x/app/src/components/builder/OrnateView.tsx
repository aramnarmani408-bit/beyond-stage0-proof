import { useState } from 'react'
import { quranAyah, hadith, type QuranAyahResult, type HadithResult } from '../../lib/cap-islamic'
import { Box, Btn, Input, Err } from './panel-ui'
import OrnatePage from './OrnatePage'
import { loadMarks, storeMarks, MarksList, type Mark } from './OrnateMarks'

/** Ornate book: Quran / Hadith in a decorated book page, verbatim
 *  text fetched live, with bookmarks saved on-device. */

export default function OrnateView() {
  const [mode, setMode] = useState<'quran' | 'hadith'>('quran')
  const [surah, setSurah] = useState('1')
  const [ayahN, setAyahN] = useState('1')
  const [collection, setCollection] = useState('bukhari')
  const [num, setNum] = useState('1')
  const [ayah, setAyah] = useState<QuranAyahResult | null>(null)
  const [hadithR, setHadithR] = useState<HadithResult | null>(null)
  const [marks, setMarks] = useState<Mark[]>(() => loadMarks())
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function open(m = mode, s = surah, a = ayahN, c = collection, n = num) {
    setBusy(true)
    setErr('')
    try {
      if (m === 'quran') {
        const sn = Number(s)
        const an = Number(a)
        if (!sn || !an || sn < 1 || sn > 114 || an < 1) throw new Error('صحیح سورت او آیت ولیکه.')
        setHadithR(null)
        setAyah(await quranAyah(sn, an))
      } else {
        const nn = Number(n)
        if (!nn || nn < 1) throw new Error('صحیح شمېره ولیکه.')
        setAyah(null)
        setHadithR(await hadith(c, nn))
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  function saveMark() {
    const m: Mark | null =
      mode === 'quran' && ayah
        ? { label: `${ayah.citation.surah_name} ${ayah.citation.surah}:${ayah.citation.ayah}`, kind: 'quran', a: ayah.citation.surah, b: ayah.citation.ayah, c: '' }
        : mode === 'hadith' && hadithR
          ? { label: `${hadithR.citation.collection_name} ${hadithR.citation.hadith}`, kind: 'hadith', a: hadithR.citation.hadith, b: 0, c: hadithR.citation.collection }
          : null
    if (!m) return
    const next = [m, ...marks.filter((x) => x.label !== m.label)].slice(0, 20)
    setMarks(next)
    storeMarks(next)
  }

  function openMark(m: Mark) {
    if (m.kind === 'quran') {
      setMode('quran')
      setSurah(String(m.a))
      setAyahN(String(m.b))
      open('quran', String(m.a), String(m.b))
    } else {
      setMode('hadith')
      setCollection(m.c)
      setNum(String(m.a))
      open('hadith', '1', '1', m.c, String(m.a))
    }
  }

  const arabic = ayah?.text ?? hadithR?.text ?? ''
  const translation = ayah?.translation.text ?? hadithR?.translation.text ?? ''
  const citation =
    ayah != null
      ? `${ayah.citation.surah_name} — ${ayah.citation.surah}:${ayah.citation.ayah}` + ''
      : hadithR != null
        ? `${hadithR.citation.collection_name} — حدیث ${hadithR.citation.hadith}` + ''
        : ''

  return (
    <Box title="ښکلی کتاب">
      <div className="flex gap-2">
        <Btn primary={mode === 'quran'} onClick={() => setMode('quran')}>
          قرآن
        </Btn>
        <Btn primary={mode === 'hadith'} onClick={() => setMode('hadith')}>
          حدیث
        </Btn>
      </div>
      {mode === 'quran' ? (
        <div className="flex gap-2">
          <Input value={surah} onChange={setSurah} type="number" placeholder="سورت" />
          <Input value={ayahN} onChange={setAyahN} type="number" placeholder="آیت" />
        </div>
      ) : (
        <div className="flex gap-2">
          <Input value={collection} onChange={setCollection} placeholder="ټولګه (bukhari…)" />
          <Input value={num} onChange={setNum} type="number" placeholder="شمېره" />
        </div>
      )}
      <div className="flex gap-2">
        <Btn primary onClick={() => open()} disabled={busy}>
          {busy ? '…' : 'خلاص کړه'}
        </Btn>
        {(ayah || hadithR) && <Btn onClick={saveMark}>نښه کړه</Btn>}
      </div>
      {err && <Err msg={err} />}
      {arabic && <OrnatePage arabic={arabic} translation={translation} citation={citation} />}
      <MarksList marks={marks} onOpen={openMark} />
    </Box>
  )
}
