import { Brain, Info, Sparkles } from 'lucide-react'
import type { GatewayStatus, Settings } from '../lib/types'
import { APP_VERSION } from '../lib/gateway'
import { cn } from '../lib/cn'

interface ProfileViewProps {
  settings: Settings
  onSettingsChange: (s: Settings) => void
  status: GatewayStatus
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ id: T; label: string }>
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="flex rounded-full bg-surface p-1 dark:bg-dark-surface">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            'flex-1 rounded-full px-3 py-1.5 text-[13.5px] font-medium',
            value === o.id ? 'bg-accent text-white' : 'text-muted dark:text-dark-muted',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export default function ProfileView({ settings, onSettingsChange, status }: ProfileViewProps) {
  const set = (patch: Partial<Settings>) => onSettingsChange({ ...settings, ...patch })
  const statusPs =
    status.state === 'online'
      ? 'آنلاین'
      : status.state === 'offline'
        ? 'آفلاین'
        : 'نښلول کېږي…'
  return (
    <div className="h-full overflow-y-auto px-4 py-4">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-accent text-white">
          <Sparkles className="h-7 w-7" />
        </div>
        <div>
          <div className="text-[18px] font-semibold text-ink dark:text-dark-ink">BEYOND X</div>
          <div className="text-[13px] text-muted dark:text-dark-muted">
            نسخه {APP_VERSION} · ګیټوې: {statusPs}
          </div>
        </div>
      </div>

      <div className="mb-1.5 text-[13px] font-semibold text-muted dark:text-dark-muted">بڼه</div>
      <Segmented
        value={settings.theme}
        onChange={(theme) => set({ theme })}
        options={[
          { id: 'light', label: 'رڼا' },
          { id: 'dark', label: 'تیاره' },
          { id: 'system', label: 'سیسټم' },
        ]}
      />

      <div className="mb-1.5 mt-5 text-[13px] font-semibold text-muted dark:text-dark-muted">
        ژبه
      </div>
      <Segmented
        value={settings.language}
        onChange={(language) => set({ language })}
        options={[
          { id: 'ps', label: 'پښتو' },
          { id: 'en', label: 'English' },
        ]}
      />

      <div className="mb-1.5 mt-5 text-[13px] font-semibold text-muted dark:text-dark-muted">
        حافظه
      </div>
      <button
        role="switch"
        aria-checked={settings.memory}
        onClick={() => set({ memory: !settings.memory })}
        className="flex w-full items-center justify-between rounded-xl border border-line px-4 py-3 dark:border-dark-surface"
      >
        <span className="flex items-center gap-2 text-[15px] text-ink dark:text-dark-ink">
          <Brain className="h-5 w-5 text-muted dark:text-dark-muted" />
          پخوانۍ خبرې په یاد ساتل
        </span>
        <span
          className={cn(
            'relative h-6 w-11 shrink-0 rounded-full transition-colors',
            settings.memory ? 'bg-accent' : 'bg-line dark:bg-dark-surface',
          )}
        >
          <span
            className={cn(
              'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all',
              settings.memory ? 'right-0.5' : 'right-[22px]',
            )}
          />
        </span>
      </button>

      <div className="mb-1.5 mt-5 text-[13px] font-semibold text-muted dark:text-dark-muted">
        د اپ په اړه
      </div>
      <div className="rounded-xl border border-line p-4 text-[14.5px] leading-7 text-muted dark:border-dark-surface dark:text-dark-muted">
        <div className="flex items-center gap-2 font-medium text-ink dark:text-dark-ink">
          <Info className="h-4 w-4" /> BEYOND X
        </div>
        ستا پښتو ژبې مصنوعي ملګری — پوښتنې، سندونه، درسونه، انځورونه او ژباړه.
        <div className="mt-2 font-semibold text-accent">«موږ به نړۍ بدلوو»</div>
      </div>
    </div>
  )
}
