import { useRef, useState } from 'react'

import { QuranView } from './QuranView'
import { HadithView } from './HadithView'
import { OrnatePage } from './OrnatePage'
import { OrnateMarks } from './OrnateMarks'

import {
  islamicAsk,
  quranSearch,
  parseQuranCitation,
  parseHadithCitation,
  type IslamicAskResult,
  type QuranHit,
} from '../../lib/cap-islamic'

import { useToast } from '../../lib/useToast'

/** BuilderMessage (Batch 1 contract, shape kept exactly as delivered).
 *  Live main has NO src/types module and NO BuilderMessage type anywhere
 *  in the app, so the type is defined locally here until the Batch 1 types
 *  module lands. The app's own message type is ChatMessage (lib/types.ts).
 */
export interface BuilderMessage {
  role: 'assistant'
  kind: 'text'
  text: string
}

const AR = '٠١٢٣٤٥٦٧٨٩'

function ar(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => AR[Number(digit)])
}

type SelectedContent =
  | { type: 'ayah'; hit: QuranHit }
  | { type: 'hadith'; collection: string; n: number }
  | null

interface IslamicViewProps {
  onSelect: (message: BuilderMessage) => void
  /** Prefilled query (BuilderView adapter passes spec.prompt). */
  initialQuery?: string
}

