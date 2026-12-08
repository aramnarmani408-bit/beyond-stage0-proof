import type { ReactNode, KeyboardEvent } from 'react'

interface BtnProps {
  children: ReactNode
  onClick?: () => void
  primary?: boolean
  disabled?: boolean
  className?: string
  title?: string
}

export function Btn({
  children,
  onClick,
  primary = false,
  disabled = false,
  className = '',
  title,
}: BtnProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={[
        'inline-flex min-h-9 items-center justify-center gap-2 rounded-xl',
        'px-3.5 py-2 text-sm font-medium transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
        'disabled:cursor-not-allowed disabled:opacity-45',
        primary
          ? 'bg-accent text-white hover:brightness-110'
          : 'border border-border bg-surface text-ink hover:bg-black/5 dark:border-[#444] dark:bg-[#303030] dark:text-white dark:hover:bg-[#3a3a3a]',
        className,
      ].join(' ')}
    >
      {children}
    </button>
  )
}

interface AreaProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  rows?: number
  dir?: 'auto' | 'ltr' | 'rtl'
  maxLength?: number
  disabled?: boolean
  onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void
}

export function Area({
  value,
  onChange,
  placeholder,
  rows = 3,
  dir = 'auto',
  maxLength = 2000,
  disabled = false,
  onKeyDown,
}: AreaProps) {
  return (
    <div className="w-full">
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        rows={rows}
        dir={dir}
        maxLength={maxLength}
        disabled={disabled}
        className={[
          'block w-full resize-y rounded-xl border border-border',
          'bg-white p-3 text-sm leading-7 text-ink',
          'placeholder:text-muted/70 focus:border-accent',
          'focus:outline-none focus:ring-2 focus:ring-accent/15',
          'disabled:opacity-50',
          'dark:border-[#444] dark:bg-[#252525] dark:text-white',
        ].join(' ')}
      />
    </div>
  )
}

export function PendingNote({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="rounded-xl border border-border bg-surface p-3 text-sm leading-6 text-muted dark:border-[#444] dark:bg-[#303030] dark:text-[#bdbdbd]"
    >
      {children}
    </div>
  )
}

export function Err({ msg }: { msg: string }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm leading-6 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
    >
      {msg}
    </div>
  )
}

export function Note({ children }: { children: ReactNode }) {
  return (
    <div className="text-xs leading-relaxed text-muted dark:text-[#a8a8a8]">
      {children}
    </div>
  )
}

interface CardProps {
  children: ReactNode
  onClick?: () => void
  className?: string
  disabled?: boolean
}

export function Card({
  children,
  onClick,
  className = '',
  disabled = false,
}: CardProps) {
  const interactive = Boolean(onClick)

  return (
    <div
      role={interactive ? 'button' : undefined}
      tabIndex={interactive && !disabled ? 0 : undefined}
      aria-disabled={interactive ? disabled : undefined}
      onClick={interactive && !disabled ? onClick : undefined}
      onKeyDown={
        interactive && !disabled
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                onClick?.()
              }
            }
          : undefined
      }
      className={[
        'min-w-0 rounded-2xl border border-border bg-white p-3.5',
        'dark:border-[#3c3c3c] dark:bg-[#252525]',
        interactive
          ? 'cursor-pointer transition-colors hover:border-accent/50 hover:bg-surface active:scale-[0.995] dark:hover:bg-[#303030]'
          : '',
        disabled ? 'pointer-events-none opacity-50' : '',
        className,
      ].join(' ')}
    >
      {children}
    </div>
  )
}

export function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex max-w-full items-center rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] leading-5 text-muted dark:border-[#454545] dark:bg-[#333] dark:text-[#c4c4c4]">
      {children}
    </span>
  )
}

export function CodeBlock({
  code,
  lang,
}: {
  code: string
  lang?: string
}) {
  return (
    <pre
      data-language={lang}
      className="max-w-full overflow-x-auto rounded-xl bg-surface p-3 text-xs leading-relaxed dark:bg-[#1e1e1e] dark:text-[#e8e8e8]"
    >
      <code dir="ltr">{code}</code>
    </pre>
  )
}

/** Preserved from live main (#16316): the delivered LangPick
 *  (ps/fa/en buttons, no `auto`) would break LanguageView, which
 *  passes `auto` and uses ar/ur. The delivered views never use
 *  LangPick, so the live select stays. */
const LANGS = [
  { id: 'ps', label: 'پښتو' },
  { id: 'en', label: 'انګلیسي' },
  { id: 'fa', label: 'دري' },
  { id: 'ar', label: 'عربي' },
  { id: 'ur', label: 'اردو' },
]

export function LangPick({
  value,
  onChange,
  auto,
}: {
  value: string
  onChange: (v: string) => void
  auto?: boolean
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="rounded-xl border border-line bg-white px-2 py-2 text-sm dark:bg-[#3a3a3a] dark:text-white dark:border-[#555]"
    >
      {auto && <option value="auto">خودکار</option>}
      {LANGS.map((l) => (
        <option key={l.id} value={l.id}>
          {l.label}
        </option>
      ))}
    </select>
  )
}

/** Preserved from live main (#16316): Box and Input are imported
 *  by ~20 builder views. The delivered panel-ui drops them; without
 *  them the app does not compile. Byte-identical to live main. */
export function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-3 dark:bg-[#2f2f2f] dark:border-[#4a4a4a]">
      <div className="mb-2 text-sm font-semibold text-ink dark:text-white">{title}</div>
      <div className="space-y-2">{children}</div>
    </div>
  )
}

export function Input({
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  type?: string
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-accent dark:bg-[#3a3a3a] dark:text-white dark:border-[#555]"
    />
  )
}
