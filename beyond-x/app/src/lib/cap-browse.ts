import { capCall } from './cap-core'

/** #16316 FIX: delivered code called capCall<unknown>(...), which tsc
 *  rejects (TS2344: `unknown` does not satisfy `object`). Changed to
 *  capCall<Record<string, unknown>> (2 call sites). Behaviour identical. */

/**
 * BEYOND X — Live browser capability.
 *
 * Existing routes only:
 * POST /api/v1/x/search
 * POST /api/v1/x/browse
 *
 * No fake search results.
 * No direct browser-side page fetching.
 * No invented search providers.
 */

export interface SearchHit {
  title: string
  url: string
  snippet: string
  domain: string
  rank: number
}

export interface SearchResult {
  provider: string
  results: SearchHit[]
  note?: string | null
}

export interface BrowseLink {
  href: string
  text: string
}

export interface BrowsePage {
  url: string
  title: string
  text?: string
  links?: BrowseLink[]
  browser_ms?: number
}

function isObject(
  value: unknown,
): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object'
}

function validString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

/**
 * Only ordinary HTTP(S) URLs are allowed.
 *
 * This is client-side validation for user experience.
 * The gateway must independently enforce SSRF protection,
 * DNS/IP restrictions, redirect checks and response-size limits.
 */
export function validateBrowseUrl(raw: string): string {
  const value = raw.trim()

  if (!value || value.length > 2048) {
    throw new Error('د ویب پتې اوږدوالی ناسم دی')
  }

  let url: URL

  try {
    url = new URL(value)
  } catch {
    throw new Error('سمه ویب پته ولیکئ، لکه https://example.com')
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('یوازې HTTP او HTTPS ویب پاڼې منل کېږي')
  }

  if (url.username || url.password) {
    throw new Error('د کارن نوم او پټنوم لرونکې پتې نه منل کېږي')
  }

  if (!url.hostname || url.hostname.length > 253) {
    throw new Error('د ویب پاڼې نوم ناسم دی')
  }

  const hostname = url.hostname.toLowerCase()

  const blockedHosts = [
    'localhost',
    'localhost.localdomain',
    'metadata.google.internal',
    'metadata',
  ]

  if (
    blockedHosts.includes(hostname) ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('دا داخلي ویب پته نه منل کېږي')
  }

  if (
    /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) ||
    hostname.startsWith('[')
  ) {
    throw new Error('مستقیم IP پتې نه منل کېږي؛ د ویب پاڼې نوم وکاروئ')
  }

  return url.href
}

function normalizeSearchHit(value: unknown): SearchHit | null {
  if (!isObject(value)) return null

  if (!validString(value.url) || !validString(value.title)) {
    return null
  }

  let safeUrl: string

  try {
    safeUrl = validateBrowseUrl(value.url)
  } catch {
    return null
  }

  const parsed = new URL(safeUrl)

  return {
    title: value.title.slice(0, 500),
    url: safeUrl,
    snippet: validString(value.snippet)
      ? value.snippet.slice(0, 1500)
      : '',
    domain: validString(value.domain)
      ? value.domain.slice(0, 253)
      : parsed.hostname,
    rank:
      typeof value.rank === 'number' &&
      Number.isFinite(value.rank)
        ? value.rank
        : 0,
  }
}

/**
 * Live search.
 *
 * Empty results stay empty.
 * No fallback data or fabricated entries.
 */
export async function searchWeb(
  query: string,
): Promise<SearchResult> {
  const q = query.trim()

  if (!q) {
    return {
      provider: '',
      results: [],
      note: null,
    }
  }

  if (q.length > 500) {
    throw new Error('د لټون متن ډېر اوږد دی')
  }

  const raw = await capCall<Record<string, unknown>>(
    'POST',
    '/search',
    { query: q },
  )

  if (!isObject(raw)) {
    throw new Error('د لټون ځواب ناسم دی')
  }

  const results = Array.isArray(raw.results)
    ? raw.results
        .map(normalizeSearchHit)
        .filter((hit): hit is SearchHit => hit !== null)
        .slice(0, 30)
    : []

  return {
    provider: validString(raw.provider)
      ? raw.provider
      : '',
    results,
    note:
      typeof raw.note === 'string'
        ? raw.note
        : null,
  }
}

/**
 * Read a live web page through the gateway.
 *
 * The client never fetches the external website directly.
 */
export async function browsePage(
  rawUrl: string,
  format: 'text' | 'links' = 'text',
): Promise<BrowsePage> {
  const url = validateBrowseUrl(rawUrl)

  const raw = await capCall<Record<string, unknown>>(
    'POST',
    '/browse',
    {
      url,
      format,
      caller: 'beyondx',
    },
  )

  if (!isObject(raw)) {
    throw new Error('د ویب پاڼې ځواب ناسم دی')
  }

  const returnedUrl = validString(raw.url)
    ? validateBrowseUrl(raw.url)
    : url

  const links: BrowseLink[] = Array.isArray(raw.links)
    ? raw.links
        .filter(isObject)
        .filter(
          (link) =>
            validString(link.href) &&
            typeof link.href === 'string',
        )
        .map((link) => {
          try {
            const href = new URL(
              link.href as string,
              returnedUrl,
            ).href

            return {
              href: validateBrowseUrl(href),
              text: validString(link.text)
                ? link.text.slice(0, 300)
                : '',
            }
          } catch {
            return null
          }
        })
        .filter((link): link is BrowseLink => link !== null)
        .slice(0, 30)
    : []

  return {
    url: returnedUrl,
    title: validString(raw.title)
      ? raw.title.slice(0, 500)
      : returnedUrl,
    text: typeof raw.text === 'string'
      ? raw.text
      : '',
    links,
    browser_ms:
      typeof raw.browser_ms === 'number' &&
      Number.isFinite(raw.browser_ms)
        ? raw.browser_ms
        : undefined,
  }
}
