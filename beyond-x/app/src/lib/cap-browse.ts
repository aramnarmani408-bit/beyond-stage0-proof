import { capCall } from './cap-core'

/** Browser client (gateway spec jd38-browse-gateway-spec.md).
 *  The /v1/browse|fetch|search routes are HMAC-gated (BEYOND only) —
 *  the app can never call them. These app-facing /api/v1/x routes
 *  (guest session) are the app's path; until the parent deploys them
 *  they 404 → the BrowserView shows the honest "not wired yet" state. */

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

export async function searchWeb(query: string): Promise<SearchResult> {
  return capCall<SearchResult>('POST', '/search', { query })
}

export interface BrowsePage {
  url: string
  title: string
  text?: string
  links?: { href: string; text: string }[]
  browser_ms?: number
}

export async function browsePage(
  url: string,
  format: 'text' | 'links' = 'text',
): Promise<BrowsePage> {
  return capCall<BrowsePage>('POST', '/browse', { url, format, caller: 'beyondx' })
}
