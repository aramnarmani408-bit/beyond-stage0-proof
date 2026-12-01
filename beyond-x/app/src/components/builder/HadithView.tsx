import { useState } from 'react'
import { hadith, type HadithResult } from '../../lib/cap-islamic'
import { Btn, Input, Err, Note } from './panel-ui'

/** Hadith by collection + number (one hadith per file, fetched live). */

const COLLECTIONS = ['bukhari', 'muslim', 'tirmidhi', 'abudawud', 'nasai', 'ibnmajah']

export default function HadithView() {
  const [collection, setCollection] = useState('bukhari')
  const [num, setNum] = useState('1')
  const [r, setR] = useState<HadithResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function open() {
    const n = Number(num)
    if (!Number.isInteger(n) || n < 1) {
      setErr('صحیح شمېره ولیکه.')
      return
    }
    setBusy(true)
    setErr('')
    try {
      setR(await hadith(collection, n))
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <select
          value={collection}
          onChange={(e) => setCollection(e.target.value)}
          className="rounded-xl border border-line bg-white px-2 py-2 text-sm dark:bg-[#3a3a3a] dark:text-white dark:border-[#555]"
        >
          {COLLECTIONS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <Input value={num} onChange={setNum} type="number" placeholder="شمېره" />
        <Btn primary onClick={open} disabled={busy}>
          وګوره
        </Btn>
      </div>
      {err && <Err msg={err} />}
      {r && (
        <div className="space-y-2">
          <p className="text-right text-base leading-loose text-ink dark:text-white">{r.text}</p>
          <p className="text-sm leading-relaxed text-ink dark:text-white">{r.translation.text}</p>
          <Note>
            {r.citation.collection_name} — کتاب {r.citation.book}، حدیث {r.citation.hadith}
            {r.citation.section ? ` — ${r.citation.section}` : ''}
          </Note>
        </div>
      )}
    </div>
  )
}
