import { useState } from 'react'
import { Brain, Info, Sparkles } from 'lucide-react'
import type { GatewayStatus, Settings } from '../lib/types'
import { APP_VERSION } from '../lib/gateway'
import { cn } from '../lib/cn'
import {
  currentBackendUser,
  loginBackend,
  logoutBackend,
  registerBackend,
  type BackendUser,
} from '../lib/backend'
import { syncAllLocalProjects } from '../lib/project-sync'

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

function AccountSection() {
  const [user, setUser] = useState<BackendUser | null>(() => currentBackendUser())
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const runSync = async () => {
    const result = await syncAllLocalProjects()
    setMessage(result.message)
  }

  const submit = async () => {
    if (busy || !email.trim() || !password) return
    setBusy(true)
    setMessage('')
    try {
      const signedIn = mode === 'login'
        ? await loginBackend(email, password)
        : await registerBackend(email, password, name)
      setUser(signedIn)
      setPassword('')
      await runSync()
    } catch {
      setMessage('ننوتل ونه شول — برېښنالیک او پټ نوم وګوره، یا انټرنیټ وګوره.')
    } finally {
      setBusy(false)
    }
  }

  const syncNow = async () => {
    if (busy) return
    setBusy(true)
    try { await runSync() } finally { setBusy(false) }
  }

  const signOut = async () => {
    if (busy) return
    setBusy(true)
    try {
      await logoutBackend()
      setUser(null)
      setMessage('ووتلې — پروژې په دې وسیله کې خوندي پاتې دي.')
    } finally {
      setBusy(false)
    }
  }

  const inputClass = 'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[15px] text-ink outline-none focus:border-accent dark:border-dark-surface dark:bg-dark-bg dark:text-dark-ink'
  return (
    <div className="mb-5 rounded-xl border border-line p-4 dark:border-dark-surface">
      <div className="mb-2 text-[15px] font-semibold text-ink dark:text-dark-ink">حساب او د پروژو sync</div>
      {user ? (
        <>
          <div className="text-[14.5px] leading-7 text-muted dark:text-dark-muted">
            {user.name || user.email}
            <span dir="ltr" className="block text-left text-[13px]">{user.email}</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => void syncNow()} disabled={busy}
              className="rounded-full bg-accent px-4 py-2 text-[14px] font-medium text-white disabled:opacity-45">
              اوس sync کړه
            </button>
            <button onClick={() => void signOut()} disabled={busy}
              className="rounded-full border border-line px-4 py-2 text-[14px] font-medium text-ink disabled:opacity-45 dark:border-dark-surface dark:text-dark-ink">
              ووځه
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="mb-3 text-[14px] leading-6 text-muted dark:text-dark-muted">
            بې له حسابه پروژې یوازې په دې وسیله کې خوندي دي. په ننوتلو سره به له سرور سره sync شي؛ که سرور لا چمتو نه وي، ځايي نسخه نه ورکېږي.
          </div>
          <div className="flex flex-col gap-2">
            {mode === 'register' ? (
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="نوم" className={inputClass} />
            ) : null}
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="برېښنالیک"
              type="email" autoComplete="email" dir="ltr" className={inputClass} />
            <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="پټ نوم"
              type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} dir="ltr" className={inputClass} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => void submit()} disabled={busy || !email.trim() || !password}
              className="rounded-full bg-accent px-4 py-2 text-[14px] font-medium text-white disabled:opacity-45">
              {mode === 'login' ? 'ننوځه' : 'حساب جوړ کړه'}
            </button>
            <button onClick={() => setMode(mode === 'login' ? 'register' : 'login')} disabled={busy}
              className="rounded-full border border-line px-4 py-2 text-[14px] font-medium text-ink disabled:opacity-45 dark:border-dark-surface dark:text-dark-ink">
              {mode === 'login' ? 'نوی حساب' : 'ننوتل'}
            </button>
          </div>
        </>
      )}
      {message ? (
        <div className="mt-3 text-[13.5px] leading-6 text-muted dark:text-dark-muted">{message}</div>
      ) : null}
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

      <AccountSection />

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
