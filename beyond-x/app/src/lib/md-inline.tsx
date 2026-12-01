import { useState, type ReactNode } from 'react'
import { Check, Copy } from 'lucide-react'

/** Inline markdown: **bold**, *italic*, `code`, ~~strike~~, [text](url).
 *  No dangerouslySetInnerHTML — React escapes text by construction. */

export function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* ignore */ }
  }
  return (
    <div dir="ltr" className="my-2 overflow-hidden rounded-lg border border-line bg-surface dark:border-dark-surface dark:bg-dark-surface">
      <div className="flex items-center justify-between border-b border-line px-3 py-1.5 dark:border-dark-surface">
        <span className="text-[11.5px] font-medium text-muted dark:text-dark-muted">{lang || 'code'}</span>
        <button onClick={copy} aria-label="کاپي" className="flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] text-muted hover:bg-white dark:text-dark-muted dark:hover:bg-dark-bg">
          {copied ? <Check className="h-3.5 w-3.5 text-accent" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'کاپي شو' : 'کاپي'}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 text-left text-[13.5px] leading-6 text-ink dark:text-dark-ink">
        <code>{code}</code>
      </pre>
    </div>
  )
}

const INLINE_RE =
  /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`|~~[^~\n]+~~|\[[^\]\n]+\]\([^)\s]+\))/g

export function inline(text: string): ReactNode[] {
  return text.split(INLINE_RE).map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4)
      return <strong key={i}>{inline(p.slice(2, -2))}</strong>
    if (p.startsWith('*') && p.endsWith('*') && p.length > 2)
      return <em key={i}>{inline(p.slice(1, -1))}</em>
    if (p.startsWith('`') && p.endsWith('`') && p.length > 2)
      return (
        <code key={i} dir="ltr" className="rounded bg-surface px-1 py-0.5 text-[13.5px] dark:bg-dark-surface">
          {p.slice(1, -1)}
        </code>
      )
    if (p.startsWith('~~') && p.endsWith('~~') && p.length > 4)
      return <del key={i}>{inline(p.slice(2, -2))}</del>
    const lm = /^\[([^\]\n]+)\]\(([^)\s]+)\)$/.exec(p)
    if (lm && !/^javascript:/i.test(lm[2]))
      return (
        <a key={i} href={lm[2]} target="_blank" rel="noopener noreferrer" className="text-accent underline">
          {lm[1]}
        </a>
      )
    return <span key={i}>{p}</span>
  })
}

export function MdTable({ rows }: { rows: string[][] }) {
  return (
    <div className="my-2 overflow-x-auto">
      <table className="w-full border-collapse text-[14.5px] leading-6">
        <thead>
          <tr>
            {rows[0].map((c, i) => (
              <th key={i} className="border border-line bg-surface px-2.5 py-1.5 text-start font-semibold dark:border-dark-surface dark:bg-dark-surface">
                {inline(c)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(1).map((row, ri) => (
            <tr key={ri}>
              {row.map((c, i) => (
                <td key={i} className="border border-line px-2.5 py-1.5 dark:border-dark-surface">
                  {inline(c)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
