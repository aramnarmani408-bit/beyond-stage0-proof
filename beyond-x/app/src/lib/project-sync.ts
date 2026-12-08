/** Phase 4 P2 / B-05-01 — local-first project sync.
 *
 * localStorage is always written first and is never deleted by sync.
 * When signed in, the same project is mirrored to the R-6 backend API
 * under a server-minted id. Offline, route-not-deployed, cross-user
 * denial and hash conflicts all leave the local project intact and are
 * reported plainly instead of being hidden or overwritten.
 */
import {
  BackendError,
  createServerProject,
  deleteServerFiles,
  currentBackendUser,
  getServerProject,
  listServerProjects,
  postServerMessage,
  saveServerFiles,
  type ServerFile,
  type ServerMessage,
  type ServerProject,
} from './backend'
import {
  getRecord,
  listRecords,
  manifestHash,
  saveRecord,
  snap,
  type ProjectRecord,
} from './project-record'

export interface LocalProjectMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  createdAt: number
  serverId?: number
}

export type SyncStatus =
  | 'local-only'
  | 'synced'
  | 'offline'
  | 'unavailable'
  | 'conflict'
  | 'denied'
  | 'partial'
  | 'error'

export interface SyncResult {
  status: SyncStatus
  message: string
  serverId?: string
}

interface SyncState {
  serverId: string
  ownerId: string
  fileHashes: Record<string, string>
  syncedManifestHash: string
  updatedAt: number
}

const SYNC_KEY = 'beyondx-project-sync-v1'
const MESSAGES_KEY = 'beyondx-project-messages-v1'
const MAX_MESSAGES = 200
let memorySync: Record<string, SyncState> = {}
let memoryMessages: Record<string, LocalProjectMessage[]> = {}
const inFlight = new Map<string, Promise<SyncResult>>()

function hasLS(): boolean {
  try { return typeof localStorage !== 'undefined' && !!localStorage } catch { return false }
}

function loadJson<T>(key: string, fallback: T): T {
  if (!hasLS()) return fallback
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) as T : fallback
  } catch {
    return fallback
  }
}

function saveJson(key: string, value: unknown): void {
  if (!hasLS()) return
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* local project itself is already saved */ }
}

function loadSyncStates(): Record<string, SyncState> {
  const loaded = loadJson<Record<string, SyncState>>(SYNC_KEY, memorySync)
  memorySync = loaded && typeof loaded === 'object' ? loaded : {}
  return memorySync
}

function saveSyncState(localId: string, state: SyncState): void {
  const all = loadSyncStates()
  all[localId] = state
  memorySync = all
  saveJson(SYNC_KEY, all)
}

export function projectSyncState(localId: string): SyncState | null {
  return loadSyncStates()[localId] ?? null
}

export function isProjectSynced(localId: string): boolean {
  const user = currentBackendUser()
  const state = projectSyncState(localId)
  return !!user && !!state && state.ownerId === user.id
}

function loadAllMessages(): Record<string, LocalProjectMessage[]> {
  const loaded = loadJson<Record<string, LocalProjectMessage[]>>(MESSAGES_KEY, memoryMessages)
  memoryMessages = loaded && typeof loaded === 'object' ? loaded : {}
  return memoryMessages
}

export function loadProjectMessages(localId: string): LocalProjectMessage[] {
  const list = loadAllMessages()[localId]
  return Array.isArray(list) ? list : []
}

export function saveProjectMessages(localId: string, messages: LocalProjectMessage[]): void {
  const all = loadAllMessages()
  all[localId] = messages.slice(-MAX_MESSAGES)
  memoryMessages = all
  saveJson(MESSAGES_KEY, all)
}

export function appendProjectMessage(localId: string, message: LocalProjectMessage): void {
  const list = loadProjectMessages(localId)
  if (list.some((m) => m.id === message.id)) return
  saveProjectMessages(localId, [...list, message])
}

function resultFromError(error: unknown): SyncResult {
  if (error instanceof BackendError) {
    if (error.kind === 'conflict') {
      return { status: 'conflict', message: 'په سرور کې فایل بدل شوی دی — ځايي نسخه خوندي ده، هېڅ نه دی overwritten.' }
    }
    if (error.kind === 'not-found' || error.kind === 'unauthorized') {
      return { status: 'denied', message: 'سرور دا پروژه ونه منله یا یې ونه موندله — ځايي نسخه خوندي ده.' }
    }
    if (error.kind === 'unavailable') {
      return {
        status: error.status === 0 ? 'offline' : 'unavailable',
        message: error.status === 0
          ? 'آفلاین — پروژه په دې وسیله کې خوندي ده او وروسته به sync شي.'
          : 'د پروژو سرور لا فعال نه دی — پروژه په دې وسیله کې خوندي ده.',
      }
    }
  }
  return { status: 'error', message: 'Sync ونه شو — ځايي نسخه خوندي ده.' }
}

