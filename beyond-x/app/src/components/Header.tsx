import { History, Plus, Sparkles } from 'lucide-react'
import type { GatewayStatus } from '../lib/types'

interface HeaderProps {
  status: GatewayStatus
  sending: boolean
  sendingText: string | null
  onNewChat: () => void
  onOpenHistory: () => void
  onOpenProfile: () => void
}

const STATUS_PS: Record<GatewayStatus['state'], string> = {
  online: 'آنلاین',
  degraded: 'وضعیت کمزوری',
  offline: 'آفلاین',
  connecting: 'نښلول کېږي…',
}

export default function Header({
  status,
  sending,
  sendingText,
  onNewChat,
  onOpenHistory,
  onOpenProfile,
}: HeaderProps) {
  const line = sending ? sendingText ?? 'ځواب لیکل کېږي…' : STATUS_PS[status.state]
  const dot =
    status.state === 'online'
      ? 'bg-accent'
      : status.state === 'connecting'
        ? 'bg-amber-500'
        : 'bg-red-500'
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-white px-3 dark:border-dark-surface dark:bg-dark-bg">
      <button
        onClick={onOpenProfile}
        aria-label="پروفایل"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-white"
      >
        <Sparkles className="h-5 w-5" />
      </button>
      <button onClick={onOpenProfile} className="min-w-0 flex-1 text-start">
        <div className="truncate text-[16px] font-semibold leading-5 text-ink dark:text-dark-ink">
          BEYOND X
        </div>
        <div className="flex items-center gap-1.5 truncate text-[12.5px] leading-4 text-muted dark:text-dark-muted">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${sending ? 'animate-pulse bg-accent' : dot}`} />
          <span className="truncate">{line}</span>
        </div>
      </button>
      <button
        onClick={onOpenHistory}
        aria-label="تاریخچه"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink dark:text-dark-muted dark:hover:bg-dark-surface"
      >
        <History className="h-5 w-5" />
      </button>
      <button
        onClick={onNewChat}
        aria-label="نوې خبرې"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-white hover:bg-accent-deep"
      >
        <Plus className="h-5 w-5" />
      </button>
    </header>
  )
}
