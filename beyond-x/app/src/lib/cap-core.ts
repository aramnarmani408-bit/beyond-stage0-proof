import { clearSession, GATEWAY_BASE, guestSession } from './gateway'

/** Shared capability-route client (gateway envelope contract, §0 of
 *  jd38-cap-routes.md). Every route returns {status, response, execution,
 *  usage, error}; the vanilla rule applies: status must be
 *  success/partial/failed AND response must exist with identity "beyondx".
 *  429 → RateLimit, 401 → Unauthorized (token cleared, retried once),
 *  404 → NotFound, 409 needs_clarification → NeedsClarificationError
 *  (typed, with questions), other non-OK → Network (gateway message
 *  when present), abort → Timeout. */

export interface CapResponse {
  identity?: string
  [k: string]: unknown
}

interface Envelope {
  status?: string
  response?: CapResponse
  error?: string | null
  request_id?: string
}

/** R-5: the gateway's 409 needs_clarification is a question for the
 *  user, not a failure — it must never degrade to a generic 'Network'
 *  error (its envelope error is null). Carries everything the UI
 *  needs to ask and to resume the same request with the answer. */
export class NeedsClarificationError extends Error {
  readonly questions: string[]
  readonly summary: string
  readonly requestId: string | null
  constructor(questions: string[], summary: string, requestId: string | null) {
    super(summary || 'Needs clarification')
    this.name = 'NeedsClarificationError'
    this.questions = questions
    this.summary = summary
    this.requestId = requestId
  }
}

async function rawFetch(path: string, init: RequestInit, ms = 60000): Promise<Response> {
  const t = await guestSession()
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  try {
    return await fetch(GATEWAY_BASE + path, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + t,
      },
      signal: ctrl.signal,
    })
  } finally {
    clearTimeout(timer)
  }
}

async function mapError(r: Response): Promise<Error> {
  if (r.status === 429) return new Error('RateLimit')
  if (r.status === 401) return new Error('Unauthorized')
  if (r.status === 404) return new Error('NotFound')
  let msg = 'Network'
  try {
    const j = (await r.json()) as Envelope
    if (
      r.status === 409 &&
      j.status === 'needs_clarification' &&
      Array.isArray(j.response?.questions)
    ) {
      return new NeedsClarificationError(
        (j.response.questions as unknown[]).filter(
          (q): q is string => typeof q === 'string',
        ),
        typeof j.response.summary === 'string' ? j.response.summary : '',
        typeof j.request_id === 'string' ? j.request_id : null,
      )
    }
    if (j.error) msg = j.error
  } catch { /* keep Network */ }
  return new Error(msg)
}

export async function capCall<T extends object>(
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
): Promise<T> {
  const once = async (): Promise<T> => {
    let r: Response
    try {
      r = await rawFetch(path, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    } catch (e) {
      throw e instanceof Error && e.name === 'AbortError' ? new Error('Timeout') : new Error('Network')
    }
    if (!r.ok) throw await mapError(r)
    const j = (await r.json()) as Envelope
    if (
      !j ||
      (j.status !== 'success' && j.status !== 'partial' && j.status !== 'failed') ||
      !j.response ||
      j.response.identity !== 'beyondx'
    )
      throw new Error('Bad response')
    return j.response as T
  }
  try {
    return await once()
  } catch (e) {
    if (e instanceof Error && e.message === 'Unauthorized') {
      clearSession()
      return once()
    }
    throw e
  }
}
