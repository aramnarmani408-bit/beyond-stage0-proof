import { capCall } from './cap-core'

/**
 * BEYOND X — Books capability client.
 *
 * RECONCILED (#16316). The delivered ChatGPT code assumed POST
 * /books/search, POST /books/resolve, POST /books/page, and a POST
 * /books/ask body of { query, ia, file }. The live gateway
 * (~/workspace/beyond-ai/gateway/worker.js, read-only check) implements
 * ONLY:
 *   GET  /api/v1/x/books/search?q=&page=    (Open Library, q max 100)
 *   GET  /api/v1/x/books/resolve?ia=&file=  (archive.org + quality gate)
 *   GET  /api/v1/x/books/page?ia=&file=&page=
 *   POST /api/v1/x/books/ask { message: { text }, ia, file }
 * There is no POST /books/search, /books/resolve or /books/page, and
 * /books/ask reads b.message.text (or b.prompt) — a { query } body
 * would 400 with "message text required". The delivered routes would
 * all have failed live, so this file keeps the delivered validation
 * and normalization but points every call at the real live contract,
 * and translates the live responses into the delivered shapes the
 * views use. No HMAC keys, API keys, direct Internet Archive
 * requests, invented book records, or additional gateway routes.
 * Book text comes only from the gateway.
 */

export interface BookGrade {
  pass: boolean
  first?: { script: string; tokens: number; cleanRatio: number; contam: number; common: number; pass: boolean }
  middle?: { script: string; tokens: number; cleanRatio: number; contam: number; common: number; pass: boolean }
}

export interface BookSearchHit {
  id: string
  title: string
  author: string[]
  language: string
  ia: string

  /**
   * Exact file identifier, when supplied by the gateway.
   * Never invent this value.
   */
  file?: string

  download?: string
  text?: string
  grade?: BookGrade

  source?: string
  downloads?: number
}

export interface BookSearchResult {
  numFound: number
  results: BookSearchHit[]
}

export type BookHit = BookSearchHit

export type BookSearchResponse = BookSearchResult

export interface BookResolveResult {
  ia: string
  title: string
  author: string[]
  language: string
  file: string
  totalPagesEstimate: number
  grade?: BookGrade
  accessRestricted: boolean
  size: number
  readable: boolean
  reason: string
  reasonText: string | null
}

export interface BookPageResult {
  ia: string
  title: string
  file: string
  page: number
  totalPages: number
  chapter?: string
  text: string
}

export interface BookCitation {
  type: 'quote' | 'paraphrase'
  page: number
  excerpt: string
}

export interface BookAskResult {
  answer: string
  sources: BookCitation[]
}

/**
 * Small runtime guards.
 */

function validString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function validPositiveInteger(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value > 0
  )
}

function normalizeAuthors(value: unknown): string[] {
  if (!Array.isArray(value)) return []

  return value
    .filter(validString)
    .map((author) => author.trim())
    .slice(0, 20)
}

function normalizeGradePart(value: unknown):
  | { script: string; tokens: number; cleanRatio: number; contam: number; common: number; pass: boolean }
  | undefined {
  if (!value || typeof value !== 'object') return undefined

  const part = value as Record<string, unknown>

  if (
    typeof part.pass !== 'boolean' ||
    typeof part.script !== 'string' ||
    typeof part.tokens !== 'number' ||
    typeof part.cleanRatio !== 'number' ||
    typeof part.contam !== 'number' ||
    typeof part.common !== 'number'
  ) {
    return undefined
  }

  return {
    script: part.script,
    tokens: part.tokens,
    cleanRatio: part.cleanRatio,
    contam: part.contam,
    common: part.common,
    pass: part.pass,
  }
}

function normalizeGrade(value: unknown): BookGrade | undefined {
  if (!value || typeof value !== 'object') return undefined

  const grade = value as Record<string, unknown>

  if (typeof grade.pass !== 'boolean') {
    return undefined
  }

  return {
    pass: grade.pass,
    first: normalizeGradePart(grade.first),
    middle: normalizeGradePart(grade.middle),
  }
}

