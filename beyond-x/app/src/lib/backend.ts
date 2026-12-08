/** Phase 4 P2 / B-05-01 — BEYOND X backend client.
 *
 * Auth-aware client for the R-6 project API. The browser never sends
 * owner_user_id/id/status as authority: ownership is decided only by
 * the backend from the access token. Production project routes are not
 * deployed yet, so route-absent 404s are reported as "unavailable"
 * and callers keep their localStorage copy untouched.
 */
import { BACKEND_BASE } from './gateway'

export interface BackendUser {
  id: string
  email: string
  name: string
  avatar?: string
  role?: string
  lang?: string
}

export interface ServerProject {
  id: string
  name: string
  status: string
  created_at: number
  updated_at: number
  // Returned by the backend for display only; never sent back as proof.
  owner_user_id?: string
}

export interface ServerFile {
  path: string
  content: string
  hash: string
  updated_at: number
}

export interface ServerMessage {
  id: number
  project_id: string
  user_id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  created_at: number
}

export type BackendErrorKind =
  | 'unauthorized'
  | 'not-found'
  | 'conflict'
  | 'unavailable'
  | 'error'

export class BackendError extends Error {
  readonly status: number
  readonly kind: BackendErrorKind
  constructor(message: string, status: number, kind: BackendErrorKind) {
    super(message)
    this.name = 'BackendError'
    this.status = status
    this.kind = kind
  }
}

interface PersistedSession {
  user: BackendUser
  refreshToken: string
}

const SESSION_KEY = 'beyondx-backend-session-v1'
let memorySession: PersistedSession | null = null
let accessToken = ''
let accessExpiresAt = 0

function hasLS(): boolean {
  try { return typeof localStorage !== 'undefined' && !!localStorage } catch { return false }
}

function loadSession(): PersistedSession | null {
  if (!hasLS()) return memorySession
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    const parsed = raw ? (JSON.parse(raw) as PersistedSession) : null
    return parsed?.user?.id && parsed.refreshToken ? parsed : null
  } catch {
    return null
  }
}

function saveSession(session: PersistedSession | null): void {
  memorySession = session
  if (!session) {
    accessToken = ''
    accessExpiresAt = 0
  }
  if (!hasLS()) return
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    /* local copy remains usable in memory for this page */
  }
}

export function currentBackendUser(): BackendUser | null {
  return loadSession()?.user ?? null
}

export function hasBackendSession(): boolean {
  return loadSession() !== null
}

interface AuthResponse {
  user: BackendUser
  access_token: string
  refresh_token: string
  expires_in: number
}

function acceptAuth(data: AuthResponse): BackendUser {
  if (!data?.user?.id || !data.access_token || !data.refresh_token) {
    throw new BackendError('Backend returned an incomplete sign-in response', 0, 'error')
  }
  accessToken = data.access_token
  accessExpiresAt = Date.now() + Math.max(0, (data.expires_in || 900) - 30) * 1000
  // Only the rotating refresh token is persisted; the short-lived
  // access token stays in memory.
  saveSession({ user: data.user, refreshToken: data.refresh_token })
  return data.user
}

async function parseBody(response: Response): Promise<Record<string, unknown>> {
  try {
    const body = await response.json() as unknown
    return body && typeof body === 'object' ? body as Record<string, unknown> : {}
  } catch {
    return {}
  }
}

function errorFrom(status: number, body: Record<string, unknown>, path: string): BackendError {
  const message = typeof body.error === 'string' ? body.error : `Backend request failed (${status})`
  if (status === 401 || status === 403) return new BackendError(message, status, 'unauthorized')
  if (status === 409) return new BackendError(message, status, 'conflict')
  if (status === 404 && message === 'project not found') {
    return new BackendError(message, status, 'not-found')
  }
  if (status === 404 || status === 501 || status === 503) {
    return new BackendError(
      `Backend route is not available yet: ${path}`,
      status,
      'unavailable',
    )
  }
  return new BackendError(message, status, 'error')
}

async function rawRequest(
  path: string,
  init: RequestInit = {},
  token = '',
): Promise<Record<string, unknown>> {
  let response: Response
  try {
    response = await fetch(BACKEND_BASE + path, {
      ...init,
      signal: init.signal || AbortSignal.timeout(15000),
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.headers || {}),
      },
    })
  } catch {
    throw new BackendError('Backend is unreachable (offline or network error)', 0, 'unavailable')
  }
  const body = await parseBody(response)
  if (!response.ok) throw errorFrom(response.status, body, path)
  return body
}

