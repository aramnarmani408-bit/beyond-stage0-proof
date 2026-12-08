// Phase 4 P2 / B-05-01 — backend client + local-first sync proof.
// A contract-faithful in-memory backend mock: no network or production.
import { createHash } from 'node:crypto'
import {
  BackendError,
  clearBackendAccessTokenForTests,
  currentBackendUser,
  deleteServerFiles,
  getServerProject,
  listServerProjects,
  loginBackend,
  logoutBackend,
  registerBackend,
} from '../src/lib/backend'
import { createRecord, getRecord, saveRecord } from '../src/lib/project-record'
import { recordFiles } from '../src/lib/project-versions'
import {
  appendProjectMessage,
  loadProjectMessages,
  projectSyncState,
  pullServerProjects,
  syncProjectToBackend,
} from '../src/lib/project-sync'

let passed = 0
let failed = 0
function check(name: string, condition: boolean, detail = '') {
  if (condition) passed++
  else failed++
  console.log(`${condition ? 'PASS' : 'FAIL'} — ${name}${detail ? ` — ${detail}` : ''}`)
}

type Json = Record<string, unknown>
interface MockProject {
  id: string
  owner: string
  name: string
  files: Map<string, { path: string; content: string; hash: string; updated_at: number }>
  messages: Array<Record<string, unknown>>
}
const users = new Map<string, { id: string; email: string; name: string; password: string }>()
const access = new Map<string, string>()
const refresh = new Map<string, string>()
const projects = new Map<string, MockProject>()
const bodies: Array<{ url: string; body: Json }> = []
let mode: 'online' | 'offline' | 'routes-absent' | 'delete-route-absent' = 'online'
let seq = 0
const hash = (s: string) => createHash('sha256').update(s).digest('hex')
const resp = (status: number, body: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
})
function issue(user: { id: string; email: string; name: string }) {
  seq++
  const a = `access-${seq}`
  const r = `refresh-${seq}`
  access.set(a, user.id)
  refresh.set(r, user.id)
  return { user, access_token: a, refresh_token: r, expires_in: 900 }
}

