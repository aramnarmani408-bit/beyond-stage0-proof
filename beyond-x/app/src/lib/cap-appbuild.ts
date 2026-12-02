import { capCall } from './cap-core'

/** APK-build client (gateway spec jd38-appbuild-backend-spec.md).
 *  Routes live on /api/v1/x (guest session) — NOT the HMAC-gated
 *  /v1/builds route, which the app can never call. Until the parent
 *  deploys them, these calls 404 → the AppBuilderView shows the
 *  honest "backend not wired yet" state instead of failing silently. */

export interface AppBuildResult {
  build_id: string
  status: string
  apk_url?: string | null
  reason?: string | null
}

/** Stage 1 (JD40 R1): explicit APK authorization. The app sends this
 *  with every build request; the gateway REQUIRES it and re-checks it
 *  before CI dispatch. A retry reuses the same requestId (no duplicate
 *  job). A new project version needs a new requestId. */
export interface ApkAuthorization {
  projectId: string
  projectVersion: number
  target: 'android'
  userConfirmed: boolean
  requestId: string
}

export interface AppBuildFile {
  path: string
  content: string
}

export async function appBuildRequest(
  name: string,
  description: string,
  files: AppBuildFile[],
  authorization?: ApkAuthorization,
): Promise<AppBuildResult> {
  return capCall<AppBuildResult>(
    'POST',
    '/app-builds',
    authorization ? { name, description, files, authorization } : { name, description, files },
  )
}

export interface AppBuildStatus {
  build_id: string
  status: 'queued' | 'building' | 'ready' | 'failed'
  apk_url: string | null
  reason: string | null
}

export async function appBuildStatus(buildId: string): Promise<AppBuildStatus> {
  return capCall<AppBuildStatus>(
    'GET',
    '/app-builds/status?id=' + encodeURIComponent(buildId),
  )
}

/** Poll a build until ready/failed (15 s × 40 ≈ 10 min, like games). */
export async function pollAppBuild(
  buildId: string,
  onTick?: (s: AppBuildStatus) => void,
): Promise<AppBuildStatus> {
  for (let i = 0; i < 40; i++) {
    const s = await appBuildStatus(buildId)
    onTick?.(s)
    if (s.status === 'ready' || s.status === 'failed') return s
    await new Promise((r) => setTimeout(r, 15000))
  }
  throw new Error('timeout')
}
