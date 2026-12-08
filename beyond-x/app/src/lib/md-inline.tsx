import { useState } from 'react'
import type { ReactNode } from 'react'

type InlineToken =
  | { kind: 'bold'; text: string; start: number; length: number }
  | { kind: 'italic'; text: string; start: number; length: number }
  | { kind: 'strike'; text: string; start: number; length: number }
  | { kind: 'code'; text: string; start: number; length: number }
  | { kind: 'link'; text: string; url: string; start: number; length: number }
  | { kind: 'math'; text: string; start: number; length: number }
  | { kind: 'url'; text: string; start: number; length: number }

const MAX_INLINE_LENGTH = 12000

function firstToken(source: string): InlineToken | null {
  const candidates: InlineToken[] = []

  const add = (
    _kind: InlineToken['kind'],
    regex: RegExp,
    make: (match: RegExpExecArray) => InlineToken,
  ) => {
    const match = regex.exec(source)
    if (match) candidates.push(make(match))
  }

  add('bold', /\*\*([^*\n]+)\*\*/, (match) => ({
    kind: 'bold',
    text: match[1],
    start: match.index,
    length: match[0].length,
  }))

  add('italic', /\*([^*\n]+)\*/, (match) => ({
    kind: 'italic',
    text: match[1],
    start: match.index,
    length: match[0].length,
  }))

  // Live-main restoration: ~~strike~~ was supported by live inline().
  add('strike', /~~([^~\n]+)~~/, (match) => ({
    kind: 'strike',
    text: match[1],
    start: match.index,
    length: match[0].length,
  }))

  add('code', /`([^`\n]+)`/, (match) => ({
    kind: 'code',
    text: match[1],
    start: match.index,
    length: match[0].length,
  }))

  add('link', /\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/i, (match) => ({
    kind: 'link',
    text: match[1],
    url: match[2],
    start: match.index,
    length: match[0].length,
  }))

  add('math', /\$([^$\n]+)\$/, (match) => ({
    kind: 'math',
    text: match[1],
    start: match.index,
    length: match[0].length,
  }))

  add('url', /https?:\/\/[^\s<>"']+/i, (match) => {
    // Do not include common sentence punctuation in the destination.
    const clean = match[0].replace(/[.,!?;:،؛)]+$/, '')
    return {
      kind: 'url',
      text: clean,
      start: match.index,
      length: clean.length,
    }
  })

  if (!candidates.length) return null

  candidates.sort((a, b) => {
    if (a.start !== b.start) return a.start - b.start
    return b.length - a.length
  })

  return candidates[0]
}

function safeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    return url.href
  } catch {
    return null
  }
}

/**
 * Inline formatting is rendered as React elements.
 * Raw HTML is never parsed or injected.
 */
export function renderInline(source: string): ReactNode[] {
  if (!source) return []

  const text = source.slice(0, MAX_INLINE_LENGTH)
  const output: ReactNode[] = []

  let rest = text
  let key = 0

  const pushText = (value: string) => {
    if (value) output.push(<span key={key++}>{value}</span>)
  }

  while (rest.length > 0) {
    const token = firstToken(rest)

    if (!token) {
      pushText(rest)
      break
    }

    if (token.start > 0) {
      pushText(rest.slice(0, token.start))
    }

    const tokenKey = key++

    switch (token.kind) {
      case 'bold':
        // Live-main behaviour: nested inline formatting inside bold /
        // italic / strike recurses (live inline() did this); the
        // delivered version rendered the inner text literally.
        output.push(<strong key={tokenKey}>{renderInline(token.text)}</strong>)
        break

      case 'italic':
        output.push(<em key={tokenKey}>{renderInline(token.text)}</em>)
        break

      case 'strike':
        output.push(<del key={tokenKey}>{renderInline(token.text)}</del>)
        break

      case 'code':
        output.push(
          <code
            key={tokenKey}
            dir="ltr"
            className="rounded bg-black/5 px-1 py-0.5 font-mono text-[0.9em] dark:bg-white/10"
          >
            {token.text}
          </code>,
        )
        break

      case 'math':
        output.push(
          <span
            key={tokenKey}
            dir="ltr"
            className="rounded bg-black/5 px-1 py-0.5 font-mono text-[0.9em] dark:bg-white/10"
          >
            {token.text}
          </span>,
        )
        break

      case 'link':
      case 'url': {
        const destination = safeHttpUrl(
          token.kind === 'link' ? token.url : token.text,
        )

        if (!destination) {
          pushText(token.kind === 'link' ? `[${token.text}]` : token.text)
          break
        }

        output.push(
          <a
            key={tokenKey}
            href={destination}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="break-all text-blue-600 underline dark:text-blue-400"
          >
            {token.text}
          </a>,
        )
        break
      }
    }

    rest = rest.slice(token.start + token.length)
  }

  return output
}

/** Reusable code block with a user-triggered copy action. */
export function CodeBlock({
  code,
  lang,
}: {
  code: string
  lang?: string
}) {
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState(false)

  const copy = async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      setCopyError(true)
      return
    }

    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setCopyError(false)
    } catch {
      setCopyError(true)
    }
  }

  return (
    <div className="relative my-2 overflow-hidden rounded-lg border border-line bg-black/[0.04] dark:border-dark-surface dark:bg-white/5">
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-1.5 text-[12px] text-muted dark:border-dark-surface dark:text-dark-muted">
        <span dir="ltr" className="truncate">{lang || 'code'}</span>

        <button
          type="button"
          onClick={copy}
          className="shrink-0 rounded px-2 py-1 hover:bg-black/5 dark:hover:bg-white/10"
        >
          {copied ? 'کاپي شو' : 'کاپي'}
        </button>
      </div>

      <pre dir="ltr" className="overflow-x-auto p-3 text-[13px] leading-6">
        <code>{code}</code>
      </pre>

      {copyError && (
        <p role="status" className="px-3 pb-2 text-[12px] text-red-500">
          کاپي کول ممکن نه شول؛ کوډ په لاس انتخاب کړه.
        </p>
      )}
    </div>
  )
}

/**
 * Live-main exports restored. `inline` is the name live markdown.tsx
 * imported; `MdTable` is the GFM table renderer it used. Both are
 * thin wrappers over the delivered renderInline implementation.
 */
export const inline = renderInline

export function MdTable({ rows }: { rows: string[][] }) {
  if (!Array.isArray(rows) || !rows.length) return null
  return (
    <div className="my-2 overflow-x-auto">
      <table className="w-full border-collapse text-[14.5px] leading-6">
        <thead>
          <tr>
            {rows[0].map((c, i) => (
              <th key={i} className="border border-line bg-surface px-2.5 py-1.5 text-start font-semibold dark:border-dark-surface dark:bg-dark-surface">
                {renderInline(c)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(1).map((row, ri) => (
            <tr key={ri}>
              {row.map((c, i) => (
                <td key={i} className="border border-line px-2.5 py-1.5 dark:border-dark-surface">
                  {renderInline(c)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
