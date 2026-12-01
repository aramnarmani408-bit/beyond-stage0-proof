import type { ReactNode } from 'react'
import type { DocBlock, DocumentSpec } from '../../lib/lae-types'
import { CodeBlock } from '../../lib/md-inline'

/** Living document: title + blocks (h1/h2/h3, p, ul/ol grouped, quote,
 *  code, math). Marks: bold / italic / underline / colour / highlight. */
function markText(b: DocBlock): ReactNode {
  let node: ReactNode = b.text
  const m = b.marks
  if (!m) return node
  if (m.b) node = <strong>{node}</strong>
  if (m.i) node = <em>{node}</em>
  if (m.u) node = <span className="underline">{node}</span>
  if (m.c) node = <span style={{ color: m.c }}>{node}</span>
  if (m.hl) node = <span className="bg-yellow-200 dark:bg-yellow-800">{node}</span>
  return node
}

export default function DocumentView({ spec }: { spec: DocumentSpec }) {
  const blocks = Array.isArray(spec.blocks) ? spec.blocks : []
  if (!blocks.length) return null
  const out: ReactNode[] = []
  let i = 0
  while (i < blocks.length) {
    const b = blocks[i]
    if (b.k === 'ul' || b.k === 'ol') {
      const kind = b.k
      const items: DocBlock[] = []
      while (i < blocks.length && blocks[i].k === kind) { items.push(blocks[i]); i++ }
      const List = kind === 'ul' ? 'ul' : 'ol'
      out.push(
        <List key={i} className={`my-1 ${kind === 'ul' ? 'list-disc' : 'list-decimal'} space-y-0.5 ps-5 text-[15.5px] leading-7`}>
          {items.map((it, ii) => <li key={ii}>{markText(it)}</li>)}
        </List>,
      )
      continue
    }
    const key = i
    i++
    if (b.k === 'h1') out.push(<h1 key={key} className="mb-1 mt-3 text-[19px] font-bold leading-8">{markText(b)}</h1>)
    else if (b.k === 'h2') out.push(<h2 key={key} className="mb-1 mt-3 text-[17px] font-bold leading-8">{markText(b)}</h2>)
    else if (b.k === 'h3') out.push(<h3 key={key} className="mb-1 mt-2 text-[16px] font-semibold leading-7">{markText(b)}</h3>)
    else if (b.k === 'quote')
      out.push(
        <blockquote key={key} className="my-2 border-s-2 border-accent pe-3 ps-3 text-[15.5px] leading-7 text-muted dark:text-dark-muted">
          {markText(b)}
        </blockquote>,
      )
    else if (b.k === 'code') out.push(<CodeBlock key={key} code={b.text} lang="" />)
    else if (b.k === 'math')
      out.push(
        <div key={key} dir="ltr" className="my-2 rounded-lg bg-surface p-3 text-center text-[16px] dark:bg-dark-surface">
          {b.text}
        </div>,
      )
    else out.push(<p key={key} className="my-1 text-[15.5px] leading-7">{markText(b)}</p>)
  }
  return (
    <div className="my-2 rounded-xl border border-line bg-white p-3 dark:border-dark-surface dark:bg-dark-bg">
      {spec.title ? <div className="mb-2 text-[17px] font-bold leading-8">{spec.title}</div> : null}
      {out}
    </div>
  )
}
