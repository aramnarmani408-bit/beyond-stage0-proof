import { useEffect, type ReactNode } from 'react'

interface BottomSheetProps {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
}

/** Bottom sheet. Backdrop is a plain dim layer — no blur (R2: blur only on the
 *  sheet overlay and only if the A10 shows no jank; plain dim until measured). */
export function BottomSheet({ open, onClose, title, children }: BottomSheetProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true">
      <button
        aria-label="تړل"
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
      />
      <div className="safe-bottom relative w-full max-w-[768px] rounded-t-3xl bg-white shadow-xl dark:bg-dark-surface">
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line dark:bg-dark-muted/40" />
        {title ? (
          <div className="px-5 pb-1 pt-3 text-[15px] font-semibold text-ink dark:text-dark-ink">
            {title}
          </div>
        ) : null}
        <div className="max-h-[68dvh] overflow-y-auto px-2 pb-4 pt-1">{children}</div>
      </div>
    </div>
  )
}

interface SheetRowProps {
  icon?: ReactNode
  label: string
  hint?: string
  onClick: () => void
}

export function SheetRow({ icon, label, hint, onClick }: SheetRowProps) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-start text-[15px] text-ink hover:bg-surface dark:text-dark-ink dark:hover:bg-dark-bg"
    >
      {icon ? <span className="shrink-0 text-muted dark:text-dark-muted">{icon}</span> : null}
      <span className="flex-1">{label}</span>
      {hint ? <span className="text-[13px] text-muted dark:text-dark-muted">{hint}</span> : null}
    </button>
  )
}
