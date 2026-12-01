import { useState } from 'react'
import type { CalculatorSpec } from '../../lib/lae-types'
import { laeEval, laeFmt } from '../../lib/lae-math'

/** Interactive calculator: vars are editable inputs; every output is
 *  re-evaluated live with the same laeEval the gateway uses to validate
 *  the spec (+ - * / ^, no parens). */
export default function CalculatorView({ spec }: { spec: CalculatorSpec }) {
  const vars = Array.isArray(spec.vars) ? spec.vars : []
  const outputs = Array.isArray(spec.outputs) ? spec.outputs : []
  const [vals, setVals] = useState<Record<string, number>>(() => {
    const o: Record<string, number> = {}
    vars.forEach((v) => { o[v.key] = v.value })
    return o
  })
  if (!vars.length || !outputs.length) return null
  const compute = (expr: string): number | null => {
    let s = expr
    const names = Object.keys(vals).sort((a, b) => b.length - a.length)
    for (const n of names) s = s.replace(new RegExp('\\b' + n + '\\b', 'g'), String(vals[n]))
    return laeEval(s)
  }
  return (
    <div className="my-2 rounded-xl border border-line bg-surface p-3 dark:border-dark-surface dark:bg-dark-surface">
      <div className="mb-2 text-[13px] font-semibold text-muted dark:text-dark-muted">محاسبه</div>
      <div className="space-y-2">
        {vars.map((v) => (
          <label key={v.key} className="flex items-center gap-2 text-[15px]">
            <span className="flex-1">{v.label}</span>
            <input
              type="number"
              dir="ltr"
              value={vals[v.key] ?? v.value}
              onChange={(e) => {
                const n = parseFloat(e.target.value)
                setVals((p) => ({ ...p, [v.key]: isNaN(n) ? 0 : n }))
              }}
              className="w-24 rounded-lg border border-line bg-white px-2 py-1.5 text-center text-[15px] dark:border-dark-surface dark:bg-dark-bg"
            />
          </label>
        ))}
      </div>
      <div className="mt-3 space-y-1.5 border-t border-line pt-2 dark:border-dark-surface">
        {outputs.map((o) => {
          const r = compute(o.expr)
          return (
            <div key={o.key} className="flex items-baseline justify-between gap-2 text-[15px]">
              <span>{o.label}</span>
              <span dir="ltr" className="font-semibold text-accent">
                {r === null ? 'نه شو حسابېدای' : laeFmt(r)}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
