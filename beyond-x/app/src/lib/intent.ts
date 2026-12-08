import { GATEWAY_BASE, guestSession } from './gateway'

/** JD40 robust intent (§0): the gateway is the AUTHORITY for what a
 *  request means. getIntentRoute asks POST /api/v1/x/intent for EVERY
 *  text message — there is no local gate. The route is rules-only,
 *  0 cap units, <100ms server-side. On ANY failure (network, timeout,
 *  non-2xx, bad JSON, no route) it returns null and the caller falls
 *  back to the local regex (a suggestion only — the plan card gates
 *  builds). It never throws. 3s timeout via a LOCAL AbortController
 *  (gateway.ts is untouched). */

export interface IntentRoute {
  doing: string
  panel?: string
  spec?: unknown
  reply?: string
}

export async function getIntentRoute(text: string): Promise<IntentRoute | null> {
  const t = text.trim()
  if (!t) return null
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 3000)
  try {
    const token = await guestSession()
    const r = await fetch(GATEWAY_BASE + '/intent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ message: { text: t } }),
      signal: ctrl.signal,
    })
    if (!r.ok) return null
    const j = (await r.json()) as {
      route?: { doing?: unknown; panel?: unknown; spec?: unknown; reply?: unknown } | null
    }
    const route = j?.route
    if (!route || typeof route.doing !== 'string' || !route.doing) return null
    return {
      doing: route.doing,
      panel: typeof route.panel === 'string' ? route.panel : undefined,
      spec: route.spec,
      reply: typeof route.reply === 'string' ? route.reply : undefined,
    }
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
