import type { ReactNode } from 'react'

interface AppShellProps {
  header: ReactNode
  children: ReactNode
  composer?: ReactNode
  toast?: string | null
  /** Workspace Prototype v1: the Workspace goes wide on desktop so
   *  Chat + Preview can sit side by side (768px is a phone column). */
  wide?: boolean
}

/** Centred 768px column, full dynamic viewport height (Android keyboard safe).
 *  Views own their scroll area; the composer sits fixed at the bottom and
 *  never covers the latest message (the list scrolls above it). */
export default function AppShell({ header, children, composer, toast, wide }: AppShellProps) {
  return (
    <div
      className={`mx-auto flex h-dvh w-full flex-col bg-white dark:bg-dark-bg ${
        wide ? 'max-w-[1100px]' : 'max-w-[768px]'
      }`}
    >
      {header}
      <main className="relative min-h-0 flex-1">{children}</main>
      {composer}
      {toast ? (
        <div className="fixed bottom-24 left-1/2 z-[60] -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-4 py-2 text-[13.5px] text-white shadow-lg dark:bg-dark-ink dark:text-dark-bg">
          {toast}
        </div>
      ) : null}
    </div>
  )
}
