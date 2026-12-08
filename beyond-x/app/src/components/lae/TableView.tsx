import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import type { TableCell, TableSpec } from '../../lib/lae-types'
import { computeTable, fmtMoney, refName, toNum } from '../../lib/table-formula'

/**
 * Office table — delivered modern UI reconciled with the live gateway
 * contract (worker.js X_LAE_SYSTEM + live main):
 * - rows[0] is the header when every cell is empty or exactly its
 *   column name (same rule the gateway normalizer uses);
 * - when totals is set, the LAST body row is the total row: pinned at
 *   the bottom, never sorted, never double-counted by a computed
 *   footer (the delivered <tfoot> summed every row, including the
 *   total row's own value — the exact double-count the gateway
 *   comments warn about);
 * - formula cells resolve through the live multi-row engine
 *   (computeTable): gateway formulas are ranges / cross-row refs such
 *   as =SUM(B2:B3). The delivered per-row evalTableFormula rejects
 *   those by design (A1 = current row only), so it cannot evaluate a
 *   real gateway totals formula — the view must use computeTable.
 * - a bad formula shows «نه شو حسابېدای» plus the formula in red
 *   (live behaviour), never a fake number.
 * Kept from the delivered file: 30-col / 500-row caps, validated
 * sortCol/sortDir init, aria-sort headers, money formatting.
 */
export default function TableView({ spec }: { spec: TableSpec }) {
  const cols = Array.isArray(spec?.cols) ? spec.cols.slice(0, 30) : []
  const rows = Array.isArray(spec?.rows) ? spec.rows.slice(0, 500) : []

  const [sort, setSort] = useState<{ col: number; dir: 1 | -1 } | null>(() => {
    const col = spec?.sortCol
    if (!Number.isInteger(col) || col == null || col < 0 || col >= cols.length) return null
    return { col, dir: spec.sortDir === -1 ? -1 : 1 }
  })

  const headRow = rows.length > 0 && rows[0].every(
    (cell, c) => String(cell?.v ?? '') === '' || String(cell?.v ?? '') === String(cols[c]?.name ?? ''),
  )
  const bodyAll = headRow ? rows.slice(1) : rows
  const totalRow = spec?.totals && bodyAll.length > 1 ? bodyAll[bodyAll.length - 1] : null

  // Body rows with their 1-based index in the full rows array, so
  // formula refs (A1, B2…) resolve against the same grid the
  // gateway normalized.
  const bodyWithIndex = bodyAll.map((row, i) => ({
    row,
    origR: (headRow ? 1 : 0) + i,
  }))
  const totalEntry = totalRow ? bodyWithIndex[bodyWithIndex.length - 1] : null
  const sortableEntries = totalRow ? bodyWithIndex.slice(0, -1) : bodyWithIndex

  const computed = useMemo(() => computeTable(spec), [spec])

  const cellValue = (row: TableCell[], origR: number, column: number): string | number | null => {
    const cell = row?.[column]
    if (!cell) return null
    if (cell.f) {
      const res = computed[refName(column, origR)]
      if (!res || 'err' in res) return null
      return res.v
    }
    return cell.v
  }

  const cellFormulaError = (row: TableCell[], origR: number, column: number): string | null => {
    const cell = row?.[column]
    if (!cell?.f) return null
    const res = computed[refName(column, origR)]
    return !res || 'err' in res ? cell.f : null
  }

  const sorted = useMemo(() => {
    if (!sort) return sortableEntries

    return [...sortableEntries].sort((a, b) => {
      const av = cellValue(a.row, a.origR, sort.col)
      const bv = cellValue(b.row, b.origR, sort.col)
      const an = toNum(av)
      const bn = toNum(bv)

      if (an != null && bn != null) return (an - bn) * sort.dir

      return String(av ?? '').localeCompare(String(bv ?? ''), undefined, {
        numeric: true,
        sensitivity: 'base',
      }) * sort.dir
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sortableEntries, sort, computed])

  const toggleSort = (column: number) => {
    setSort((previous) =>
      previous?.col === column
        ? { col: column, dir: previous.dir === 1 ? -1 : 1 }
        : { col: column, dir: 1 },
    )
  }

  if (!cols.length || !rows.length) return null

  const shown = totalEntry ? [...sorted, totalEntry] : sorted

  return (
    <section className="my-2 overflow-hidden rounded-xl border border-line bg-surface p-3 dark:border-dark-surface dark:bg-dark-surface">
      {spec.title ? (
        <h3 className="mb-2 text-[15.5px] font-semibold leading-7">{spec.title}</h3>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] border-collapse text-[13.5px]">
          <thead>
            <tr className="border-b border-line dark:border-dark-surface">
              {cols.map((column, index) => (
                <th key={index} scope="col" className="px-2 py-2 text-start font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort(index)}
                    aria-label={`${column.name}: ترتیب`}
                    aria-sort={
                      sort?.col !== index
                        ? 'none'
                        : sort.dir === 1
                          ? 'ascending'
                          : 'descending'
                    }
                    className="inline-flex items-center gap-1"
                  >
                    {column.name || `ستون ${index + 1}`}
                    {sort?.col === index && (
                      sort.dir === 1
                        ? <ArrowUp className="h-3.5 w-3.5" />
                        : <ArrowDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {shown.map((entry, rowIndex) => {
              const isTotal = totalEntry !== null && rowIndex === shown.length - 1
              return (
                <tr
                  key={rowIndex}
                  className={isTotal ? 'border-t-2 border-line font-semibold dark:border-dark-surface' : 'border-b border-line/60 last:border-0 dark:border-dark-surface/60'}
                >
                  {cols.map((column, columnIndex) => {
                    const value = cellValue(entry.row, entry.origR, columnIndex)
                    const error = cellFormulaError(entry.row, entry.origR, columnIndex)
                    const number = toNum(value)
                    const numeric = column.type === 'number' || column.type === 'money'

                    return (
                      <td
                        key={columnIndex}
                        className={`px-2 py-2 ${numeric ? 'text-end tabular-nums' : 'text-start'}`}
                      >
                        {error !== null
                          ? 'نه شو حسابېدای'
                          : column.type === 'money' && number != null
                            ? fmtMoney(number)
                            : value == null
                              ? '—'
                              : String(value)}
                        {error !== null ? (
                          <span dir="ltr" className="block text-[11px] text-red-500">{error}</span>
                        ) : null}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
