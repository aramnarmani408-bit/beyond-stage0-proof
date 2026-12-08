/** P1 versioning: save generated files as a NEW version, never mutate
 *  the known-good one. First fill completes v1; a later generate is a
 *  correction (v+1). v1 is recoverable exactly.
 *
 *  R-3 (Phase 4 P0, audit A-07-03): the manifest WRITE LOGIC.
 *  (1) Every write names its project explicitly (projectId argument) —
 *      no write ever derives its target from the global
 *      `beyondx-active-project` pointer.
 *  (2) recordFiles() updates ONLY the files specified in that
 *      operation (merge-upsert by path); files it was not asked to
 *      touch are preserved, never dropped.
 *  (3) Delete is an explicit operation (deleteFiles) — a file missing
 *      from an operation is never treated as a delete.
 *  (4) A multi-file change is one atomic save: the complete next
 *      record is built and validated first, then written with a
 *      single saveRecord() (one localStorage write of the whole list;
 *      there is no server DB for projects yet).
 *  (5) Revision/content-hash guard: callers may pass the version/hash
 *      they based the operation on; if the stored manifest has moved
 *      on, the write is refused instead of silently wiping the newer
 *      change. The prior manifest is always preserved in versions[]
 *      before it is replaced, and restoreVersion() recovers it. */

import { createRecord, getRecord, manifestHash, saveRecord, snap, type ProjectFile, type ProjectManifest, type ProjectRecord } from './project-record'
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

/** Merge-upsert: replace/add only the specified paths, preserve every
 *  other existing file in its original position. Duplicate paths in
 *  one operation: the last one wins. */
export function mergeFiles(existing: ProjectFile[], updates: ProjectFile[]): ProjectFile[] {
  const byPath = new Map<string, ProjectFile>()
  for (const f of updates) byPath.set(f.path, { path: f.path, content: f.content })
  const merged = existing.map((f) => byPath.get(f.path) ?? { ...f })
  const known = new Set(existing.map((f) => f.path))
  for (const f of byPath.values()) if (!known.has(f.path)) merged.push(f)
  return merged
}

/** versions[] with the prior manifest guaranteed present (rule 5):
 *  normally the last snapshot already IS the current manifest; if the
 *  invariant was ever broken, append the prior manifest first so no
 *  overwrite can lose it. */
function versionsWithPrior(r: ProjectRecord): ProjectManifest[] {
  const cur = r.manifest
  const last = r.versions[r.versions.length - 1]
  if (last && last.version === cur.version && manifestHash(last) === manifestHash(cur))
    return [...r.versions]
  return [...r.versions, snap(cur)]
}

export interface RecordFilesOptions {
  /** Refuse the write if the stored manifest is no longer this version. */
  expectedVersion?: number
  /** Refuse the write if the stored manifest no longer hashes to this. */
  expectedHash?: string
}

/** Update ONLY `files` in the named project's manifest (rules 1, 2, 4,
 *  5). Returns null — writing nothing — when the project does not
 *  exist, the merged result is invalid, or the revision guard fails. */
export function recordFiles(
  projectId: string,
  files: ProjectFile[],
  options?: RecordFilesOptions,
): ProjectRecord | null {
  if (!projectId) return null
  const r = getRecord(projectId)
  if (!r || validateFiles(files)) return null
  const cur = r.manifest
  if (options?.expectedVersion !== undefined && options.expectedVersion !== cur.version)
    return null
  if (options?.expectedHash !== undefined && options.expectedHash !== manifestHash(cur))
    return null
  const merged = mergeFiles(cur.files, files)
  if (validateFiles(merged)) return null
  let next: ProjectManifest
  let versions: ProjectManifest[]
  if (!cur.files.length) {
    // First fill completes v1 (the empty placeholder snapshot is
    // replaced; there is no prior content to preserve).
    next = { ...cur, files: merged }
    versions = [...r.versions.slice(0, -1), snap(next)]
    if (!versions.length) versions = [snap(next)]
  } else {
    next = { ...cur, version: cur.version + 1, files: merged }
    versions = [...versionsWithPrior(r), snap(next)].slice(-MAX_VERSIONS)
  }
  // One atomic save of the complete next record (rule 4).
  const saved: ProjectRecord = {
    ...r,
    manifest: next,
    versions,
    workState: 'building',
    activity: [...r.activity, { at: Date.now(), text: 'نسخه ' + next.version + ' خوندي شوه' }].slice(-MAX_ACTIVITY),
  }
  return saveRecord(saved).ok ? saved : null
}

/** Explicit delete (rule 3): the ONLY way files leave a manifest.
 *  Paths not present are ignored; deleting nothing writes nothing. */
export function deleteFiles(projectId: string, paths: string[]): ProjectRecord | null {
  if (!projectId || !paths.length) return null
  const r = getRecord(projectId)
  if (!r) return null
  const drop = new Set(paths)
  const kept = r.manifest.files.filter((f) => !drop.has(f.path))
  if (kept.length === r.manifest.files.length) return null
  const next: ProjectManifest = { ...r.manifest, version: r.manifest.version + 1, files: kept }
  const saved: ProjectRecord = {
    ...r,
    manifest: next,
    versions: [...versionsWithPrior(r), snap(next)].slice(-MAX_VERSIONS),
    activity: [...r.activity, { at: Date.now(), text: 'نسخه ' + next.version + ' خوندي شوه' }].slice(-MAX_ACTIVITY),
  }
  return saveRecord(saved).ok ? saved : null
}

/** Recover one version EXACTLY as it was saved (v1 never changes). */
export function getVersion(projectId: string, version: number): ProjectManifest | null {
  const r = getRecord(projectId)
  if (!r) return null
  return r.versions.find((v) => v.version === version) ?? null
}

/** Restore a prior version (A-07-04): the restored manifest lands as a
 *  NEW version (history is never rewritten) and the manifest it
 *  replaces stays in versions[], so a restore is itself reversible. */
export function restoreVersion(projectId: string, version: number): ProjectRecord | null {
  if (!projectId) return null
  const r = getRecord(projectId)
  if (!r) return null
  const target = [...r.versions].reverse().find((v) => v.version === version)
  if (!target) return null
  const next: ProjectManifest = {
    ...snap(target),
    projectId: r.manifest.projectId,
    version: r.manifest.version + 1,
  }
  const saved: ProjectRecord = {
    ...r,
    manifest: next,
    versions: [...versionsWithPrior(r), snap(next)].slice(-MAX_VERSIONS),
    activity: [...r.activity, { at: Date.now(), text: 'نسخه ' + version + ' بېرته راوړل شوه (اوس نسخه ' + next.version + ')' }].slice(-MAX_ACTIVITY),
  }
  return saveRecord(saved).ok ? saved : null
}

/** One call for the code view: the generated file gets its OWN fresh
 *  record (R-3 rule 1). The old behaviour reused whatever code project
 *  the global active pointer named — a write target derived from the
 *  pointer, which is exactly the hazard being closed. */
export function recordCodeFile(lang: string, code: string, prompt: string): void {
  const rec = createRecord((prompt || lang + ' کوډ').slice(0, 60), 'code', prompt, lang)
  recordFiles(rec.manifest.projectId, [{ path: 'main.' + fileExt(lang), content: code }])
}
