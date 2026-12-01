import { useState } from 'react'
import { Box, Btn, Input, Note } from './panel-ui'
import { downloadText } from '../../lib/builder-store'

/** Design: tiny SVG editor — shapes, move, color, undo, export. */

interface Shape {
  id: string
  kind: 'rect' | 'circle' | 'text'
  x: number
  y: number
  size: number
  fill: string
  text: string
}

const uid = () => Math.random().toString(36).slice(2, 7)
const NUM = 'w-16 rounded-lg border border-line bg-white px-2 py-1 dark:bg-[#3a3a3a] dark:text-white dark:border-[#555]'

export default function DesignView() {
  const [shapes, setShapes] = useState<Shape[]>([])
  const [sel, setSel] = useState<string | null>(null)
  const [history, setHistory] = useState<Shape[][]>([])
  const [text, setText] = useState('سلام')

  function push(next: Shape[]) {
    setHistory((h) => [...h.slice(-19), shapes])
    setShapes(next)
  }
  function add(kind: Shape['kind']) {
    const s: Shape = {
      id: uid(),
      kind,
      x: 40 + shapes.length * 20,
      y: 40 + shapes.length * 15,
      size: kind === 'text' ? 20 : 30,
      fill: '#10A37F',
      text,
    }
    push([...shapes, s])
    setSel(s.id)
  }
  const current = shapes.find((s) => s.id === sel)
  function patch(p: Partial<Shape>) {
    if (!current) return
    push(shapes.map((s) => (s.id === current.id ? { ...s, ...p } : s)))
  }
  function undo() {
    const prev = history[history.length - 1]
    if (!prev) return
    setHistory(history.slice(0, -1))
    setShapes(prev)
  }
  function exportSvg() {
    const inner = shapes
      .map((s) =>
        s.kind === 'rect'
          ? `<rect x="${s.x}" y="${s.y}" width="${s.size}" height="${s.size}" fill="${s.fill}"/>` + ''
          : s.kind === 'circle'
            ? `<circle cx="${s.x}" cy="${s.y}" r="${s.size / 2}" fill="${s.fill}"/>` + ''
            : `<text x="${s.x}" y="${s.y}" font-size="${s.size}" fill="${s.fill}">${s.text}</text>`,
      )
      .join('')
    downloadText(
      'design.svg',
      `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200">${inner}</svg>`,
      'image/svg+xml',
    )
  }

  return (
    <Box title="ډیزاین — شکلونه جوړ کړه">
      <svg viewBox="0 0 300 200" className="h-[200px] w-full rounded-xl border border-line bg-white">
        {shapes.map((s) => {
          const common = {
            fill: s.fill,
            stroke: s.id === sel ? '#10A37F' : 'none',
            strokeWidth: 2,
            onClick: () => setSel(s.id),
          }
          if (s.kind === 'rect') return <rect key={s.id} x={s.x} y={s.y} width={s.size} height={s.size} {...common} />
          if (s.kind === 'circle') return <circle key={s.id} cx={s.x} cy={s.y} r={s.size / 2} {...common} />
          return (
            <text key={s.id} x={s.x} y={s.y} fontSize={s.size} fill={s.fill} onClick={() => setSel(s.id)}>
              {s.text}
            </text>
          )
        })}
      </svg>
      <div className="flex flex-wrap gap-2">
        <Btn onClick={() => add('rect')}>مربع</Btn>
        <Btn onClick={() => add('circle')}>دایره</Btn>
        <Btn onClick={() => add('text')}>متن</Btn>
        <Btn onClick={undo} disabled={!history.length}>
          بېرته
        </Btn>
        <Btn onClick={exportSvg} disabled={!shapes.length}>
          SVG ډاونلوډ
        </Btn>
      </div>
      <Input value={text} onChange={setText} placeholder="د متن لپاره لیکنه…" />
      {current && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-ink dark:text-white">
          <label>
            X{' '}
            <input type="number" value={current.x} onChange={(e) => patch({ x: Number(e.target.value) || 0 })} className={NUM} />
          </label>
          <label>
            Y{' '}
            <input type="number" value={current.y} onChange={(e) => patch({ y: Number(e.target.value) || 0 })} className={NUM} />
          </label>
          <label>
            اندازه{' '}
            <input type="number" value={current.size} onChange={(e) => patch({ size: Number(e.target.value) || 10 })} className={NUM} />
          </label>
          <input type="color" value={current.fill} onChange={(e) => patch({ fill: e.target.value })} className="h-8 w-10" />
          <Btn
            onClick={() => {
              push(shapes.filter((s) => s.id !== current.id))
              setSel(null)
            }}
          >
            ړنګ کړه
          </Btn>
        </div>
      )}
      <Note>په شکل ټک وکړه چې وټاکې، بیا یې ځای، اندازه او رنګ بدل کړه.</Note>
    </Box>
  )
}
