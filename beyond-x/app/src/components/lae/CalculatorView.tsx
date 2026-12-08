import { useEffect, useMemo, useState } from 'react'
import { evalExpr, fmt } from '../../lib/lae-math'
import type { CalculatorSpec } from '../../lib/lae-types'

function validKey(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z_][A-Za-z0-9_]{0,39}$/.test(value)
}

export default function CalculatorView({ spec }: { spec: CalculatorSpec }) {
  const vars = Array.isArray(spec?.vars)
    ? spec.vars.filter((v) => v && validKey(v.key) && Number.isFinite(v.value)).slice(0, 24)
    : []

  const outputs = Array.isArray(spec?.outputs)
    ? spec.outputs.filter((o) => o && validKey(o.key) && typeof o.expr === 'string').slice(0, 24)
    : []

  const [values, setValues] = useState<Record<string, number>>(() =>
    Object.fromEntries(vars.map((v) => [v.key, v.value])),
  )

  useEffect(() => {
    setValues((previous) => {
      const next: Record<string, number> = {}
      for (const v of vars) {
        next[v.key] = Number.isFinite(previous[v.key]) ? previous[v.key] : v.value
      }
      return next
    })
  }, [spec])

  const results = useMemo(
    () => outputs.map((output) => ({
      ...output,
      value: evalExpr(output.expr, values),
    })),
    [outputs, values],
  )

  if (!vars.length && !outputs.length) return null

  return (
    <section
      className="my-2 rounded-xl border border-line bg-surface p-3 dark:border-dark-surface dark:bg-dark-surface"
      aria-label="حساب کوونکی"
    >
      <h3 className="text-[15.5px] font-semibold leading-7">حساب کوونکی</h3>

      {vars.map((variable) => (
        <label
          key={variable.key}
          className="mt-2 flex items-center justify-between gap-3 text-[14px]"
        >
          <span className="min-w-0 text-muted dark:text-dark-muted">
            {variable.label || variable.key}
          </span>
          <input
            type="number"
            inputMode="decimal"
            value={values[variable.key] ?? variable.value}
            onChange={(event) => {
              const raw = event.target.value
              const number = raw === '' ? 0 : Number(raw)
              if (Number.isFinite(number)) {
                setValues((previous) => ({ ...previous, [variable.key]: number }))
              }
            }}
            className="w-28 rounded-lg border border-line bg-white px-2 py-1 text-end dark:border-dark-surface dark:bg-dark-bg"
            aria-label={variable.label || variable.key}
          />
        </label>
      ))}

      {results.length > 0 && (
        <div className="mt-3 space-y-2 border-t border-line pt-2 dark:border-dark-surface">
          {results.map((result) => (
            <div key={result.key} className="flex items-center justify-between gap-3 text-[14px]">
              <span className="text-muted dark:text-dark-muted">
                {result.label || result.key}
              </span>
              <output className="font-semibold tabular-nums" dir="ltr">
                {result.value == null ? '—' : fmt(result.value)}
              </output>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
