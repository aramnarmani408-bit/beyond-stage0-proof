import type { ReactNode } from 'react'

function renderBold(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*)/g).map((p, i) =>
    p.startsWith('**') && p.endsWith('**') && p.length > 4 ? (
      <strong key={i}>{p.slice(2, -2)}</strong>
    ) : (
      <span key={i}>{p}</span>
    ),
  )
}

/** Minimal rich text: ``` fences stay LTR code blocks, **bold** renders bold.
 *  Full markdown lives in the md renderer (full build). */
export function renderRich(text: string): ReactNode {
  return text.split(/(```[\s\S]*?```)/g).map((part, i) => {
    if (part.startsWith('```')) {
      const code = part.replace(/^```[a-zA-Z]*\n?/, '').replace(/```$/, '')
      return (
        <pre
          key={i}
          dir="ltr"
          className="my-2 overflow-x-auto rounded-lg bg-surface p-3 text-left text-[13.5px] leading-6 text-ink dark:bg-dark-surface dark:text-dark-ink"
        >
          <code>{code}</code>
        </pre>
      )
    }
    return <span key={i}>{renderBold(part)}</span>
  })
}
