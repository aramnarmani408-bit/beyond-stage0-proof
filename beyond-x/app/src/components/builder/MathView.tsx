import { useState } from 'react'
import { laeEval, laeFmt } from '../../lib/lae-math'
import { Box, Btn, Input, Note } from './panel-ui'

/** Math: expression evaluator (laeEval) + unit conversions. Local. */

const UNITS: Record<string, { id: string; label: string; f: number }[]> = {
  length: [
    { id: 'm', label: 'متر', f: 1 },
    { id: 'km', label: 'کیلومتر', f: 1000 },
    { id: 'cm', label: 'سانتي متر', f: 0.01 },
    { id: 'mile', label: 'مایل', f: 1609.34 },
  ],
  weight: [
    { id: 'kg', label: 'کیلوګرام', f: 1 },
    { id: 'g', label: 'ګرام', f: 0.001 },
    { id: 'lb', label: 'پونډ', f: 0.453592 },
  ],
  volume: [
    { id: 'L', label: 'لیتر', f: 1 },
    { id: 'mL', label: 'ملی لیتر', f: 0.001 },
    { id: 'cup', label: 'پیاله', f: 0.24 },
  ],
}

const SEL =
  'rounded-xl border border-line bg-white px-2 py-2 text-sm dark:bg-[#3a3a3a] dark:text-white dark:border-[#555]'

export default function MathView() {
  const [expr, setExpr] = useState('')
  const [result, setResult] = useState('')
  const [history, setHistory] = useState<string[]>([])
  const [cat, setCat] = useState('length')
  const [val, setVal] = useState('1')
  const [from, setFrom] = useState('km')
  const [to, setTo] = useState('m')

  function calc() {
    const v = laeEval(expr)
    if (v === null) {
      setResult('سم نه شو — یوازې شمېرې او + − × ÷ ^ کاروه.')
      return
    }
    // laeFmt renders the value in Eastern Arabic digits (۱۰۱, not 101)
    // — the Pashto UI must never show Western digits for a result.
    const line = `${expr} = ${laeFmt(v)}`;
    setResult(line)
    setHistory([line, ...history].slice(0, 8))
  }

  const units = UNITS[cat]
  const fFrom = units.find((u) => u.id === from)?.f ?? 1
  const fTo = units.find((u) => u.id === to)?.f ?? 1
  const converted = (Number(val) || 0) * (fFrom / fTo)
  const fromLabel = units.find((u) => u.id === from)?.label
  const toLabel = units.find((u) => u.id === to)?.label

  return (
    <Box title="ریاضي — حساب او واحدونه">
      <div className="flex gap-2">
        <Input value={expr} onChange={setExpr} placeholder="مثلاً: ۱۲ × ۸ + ۵" />
        <Btn primary onClick={calc}>
          حساب کړه
        </Btn>
      </div>
      {result && (
        <div className="rounded-xl bg-surface p-3 text-sm font-semibold text-ink dark:bg-[#3a3a3a] dark:text-white" dir="ltr">
          {result}
        </div>
      )}
      {history.length > 0 && (
        <div className="space-y-1">
          {history.map((h, i) => (
            <div key={i} className="text-xs text-muted dark:text-[#a8a8a8]" dir="ltr">
              {h}
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={cat}
          onChange={(e) => {
            setCat(e.target.value)
            setFrom(UNITS[e.target.value][0].id)
            setTo(UNITS[e.target.value][0].id)
          }}
          className={SEL}
        >
          <option value="length">اوږدوالی</option>
          <option value="weight">وزن</option>
          <option value="volume">حجم</option>
        </select>
        <Input value={val} onChange={setVal} type="number" placeholder="مقدار" />
        <select value={from} onChange={(e) => setFrom(e.target.value)} className={SEL}>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.label}
            </option>
          ))}
        </select>
        <span className="text-muted">→</span>
        <select value={to} onChange={(e) => setTo(e.target.value)} className={SEL}>
          {units.map((u) => (
            <option key={u.id} value={u.id}>
              {u.label}
            </option>
          ))}
        </select>
      </div>
      <Note>
        {val} {fromLabel} = {converted.toLocaleString('en')} {toLabel}
      </Note>
    </Box>
  )
}