/** Plain Pashto report for a server file-delete that did not go
 * through. The local project is never touched by a failed delete;
 * the path stays in the sync state so a later sync retries it. */
function deleteFailureMessage(error: unknown): string {
  if (error instanceof BackendError) {
    if (error.kind === 'conflict') {
      return 'په سرور کې ړنګېدونکی فایل بدل شوی دی، نو ړنګ نه شو — ځايي نسخه خوندي ده.'
    }
    if (error.kind === 'not-found' || error.kind === 'unauthorized') {
      return 'سرور د فایل ړنګول ونه منل — ځايي نسخه خوندي ده، فایل ښايي په سرور کې پاتې وي.'
    }
    if (error.kind === 'unavailable') {
      return error.status === 0
        ? 'آفلاین — ړنګ شوی فایل لا په سرور کې دی او وروسته به ړنګ شي؛ ځايي نسخه خوندي ده.'
        : 'د فایل ړنګولو لاره لا په سرور کې فعاله نه ده — ځايي نسخه خوندي ده.'
    }
  }
  return 'په سرور کې فایل ړنګ نه شو — ځايي نسخه خوندي ده.'
}

async function syncNow(record: ProjectRecord): Promise<SyncResult> {
  const user = currentBackendUser()
  if (!user) {
    return { status: 'local-only', message: 'یوازې په دې وسیله کې خوندي ده — د sync لپاره ننوځه.' }
  }
  const localId = record.manifest.projectId
  let state = projectSyncState(localId)
  try {
    if (!state || state.ownerId !== user.id) {
      // A mapping from another account is never reused. The backend
      // mints the id and decides ownership from the token alone.
      const created = await createServerProject(record.manifest.name)
      state = {
        serverId: created.id,
        ownerId: user.id,
        fileHashes: {},
        syncedManifestHash: '',
        updatedAt: Date.now(),
      }
      saveSyncState(localId, state)
    }

    let partial = ''
    if (record.manifest.files.length > 0) {
      const saved = await saveServerFiles(
        state.serverId,
        record.manifest.files.map((file) => ({
          path: file.path,
          content: file.content,
          expected_hash: state!.fileHashes[file.path] ?? null,
        })),
      )
      for (const file of saved) state.fileHashes[file.path] = file.hash
    }
    // Propagate local deletions (including deleting every file).
    // Each path is guarded by the hash last synced, so a file that
    // changed on the server is reported as a conflict, not deleted.
    // On any failure the local project stays exactly as it is, the
    // path stays in fileHashes for a later retry, and the result is
    // reported as partial — sync never deletes local data.
    const localPaths = new Set(record.manifest.files.map((f) => f.path))
    const deletedLocally = Object.keys(state.fileHashes).filter((p) => !localPaths.has(p))
    if (deletedLocally.length > 0) {
      try {
        const result = await deleteServerFiles(
          state.serverId,
          deletedLocally.map((path) => ({ path, expected_hash: state!.fileHashes[path] })),
        )
        for (const path of [...result.deleted, ...result.alreadyAbsent]) {
          delete state.fileHashes[path]
        }
        if (deletedLocally.some((p) => p in state!.fileHashes)) {
          partial = 'ځینې ړنګ شوي فایلونه په سرور کې پاتې دي — ځايي نسخه خوندي ده.'
        }
      } catch (error) {
        partial = deleteFailureMessage(error)
      }
    }
    // Persist the hashes learned so far even if a later step fails,
    // so the next sync does not conflict against its own save.
    state.updatedAt = Date.now()
    saveSyncState(localId, state)

    const messages = loadProjectMessages(localId)
    let messagesChanged = false
    for (const message of messages) {
      if (message.serverId || !message.content.trim()) continue
      const posted = await postServerMessage(state.serverId, message.role, message.content)
      message.serverId = posted.id
      messagesChanged = true
    }
    if (messagesChanged) saveProjectMessages(localId, messages)

    // A partial sync (e.g. a server delete still pending) must not
    // claim the local manifest is fully mirrored.
    if (!partial) state.syncedManifestHash = manifestHash(record.manifest)
    state.updatedAt = Date.now()
    saveSyncState(localId, state)
    return partial
      ? { status: 'partial', message: partial, serverId: state.serverId }
      : { status: 'synced', message: 'پروژه له سرور سره sync شوه.', serverId: state.serverId }
  } catch (error) {
    return resultFromError(error)
  }
}

export function syncProjectToBackend(record: ProjectRecord): Promise<SyncResult> {
  const localId = record.manifest.projectId
  const existing = inFlight.get(localId)
  if (existing) return existing
  const promise = syncNow(record).finally(() => inFlight.delete(localId))
  inFlight.set(localId, promise)
  return promise
}

function localIdForServer(serverId: string): string {
  return `srv-${serverId.replace(/[^A-Za-z0-9_-]/g, '')}`
}

