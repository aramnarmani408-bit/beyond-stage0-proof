import { Brain, Hammer, Image, MessageSquare, Search, ClipboardList } from 'lucide-react'
import type { Mode, WorkspaceMode } from '../lib/types'
import { cn } from '../lib/cn'

const MODES: Array<{ id: Exclude<Mode, null>; label: string; icon: typeof Brain }> = [
  { id: 'deep', label: 'ژور فکر', icon: Brain },
  { id: 'research', label: 'پلټنه', icon: Search },
  { id: 'image', label: 'انځور جوړول', icon: Image },
]

interface ModeSelectorProps {
  mode: Mode
  onChange: (m: Mode) => void
}

/** R3: three COMPACT mode controls above the composer — small labels + icons,
 *  clear selected state, no gradients, no oversized backgrounds. */
export default function ModeSelector({ mode, onChange }: ModeSelectorProps) {
  return (
    <div className="flex items-center gap-1.5 px-1 pb-2" role="group" aria-label="حالتونه">
      {MODES.map(({ id, label, icon: Icon }) => {
        const active = mode === id
        return (
          <button
            key={id}
            aria-pressed={active}
            onClick={() => onChange(active ? null : id)}
            className={cn(
              'flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors',
              active
                ? 'border-accent bg-accent/10 text-accent-deep dark:text-accent'
                : 'border-line bg-surface text-muted hover:text-ink dark:border-dark-surface dark:bg-dark-surface dark:text-dark-muted dark:hover:text-dark-ink',
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        )
      })}
    </div>
  )
}

const WS_MODES: Array<{ id: WorkspaceMode; label: string; icon: typeof Hammer }> = [
  { id: 'build', label: 'جوړول', icon: Hammer },
  { id: 'chat', label: 'خبرې', icon: MessageSquare },
  { id: 'plan', label: 'پلان', icon: ClipboardList },
]

/** Workspace Prototype v1: Build / Chat / Plan selector for the
 *  Workspace. Separate behaviour per mode — in Plan mode NEVER a
 *  hidden Build (Plan shows plan + stack and STOPS; Build starts
 *  only on an explicit Build action). The deep/research/image chips
 *  above stay for plain chat and are NOT removed. */
export function WorkspaceModeSelector({
  mode,
  onChange,
  disabled,
}: {
  mode: WorkspaceMode
  onChange: (m: WorkspaceMode) => void
  disabled?: boolean
}) {
  return (
    <div className="flex items-center gap-1.5 px-1 pb-2" role="group" aria-label="د ورکشاپ حالتونه">
      {WS_MODES.map(({ id, label, icon: Icon }) => {
        const active = mode === id
        return (
          <button
            key={id}
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onChange(id)}
            className={cn(
              'flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors disabled:opacity-45',
              active
                ? 'border-accent bg-accent/10 text-accent-deep dark:text-accent'
                : 'border-line bg-surface text-muted hover:text-ink dark:border-dark-surface dark:bg-dark-surface dark:text-dark-muted dark:hover:text-dark-ink',
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        )
      })}
    </div>
  )
}
