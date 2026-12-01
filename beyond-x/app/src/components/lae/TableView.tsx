import { useMemo, useState } from 'react'
import type { TableCell, TableSpec } from '../../lib/lae-types'
import { computeTable, refName, tableNum } from '../../lib/table-formula'
import { laeFmt } from '../../lib/lae-math'

/** Office table (JD35 contract): header row from cols, data rows,
 *  formula cells computed app-side (never a fake number — a bad formula
 *  shows «نه شو حسابېدای»). Tap a header to sort; the total row stays
 *  pinned at the bottom when totals is set. */
export default function TableView({ spec }: { spec: TableSpec }) {
  const cols = Array.isArray(spec.cols) ? spec.cols : []
  const rows = Array.isArray(spec.rows) ? spec.rows : []
  const [sort, setSort] = useState<{ col: number; dir: 1 | -1 } | null>(() =>
    spec.sortCol !== undefined && spec.sortCol !== null
      ? { col: spec.sortCol, dir: spec.sortDir ?? 1 }
      : null,
  )
  const computed = useMemo(() => computeTable(spec), [spec])
  if (!cols.length || rows.length < 2) return null
  const headRow = rows[0].every(
    (cell, c) => String(cell.v || '') === '' || String(cell.v) === String(cols[c]?.name || ''),
  )
  const bodyAll = headRow ? rows.slice(1) : rows
  const totalRow = spec.totals && bodyAll.length > 1 ? bodyAll[bodyAll.length - 1] : null
  const sortable = totalRow ? bodyAll.slice(0, -1) : bodyAll
  const body = useMemo(() => {
    if (!sort) return sortable
    const type = cols[sort.col]?.type
    const arr = [...sortable]
    arr.sort((x, y) => {
      const a = x[sort.col]
      const b = y[sort.col]
      const cmp =
        type === 'number' || type === 'money'
          ? (tableNum(a) ?? 0) - (tableNum(b) ?? 0)
          : String(a?.v || '').localeCompare(String(b?.v || ''))
      return cmp * sort.dir
    })
    return arr
  }, [sortable, sort, cols])
  const shown = totalRow ? [...body, totalRow] : body
  const cellText = (cell: TableCell, r: number, c: number): string => {
    if (cell.f) {
      const res = computed[refName(c, r)]
      if (!res || 'err' in res) return 'نه شو حسابېدای'
      return laeFmt(res.v)
    }
    const n = tableNum(cell)
    const type = cols[c]?.type
    if (n !== null && (type === 'number' || type === 'money')) return laeFmt(n)
    return String(cell.v ?? '')
  }
  return (
    <div className="my-2 overflow-x-auto rounded-xl border border-line dark:border-dark-surface">
      <table className="w-full border-collapse text-[14.5px] leading-6">
        <thead>
          <tr>
            {cols.map((col, ci) => (
              <th key={ci} className="border-b border-line bg-surface px-2.5 py-2 text-start font-semibold dark:border-dark-surface dark:bg-dark-surface">
                <button onClick={() => setSort((s) => (s?.col === ci ? { col: ci, dir: s.dir === 1 ? -1 : 1 } : { col: ci, dir: 1 }))}>
                  {col.name}
                  {sort?.col === ci ? (sort.dir === 1 ? ' ↑' : ' ↓') : ''}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((row, ri) => {
            const isTotal = totalRow !== null && ri === shown.length - 1
            const origR = (headRow ? 1 : 0) + (isTotal ? bodyAll.length - 1 : bodyAll.indexOf(row))
            return (
              <tr key={ri} className={isTotal ? 'border-t-2 border-line font-semibold dark:border-dark-surface' : ''}>
                {row.map((cell, ci) => (
                  <td key={ci} className="border-b border-line px-2.5 py-1.5 dark:border-dark-surface">
                    {cellText(cell, origR, ci)}
                    {cell.f && (!computed[refName(ci, origR)] || 'err' in computed[refName(ci, origR)]) ? (
                      <span dir="ltr" className="block text-[11px] text-red-500">{cell.f}</span>
                    ) : null}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
      {spec.title ? <div className="border-t border-line px-3 py-1.5 text-[13px] text-muted dark:border-dark-surface dark:text-dark-muted">{spec.title}</div> : null}
    </div>
  )
}
