import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export function ActionBtn({
  label,
  onClick,
  active,
  children,
}: {
  label: string
  onClick: () => void
  active?: boolean
  children: ReactNode
}) {
  return (
    <button
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        'flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink dark:text-dark-muted dark:hover:bg-dark-surface',
        active && 'text-accent',
      )}
    >
      {children}
    </button>
  )
}
