import type { ReactNode } from 'react'
import { OrnateView } from './OrnateView'

interface OrnatePageProps {
  title: string
  subtitle?: string
  onClose?: () => void
  children: ReactNode
}

export function OrnatePage({
  title,
  subtitle,
  onClose,
  children,
}: OrnatePageProps) {
  return (
    <OrnateView title={title}>
      <div className="relative min-w-0">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="بندول"
            className="absolute -top-1 left-0 rounded-full border px-3 py-1 text-xs transition-colors hover:bg-[#efe3b0]"
            style={{
              borderColor: '#c8a24a',
              color: '#8a6d2b',
            }}
          >
            ✕
          </button>
        )}
        {subtitle && (
          <p
            className="mb-3 break-words text-center text-xs leading-relaxed text-neutral-600"
          >
            {subtitle}
          </p>
        )}
        {children}
      </div>
    </OrnateView>
  )
}
