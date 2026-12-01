import { capCall } from './cap-core'

/** Islamic clients (gateway §5). islamic/ask is auth-only (no cap unit)
 *  and validates nothing — the caller must not inject a bad quran ref.
 *  Quran refs MUST be fetched live, never hand-typed (AGENTS.md: the
 *  Uthmani text differs from modern spelling). */

export type IslamicType = 'ayah' | 'hadith' | 'text'
export interface IslamicAskResult {
  type: IslamicType
  text: string
  sources: string[]
  citations: string[]
}
export async function islamicAsk(message: string): Promise<IslamicAskResult> {
  const r = await capCall<IslamicAskResult>('POST', '/islamic/ask', {
    message: { text: message },
  })
  if (!r.text) throw new Error('Failed: empty answer')
  return r
}

export interface QuranHit { ref: string; surah: number; ayah: number; text: string }
export async function quranSearch(q: string): Promise<{ results: QuranHit[] }> {
  // The gateway returns the match text as `snippet`, not `text`
  // (live-proved 2026-12-01) — map it, or every result button is empty.
  type RawHit = { ref: string; surah: number; ayah: number; snippet?: string; text?: string }
  const r = await capCall<{ results: RawHit[] }>(
    'GET',
    '/quran/search?q=' + encodeURIComponent(q),
  )
  return {
    results: (r.results || []).map((h) => ({
      ref: h.ref,
      surah: h.surah,
      ayah: h.ayah,
      text: h.text ?? h.snippet ?? '',
    })),
  }
}

export interface QuranAyahResult {
  type: string
  text: string
  translation: { text: string; translator: string; language: string }
  citation: { surah: number; ayah: number; surah_name: string; juz: number; page: number }
}
export async function quranAyah(surah: number, ayah: number): Promise<QuranAyahResult> {
  return capCall<QuranAyahResult>('GET', `/quran/ayah/${surah}:${ayah}`)
}

export interface HadithResult {
  type: string
  text: string
  translation: { text: string; language: string }
  citation: {
    collection: string
    collection_name: string
    book: number
    hadith: number
    section: string
    grades: unknown[]
  }
}
export async function hadith(
  collection: string,
  n: number,
): Promise<HadithResult> {
  return capCall<HadithResult>(
    'GET',
    '/hadith/' + encodeURIComponent(collection) + '/' + n,
  )
}

export interface QuranSurahResult {
  surah: {
    number: number
    name: string
    english_name: string
    english_name_translation: string
    ayahs: number
    revelation: string
  }
  refs: number[]
}
export async function quranSurah(n: number): Promise<QuranSurahResult> {
  return capCall<QuranSurahResult>('GET', '/quran/surah/' + n)
}