async function ensureAccessToken(): Promise<string> {
  const session = loadSession()
  if (!session) throw new BackendError('Sign in first', 401, 'unauthorized')
  if (accessToken && Date.now() < accessExpiresAt) return accessToken
  try {
    const data = await rawRequest('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: session.refreshToken }),
    }) as unknown as AuthResponse
    acceptAuth(data)
    return accessToken
  } catch (error) {
    if (error instanceof BackendError && error.kind === 'unauthorized') saveSession(null)
    throw error
  }
}

async function authedRequest(path: string, init: RequestInit = {}): Promise<Record<string, unknown>> {
  const token = await ensureAccessToken()
  try {
    return await rawRequest(path, init, token)
  } catch (error) {
    if (!(error instanceof BackendError) || error.kind !== 'unauthorized') throw error
    // One refresh-and-retry for an access token revoked/expired early.
    accessToken = ''
    accessExpiresAt = 0
    return rawRequest(path, init, await ensureAccessToken())
  }
}

export async function loginBackend(email: string, password: string): Promise<BackendUser> {
  const data = await rawRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim(), password, device: 'beyondx-app' }),
  }) as unknown as AuthResponse
  return acceptAuth(data)
}

export async function registerBackend(
  email: string,
  password: string,
  name = '',
): Promise<BackendUser> {
  const data = await rawRequest('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      email: email.trim(),
      password,
      name: name.trim(),
      lang: 'ps',
      device: 'beyondx-app',
    }),
  }) as unknown as AuthResponse
  return acceptAuth(data)
}

export async function logoutBackend(): Promise<void> {
  const session = loadSession()
  try {
    if (session) {
      await rawRequest('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refresh_token: session.refreshToken }),
      })
    }
  } catch {
    /* local sign-out must still happen when offline */
  } finally {
    saveSession(null)
  }
}

export async function listServerProjects(): Promise<ServerProject[]> {
  const body = await authedRequest('/projects')
  return Array.isArray(body.projects) ? body.projects as ServerProject[] : []
}

export async function createServerProject(name: string): Promise<ServerProject> {
  const body = await authedRequest('/projects', {
    method: 'POST',
    // Deliberately only the name. No owner/id/status is ever sent.
    body: JSON.stringify({ name: name.slice(0, 100) }),
  })
  return body.project as ServerProject
}

export async function getServerProject(id: string): Promise<{
  project: ServerProject
  files: ServerFile[]
  messages: ServerMessage[]
}> {
  const body = await authedRequest(`/projects/${encodeURIComponent(id)}`)
  return {
    project: body.project as ServerProject,
    files: Array.isArray(body.files) ? body.files as ServerFile[] : [],
    messages: Array.isArray(body.messages) ? body.messages as ServerMessage[] : [],
  }
}

export async function saveServerFiles(
  id: string,
  files: Array<{ path: string; content: string; expected_hash?: string | null }>,
): Promise<Array<{ path: string; hash: string; updated_at: number }>> {
  const body = await authedRequest(`/projects/${encodeURIComponent(id)}/files`, {
    method: 'PUT',
    body: JSON.stringify({ files }),
  })
  return Array.isArray(body.saved)
    ? body.saved as Array<{ path: string; hash: string; updated_at: number }>
    : []
}

/** Delete files from the caller's own server project. Ownership is
 * decided by the backend from the token; only paths (and the hash the
 * client last synced, as a change guard) are sent. A path already
 * absent on the server comes back in alreadyAbsent, so retrying a
 * delete whose response was lost is safe. A 404 'project not found'
 * (cross-user / nonexistent / soft-deleted) surfaces as kind
 * 'not-found'; an undeployed route surfaces as 'unavailable'. */
export async function deleteServerFiles(
  id: string,
  files: Array<{ path: string; expected_hash?: string }>,
): Promise<{ deleted: string[]; alreadyAbsent: string[] }> {
  const body = await authedRequest(`/projects/${encodeURIComponent(id)}/files`, {
    method: 'DELETE',
    body: JSON.stringify({ files }),
  })
  const strings = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((p): p is string => typeof p === 'string') : []
  return { deleted: strings(body.deleted), alreadyAbsent: strings(body.already_absent) }
}

export async function postServerMessage(
  id: string,
  role: ServerMessage['role'],
  content: string,
): Promise<ServerMessage> {
  const body = await authedRequest(`/projects/${encodeURIComponent(id)}/messages`, {
    method: 'POST',
    body: JSON.stringify({ role, content: content.slice(0, 20000) }),
  })
  return body.message as ServerMessage
}

/** Test/support helper: forget the in-memory access token only. */
export function clearBackendAccessTokenForTests(): void {
  accessToken = ''
  accessExpiresAt = 0
}
