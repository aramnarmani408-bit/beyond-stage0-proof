// app/src/lib/project-apk.ts
// Batch 1 (JD40): APK building as a SEPARATE stage from project
// generation.
//
// The Project Builder produces files; this file sends those files to
// the existing CI system (/app-builds + /app-builds/status, guest
// session) — it builds no new CI and never touches the HMAC-gated
// /v1/builds route. An APK build NEVER starts without the user's
// explicit confirmation.
//
// §6: requestId is STABLE for one version of one project — a retry
// reuses the same ID (no duplicate CI job); a new version gets a
// new ID. The ID survives reloads via localStorage.

import {
  appBuildRequest,
  pollAppBuild,
  type ApkAuthorization,
} from './cap-appbuild'

import { getRecord } from './project-record'
import { uid } from './store'

const requestIds = new Map<string, string>()

function getBuildRequestId(projectId: string, version: number): string {
  const key = `${projectId}:${version}`

  let id = requestIds.get(key)

  if (!id) {
    const storageKey = `beyondx.apk-request.${key}`

    try {
      id = localStorage.getItem(storageKey) || ''
      if (!id) {
        id = uid()
        localStorage.setItem(storageKey, id)
      }
    } catch {
      id = uid()
    }

    requestIds.set(key, id)
  }

  return id
}

export async function buildProjectApk(
  projectId: string,
  userConfirmed: boolean,
) {
  if (!userConfirmed) {
    throw new Error('APK جوړولو ته د کاروونکي تایید اړین دی')
  }

  const record = getRecord(projectId)

  if (!record) {
    throw new Error('Project not found')
  }

  if (record.manifest.type !== 'app') {
    throw new Error('Only app projects can create APK builds')
  }

  if (!record.manifest.files.length) {
    throw new Error('Project has no files')
  }

  const authorization: ApkAuthorization = {
    projectId: record.manifest.projectId,
    projectVersion: record.manifest.version,
    target: 'android',
    userConfirmed: true,
    requestId: getBuildRequestId(
      record.manifest.projectId,
      record.manifest.version,
    ),
  }

  const build = await appBuildRequest(
    record.manifest.name,
    record.requirements.join('\n'),
    record.manifest.files,
    authorization,
  )

  if (!build.build_id) {
    throw new Error('Gateway did not return a build ID')
  }

  return pollAppBuild(build.build_id)
}