/**
 * The gateway returns Open Library docs mapped by xSearchBooks:
 * { key, title, author: string[], year, cover, ia: string[],
 *   language: string[] }. ia is an ARRAY (possibly empty); the
 * delivered shape wants one string, so the first archive id wins and
 * a book with no archive copy gets ia '' — openBook then fails
 * honestly at resolve instead of inventing a file.
 */
function normalizeBook(value: unknown): BookSearchHit | null {
  if (!value || typeof value !== 'object') return null

  const item = value as Record<string, unknown>

  if (!validString(item.key) || !validString(item.title)) {
    return null
  }

  const iaList = Array.isArray(item.ia)
    ? item.ia.filter(validString)
    : []
  const languageList = Array.isArray(item.language)
    ? item.language.filter(validString)
    : []

  return {
    id: item.key,
    ia: iaList[0] ?? '',
    title: item.title,
    author: normalizeAuthors(item.author),
    language: languageList[0] ?? '',
  }
}

function normalizeSearchResult(value: unknown): BookSearchResult {
  if (Array.isArray(value)) {
    const results = value
      .map(normalizeBook)
      .filter((book): book is BookSearchHit => book !== null)

    return {
      numFound: results.length,
      results,
    }
  }

  if (!value || typeof value !== 'object') {
    return { numFound: 0, results: [] }
  }

  const data = value as Record<string, unknown>

  const rawResults = Array.isArray(data.results)
    ? data.results
    : []

  const results = rawResults
    .map(normalizeBook)
    .filter((book): book is BookSearchHit => book !== null)
    .slice(0, 40)

  return {
    numFound:
      typeof data.numFound === 'number' &&
      Number.isFinite(data.numFound)
        ? Math.max(0, data.numFound)
        : results.length,
    results,
  }
}

/**
 * Search actual books through the gateway.
 *
 * Hamim prioritization is handled in the presentation layer,
 * without changing the gateway query or inventing results.
 */
export async function booksSearch(
  query: string,
  page = 1,
): Promise<BookSearchResult> {
  const q = query.trim()

  if (!q) {
    return { numFound: 0, results: [] }
  }

  // Gateway limit is 100 chars (worker.js: "q required (max 100
  // chars)"); the delivered 300 would let a 101–300 char query
  // through to a 400. Corrected here, same message.
  if (q.length > 100) {
    throw new Error('د کتاب د لټون متن ډېر اوږد دی')
  }

  const result = await capCall<{ numFound: number; results: unknown[] }>(
    'GET',
    '/books/search?q=' + encodeURIComponent(q) + '&page=' + page,
  )

  return normalizeSearchResult(result)
}

/**
 * Resolve an actual Internet Archive book.
 *
 * file is passed unchanged when available. An empty file is not
 * replaced with a fabricated filename; the gateway picks the text
 * file itself when no file is given.
 */
export async function booksResolve(
  ia: string,
  file?: string,
): Promise<BookResolveResult> {
  if (!validString(ia)) {
    throw new Error('د کتاب پېژندپاڼه نشته')
  }

  const path =
    '/books/resolve?ia=' +
    encodeURIComponent(ia) +
    (validString(file) ? '&file=' + encodeURIComponent(file) : '')

  const result = await capCall<Record<string, unknown>>('GET', path)

  if (!result || typeof result !== 'object') {
    throw new Error('د کتاب معلومات سم نه دي')
  }

  const data = result as Record<string, unknown>

  if (
    !validString(data.ia) ||
    !validString(data.title) ||
    !validString(data.file)
  ) {
    throw new Error('سرور د کتاب د لوستلو وړ فایل ونه پېژاند')
  }

  // Live behaviour, kept: the gateway's quality gate refuses
  // restricted and text-less items honestly.
  if (data.readable === false) {
    throw new Error(
      'Not readable: ' +
        (validString(data.reasonText)
          ? data.reasonText
          : validString(data.reason)
            ? data.reason
            : 'unknown'),
    )
  }

  return {
    ia: data.ia,
    title: data.title,
    file: data.file,
    author: normalizeAuthors(data.author),
    language: validString(data.language) ? data.language : '',
    totalPagesEstimate: validPositiveInteger(data.totalPagesEstimate)
      ? data.totalPagesEstimate
      : 0,
    grade: normalizeGrade(data.grade),
    accessRestricted:
      typeof data.accessRestricted === 'boolean'
        ? data.accessRestricted
        : false,
    size:
      typeof data.size === 'number' && Number.isFinite(data.size)
        ? data.size
        : 0,
    readable: data.readable !== false,
    reason: validString(data.reason) ? data.reason : '',
    reasonText: validString(data.reasonText) ? data.reasonText : null,
  }
}

