/** P1 (JD39 R2) + JD40 R2: ONE persistent, versioned Project Record,
 *  in the JD40 Project Manifest shape. The record owns durable state.
 *  localStorage, bounded like the chat history (20 projects).
 *  Gateway-side storage is Stage 2, NOT this build. */

export interface ProjectFile { path: string; content: string }
export interface ProjectManifest {
  projectId: string; version: number; name: string
  type: 'app' | 'website' | 'code'
  framework: 'html' | 'react' | 'none'
  language: string; toolchain: string
  files: ProjectFile[]; dependencies: string[]
  scripts: Record<string, string>; targets: string[]
}
export interface ProjectDecision { at: number; text: string }
export interface ProjectRecord {
  manifest: ProjectManifest
  requirements: string[]
  decisions: ProjectDecision[]
  artifacts: { kind: string; title: string; at: number }[]
  workState: 'planning' | 'building' | 'reviewing' | 'done'
  activity: { at: number; text: string }[]
  /** Every saved version, oldest first (snapshots, never mutated). */
  versions: ProjectManifest[]
}

const KEY = 'beyondx-projects-v1'
const ACTIVE_KEY = 'beyondx-active-project'
const MAX_PROJECTS = 20

let mem: ProjectRecord[] | null = null
let memActive = ''
function hasLS(): boolean {
  try { return typeof localStorage !== 'undefined' && !!localStorage } catch { return false }
}
function loadAll(): ProjectRecord[] {
  if (!hasLS()) return mem ?? []
  const raw = (() => { try { return localStorage.getItem(KEY) } catch { return null } })()
  if (!raw) return []
  try {
    const list = JSON.parse(raw) as ProjectRecord[]
    if (Array.isArray(list)) return list
    throw new Error('not a list')
  } catch {
    // W-1: never let a later save overwrite the only (corrupt) copy.
    try { if (!localStorage.getItem(KEY + '-corrupt-backup')) localStorage.setItem(KEY + '-corrupt-backup', raw) } catch { /* ignore */ }
    return []
  }
}
/** W-1/W-2: saving reports failure instead of silently losing a
 *  project (quota) or silently evicting the oldest one (limit). */
export type SaveResult =
  | { ok: true; pruned?: boolean }
  | { ok: false; reason: 'quota' | 'project-limit'; candidate?: string }
function storeAll(list: ProjectRecord[]): SaveResult {
  if (!hasLS()) { mem = list; return { ok: true } }
  try { localStorage.setItem(KEY, JSON.stringify(list)); return { ok: true } } catch {
    const pruned = list.map((r, i) =>
      i < 3 ? r : { ...r, versions: r.versions.slice(-2), activity: r.activity.slice(-10) })
    try { localStorage.setItem(KEY, JSON.stringify(pruned)); return { ok: true, pruned: true } }
    catch { return { ok: false, reason: 'quota' } }
  }
}
export function saveRecord(r: ProjectRecord): SaveResult {
  const list = loadAll()
  const i = list.findIndex((x) => x.manifest.projectId === r.manifest.projectId)
  if (i >= 0) { list.splice(i, 1); list.unshift(r) } // true LRU order
  else if (list.length >= MAX_PROJECTS)
    return { ok: false, reason: 'project-limit', candidate: list[list.length - 1]?.manifest.name }
  else list.unshift(r)
  return storeAll(list)
}
export function snap(m: ProjectManifest): ProjectManifest {
  return { ...m, files: m.files.map((f) => ({ ...f })) }
}

/** R-3 rule 5: content hash of a manifest (version + every file path
 *  and content). A write based on a stale hash is refused, so one
 *  generate cannot silently wipe another's fresh change. FNV-1a —
 *  a change detector, not a security hash. */
export function manifestHash(m: ProjectManifest): string {
  let h = 0x811c9dc5
  const mix = (t: string) => {
    for (let i = 0; i < t.length; i++) {
      h ^= t.charCodeAt(i)
      h = Math.imul(h, 0x01000193)
    }
  }
  mix(String(m.version))
  for (const f of m.files) { mix('\0' + f.path + '\0'); mix(f.content) }
  return (h >>> 0).toString(16)
}

export function listRecords(): ProjectRecord[] { return loadAll() }
export function getRecord(id: string): ProjectRecord | null {
  return loadAll().find((r) => r.manifest.projectId === id) ?? null
}
export function getActiveProjectId(): string {
  if (!hasLS()) return memActive
  try { return localStorage.getItem(ACTIVE_KEY) || '' } catch { return '' }
}
export function setActiveProjectId(id: string): void {
  if (!hasLS()) { memActive = id; return }
  try { localStorage.setItem(ACTIVE_KEY, id) } catch { /* ignore */ }
}
export function getActiveProject(): ProjectRecord | null {
  const id = getActiveProjectId()
  return id ? getRecord(id) : null
}

export function createRecord(
  name: string,
  type: ProjectManifest['type'],
  prompt: string,
  language?: string,
): ProjectRecord {
  const id = 'pj' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
  const m: ProjectManifest = {
    projectId: id, version: 1, name: (name || 'پروژه').slice(0, 60),
    type, framework: type === 'code' ? 'none' : 'html',
    language: language ?? (type === 'code' ? 'python' : 'html'),
    toolchain: type === 'app' ? 'capacitor' : type === 'website' ? 'static' : 'none',
    files: [], dependencies: [], scripts: {},
    targets: type === 'app' ? ['android', 'web'] : type === 'website' ? ['web'] : [],
  }
  const r: ProjectRecord = {
    manifest: m,
    requirements: prompt ? [prompt.slice(0, 500)] : [],
    decisions: [], artifacts: [], workState: 'planning',
    activity: [{ at: Date.now(), text: 'پروژه جوړه شوه' }],
    versions: [snap(m)],
  }
  const res = saveRecord(r)
  if (!res.ok)
    throw new Error(res.reason === 'project-limit'
      ? 'د پروژو حد (۲۰) پوره دی — لومړی یوه زړه پروژه ړنګه کړه' + (res.candidate ? ' (تر ټولو زړه: ' + res.candidate + ')' : '')
      : 'د وسیلې حافظه ډکه ده — پروژه خوندي نه شوه')
  setActiveProjectId(id)
  return r
}
