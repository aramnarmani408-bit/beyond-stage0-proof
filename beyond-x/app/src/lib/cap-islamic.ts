import { capCall } from './cap-core'

export type IslamicType = 'ayah' | 'hadith' | 'text'

export interface IslamicAskResult {
  type: IslamicType
  text: string
  sources: string[]
  citations: string[]
}

export interface QuranHit {
  ref: string
  surah: number
  ayah: number
  text: string
}

export interface QuranSearchResult {
  results: QuranHit[]
}

export interface QuranAyahResult {
  type: string
  text: string
  translation: {
    text: string
    translator: string
    language: string
  }
  citation: {
    surah: number
    ayah: number
    surah_name: string
    juz: number
    page: number
  }
}

export interface HadithResult {
  type: string
  text: string
  translation: {
    text: string
    language: string
  }
  citation: {
    collection: string
    collection_name: string
    book: number
    hadith: number
    section: string
    grades: unknown[]
  }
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

export type HadithCollection =
  | 'bukhari'
  | 'muslim'
  | 'abudawud'
  | 'tirmidhi'
  | 'nasai'
  | 'ibnmajah'
  | 'malik'
  | 'ahmad'

const HADITH_COLLECTIONS: readonly HadithCollection[] = [
  'bukhari',
  'muslim',
  'abudawud',
  'tirmidhi',
  'nasai',
  'ibnmajah',
  'malik',
  'ahmad',
]

function requiredText(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`${label}: empty or invalid response`)
  }
  return value.trim()
}

function validNumber(value: number, min = 1): boolean {
  return Number.isInteger(value) && value >= min
}

function normalizeHadithCollection(
  value: string,
): HadithCollection {
  const normalized = value.toLowerCase().trim()
  if (
    !HADITH_COLLECTIONS.includes(
      normalized as HadithCollection,
    )
  ) {
    throw new Error('Unknown Hadith collection')
  }
  return normalized as HadithCollection
}

/**
 * Islamic question endpoint.
 *
 * Existing gateway contract:
 * POST /islamic/ask
 * Body: { message: { text: string } }
 *
 * No new gateway route is introduced.
 */
export async function islamicAsk(
  message: string,
): Promise<IslamicAskResult> {
  const query = requiredText(message, 'Question')
  if (query.length > 4000) {
    throw new Error('پوښتنه ډېره اوږده ده.')
  }
  const r = await capCall<IslamicAskResult>(
    'POST',
    '/islamic/ask',
    {
      message: { text: query },
    },
  )
  const text = requiredText(r.text, 'Islamic answer')
  if (!['ayah', 'hadith', 'text'].includes(r.type)) {
    throw new Error('Unknown Islamic answer type')
  }
  return {
    type: r.type,
    text,
    sources: Array.isArray(r.sources)
      ? r.sources.filter(
          (v): v is string =>
            typeof v === 'string' && !!v.trim(),
        )
      : [],
    citations: Array.isArray(r.citations)
      ? r.citations.filter(
          (v): v is string =>
            typeof v === 'string' && !!v.trim(),
        )
      : [],
  }
}

/**
 * Quran search.
 *
 * Existing gateway contract:
 * GET /quran/search?q=...
 *
 * Gateway returns snippet, not necessarily text.
 */
export async function quranSearch(
  query: string,
): Promise<QuranSearchResult> {
  const q = requiredText(query, 'Quran search')
  if (q.length > 160) {
    throw new Error('د قرآن د لټون متن ډېر اوږد دی.')
  }
  type RawHit = {
    ref: string
    surah: number
    ayah: number
    snippet?: string
    text?: string
  }
  const response = await capCall<{
    results: RawHit[]
  }>(
    'GET',
    '/quran/search?q=' + encodeURIComponent(q),
  )
  const results = Array.isArray(response.results)
    ? response.results
        .filter((h) =>
          validNumber(h.surah) &&
          h.surah <= 114 &&
          validNumber(h.ayah) &&
          typeof h.ref === 'string',
        )
        .map((h) => ({
          ref: h.ref,
          surah: h.surah,
          ayah: h.ayah,
          text: h.text ?? h.snippet ?? '',
        }))
    : []
  return { results }
}

/**
 * Retrieve an exact Quran ayah.
 *
 * IMPORTANT:
 * Never synthesize Quran text locally.
 * The authoritative Uthmani text must come from
 * the existing gateway response.
 */
