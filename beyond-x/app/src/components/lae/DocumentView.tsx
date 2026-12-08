import { FileText } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import type { DocumentSpec, DocBlock } from '../../lib/lae-types'
import { CodeBlock, renderInline } from '../../lib/md-inline'

function safeColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const color = value.trim()
  if (
    /^#[0-9a-fA-F]{3,8}$/.test(color) ||
    /^(rgb|rgba|hsl|hsla)\([\d\s.,%/+-]+\)$/.test(color)
  ) return color
  return undefined
}

function blockClass(block: DocBlock): string {
  const marks = block.marks
  return [
    marks?.b ? 'font-bold' : '',
    marks?.i ? 'italic' : '',
    marks?.u ? 'underline' : '',
    marks?.hl ? 'rounded bg-yellow-200 px-0.5 dark:bg-yellow-900/60' : '',
  ].filter(Boolean).join(' ')
}

function BlockContent({ block }: { block: DocBlock }) {
  const text = typeof block.text === 'string' ? block.text : ''
  const cls = blockClass(block)
  const style: CSSProperties = {}
  const color = safeColor(block.marks?.c)
  if (color) style.color = color

  switch (block.k) {
    case 'h1':
      return <h3 className={`text-[18px] font-bold leading-8 ${cls}`} style={style}>{renderInline(text)}</h3>
    case 'h2':
      return <h4 className={`text-[16px] font-bold leading-7 ${cls}`} style={style}>{renderInline(text)}</h4>
    case 'h3':
      return <h5 className={`text-[15px] font-semibold leading-7 ${cls}`} style={style}>{renderInline(text)}</h5>
    case 'ul':
      return (
        <ul className={`list-disc space-y-1 ps-5 ${cls}`} style={style}>
          {text.split('\n').filter(Boolean).slice(0, 80).map((line, index) => (
            <li key={index}>{renderInline(line)}</li>
          ))}
        </ul>
      )
    case 'ol':
      return (
        <ol className={`list-decimal space-y-1 ps-5 ${cls}`} style={style}>
          {text.split('\n').filter(Boolean).slice(0, 80).map((line, index) => (
            <li key={index}>{renderInline(line)}</li>
          ))}
        </ol>
      )
    case 'quote':
      return (
        <blockquote className={`border-s-2 border-line ps-3 text-muted dark:border-dark-surface dark:text-dark-muted ${cls}`} style={style}>
          {renderInline(text)}
        </blockquote>
      )
    case 'code':
      // Live-main behaviour: code blocks render through CodeBlock
      // (copy button); the delivered plain <pre> dropped the copy action.
      return <CodeBlock code={text} lang="" />
    case 'math':
      return (
        <div dir="ltr" className="overflow-x-auto rounded-lg bg-black/5 px-3 py-2 text-center font-mono text-[13px] dark:bg-white/10">
          {text}
        </div>
      )
    case 'p':
    default:
      return <p className={`whitespace-pre-wrap ${cls}`} style={style}>{renderInline(text)}</p>
  }
}

export default function DocumentView({ spec }: { spec: DocumentSpec }) {
  const blocks = Array.isArray(spec?.blocks) ? spec.blocks.slice(0, 150) : []
  const title = typeof spec?.title === 'string' ? spec.title : ''

  if (!blocks.length && !title) return null

  // List grouping: live main grouped CONSECUTIVE ul/ol blocks into one
  // list (one block per item); the delivered code split ONE block's
  // text on \n lines. The gateway validator constrains neither shape,
  // so both are supported: consecutive same-kind list blocks merge,
  // and each block's \n-separated lines become items.
  const out: ReactNode[] = []
  let i = 0
  while (i < blocks.length) {
    const block = blocks[i]
    if (block.k === 'ul' || block.k === 'ol') {
      const kind = block.k
      const items: { text: string; marks?: DocBlock['marks'] }[] = []
      while (i < blocks.length && blocks[i].k === kind) {
        const b = blocks[i]
        const text = typeof b.text === 'string' ? b.text : ''
        for (const line of text.split('\n').filter(Boolean).slice(0, 80)) {
          items.push({ text: line, marks: b.marks })
        }
        i++
      }
      const List = kind === 'ul' ? 'ul' : 'ol'
      out.push(
        <List key={i} className={`${kind === 'ol' ? 'list-decimal' : 'list-disc'} space-y-1 ps-5`}>
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>{renderInline(item.text)}</li>
          ))}
        </List>,
      )
      continue
    }
    const key = i
    i++
    out.push(<BlockContent key={key} block={block} />)
  }

  return (
    <article className="my-2 rounded-xl border border-line bg-surface p-3 dark:border-dark-surface dark:bg-dark-surface">
      <header className="flex items-center gap-2 text-[15.5px] font-semibold leading-7">
        <FileText className="h-5 w-5 shrink-0" />
        <h3>{title || 'سند'}</h3>
      </header>

      <div className="mt-3 space-y-3 text-[14px] leading-7">
        {out}
      </div>
    </article>
  )
}
