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
  try {
    const raw = localStorage.getItem(KEY)
    const list = raw ? (JSON.parse(raw) as ProjectRecord[]) : []
    return Array.isArray(list) ? list : []
  } catch { return [] }
}
function storeAll(list: ProjectRecord[]): void {
  const kept = list.slice(0, MAX_PROJECTS)
  if (!hasLS()) { mem = kept; return }
  try { localStorage.setItem(KEY, JSON.stringify(kept)) } catch { /* full */ }
}
export function saveRecord(r: ProjectRecord): void {
  const list = loadAll()
  const i = list.findIndex((x) => x.manifest.projectId === r.manifest.projectId)
  if (i >= 0) list[i] = r; else list.unshift(r)
  storeAll(list)
}
export function snap(m: ProjectManifest): ProjectManifest {
  return { ...m, files: m.files.map((f) => ({ ...f })) }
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
  saveRecord(r)
  setActiveProjectId(id)
  return r
}
