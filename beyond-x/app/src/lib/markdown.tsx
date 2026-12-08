import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { CodeBlock, renderInline } from './md-inline'

type Block =
  | { k: 'h'; level: number; text: string }
  | { k: 'p'; text: string }
  | { k: 'ul'; items: string[] }
  | { k: 'ol'; items: string[] }
  | { k: 'quote'; text: string }
  | { k: 'code'; lang: string; text: string }
  | { k: 'hr' }
  | { k: 'table'; head: string[]; rows: string[][] }

const MAX_MARKDOWN_LENGTH = 30000
const MAX_BLOCKS = 500
const MAX_LIST_ITEMS = 100
const MAX_TABLE_COLUMNS = 12
const MAX_TABLE_ROWS = 100

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())
    .slice(0, MAX_TABLE_COLUMNS)
}

function isTableSeparator(line: string): boolean {
  const cells = splitTableRow(line)
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell))
}

function isSpecialBlock(line: string): boolean {
  return (
    /^#{1,3}\s/.test(line) ||
    /^```/.test(line.trim()) ||
    /^>\s?/.test(line) ||
    /^\s*[-*]\s+/.test(line) ||
    /^\s*\d+[.)]\s+/.test(line) ||
    /^\s*---\s*$/.test(line)
  )
}

function parseBlocks(source: string): Block[] {
  const text = (source || '').slice(0, MAX_MARKDOWN_LENGTH)
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const output: Block[] = []

  let index = 0

  const add = (block: Block) => {
    if (output.length < MAX_BLOCKS) output.push(block)
  }

  while (index < lines.length && output.length < MAX_BLOCKS) {
    const line = lines[index]

    if (!line.trim()) {
      index++
      continue
    }

    const trimmed = line.trim()

    if (trimmed.startsWith('```')) {
      const language = trimmed.slice(3).trim().slice(0, 30)
      const buffer: string[] = []
      index++

      while (index < lines.length && !lines[index].trim().startsWith('```')) {
        buffer.push(lines[index])
        index++
      }

      if (index < lines.length) index++

      add({ k: 'code', lang: language, text: buffer.join('\n').slice(0, 12000) })
      continue
    }

    const heading = /^(#{1,3})\s+(.*)$/.exec(line)
    if (heading) {
      add({ k: 'h', level: heading[1].length, text: heading[2] })
      index++
      continue
    }

    if (/^\s*---\s*$/.test(line)) {
      add({ k: 'hr' })
      index++
      continue
    }

    if (/^>\s?/.test(line)) {
      const buffer: string[] = []

      while (index < lines.length && /^>\s?/.test(lines[index])) {
        buffer.push(lines[index].replace(/^>\s?/, ''))
        index++
      }

      add({ k: 'quote', text: buffer.join('\n') })
      continue
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = []

      while (
        index < lines.length &&
        /^\s*[-*]\s+/.test(lines[index]) &&
        items.length < MAX_LIST_ITEMS
      ) {
        items.push(lines[index].replace(/^\s*[-*]\s+/, ''))
        index++
      }

      add({ k: 'ul', items })
      continue
    }

    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = []

      while (
        index < lines.length &&
        /^\s*\d+[.)]\s+/.test(lines[index]) &&
        items.length < MAX_LIST_ITEMS
      ) {
        items.push(lines[index].replace(/^\s*\d+[.)]\s+/, ''))
        index++
      }

      add({ k: 'ol', items })
      continue
    }

    if (
      trimmed.startsWith('|') &&
      index + 1 < lines.length &&
      isTableSeparator(lines[index + 1])
    ) {
      const head = splitTableRow(line)
      index += 2

      const rows: string[][] = []

      while (
        index < lines.length &&
        lines[index].trim().startsWith('|') &&
        rows.length < MAX_TABLE_ROWS
      ) {
        rows.push(splitTableRow(lines[index]))
        index++
      }

      add({ k: 'table', head, rows })
      continue
    }

    const buffer = [line]
    index++

    while (
      index < lines.length &&
      lines[index].trim() &&
      !isSpecialBlock(lines[index]) &&
      !(lines[index].trim().startsWith('|') &&
        index + 1 < lines.length &&
        isTableSeparator(lines[index + 1]))
    ) {
      buffer.push(lines[index])
      index++
    }

    add({ k: 'p', text: buffer.join('\n') })
  }

  return output
}

export function Markdown({ text }: { text: string }) {
  const blocks = useMemo(() => parseBlocks(text || ''), [text])

  return (
    <div className="space-y-2 break-words">
      {blocks.map((block, index) => {
        if (block.k === 'h') {
          if (block.level === 1) {
            return <h3 key={index} className="text-[17px] font-bold leading-7">{renderInline(block.text)}</h3>
          }
          if (block.level === 2) {
            return <h4 key={index} className="text-[15.5px] font-bold leading-7">{renderInline(block.text)}</h4>
          }
          return <h5 key={index} className="text-[14.5px] font-semibold leading-7">{renderInline(block.text)}</h5>
        }

        if (block.k === 'ul') {
          return (
            <ul key={index} className="list-disc space-y-1 ps-5">
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{renderInline(item)}</li>
              ))}
            </ul>
          )
        }

        if (block.k === 'ol') {
          return (
            <ol key={index} className="list-decimal space-y-1 ps-5">
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{renderInline(item)}</li>
              ))}
            </ol>
          )
        }

        if (block.k === 'quote') {
          return (
            <blockquote
              key={index}
              className="border-s-2 border-line ps-3 text-muted dark:border-dark-surface dark:text-dark-muted"
            >
              {renderInline(block.text)}
            </blockquote>
          )
        }

        if (block.k === 'code') {
          // Live-main behaviour: fenced code renders through CodeBlock
          // (copy button), not a bare <pre> — the delivered plain <pre>
          // dropped the copy action MessageBubble/CodeView relied on.
          return <CodeBlock key={index} code={block.text} lang={block.lang} />
        }

        if (block.k === 'hr') {
          return <hr key={index} className="border-line dark:border-dark-surface" />
        }

        if (block.k === 'table') {
          return (
            <div key={index} className="overflow-x-auto">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-line dark:border-dark-surface">
                    {block.head.map((heading, headingIndex) => (
                      <th key={headingIndex} scope="col" className="px-2 py-2 text-start font-semibold">
                        {renderInline(heading)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rowIndex) => (
                    <tr key={rowIndex} className="border-b border-line/60 last:border-0 dark:border-dark-surface/60">
                      {block.head.map((_, columnIndex) => (
                        <td key={columnIndex} className="px-2 py-2">
                          {renderInline(row[columnIndex] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }

        return (
          <p key={index} className="whitespace-pre-wrap leading-7">
            {renderInline(block.text)}
          </p>
        )
      })}
    </div>
  )
}

/**
 * Live-main export restored: MessageBubble and CodeView call
 * renderMarkdown(text) and expect React nodes back. The delivered file
 * only exported the <Markdown> component; this wrapper keeps the
 * existing call sites working unchanged.
 */
export function renderMarkdown(text: string): ReactNode {
  return <Markdown text={text} />
}
