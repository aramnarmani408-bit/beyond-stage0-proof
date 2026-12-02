import { Browser } from '@capacitor/browser'
import type { AppBuildStatus } from '../../lib/cap-appbuild'
import { Note, PendingNote } from './panel-ui'

/** (a) JD39 P0: a plain <a> does nothing in the Android WebView (it has
 *  no download handler) — open the APK URL in the system browser, which
 *  downloads the APK and offers the install. Fallback is window.open
 *  (web QA). The tap itself is proven on arman's A10, not here. */
async function openApk(url: string): Promise<void> {
  try {
    await Browser.open({ url })
  } catch {
    window.open(url, '_blank')
  }
}

/** APK build status blocks: building / ready / backend-not-wired. */

export type BuildStep = 'describe' | 'preview' | 'building' | 'done' | 'pending'

export default function AppBuildStatusView({
  step,
  build,
  name,
}: {
  step: BuildStep
  build: AppBuildStatus | null
  name: string
}) {
  if (step === 'building')
    return (
      <Note>
        APK جوړېږي… حالت: {build?.status ?? 'queued'} — څو دقیقې وخت نیسي.
        پاڼه مه بنده وه.
      </Note>
    )
  if (step === 'done' && build?.apk_url) {
    const apkUrl = build.apk_url
    return (
      <div className="space-y-2">
        <div className="text-sm font-semibold text-accent">APK چمتو دی ✓</div>
        <button
          type="button"
          onClick={() => void openApk(apkUrl)}
          className="inline-block rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white"
        >
          APK ډاونلوډ کړه
        </button>
        <Note>د اپ نوم: {name || 'زما اپ'} — د انسټالولو لپاره APK فایل خلاص کړه.</Note>
      </div>
    )
  }
  if (step === 'pending')
    return (
      <PendingNote>
        د APK جوړولو شاته سیستم لا نښلول شوی نه دی — اپ دې ژوندی جوړ شو، خو
        د APK تڼۍ به هغه وخت کار وکړي چې مور (parent) یې شاته سیستم ولګوي.
        دا یو رښتینی نیمګړتیا ده، نه ستا د تلیفون ستونزه.
      </PendingNote>
    )
  return null
}
