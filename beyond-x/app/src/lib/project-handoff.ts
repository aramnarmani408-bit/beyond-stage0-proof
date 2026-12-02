/** P1 (JD39 R2): the X↔Muse Handoff Package — version numbers, change
 *  records, conflict detection. Never silently overwrite. P3 (the
 *  multi-day X↔Muse collaboration) uses this; P1 builds it now so the
 *  record is handoff-ready from the start. */

import { getRecord, saveRecord, snap, type ProjectDecision, type ProjectRecord } from './project-record'

export interface HandoffPackage {
  projectId: string; version: number; exportedAt: number
  manifest: ProjectRecord['manifest']; requirements: string[]
  decisions: ProjectDecision[]; changes: { at: number; text: string }[]
}

const MAX_VERSIONS = 10
const MAX_ACTIVITY = 50

export function addDecision(projectId: string, text: string): void {
  const r = getRecord(projectId)
  if (!r) return
  r.decisions = [...r.decisions, { at: Date.now(), text: text.slice(0, 500) }].slice(-MAX_ACTIVITY)
  r.activity = [...r.activity, { at: Date.now(), text: 'پرېکړه: ' + text.slice(0, 200) }].slice(-MAX_ACTIVITY)
  saveRecord(r)
}

export function setWorkState(projectId: string, s: ProjectRecord['workState']): void {
  const r = getRecord(projectId)
  if (!r) return
  r.workState = s
  saveRecord(r)
}

export function exportHandoff(id: string): HandoffPackage | null {
  const r = getRecord(id)
  if (!r) return null
  return {
    projectId: r.manifest.projectId, version: r.manifest.version,
    exportedAt: Date.now(), manifest: snap(r.manifest),
    requirements: r.requirements, decisions: r.decisions, changes: r.activity,
  }
}

/** Apply a handoff package. A stale package (local version is newer)
 *  or the same version with different files is a CONFLICT — reported,
 *  never silently overwritten. A newer package wins. */
export function importHandoff(pkg: HandoffPackage): { ok: boolean; reason?: string } {
  const cur = getRecord(pkg.projectId)
  if (!cur) {
    saveRecord({
      manifest: snap(pkg.manifest), requirements: pkg.requirements,
      decisions: pkg.decisions, artifacts: [], workState: 'building',
      activity: pkg.changes, versions: [snap(pkg.manifest)],
    })
    return { ok: true }
  }
  if (cur.manifest.version > pkg.version)
    return { ok: false, reason: 'نورې نوې نسخه شته — پخوانۍ مه لیکئ' }
  if (cur.manifest.version === pkg.version
    && JSON.stringify(cur.manifest.files) !== JSON.stringify(pkg.manifest.files))
    return { ok: false, reason: 'ورته نسخه، بېل فایلونه — شخړه' }
  const r: ProjectRecord = {
    ...cur, manifest: snap(pkg.manifest), requirements: pkg.requirements,
    decisions: pkg.decisions,
    versions: [...cur.versions, snap(pkg.manifest)].slice(-MAX_VERSIONS),
    activity: [...cur.activity, { at: Date.now(), text: 'Handoff v' + pkg.version + ' راوړل شو' }].slice(-MAX_ACTIVITY),
  }
  saveRecord(r)
  return { ok: true }
}
