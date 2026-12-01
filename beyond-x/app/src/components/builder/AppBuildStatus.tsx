import type { AppBuildStatus } from '../../lib/cap-appbuild'
import { Note, PendingNote } from './panel-ui'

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
  if (step === 'done' && build?.apk_url)
    return (
      <div className="space-y-2">
        <div className="text-sm font-semibold text-accent">APK چمتو دی ✓</div>
        <a
          href={build.apk_url}
          className="inline-block rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white"
        >
          APK ډاونلوډ کړه
        </a>
        <Note>د اپ نوم: {name || 'زما اپ'} — د انسټالولو لپاره APK فایل خلاص کړه.</Note>
      </div>
    )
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
