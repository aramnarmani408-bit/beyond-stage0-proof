import { useEffect, useState } from 'react'
import { OrnatePage } from './OrnatePage'
import { OrnateMarks } from './OrnateMarks'
import { quranAyah } from '../../lib/cap-islamic'

const AR = '٠١٢٣٤٥٦٧٨٩'

function ar(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => AR[Number(digit)])
}

interface QuranViewProps {
  surah: number
  ayah: number
  refText: string
  uthmaniText?: string
  translation?: string
  onClose?: () => void
  onInsert?: () => void
}

interface QuranLive {
  text: string
  translation: string
  surahName: string
  juz: number
  page: number
  translator: string
}

export function QuranView({
  surah,
  ayah,
  refText,
  onClose,
  onInsert,
}: QuranViewProps) {
  const [live, setLive] = useState<QuranLive | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')

  useEffect(() => {
    let alive = true
    setLive(null)
    setErr('')
    setLoading(true)
    quranAyah(surah, ayah)
      .then((r) => {
        if (!alive) return
        setLive({
          text: r.text,
          translation: r.translation.text,
          surahName: r.citation.surah_name,
          juz: r.citation.juz,
          page: r.citation.page,
          translator: r.translation.translator,
        })
      })
      .catch((e: unknown) => {
        if (!alive) return
        setErr(
          e instanceof Error
            ? e.message
            : 'د آیت په ترلاسه کولو کې ستونزه پېښه شوه.',
        )
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [surah, ayah])

  const retry = () => {
    setLoading(true)
    setErr('')
    quranAyah(surah, ayah)
      .then((r) => {
        setLive({
          text: r.text,
          translation: r.translation.text,
          surahName: r.citation.surah_name,
          juz: r.citation.juz,
          page: r.citation.page,
          translator: r.translation.translator,
        })
      })
      .catch((e: unknown) => {
        setErr(
          e instanceof Error
            ? e.message
            : 'د آیت په ترلاسه کولو کې ستونزه پېښه شوه.',
        )
      })
      .finally(() => setLoading(false))
  }

  return (
    <OrnatePage
      title={`سورة ${live?.surahName ?? ar(surah)} • آية ${ar(ayah)}`}
      subtitle={refText}
      onClose={onClose}
    >
      <div className="flex min-w-0 flex-col items-center gap-3 text-center">
        <OrnateMarks label="د قرآن کریم زینتي نښه" />
        {loading && (
          <p
            role="status"
            className="py-4 text-sm text-neutral-500"
          >
            د آیت کره متن ترلاسه کېږي...
          </p>
        )}
        {err && (
          <div
            role="alert"
            className="w-full rounded-lg border border-red-200 bg-red-50 p-3"
          >
            <p className="text-sm text-red-700">{err}</p>
            <button
              type="button"
              onClick={retry}
              className="mt-3 rounded-full border border-red-300 px-4 py-2 text-xs text-red-700"
            >
              بیا هڅه
            </button>
          </div>
        )}
        {live && (
          <>
            <p
              dir="rtl"
              lang="ar"
              className="w-full break-words text-2xl leading-[2.3] text-[#1d2b1f]"
              style={{
                fontFamily: 'serif',
                textAlign: 'center',
              }}
            >
              {live.text}
            </p>
            <div className="w-full text-center">
              <p className="text-xs leading-relaxed text-neutral-600">
                سورة {ar(surah)} • آية {ar(ayah)}
                {' • '}
                جزء {ar(live.juz)}
                {' • '}
                صفحه {ar(live.page)}
              </p>
            </div>
            <div className="w-full border-t border-[#c8a24a]/40 pt-4 text-right">
              <p className="mb-2 text-xs font-semibold text-[#8a6d2b]">
                ژباړه
              </p>
              <p
                dir="rtl"
                className="break-words text-sm leading-8 text-[#1d2b1f]"
              >
                {live.translation}
              </p>
              {live.translator && (
                <p className="mt-2 text-xs text-neutral-500">
                  ژباړن: {live.translator}
                </p>
              )}
            </div>
            {onInsert && (
              <button
                type="button"
                onClick={onInsert}
                className="mt-2 rounded-full bg-[#8a6d2b] px-5 py-2 text-sm text-white transition-opacity hover:opacity-90"
              >
                ځواب ته یې ورزیات کړه
              </button>
            )}
          </>
        )}
        {!loading && !err && !live && (
          <p className="text-sm text-neutral-500">
            آیت ترلاسه نه شو.
          </p>
        )}
      </div>
    </OrnatePage>
  )
}
