import { GATEWAY_BASE, guestSession } from './gateway'
import { getActiveProject } from './project-record'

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

/** Phase 10: safe active-project hint for edit-vs-new
 *  classification ONLY — existence, bounded title, type. Never the
 *  project id, file contents, requirements, or any secret. The
 *  W-4 local plan card still gates every edit/build in the app. */
export interface ActiveProjectHint {
  exists: boolean
  title?: string
  type?: 'app' | 'website' | 'code'
}

export function activeProjectHint(): ActiveProjectHint {
  try {
    const active = getActiveProject()
    if (!active) return { exists: false }
    const title = active.manifest.name.trim().slice(0, 80)
    if (!title) return { exists: false }
    return { exists: true, title, type: active.manifest.type }
  } catch {
    return { exists: false }
  }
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
      body: JSON.stringify({ message: { text: t }, active_project: activeProjectHint() }),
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