;(globalThis as unknown as { fetch: unknown }).fetch = async (
  url: string,
  init: { method?: string; body?: string; headers?: Record<string, string> } = {},
) => {
  if (mode === 'offline') throw new Error('network down')
  const path = new URL(url).pathname
  const method = init.method || 'GET'
  const body = init.body ? JSON.parse(init.body) as Json : {}
  bodies.push({ url: path, body })
  if (path === '/auth/register') {
    const user = { id: `user-${users.size + 1}`, email: String(body.email), name: String(body.name || ''), password: String(body.password) }
    users.set(user.email, user)
    return resp(201, issue(user))
  }
  if (path === '/auth/login') {
    const user = users.get(String(body.email))
    if (!user || user.password !== body.password) return resp(401, { status: 'error', error: 'wrong email or password' })
    return resp(200, issue(user))
  }
  if (path === '/auth/refresh') {
    const userId = refresh.get(String(body.refresh_token))
    if (!userId) return resp(401, { status: 'error', error: 'refresh token is invalid or expired — sign in again' })
    refresh.delete(String(body.refresh_token))
    const user = [...users.values()].find((u) => u.id === userId)!
    return resp(200, issue(user))
  }
  if (path === '/auth/logout') {
    refresh.delete(String(body.refresh_token))
    return resp(200, { status: 'ok', logged_out: true })
  }
  if (mode === 'routes-absent' && path.startsWith('/projects')) {
    return resp(404, { status: 'error', error: `not found: ${method} ${path}` })
  }
  if (mode === 'delete-route-absent' && method === 'DELETE' && path.endsWith('/files')) {
    return resp(404, { status: 'error', error: `not found: ${method} ${path}` })
  }
  const token = (init.headers?.Authorization || '').replace('Bearer ', '')
  const userId = access.get(token)
  if (!userId) return resp(401, { status: 'error', error: 'unauthorized — sign in first (POST /auth/login)' })
  if (path === '/projects' && method === 'GET') {
    const own = [...projects.values()].filter((p) => p.owner === userId)
    return resp(200, { status: 'ok', projects: own.map((p) => ({ id: p.id, owner_user_id: p.owner, name: p.name, status: 'active', created_at: 1, updated_at: 1 })), count: own.length })
  }
  if (path === '/projects' && method === 'POST') {
    const project: MockProject = { id: `server-${++seq}`, owner: userId, name: String(body.name || 'Untitled'), files: new Map(), messages: [] }
    projects.set(project.id, project)
    return resp(201, { status: 'ok', project: { id: project.id, owner_user_id: project.owner, name: project.name, status: 'active', created_at: 1, updated_at: 1 } })
  }
  const match = path.match(/^\/projects\/([^/]+)(\/files|\/messages)?$/)
  if (match) {
    const project = projects.get(decodeURIComponent(match[1]))
    if (!project || project.owner !== userId) return resp(404, { status: 'error', error: 'project not found' })
    if (!match[2] && method === 'GET') {
      return resp(200, {
        status: 'ok',
        project: { id: project.id, owner_user_id: project.owner, name: project.name, status: 'active', created_at: 1, updated_at: 1 },
        files: [...project.files.values()],
        messages: project.messages,
      })
    }
    if (match[2] === '/files' && method === 'PUT') {
      const files = body.files as Array<{ path: string; content: string; expected_hash?: string | null }>
      for (const f of files) {
        const current = project.files.get(f.path)
        if (f.expected_hash === null && current) return resp(409, { status: 'error', error: 'conflict — file already exists' })
        if (typeof f.expected_hash === 'string' && current?.hash !== f.expected_hash) {
          return resp(409, { status: 'error', error: 'conflict — file changed since you loaded it' })
        }
      }
      const saved = files.map((f) => {
        const row = { path: f.path, content: f.content, hash: hash(f.content), updated_at: Date.now() }
        project.files.set(f.path, row)
        return { path: row.path, hash: row.hash, updated_at: row.updated_at }
      })
      return resp(200, { status: 'ok', saved, count: saved.length })
    }
    if (match[2] === '/files' && method === 'DELETE') {
      const files = body.files as Array<{ path: string; expected_hash?: string }>
      for (const f of files) {
        const current = project.files.get(f.path)
        if (current && f.expected_hash && current.hash !== f.expected_hash) {
          return resp(409, { status: 'error', error: 'conflict — file changed since you loaded it' })
        }
      }
      const deleted: string[] = []
      const alreadyAbsent: string[] = []
      for (const f of files) {
        if (project.files.delete(f.path)) deleted.push(f.path)
        else alreadyAbsent.push(f.path)
      }
      return resp(200, { status: 'ok', deleted, already_absent: alreadyAbsent, count: deleted.length })
    }
    if (match[2] === '/messages' && method === 'POST') {
      const message = { id: project.messages.length + 1, project_id: project.id, user_id: userId, role: body.role, content: body.content, created_at: Date.now() }
      project.messages.push(message)
      return resp(201, { status: 'ok', message })
    }
  }
  return resp(404, { status: 'error', error: `not found: ${method} ${path}` })
}

