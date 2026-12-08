import { useEffect, useState } from 'react'
import { appBuildRequest, pollAppBuild, type AppBuildStatus, type ApkAuthorization } from '../../lib/cap-appbuild'
import { getRecord } from '../../lib/project-record'
import { uid } from '../../lib/store'
import { Btn, Err } from './panel-ui'
import AppBuildStatusView, { type BuildStep } from './AppBuildStatus'

/** Stage 1 (JD40 R1): the APK is a SEPARATE, explicit step — never the
 *  next step of the build flow. One tap opens the confirm card; the
 *  confirm sends the explicit authorization (projectId + projectVersion
 *  + target + userConfirmed + requestId) bound to the reviewed version.
 *  A retry reuses the same requestId (no duplicate job); a FAILED build
 *  needs a fresh requestId on the next confirm. */

export default function ApkSection({ name, desc, html, version, projectId }: { name: string; desc: string; html: string; version: number; projectId: string }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [step, setStep] = useState<BuildStep>('describe')
  const [build, setBuild] = useState<AppBuildStatus | null>(null)
  const [apkConfirm, setApkConfirm] = useState(false)
  const [apkReqId, setApkReqId] = useState('')

  // A new project version needs a fresh requestId (the old one is bound
  // to the old version) — and the confirm card must not show a stale one.
  useEffect(() => {
    setApkReqId('')
    setApkConfirm(false)
  }, [version])

  async function buildApk() {
    const appName = name.trim() || 'زما اپ'
    // R-3: authorize against THIS builder's explicit project, never
    // whatever the global active pointer happens to name.
    const rec = projectId ? getRecord(projectId) : null
    if (!rec) {
      setErr('لومړی اپ جوړ کړه.')
      return
    }
    const reqId = apkReqId || uid()
    setApkReqId(reqId)
    const authorization: ApkAuthorization = {
      projectId: rec.manifest.projectId,
      projectVersion: rec.manifest.version,
      target: 'android',
      userConfirmed: true,
      requestId: reqId,
    }
    setBusy(true)
    setErr('')
    setApkConfirm(false)
    setStep('building')
    try {
      const r = await appBuildRequest(appName, desc, [{ path: 'index.html', content: html }], authorization)
      const s = await pollAppBuild(r.build_id, setBuild)
      setBuild(s)
      setStep(s.status === 'ready' ? 'done' : 'building')
      if (s.status === 'failed') {
        setErr(s.reason || 'جوړول ناکام شول')
        setApkReqId('')
      }
    } catch (e) {
      if (e instanceof Error && /NotFound|404/.test(e.message)) setStep('pending')
      else {
        setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
        setStep('preview')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="mt-2 rounded-xl border border-line bg-surface p-3 dark:border-dark-surface dark:bg-dark-surface">
        <div className="text-[14px] font-semibold text-ink dark:text-dark-ink">APK جوړول — جلا ګام</div>
        <div className="mt-1 text-[13px] leading-6 text-muted dark:text-dark-muted">
          APK یوازې هغه وخت جوړېږي چې ته یې په ښکاره وغواړې. مخکتنه د جوړولو پای دی.
        </div>
        {apkConfirm ? (
          <div className="mt-2">
            <div className="text-[13px] leading-6 text-ink dark:text-dark-ink">
              له دې بیاکتل شوې نسخې څخه APK جوړ شي؟ ({(name.trim() || 'زما اپ') + '، نسخه ' + version})
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              <Btn primary onClick={buildApk} disabled={busy}>
                {busy ? 'جوړېږي…' : 'تایید کړه، APK جوړ کړه'}
              </Btn>
              <Btn onClick={() => setApkConfirm(false)} disabled={busy}>
                لغوه
              </Btn>
            </div>
          </div>
        ) : (
          <div className="mt-2">
            <Btn primary onClick={() => setApkConfirm(true)} disabled={busy}>
              APK جوړ کړه
            </Btn>
          </div>
        )}
      </div>
      {err && <Err msg={err} />}
      <AppBuildStatusView step={step} build={build} name={name} />
    </div>
  )
}
