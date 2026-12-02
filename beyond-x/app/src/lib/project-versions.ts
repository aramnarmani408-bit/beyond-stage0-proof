/** P1 versioning: save generated files as a NEW version, never mutate
 *  the known-good one. First fill completes v1; a later generate is a
 *  correction (v+1). v1 is recoverable exactly. */

import { createRecord, getActiveProject, getRecord, saveRecord, snap, type ProjectFile, type ProjectManifest, type ProjectRecord } from './project-record'
import { fileExt } from './code-langs'

const MAX_VERSIONS = 10
const MAX_ACTIVITY = 50

/** File rules mirror the gateway's /app-builds limits (1-20 files,
 *  100 KB each, 500 KB total, safe paths). */
export function validateFiles(files: ProjectFile[]): string | null {
  if (!files.length || files.length > 20) return 'files required (1-20)'
  let total = 0
  for (const f of files) {
    if (!f.path || f.path.length > 200 || f.path.indexOf('..') !== -1
      || f.path.startsWith('/') || !/^[A-Za-z0-9_./-]+$/.test(f.path))
      return 'bad file path: ' + f.path
    if (typeof f.content !== 'string' || f.content.length > 100000)
      return 'file too large: ' + f.path
    total += f.content.length
    if (total > 500000) return 'files too large (500 KB total max)'
  }
  return null
}

export function recordFiles(projectId: string, files: ProjectFile[]): ProjectRecord | null {
  const r = getRecord(projectId)
  if (!r || validateFiles(files)) return null
  const cur = r.manifest
  if (!cur.files.length) {
    const next = { ...cur, files }
    r.manifest = next
    r.versions[r.versions.length - 1] = snap(next)
  } else {
    const next = { ...cur, version: cur.version + 1, files }
    r.versions = [...r.versions, snap(next)].slice(-MAX_VERSIONS)
    r.manifest = next
  }
  r.workState = 'building'
  r.activity = [...r.activity, { at: Date.now(), text: 'نسخه ' + r.manifest.version + ' خوندي شوه' }].slice(-MAX_ACTIVITY)
  saveRecord(r)
  return r
}

/** Recover one version EXACTLY as it was saved (v1 never changes). */
export function getVersion(projectId: string, version: number): ProjectManifest | null {
  const r = getRecord(projectId)
  if (!r) return null
  return r.versions.find((v) => v.version === version) ?? null
}

/** One call for the code view: find (or create) the active code
 *  project and save the generated file as its next version. A project
 *  of another type is never reused — code gets its own record. */
export function recordCodeFile(lang: string, code: string, prompt: string): void {
  const active = getActiveProject()
  const rec = active?.manifest.type === 'code'
    ? active
    : createRecord((prompt || lang + ' کوډ').slice(0, 60), 'code', prompt, lang)
  recordFiles(rec.manifest.projectId, [{ path: 'main.' + fileExt(lang), content: code }])
}