function SourceList({
  sources,
  citations,
}: {
  sources: string[]
  citations: string[]
}) {
  const items = Array.from(
    new Set([...sources, ...citations]),
  )
  return (
    <div className="w-full border-t border-[#c8a24a]/40 pt-3 text-right">
      <p className="mb-2 text-xs font-semibold text-[#8a6d2b]">
        سرچینې او حوالې
      </p>
      {items.length ? (
        <ul className="list-inside list-disc space-y-1">
          {items.map((item, index) => (
            <li
              key={`${item}-${index}`}
              dir="auto"
              className="break-words text-xs leading-7 text-neutral-600"
            >
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs leading-6 text-amber-800">
          د دې ځواب لپاره مشخصه سرچینه په Gateway ځواب کې نه ده ورکړل شوې.
          دا معلومات باید د مستقلې حوالې په توګه ونه کارول شي.
        </p>
      )}
    </div>
  )
}

function IslamicDisclaimer() {
  return (
    <div className="mt-4 rounded-lg border border-[#c8a24a]/40 bg-[#c8a24a]/10 p-3">
      <p className="text-xs leading-7 text-[#66532b]">
        یادونه: BEYOND X علمي معلومات او د معتبرو کتابونو
        حوالې وړاندې کوي؛ شرعي فتوا نه صادروي.
        د شخصي او پېچلو شرعي مسایلو لپاره له باوري
        عالم او مفتي سره مشوره وکړئ.
      </p>
    </div>
  )
}

export function IslamicView({
  onSelect,
  initialQuery = '',
}: IslamicViewProps) {
  const [query, setQuery] = useState(initialQuery)
  const [loading, setLoading] = useState(false)
  const [mode, setMode] = useState<'ask' | 'quran'>('ask')
  const [error, setError] = useState('')
  const [result, setResult] = useState<IslamicAskResult | null>(null)
  const [quranHits, setQuranHits] = useState<QuranHit[]>([])
  const [selected, setSelected] = useState<SelectedContent>(null)
  const requestId = useRef(0)

  const resetResults = () => {
    setError('')
    setResult(null)
    setQuranHits([])
    setSelected(null)
  }

  const submit = async () => {
    const text = query.trim()
    if (!text || loading) return
    const id = ++requestId.current
    setLoading(true)
    resetResults()
    try {
      if (mode === 'quran') {
        const response = await quranSearch(text)
        if (id !== requestId.current) return
        setQuranHits(response.results)
        if (!response.results.length) {
          setError('د لټون لپاره کومه پایله پیدا نه شوه.')
        }
      } else {
        const response = await islamicAsk(text)
        if (id !== requestId.current) return
        setResult(response)
      }
    } catch (e) {
      if (id !== requestId.current) return
      setError(
        e instanceof Error
          ? e.message
          : 'د غوښتنې په ترسره کولو کې ستونزه پېښه شوه.',
      )
    } finally {
      if (id === requestId.current) {
        setLoading(false)
      }
    }
  }

  const closeSelected = () => {
    setSelected(null)
  }

  const handleInsert = (text: string) => {
    onSelect({
      role: 'assistant',
      kind: 'text',
      text,
    })
  }

  const renderResult = () => {
    if (!result) return null
    const citation = result.citations[0] ?? ''
    if (result.type === 'ayah') {
      const reference = parseQuranCitation(citation)
      if (reference) {
        return (
          <QuranView
            key={`${reference[0]}-${reference[1]}`}
            surah={reference[0]}
            ayah={reference[1]}
            refText={citation}
            onInsert={() =>
              handleInsert(
                `قرآن کریم — ${citation}\n${result.text}`,
              )
            }
            onClose={() => setResult(null)}
          />
        )
      }
    }
    if (result.type === 'hadith') {
      const reference = parseHadithCitation(citation)
      if (reference) {
        return (
          <HadithView
            key={`${reference.collection}-${reference.n}`}
            collection={reference.collection}
            n={reference.n}
            onClose={() => setResult(null)}
          />
        )
      }
    }
    return (
      <OrnatePage
        title={
          result.type === 'ayah'
            ? 'القرآن الكريم'
            : result.type === 'hadith'
              ? 'الحديث الشريف'
              : 'اسلامي علمي ځواب'
        }
        subtitle={
          result.type === 'text'
            ? 'د اسلامي پوښتنې ځواب'
            : citation || 'حواله نه ده تصدیق شوې'
        }
        onClose={() => setResult(null)}
      >
        <div className="flex flex-col gap-3">
          <OrnateMarks />
          <p
            dir="auto"
            className="whitespace-pre-wrap break-words text-sm leading-8 text-[#1d2b1f]"
          >
            {result.text}
          </p>
          {(result.type === 'ayah' || result.type === 'hadith') && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3">
              <p className="text-xs leading-6 text-amber-800">
                د دې قرآن یا حدیث حواله په اتومات ډول
                تصدیق نه شوه. د متن د کره والي تر تایید
                مخکې یې د مستند نص په توګه مه کاروئ.
              </p>
            </div>
          )}
          <SourceList
            sources={result.sources}
            citations={result.citations}
          />
          <IslamicDisclaimer />
          <button
            type="button"
            onClick={() =>
              handleInsert(
                `اسلامي ځواب:\n${result.text}\n\nحوالې: ${result.citations.join('، ')}`,
              )
            }
            className="self-start rounded-full bg-[#8a6d2b] px-5 py-2 text-sm text-white"
          >
            ځواب ته یې ورزیات کړه
          </button>
        </div>
      </OrnatePage>
    )
  }

  return (
    <section
      aria-label="اسلامي پوهه"
      dir="rtl"
      className="flex min-w-0 flex-col gap-4"
    >
      <header className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">
            اسلامي پوهه
          </h2>
          <p className="mt-1 text-xs text-neutral-500">
            قرآن • حدیث • فقه • اسلامي پوښتنې
          </p>
        </div>
        <span
          aria-hidden
          className="text-2xl text-[#c8a24a]"
        >
          ۞
        </span>
      </header>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            requestId.current++
            setLoading(false)
            setMode('ask')
            resetResults()
          }}
          aria-pressed={mode === 'ask'}
          className={`rounded-xl border px-3 py-3 text-sm transition-colors ${
            mode === 'ask'
              ? 'border-[#c8a24a] bg-[#c8a24a]/15 text-[#8a6d2b]'
              : 'border-neutral-300 text-neutral-600 dark:border-neutral-700'
          }`}
        >
          اسلامي پوښتنه
        </button>
        <button
          type="button"
          onClick={() => {
            requestId.current++
            setLoading(false)
            setMode('quran')
            resetResults()
          }}
          aria-pressed={mode === 'quran'}
          className={`rounded-xl border px-3 py-3 text-sm transition-colors ${
            mode === 'quran'
              ? 'border-[#c8a24a] bg-[#c8a24a]/15 text-[#8a6d2b]'
              : 'border-neutral-300 text-neutral-600 dark:border-neutral-700'
          }`}
        >
          د قرآن لټون
        </button>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
        className="flex min-w-0 gap-2"
      >
        <input
          dir="auto"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={
            mode === 'quran'
              ? 'د آیت عبارت ولیکئ...'
              : 'خپله اسلامي پوښتنه ولیکئ...'
          }
          aria-label="د اسلامي پوښتنې یا قرآن د لټون متن"
          maxLength={4000}
          className="min-w-0 flex-1 rounded-xl border border-neutral-300 bg-transparent px-3 py-3 text-sm outline-none focus:border-[#c8a24a] dark:border-neutral-700"
        />
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="shrink-0 rounded-xl bg-[#8a6d2b] px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          {loading ? '...' : 'پلټنه'}
        </button>
      </form>
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}
      {loading && (
        <p role="status" className="text-center text-sm text-neutral-500">
          معلومات ترلاسه کېږي...
        </p>
      )}
      {mode === 'quran' && quranHits.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-neutral-500">
            د لټون پایلې: {quranHits.length}
          </p>
          {quranHits.map((hit) => (
            <button
              type="button"
              key={hit.ref}
              onClick={() =>
                setSelected({
                  type: 'ayah',
                  hit,
                })
              }
              className="w-full rounded-xl border border-neutral-300 p-3 text-right transition-colors hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-neutral-800"
            >
              <p
                dir="rtl"
                className="text-base leading-9 text-[#1d5c3a]"
              >
                {hit.text || hit.ref}
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                سورة {ar(hit.surah)}
                {' • '}
                آية {ar(hit.ayah)}
                {' • '}
                {hit.ref}
              </p>
            </button>
          ))}
        </div>
      )}
      {selected?.type === 'ayah' && (
        <QuranView
          key={selected.hit.ref}
          surah={selected.hit.surah}
          ayah={selected.hit.ayah}
          refText={selected.hit.ref}
          onClose={closeSelected}
          onInsert={() =>
            handleInsert(
              `قرآن کریم — ${selected.hit.ref}`,
            )
          }
        />
      )}
      {selected?.type === 'hadith' && (
        <HadithView
          collection={selected.collection}
          n={selected.n}
          onClose={closeSelected}
        />
      )}
      {result && renderResult()}
      <IslamicDisclaimer />
    </section>
  )
}

/** Builder panel adapter (live-main wiring): BuilderView renders panels as
 *  <IslamicView spec={s} /> and MessageBubble passes NO callback into a
 *  panel — there is no onSelect/chat-insert channel for builder panels in
 *  live main (the only onSelect handlers in the app select chats, a
 *  different meaning). Until such a channel exists, "insert into answer"
 *  copies the text to the clipboard — the established in-app pattern
 *  (CodeView, md-inline) — and shows a toast. The named IslamicView above
 *  keeps the delivered onSelect contract for the future Batch 1 wiring. */
export default function IslamicViewPanel({ spec }: { spec: Record<string, unknown> }) {
  const { toastMsg, toast } = useToast()
  const insert = (message: BuilderMessage) => {
    void navigator.clipboard
      ?.writeText(message.text)
      .then(
        () => toast('کاپي شو'),
        () => toast('کاپي نه شو'),
      )
  }
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <IslamicView onSelect={insert} initialQuery={String(spec.prompt ?? '')} />
      {toastMsg && (
        <p role="status" className="text-center text-xs text-neutral-500">
          {toastMsg}
        </p>
      )}
    </div>
  )
}
