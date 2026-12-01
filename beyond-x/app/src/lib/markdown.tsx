import type { ReactNode } from 'react'
import { CodeBlock, MdTable, inline } from './md-inline'

/** Full markdown renderer (blocks). Inline lives in md-inline.tsx.
 *  Blocks: headings, code fences (LTR + copy), lists, blockquotes,
 *  GFM tables, hr, paragraphs. */

const tableRow = (l: string): string[] | null => {
  const t = l.trim()
  if (!t.startsWith('|') || !t.endsWith('|')) return null
  return t.slice(1, -1).split('|').map((c) => c.trim())
}
const isSep = (l: string): boolean => /^\|?[\s:|-]+\|?$/.test(l.trim()) && l.includes('-')

export function renderMarkdown(text: string): ReactNode {
  const lines = (text || '').split('\n')
  const out: ReactNode[] = []
  let i = 0
  let key = 0
  while (i < lines.length) {
    const l = lines[i]
    if (!l.trim()) { i++; continue }
    if (l.startsWith('```')) {
      const lang = l.slice(3).trim()
      const buf: string[] = []
      i++
      while (i < lines.length && !lines[i].startsWith('```')) { buf.push(lines[i]); i++ }
      i++
      out.push(<CodeBlock key={key++} code={buf.join('\n')} lang={lang} />)
      continue
    }
    const hm = /^(#{1,3})\s+(.*)$/.exec(l)
    if (hm) {
      const Tag = ('h' + hm[1].length) as 'h1' | 'h2' | 'h3'
      const cls = hm[1].length === 1 ? 'text-[19px] font-bold' : hm[1].length === 2 ? 'text-[17px] font-bold' : 'text-[16px] font-semibold'
      out.push(<Tag key={key++} className={`mb-1 mt-3 ${cls}`}>{inline(hm[2])}</Tag>)
      i++
      continue
    }
    if (/^---+$/.test(l.trim())) {
      out.push(<hr key={key++} className="my-3 border-line dark:border-dark-surface" />)
      i++
      continue
    }
    if (l.trim().startsWith('>')) {
      const buf: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        buf.push(lines[i].trim().replace(/^>\s?/, ''))
        i++
      }
      out.push(
        <blockquote key={key++} className="my-2 border-s-2 border-accent pe-3 ps-3 text-muted dark:text-dark-muted">
          {buf.map((b, bi) => <p key={bi}>{inline(b)}</p>)}
        </blockquote>,
      )
      continue
    }
    const tr = tableRow(l)
    if (tr && i + 1 < lines.length && isSep(lines[i + 1])) {
      const rows: string[][] = [tr]
      i += 2
      while (i < lines.length) {
        const r = tableRow(lines[i])
        if (!r) break
        rows.push(r)
        i++
      }
      out.push(<MdTable key={key++} rows={rows} />)
      continue
    }
    const lm = /^(\s*)([-*]|\d+[.)])\s+(.*)$/.exec(l)
    if (lm) {
      const ordered = /^\d/.test(lm[2])
      const items: string[] = []
      while (i < lines.length) {
        const m2 = /^(\s*)([-*]|\d+[.)])\s+(.*)$/.exec(lines[i])
        if (!m2) break
        items.push(m2[3])
        i++
      }
      const List = ordered ? 'ol' : 'ul'
      out.push(
        <List key={key++} className={`my-1 ${ordered ? 'list-decimal' : 'list-disc'} space-y-0.5 ps-5`}>
          {items.map((it, ii) => <li key={ii}>{inline(it)}</li>)}
        </List>,
      )
      continue
    }
    const buf: string[] = [l]
    i++
    while (i < lines.length && lines[i].trim() && !lines[i].startsWith('#') && !lines[i].startsWith('```')) {
      buf.push(lines[i])
      i++
    }
    out.push(<p key={key++} className="my-1">{buf.map((b, bi) => <span key={bi}>{bi > 0 ? <br /> : null}{inline(b)}</span>)}</p>)
  }
  return <>{out}</>
}
