import { Brain, Image, Search } from 'lucide-react'
import type { Mode } from '../lib/types'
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