export async function quranAyah(
  surah: number,
  ayah: number,
): Promise<QuranAyahResult> {
  if (
    !validNumber(surah) ||
    surah > 114 ||
    !validNumber(ayah)
  ) {
    throw new Error('Invalid Quran reference')
  }
  const r = await capCall<QuranAyahResult>(
    'GET',
    `/quran/ayah/${surah}:${ayah}`,
  )
  requiredText(r.text, 'Quran Arabic text')
  requiredText(r.translation?.text, 'Quran translation')
  if (
    r.citation?.surah !== surah ||
    r.citation?.ayah !== ayah
  ) {
    throw new Error('Quran citation mismatch')
  }
  return r
}

/**
 * Retrieve one Hadith.
 *
 * Collection names are restricted to supported
 * existing gateway collections.
 */
export async function hadith(
  collection: string,
  n: number,
): Promise<HadithResult> {
  const name = normalizeHadithCollection(collection)
  if (!validNumber(n)) {
    throw new Error('Invalid Hadith number')
  }
  const r = await capCall<HadithResult>(
    'GET',
    `/hadith/${encodeURIComponent(name)}/${n}`,
  )
  requiredText(r.text, 'Hadith Arabic text')
  if (
    r.citation?.hadith !== undefined &&
    r.citation.hadith !== n
  ) {
    throw new Error('Hadith citation mismatch')
  }
  if (
    r.citation?.collection &&
    normalizeHadithCollection(r.citation.collection) !== name
  ) {
    throw new Error('Hadith collection mismatch')
  }
  return r
}

/**
 * Retrieve Surah metadata.
 *
 * Existing gateway contract:
 * GET /quran/surah/{number}
 */
export async function quranSurah(
  n: number,
): Promise<QuranSurahResult> {
  if (!validNumber(n) || n > 114) {
    throw new Error('Invalid Surah number')
  }
  return capCall<QuranSurahResult>(
    'GET',
    '/quran/surah/' + n,
  )
}

/**
 * Convert Arabic-Indic and Persian digits into ASCII.
 * Useful for parsing citations from different languages.
 */
export function normalizeDigits(value: string): string {
  const digits = '٠١٢٣٤٥٦٧٨٩'
  const persian = '۰۱۲۳۴۵۶۷۸۹'
  return value.replace(/[٠-٩۰-۹]/g, (digit) => {
    const index = digits.indexOf(digit)
    if (index >= 0) return String(index)
    return String(persian.indexOf(digit))
  })
}

/**
 * Parse a Quran reference from a citation.
 *
 * Supported:
 * 2:255
 * 2.255
 * سورة 2 آية 255
 * Surah 2 Ayah 255
 */
export function parseQuranCitation(
  citation: string,
): [number, number] | null {
  const value = normalizeDigits(citation)
  const match =
    value.match(/(\d{1,3})\s*[:.،/]\s*(\d{1,3})/) ||
    value.match(
      /(?:surah|سورة)\s*(\d+)[^\d]+(?:ayah|آية|آيت)\s*(\d+)/i,
    )
  if (!match) return null
  const surah = Number(match[1])
  const ayah = Number(match[2])
  if (
    !validNumber(surah) ||
    surah > 114 ||
    !validNumber(ayah)
  ) {
    return null
  }
  return [surah, ayah]
}

/**
 * Parse a Hadith collection and number from a citation.
 * The collection is always checked against the whitelist.
 */
export function parseHadithCitation(
  citation: string,
): { collection: HadithCollection; n: number } | null {
  const value = normalizeDigits(citation).toLowerCase()
  const aliases: Record<string, HadithCollection> = {
    bukhari: 'bukhari',
    'al-bukhari': 'bukhari',
    muslim: 'muslim',
    abudawud: 'abudawud',
    'abu dawud': 'abudawud',
    tirmidhi: 'tirmidhi',
    nasai: 'nasai',
    "nisa'i": 'nasai',
    ibnmajah: 'ibnmajah',
    'ibn majah': 'ibnmajah',
    malik: 'malik',
    ahmad: 'ahmad',
  }
  for (const [alias, collection] of Object.entries(aliases)) {
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const match = value.match(
      new RegExp(
        `(?:^|[^a-z])${escaped}[^0-9]{0,40}(\\d+)`,
        'i',
      ),
    )
    if (match) {
      const n = Number(match[1])
      if (validNumber(n)) {
        return { collection, n }
      }
    }
  }
  return null
}
