import { useEffect, useState } from 'react'
import { OrnatePage } from './OrnatePage'
import { OrnateMarks } from './OrnateMarks'
import { hadith } from '../../lib/cap-islamic'

const NAMES: Record<string, string> = {
  bukhari: 'صحيح البخاري',
  muslim: 'صحيح مسلم',
  abudawud: 'سنن أبي داود',
  tirmidhi: 'جامع الترمذي',
  nasai: 'سنن النسائي',
  ibnmajah: 'سنن ابن ماجه',
  malik: 'موطأ مالك',
  ahmad: 'مسند أحمد',
}

interface HadithViewProps {
  collection: string
  n: number
  onClose?: () => void
}

interface HadithLive {
  text: string
  translation: string
  book: number
  section: string
  grades: unknown[]
  collectionName: string
}

function displayGrades(grades: unknown[]): string {
  return grades
    .map((grade) => {
      if (typeof grade === 'string') return grade
      if (
        typeof grade === 'number' ||
        typeof grade === 'boolean'
      ) {
        return String(grade)
      }
      if (
        grade &&
        typeof grade === 'object' &&
        'grade' in grade &&
        typeof grade.grade === 'string'
      ) {
        return grade.grade
      }
      return ''
    })
    .filter(Boolean)
    .join('، ')
}

export function HadithView({
  collection,
  n,
  onClose,
}: HadithViewProps) {
  const [live, setLive] = useState<HadithLive | null>(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')

  useEffect(() => {
    let alive = true
    setLive(null)
    setErr('')
    setLoading(true)
    hadith(collection, n)
      .then((r) => {
        if (!alive) return
        setLive({
          text: r.text,
          translation: r.translation?.text ?? '',
          book: r.citation.book,
          section: r.citation.section,
          grades: Array.isArray(r.citation.grades)
            ? r.citation.grades
            : [],
          collectionName:
            r.citation.collection_name ||
            NAMES[collection] ||
            collection,
        })
      })
      .catch((e: unknown) => {
        if (!alive) return
        setErr(
          e instanceof Error
            ? e.message
            : 'د حدیث په ترلاسه کولو کې ستونزه پېښه شوه.',
        )
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [collection, n])

  const retry = () => {
    setLoading(true)
    setErr('')
    hadith(collection, n)
      .then((r) => {
        setLive({
          text: r.text,
          translation: r.translation?.text ?? '',
          book: r.citation.book,
          section: r.citation.section,
          grades: Array.isArray(r.citation.grades)
            ? r.citation.grades
            : [],
          collectionName:
            r.citation.collection_name ||
            NAMES[collection] ||
            collection,
        })
      })
      .catch((e: unknown) => {
        setErr(
          e instanceof Error
            ? e.message
            : 'د حدیث په ترلاسه کولو کې ستونزه پېښه شوه.',
        )
      })
      .finally(() => setLoading(false))
  }

  const grades = live ? displayGrades(live.grades) : ''

  return (
    <OrnatePage
      title={NAMES[collection] ?? collection}
      subtitle={`حديث رقم ${n}`}
      onClose={onClose}
    >
      <div className="flex min-w-0 flex-col items-center gap-3 text-center">
        <OrnateMarks label="د حدیث زینتي نښه" />
        {loading && (
          <p role="status" className="py-4 text-sm text-neutral-500">
            حدیث ترلاسه کېږي...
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
              className="w-full break-words text-xl leading-[2.2] text-[#1d2b1f]"
              style={{ fontFamily: 'serif' }}
            >
              {live.text}
            </p>
            {live.translation && (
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
              </div>
            )}
            <div className="w-full border-t border-[#c8a24a]/30 pt-3 text-right">
              <p className="text-xs leading-7 text-neutral-600">
                ټولګه: {live.collectionName}
              </p>
              <p className="text-xs leading-7 text-neutral-600">
                کتاب: {live.book}
              </p>
              {live.section && (
                <p className="text-xs leading-7 text-neutral-600">
                  برخه: {live.section}
                </p>
              )}
              {grades && (
                <p className="text-xs leading-7 text-neutral-600">
                  درجه: {grades}
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </OrnatePage>
  )
}