/**
 * Retrieve one real page.
 */
export async function booksPage(
  ia: string,
  file: string,
  page: number,
): Promise<BookPageResult> {
  if (!validString(ia) || !validString(file)) {
    throw new Error('د کتاب فایل معلومات نیمګړي دي')
  }

  if (!validPositiveInteger(page)) {
    throw new Error('د مخ شمېره ناسمه ده')
  }

  const result = await capCall<Record<string, unknown>>(
    'GET',
    '/books/page?ia=' +
      encodeURIComponent(ia) +
      '&file=' +
      encodeURIComponent(file) +
      '&page=' +
      page,
  )

  if (!result || typeof result !== 'object') {
    throw new Error('د کتاب مخ ترلاسه نه شو')
  }

  const data = result as Record<string, unknown>

  if (
    typeof data.text !== 'string' ||
    typeof data.page !== 'number' ||
    !Number.isSafeInteger(data.page) ||
    data.page < 1
  ) {
    throw new Error('د کتاب د مخ ځواب ناسم دی')
  }

  return {
    ia: validString(data.ia) ? data.ia : ia,
    // The gateway /books/page response carries no title.
    title: '',
    file: validString(data.file) ? data.file : file,
    page: data.page,
    totalPages:
      typeof data.totalPages === 'number' &&
      Number.isSafeInteger(data.totalPages) &&
      data.totalPages > 0
        ? data.totalPages
        : data.page,
    chapter: validString(data.chapter) ? data.chapter : undefined,
    text: data.text,
  }
}

/**
 * Ask a question about the selected real book.
 *
 * The server supplies the answer and its citations.
 * The client does not manufacture quotes or page references.
 * The gateway returns { text, sources: [{ page, chapter, excerpt }] }
 * where every excerpt is a verbatim slice of the book text, so the
 * translated citations are honestly typed 'quote'.
 */
export async function booksAsk(
  query: string,
  ia: string,
  file: string,
): Promise<BookAskResult> {
  const q = query.trim()

  if (!q) {
    throw new Error('پوښتنه ولیکئ')
  }

  if (!validString(ia) || !validString(file)) {
    throw new Error('د کتاب معلومات نیمګړي دي')
  }

  if (q.length > 2000) {
    throw new Error('پوښتنه ډېره اوږده ده')
  }

  const result = await capCall<Record<string, unknown>>(
    'POST',
    '/books/ask',
    { message: { text: q }, ia, file },
  )

  if (!result || typeof result !== 'object') {
    throw new Error('د کتاب ځواب ترلاسه نه شو')
  }

  const data = result as Record<string, unknown>

  if (typeof data.text !== 'string') {
    throw new Error('د کتاب د ځواب بڼه ناسمه ده')
  }

  const sources: BookCitation[] = Array.isArray(data.sources)
    ? data.sources
        .filter((source): source is Record<string, unknown> =>
          Boolean(source) && typeof source === 'object',
        )
        .filter(
          (source) =>
            typeof source.page === 'number' &&
            Number.isSafeInteger(source.page) &&
            source.page > 0 &&
            typeof source.excerpt === 'string',
        )
        .slice(0, 20)
        .map((source) => ({
          type: 'quote' as const,
          page: source.page as number,
          excerpt: source.excerpt as string,
        }))
    : []

  return {
    answer: data.text,
    sources,
  }
}
