import { capCall } from './cap-core'

/** Books clients (gateway §4). Search is auth-only (no cap unit); ask
 *  spends a shared unit. resolve is the only route that validates an
 *  identifier; page/ask trust the caller's ia/file (no client check). */

export interface BookHit {
  key: string
  title: string
  author: string[]
  year: number | null
  cover: number | null
  ia: string[]
  language: string[]
}
export async function booksSearch(
  q: string,
  page = 1,
): Promise<{ numFound: number; results: BookHit[] }> {
  return capCall<{ numFound: number; results: BookHit[] }>(
    'GET',
    '/books/search?q=' + encodeURIComponent(q) + '&page=' + page,
  )
}

export interface BookGrade {
  pass: boolean
  first?: { script: string; tokens: number; cleanRatio: number; contam: number; common: number; pass: boolean }
  middle?: { script: string; tokens: number; cleanRatio: number; contam: number; common: number; pass: boolean }
}
export interface BookResolveResult {
  ia: string
  title: string
  author: string[] // gateway returns an array (live-proved 2026-12-01)
  language: string
  accessRestricted: boolean
  file: string
  size: number
  totalPagesEstimate: number
  readable: boolean
  reason: string
  reasonText: string | null
  grade: BookGrade | null // gateway returns {pass, first, middle} (live-proved)
}
export async function booksResolve(ia: string, file: string): Promise<BookResolveResult> {
  const r = await capCall<BookResolveResult>(
    'GET',
    '/books/resolve?ia=' + encodeURIComponent(ia) + '&file=' + encodeURIComponent(file),
  )
  if (!r.readable) throw new Error('Not readable: ' + (r.reasonText || r.reason))
  return r
}

export interface BookPageResult {
  ia: string
  file: string
  page: number
  totalPages: number
  text: string
  chapter: string
}
export async function booksPage(
  ia: string,
  file: string,
  page: number,
): Promise<BookPageResult> {
  return capCall<BookPageResult>(
    'GET',
    '/books/page?ia=' + encodeURIComponent(ia) +
      '&file=' + encodeURIComponent(file) +
      '&page=' + page,
  )
}

export interface BookAskResult {
  text: string
  language: string
  citations: string[]
  sources: { type: string; page: string; excerpt: string }[]
}
export async function booksAsk(
  message: string,
  ia: string,
  file: string,
): Promise<BookAskResult> {
  return capCall<BookAskResult>('POST', '/books/ask', {
    message: { text: message },
    ia,
    file,
  })
}