async function main() {
  const a = await registerBackend('a@example.com', 'password-a', 'A')
  check('register signs in', currentBackendUser()?.id === a.id)
  const rec0 = createRecord('Sync School', 'app', 'school')
  const rec = recordFiles(rec0.manifest.projectId, [
    { path: 'index.html', content: '<h1>A</h1>' },
    { path: 'app.js', content: 'console.log(1)' },
  ])!
  appendProjectMessage(rec.manifest.projectId, { id: 'm1', role: 'user', content: 'جوړ کړه', createdAt: 1 })
  appendProjectMessage(rec.manifest.projectId, { id: 'm2', role: 'assistant', content: 'جوړ شو', createdAt: 2 })
  const synced = await syncProjectToBackend(rec)
  const serverId = projectSyncState(rec.manifest.projectId)?.serverId || ''
  const serverProject = projects.get(serverId)
  check('project + files + messages sync', synced.status === 'synced' &&
    serverProject?.files.size === 2 && serverProject.messages.length === 2)
  check('client never sends owner_user_id/id/status as authority',
    bodies.filter((b) => b.url === '/projects').every((b) =>
      !('owner_user_id' in b.body) && !('id' in b.body) && !('status' in b.body)))
  check('synced messages marked with server ids',
    loadProjectMessages(rec.manifest.projectId).every((m) => !!m.serverId))

  clearBackendAccessTokenForTests()
  const listed = await listServerProjects()
  check('expired/lost access token refreshes', listed.length === 1 && listed[0].id === serverId)

  const rec2 = recordFiles(rec.manifest.projectId, [{ path: 'index.html', content: '<h1>A2</h1>' }])!
  appendProjectMessage(rec.manifest.projectId, { id: 'm3', role: 'user', content: 'بدلون', createdAt: 3 })
  mode = 'offline'
  const offline = await syncProjectToBackend(rec2)
  check('offline sync keeps local project + pending message',
    offline.status === 'offline' &&
    getRecord(rec.manifest.projectId)?.manifest.files[0].content === '<h1>A2</h1>' &&
    !loadProjectMessages(rec.manifest.projectId).find((m) => m.id === 'm3')?.serverId)
  mode = 'online'
  const backOnline = await syncProjectToBackend(getRecord(rec.manifest.projectId)!)
  check('pending sync succeeds back online', backOnline.status === 'synced' &&
    serverProject?.files.get('index.html')?.content === '<h1>A2</h1>' &&
    serverProject.messages.length === 3)

  // Locally deleted file propagates to the server on sync.
  const withoutFiles = (id: string, paths: string[]) => {
    const r = getRecord(id)!
    const next = {
      ...r,
      manifest: { ...r.manifest, files: r.manifest.files.filter((f) => !paths.includes(f.path)) },
    }
    saveRecord(next)
    return next
  }
  const delSync = await syncProjectToBackend(withoutFiles(rec.manifest.projectId, ['app.js']))
  check('locally deleted file is deleted on server, rest kept',
    delSync.status === 'synced' && !serverProject?.files.has('app.js') &&
    serverProject?.files.get('index.html')?.content === '<h1>A2</h1>' &&
    !('app.js' in (projectSyncState(rec.manifest.projectId)?.fileHashes || {})))
  check('delete request sends no owner authority',
    bodies.filter((b) => b.url.endsWith('/files') && Array.isArray(b.body.files) &&
      (b.body.files as Array<Record<string, unknown>>).some((f) => !('content' in f)))
      .every((b) => !('owner_user_id' in b.body)))

  // Delete route absent: partial, local intact, retry succeeds later.
  const delRec0 = createRecord('Delete Sync', 'app', 'x')
  const delRec = recordFiles(delRec0.manifest.projectId, [
    { path: 'index.html', content: '<h1>keep</h1>' },
    { path: 'extra.js', content: 'extra' },
  ])!
  await syncProjectToBackend(delRec)
  const delServerId = projectSyncState(delRec.manifest.projectId)?.serverId || ''
  const delServer = projects.get(delServerId)
  mode = 'delete-route-absent'
  const routeAbsent = await syncProjectToBackend(
    withoutFiles(delRec.manifest.projectId, ['extra.js']))
  check('delete route absent -> partial, local + server copies preserved',
    routeAbsent.status === 'partial' && delServer?.files.has('extra.js') === true &&
    getRecord(delRec.manifest.projectId)?.manifest.files.length === 1 &&
    'extra.js' in (projectSyncState(delRec.manifest.projectId)?.fileHashes || {}))
  mode = 'online'
  const retried = await syncProjectToBackend(getRecord(delRec.manifest.projectId)!)
  check('pending delete succeeds on later sync',
    retried.status === 'synced' && !delServer?.files.has('extra.js'))
  const repeat = await deleteServerFiles(delServerId, [{ path: 'extra.js' }])
  check('repeat delete is idempotent already-absent',
    repeat.deleted.length === 0 && repeat.alreadyAbsent[0] === 'extra.js')

  // Server-changed file is not deleted blindly; offline delete also
  // preserves everything and reports partial.
  delServer!.files.set('index.html', {
    path: 'index.html', content: '<h1>server-edit</h1>',
    hash: hash('<h1>server-edit</h1>'), updated_at: Date.now(),
  })
  const emptyRec = withoutFiles(delRec.manifest.projectId, ['index.html'])
  const delConflict = await syncProjectToBackend(emptyRec)
  check('delete conflict preserves server file + local state',
    delConflict.status === 'partial' &&
    delServer?.files.get('index.html')?.content === '<h1>server-edit</h1>' &&
    getRecord(delRec.manifest.projectId)?.manifest.files.length === 0)
  mode = 'offline'
  const delOffline = await syncProjectToBackend(getRecord(delRec.manifest.projectId)!)
  check('offline delete -> partial, nothing deleted anywhere',
    delOffline.status === 'partial' && delOffline.message.includes('آفلاین') &&
    delServer?.files.has('index.html') === true &&
    getRecord(delRec.manifest.projectId)?.manifest.files.length === 0)
  mode = 'online'

  serverProject!.files.set('index.html', {
    path: 'index.html', content: '<h1>server</h1>', hash: hash('<h1>server</h1>'), updated_at: Date.now(),
  })
  const rec3 = recordFiles(rec.manifest.projectId, [{ path: 'index.html', content: '<h1>local</h1>' }])!
  const conflict = await syncProjectToBackend(rec3)
  check('hash conflict overwrites neither side', conflict.status === 'conflict' &&
    getRecord(rec.manifest.projectId)?.manifest.files[0].content === '<h1>local</h1>' &&
    serverProject?.files.get('index.html')?.content === '<h1>server</h1>')

  await logoutBackend()
  await registerBackend('b@example.com', 'password-b', 'B')
  let denied = false
  try { await getServerProject(serverId) } catch (e) {
    denied = e instanceof BackendError && e.kind === 'not-found'
  }
  check('cross-user project read is denied as not-found', denied)
  let deleteDenied = false
  try { await deleteServerFiles(serverId, [{ path: 'index.html' }]) } catch (e) {
    deleteDenied = e instanceof BackendError && e.kind === 'not-found'
  }
  check('cross-user file delete denied as not-found, file kept',
    deleteDenied && serverProject?.files.get('index.html')?.content === '<h1>server</h1>')
  const pulledB = await pullServerProjects()
  check('cross-user pull imports nothing of A', pulledB.status === 'synced' && pulledB.imported === 0)
  const bSync = await syncProjectToBackend(getRecord(rec.manifest.projectId)!)
  const bServerId = projectSyncState(rec.manifest.projectId)?.serverId || ''
  check('another account gets its own server project, A untouched',
    bSync.status === 'synced' && bServerId !== serverId &&
    projects.get(bServerId)?.owner === currentBackendUser()?.id &&
    serverProject?.files.get('index.html')?.content === '<h1>server</h1>')

  mode = 'routes-absent'
  const unavailableRec0 = createRecord('Unavailable', 'app', 'x')
  const unavailableRec = recordFiles(unavailableRec0.manifest.projectId, [
    { path: 'index.html', content: '<h1>local</h1>' },
  ])!
  const unavailable = await syncProjectToBackend(unavailableRec)
  check('undeployed project routes are unavailable, local intact',
    unavailable.status === 'unavailable' &&
    getRecord(unavailableRec.manifest.projectId)?.manifest.files[0].content === '<h1>local</h1>')
  mode = 'online'

  await logoutBackend()
  await loginBackend('a@example.com', 'password-a')
  check('login restores the right account', currentBackendUser()?.email === 'a@example.com')

  console.log(`\n${passed}/${passed + failed} passed`)
  if (failed) process.exit(1)
}

main().catch((error) => {
  console.error('HARNESS ERROR', error)
  process.exit(2)
})
