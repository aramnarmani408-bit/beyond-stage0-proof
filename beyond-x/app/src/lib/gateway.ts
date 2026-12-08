import { asLongExplanation, type LongExplanation } from './lae-types'

/** VITE_GATEWAY_BASE / VITE_GATEWAY_ORIGIN override the gateway origin
 *  at build time (local QA proxy) — production builds leave them unset
 *  and use the real gateway. */
export const GATEWAY_BASE =
  (import.meta.env.VITE_GATEWAY_BASE as string | undefined) ||
  'https://beyond-build-gateway.aramnarmani408.workers.dev/api/v1/x'
export const GATEWAY_ORIGIN =
  (import.meta.env.VITE_GATEWAY_ORIGIN as string | undefined) ||
  'https://beyond-build-gateway.aramnarmani408.workers.dev'
export const BACKEND_BASE =
  (import.meta.env.VITE_BACKEND_BASE as string | undefined) ||
  'https://beyondx-backend.aramnarmani408.workers.dev'
export const APP_VERSION = '0.1.0'

let token: string | null = null
let inflight: AbortController | null = null

export function clearSession(): void {
  token = null
}

export function cancelInFlight(): void {
  inflight?.abort()
  inflight = null
}

async function timedFetch(
  url: string,
  init: RequestInit,
  ms = 20000,
  external?: AbortSignal,
): Promise<Response> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), ms)
  const onExt = () => ctrl.abort()
  external?.addEventListener('abort', onExt)
  try {
    return await fetch(url, { ...init, signal: ctrl.signal })
  } finally {
    clearTimeout(t)
    external?.removeEventListener('abort', onExt)
  }
}

/** Chat/living-answer calls share one abortable controller (stop button). */
export function inflightFetch(url: string, init: RequestInit, ms: number): Promise<Response> {
  const ctrl = new AbortController()
  inflight = ctrl
  return timedFetch(url, init, ms, ctrl.signal).finally(() => {
    if (inflight === ctrl) inflight = null
  })
}

export async function getHealth(): Promise<boolean> {
  try {
    const r = await timedFetch(GATEWAY_ORIGIN + '/health', {}, 8000)
    return r.ok
  } catch {
    return false
  }
}

export async function guestSession(product = 'beyondx'): Promise<string> {
  if (token) return token
  const r = await timedFetch(GATEWAY_BASE + '/session/guest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ product, app_version: APP_VERSION, platform: 'android' }),
  })
  if (!r.ok) throw new Error('session ' + r.status)
  const j = (await r.json()) as { access_token?: string }
  if (!j.access_token) throw new Error('session no token')
  token = j.access_token
  return token
}

export interface ChatReply {
  text: string
  lane?: string
  model?: string
}

export async function sendChat(text: string): Promise<ChatReply> {
  const t = await guestSession()
  const r = await inflightFetch(
    GATEWAY_BASE + '/chat',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t },
      body: JSON.stringify({ message: { text } }),
    },
    60000,
  )
  if (r.status === 401 || r.status === 403) {
    token = null
    throw new Error('session expired')
  }
  if (!r.ok) throw new Error('chat ' + r.status)
  const j = (await r.json()) as { response?: { text?: string }; execution?: { lane?: string; model?: string } }
  return {
    text: j.response?.text ?? '',
    lane: j.execution?.lane,
    model: j.execution?.model,
  }
}

export interface LaeResult {
  doing: { type: string; spec?: unknown } | null
  text: string
  /** Q1 (JD35): structured long explanation, null when absent (old style). */
  longExplanation?: LongExplanation | null
  lane?: string
  model?: string
  usedGlobal?: number
}

export async function livingAnswer(text: string): Promise<LaeResult> {
  const t = await guestSession()
  const r = await inflightFetch(
    GATEWAY_BASE + '/living-answer',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t },
      body: JSON.stringify({ message: { text } }),
    },
    60000,
  )
  if (r.status === 401 || r.status === 403) {
    token = null
    throw new Error('session expired')
  }
  if (!r.ok) throw new Error('living-answer ' + r.status)
  const j = (await r.json()) as {
    response?: {
      lae?: { doing?: { type: string; spec?: unknown } | null; text?: string; longExplanation?: unknown }
      text?: string
    }
    execution?: { lane?: string; model?: string }
    usage?: { used_global?: number }
  }
  return {
    doing: j.response?.lae?.doing ?? null,
    text: j.response?.lae?.text ?? j.response?.text ?? '',
    longExplanation: asLongExplanation(j.response?.lae?.longExplanation),
    lane: j.execution?.lane,
    model: j.execution?.model,
    usedGlobal: j.usage?.used_global,
  }
}
