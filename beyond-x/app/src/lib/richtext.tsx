import type { ReactNode } from 'react'
import { Markdown } from './markdown'
import { renderInline } from './md-inline'

interface RichTextProps {
  text?: string | null
  parts?: string[] | null
  className?: string
}

/**
 * Single rendering entry point for ordinary answer text.
 *
 * - `parts`: already separated answer segments.
 * - `text`: markdown-compatible answer.
 *
 * Neither path injects raw HTML.
 */
export function RichText({
  text,
  parts,
  className = '',
}: RichTextProps) {
  const validParts = Array.isArray(parts)
    ? parts.filter((part): part is string => typeof part === 'string' && !!part.trim()).slice(0, 200)
    : []

  if (validParts.length > 0) {
    return (
      <div className={`space-y-2 text-[15px] leading-7 ${className}`}>
        {validParts.map((part, index) => (
          <p key={index} className="whitespace-pre-wrap break-words">
            {renderInline(part)}
          </p>
        ))}
      </div>
    )
  }

  if (typeof text !== 'string' || !text.trim()) return null

  return (
    <div className={`min-w-0 break-words text-[15px] leading-7 ${className}`}>
      <Markdown text={text} />
    </div>
  )
}

/**
 * Live-main export restored: renderRich(text) was the old entry point.
 * No file in the app calls it today, but the name is part of the live
 * module contract, so it stays as a wrapper over the delivered
 * <RichText> component (which renders strictly more than live did).
 */
export function renderRich(text: string): ReactNode {
  return <RichText text={text} />
}