function messagesFromServer(messages: ServerMessage[]): LocalProjectMessage[] {
  return messages.map((m) => ({
    id: `server-${m.id}`,
    role: m.role,
    content: m.content,
    createdAt: m.created_at,
    serverId: m.id,
  }))
}

function importServerProject(
  project: ServerProject,
  files: ServerFile[],
  messages: ServerMessage[],
): { record: ProjectRecord; status: SyncStatus; message: string } {
  const user = currentBackendUser()
  if (!user) throw new BackendError('Sign in first', 401, 'unauthorized')
  const states = loadSyncStates()
  const mappedLocalId = Object.keys(states).find(
    (id) => states[id].serverId === project.id && states[id].ownerId === user.id,
  )
  const localId = mappedLocalId || localIdForServer(project.id)
  const existing = getRecord(localId)
  const serverHashes = Object.fromEntries(files.map((f) => [f.path, f.hash]))
  const state = states[localId]

  if (existing && state) {
    const localChanged = manifestHash(existing.manifest) !== state.syncedManifestHash
    const serverChanged = JSON.stringify(serverHashes) !== JSON.stringify(state.fileHashes)
    if (localChanged && serverChanged) {
      return {
        record: existing,
        status: 'conflict',
        message: 'ځايي او سرور دواړه بدل شوي دي — هېڅ نسخه نه ده overwritten.',
      }
    }
    if (!serverChanged) {
      return { record: existing, status: 'synced', message: 'پروژه له سرور سره sync ده.' }
    }
    const nextManifest = {
      ...existing.manifest,
      name: project.name || existing.manifest.name,
      version: existing.manifest.version + 1,
      files: files.map((f) => ({ path: f.path, content: f.content })),
    }
    const updated: ProjectRecord = {
      ...existing,
      manifest: nextManifest,
      versions: [...existing.versions, snap(nextManifest)].slice(-10),
      activity: [...existing.activity, { at: Date.now(), text: 'له سرور څخه تازه نسخه راوړل شوه' }].slice(-50),
    }
    saveRecord(updated)
    saveSyncState(localId, {
      serverId: project.id,
      ownerId: user.id,
      fileHashes: serverHashes,
      syncedManifestHash: manifestHash(nextManifest),
      updatedAt: Date.now(),
    })
    saveProjectMessages(localId, messagesFromServer(messages))
    return { record: updated, status: 'synced', message: 'تازه نسخه له سرور څخه راوړل شوه.' }
  }

  const manifest = {
    projectId: localId,
    version: files.length ? 2 : 1,
    name: (project.name || 'پروژه').slice(0, 60),
    type: 'app' as const,
    framework: files.some((f) => f.path.endsWith('.tsx')) ? 'react' as const : 'html' as const,
    language: 'html',
    toolchain: 'static',
    files: files.map((f) => ({ path: f.path, content: f.content })),
    dependencies: [],
    scripts: {},
    targets: ['web'],
  }
  const record: ProjectRecord = {
    manifest,
    requirements: [],
    decisions: [],
    artifacts: [],
    workState: files.length ? 'reviewing' : 'planning',
    activity: [{ at: Date.now(), text: 'له سرور څخه راوړل شوه' }],
    versions: [snap(manifest)],
  }
  saveRecord(record)
  saveSyncState(localId, {
    serverId: project.id,
    ownerId: user.id,
    fileHashes: serverHashes,
    syncedManifestHash: manifestHash(manifest),
    updatedAt: Date.now(),
  })
  saveProjectMessages(localId, messagesFromServer(messages))
  return { record, status: 'synced', message: 'پروژه له سرور څخه راوړل شوه.' }
}

export async function pullServerProjects(): Promise<SyncResult & { imported: number }> {
  if (!currentBackendUser()) {
    return { status: 'local-only', message: 'د sync لپاره ننوځه.', imported: 0 }
  }
  try {
    const projects = await listServerProjects()
    let imported = 0
    let conflict = false
    for (const project of projects) {
      const detail = await getServerProject(project.id)
      const result = importServerProject(detail.project, detail.files, detail.messages)
      if (result.status === 'conflict') conflict = true
      else imported++
    }
    return conflict
      ? { status: 'conflict', message: 'یوه پروژه کې conflict شته — ځايي نسخه خوندي ده.', imported }
      : { status: 'synced', message: 'پروژې له سرور سره sync شوې.', imported }
  } catch (error) {
    return { ...resultFromError(error), imported: 0 }
  }
}

export async function syncAllLocalProjects(): Promise<SyncResult> {
  if (!currentBackendUser()) {
    return { status: 'local-only', message: 'د sync لپاره ننوځه.' }
  }
  const pulled = await pullServerProjects()
  if (pulled.status === 'offline' || pulled.status === 'unavailable' || pulled.status === 'denied') {
    return pulled
  }
  let last: SyncResult = pulled
  for (const record of listRecords()) {
    last = await syncProjectToBackend(record)
    if (last.status !== 'synced' && last.status !== 'partial') return last
  }
  return last
}
