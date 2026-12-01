import { useState } from 'react'
import { Box, Btn, Input, Note } from './panel-ui'

/** Decision: options × weighted criteria → ranked totals. Local only. */

interface Opt {
  id: string
  name: string
}
interface Crit {
  id: string
  name: string
  weight: number
}

const uid = () => Math.random().toString(36).slice(2, 7)

export default function DecisionView() {
  const [opts, setOpts] = useState<Opt[]>([
    { id: uid(), name: 'انتخاب ۱' },
    { id: uid(), name: 'انتخاب ۲' },
  ])
  const [crits, setCrits] = useState<Crit[]>([{ id: uid(), name: 'لګښت', weight: 3 }])
  const [scores, setScores] = useState<Record<string, number>>({})
  const [newOpt, setNewOpt] = useState('')
  const [newCrit, setNewCrit] = useState('')

  const total = (o: Opt) =>
    crits.reduce((s, c) => s + (scores[o.id + ':' + c.id] || 0) * c.weight, 0)
  const ranked = [...opts].sort((a, b) => total(b) - total(a))

  return (
    <Box title="پرېکړه — انتخابونه پرتله کړه">
      <div className="flex gap-2">
        <Input value={newOpt} onChange={setNewOpt} placeholder="نوی انتخاب…" />
        <Btn
          onClick={() => {
            if (!newOpt.trim()) return
            setOpts([...opts, { id: uid(), name: newOpt.trim() }])
            setNewOpt('')
          }}
        >
          زیات کړه
        </Btn>
      </div>
      <div className="flex gap-2">
        <Input value={newCrit} onChange={setNewCrit} placeholder="نوی معیار (لګښت، وخت…)…" />
        <Btn
          onClick={() => {
            if (!newCrit.trim()) return
            setCrits([...crits, { id: uid(), name: newCrit.trim(), weight: 3 }])
            setNewCrit('')
          }}
        >
          زیات کړه
        </Btn>
      </div>
      {crits.map((c) => (
        <div key={c.id} className="flex items-center gap-2 text-sm text-ink dark:text-white">
          <span className="flex-1">{c.name}</span>
          <span className="text-xs text-muted">وزن:</span>
          <input
            type="number"
            min={1}
            max={5}
            value={c.weight}
            onChange={(e) =>
              setCrits(crits.map((x) => (x.id === c.id ? { ...x, weight: Number(e.target.value) || 1 } : x)))
            }
            className="w-14 rounded-lg border border-line bg-white px-2 py-1 text-sm dark:bg-[#3a3a3a] dark:text-white dark:border-[#555]"
          />
        </div>
      ))}
      {opts.map((o) => (
        <div key={o.id} className="space-y-1 rounded-xl bg-surface p-2 dark:bg-[#3a3a3a]">
          <div className="text-sm font-semibold text-ink dark:text-white">{o.name}</div>
          {crits.map((c) => (
            <div key={c.id} className="flex items-center gap-2 text-xs text-ink dark:text-white">
              <span className="flex-1">{c.name}</span>
              <input
                type="number"
                min={0}
                max={10}
                value={scores[o.id + ':' + c.id] ?? ''}
                onChange={(e) =>
                  setScores({ ...scores, [o.id + ':' + c.id]: Number(e.target.value) || 0 })
                }
                placeholder="0–10"
                className="w-16 rounded-lg border border-line bg-white px-2 py-1 text-sm dark:bg-[#2f2f2f] dark:text-white dark:border-[#555]"
              />
            </div>
          ))}
          <div className="text-xs text-muted">ټول: {total(o)}</div>
        </div>
      ))}
      {opts.length > 0 && (
        <Note>
          غوره: {ranked[0].name} ({total(ranked[0])} نمرې)
        </Note>
      )}
    </Box>
  )
}
