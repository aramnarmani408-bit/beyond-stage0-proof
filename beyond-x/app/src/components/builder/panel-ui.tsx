import type { ReactNode } from 'react'

/** Shared panel primitives (builder views). Tokens only — no new CSS. */

export function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-3 dark:bg-[#2f2f2f] dark:border-[#4a4a4a]">
      <div className="mb-2 text-sm font-semibold text-ink dark:text-white">{title}</div>
      <div className="space-y-2">{children}</div>
    </div>
  )
}

export function Btn({
  onClick,
  disabled,
  primary,
  children,
}: {
  onClick: () => void
  disabled?: boolean
  primary?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={
        primary
          ? 'rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white disabled:opacity-40'
          : 'rounded-full border border-line bg-white px-3 py-2 text-sm text-ink disabled:opacity-40 dark:bg-[#3a3a3a] dark:text-white dark:border-[#555]'
      }
    >
      {children}
    </button>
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

export function Area({
  value,
  onChange,
  placeholder,
  rows = 3,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  rows?: number
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className="w-full resize-y rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-accent dark:bg-[#3a3a3a] dark:text-white dark:border-[#555]"
    />
  )
}

export function PendingNote({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl bg-surface p-3 text-sm text-ink dark:bg-[#3a3a3a] dark:text-white">
      {children}
    </div>
  )
}

export function Err({ msg }: { msg: string }) {
  return <div className="text-sm text-red-600 dark:text-red-400">{msg}</div>
}

export function Note({ children }: { children: ReactNode }) {
  return <div className="text-xs text-muted dark:text-[#a8a8a8]">{children}</div>
}

export function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  return (
    <pre
      dir="ltr"
      className="max-h-80 overflow-auto rounded-xl bg-[#1e1e1e] p-3 text-left text-xs leading-relaxed text-[#d4d4d4]"
    >
      <code>{lang ? `// ${lang}\n` : ''}{code}</code>
    </pre>
  )
}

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
