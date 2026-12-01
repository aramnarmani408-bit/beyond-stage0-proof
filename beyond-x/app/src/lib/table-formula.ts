/** Port of the old app's officeTableX.js formula engine (JD35).
 *  =SUM/=AVG/=COUNT/=MIN/=MAX over a range, or arithmetic with cell refs
 *  via laeEval — never dynamic evaluation. A bad formula returns an
 *  error code; the cell shows its formula + «نه شو حسابېدای», never a
 *  fake number. Circular refs are detected via the visited set. */

import type { TableCell, TableSpec } from './lae-types'
import { laeEval } from './lae-math'

export type FormulaResult = { v: number } | { err: string }

export function refName(c: number, r: number): string {
  return String.fromCharCode(65 + c) + (r + 1)
}

function cellRef(s: string): { c: number; r: number } | null {
  const m = /^([A-H])([1-9][0-9]*)$/.exec(s || '')
  if (!m) return null
  return { c: m[1].charCodeAt(0) - 65, r: parseInt(m[2], 10) - 1 }
}

function round6(v: number): number {
  return Math.round(v * 1000000) / 1000000
}

function moneySum(vals: number[]): number {
  return vals.reduce((a, v) => a + Math.round(v * 100), 0) / 100
}

export function tableNum(cell: TableCell | undefined): number | null {
  if (!cell) return null
  const v = typeof cell.v === 'number' ? cell.v : parseFloat(String(cell.v).replace(',', '.'))
  return isNaN(v) ? null : v
}

function getCell(data: TableSpec, c: number, r: number): TableCell | undefined {
  if (r < 0 || r >= data.rows.length || c < 0 || c >= data.cols.length) return undefined
  return data.rows[r][c]
}

function rangeVals(
  data: TableSpec,
  a: { c: number; r: number },
  b: { c: number; r: number },
  visited: Record<string, boolean>,
): { vals: number[] } | { err: string } {
  const vals: number[] = []
  for (let r = Math.min(a.r, b.r); r <= Math.max(a.r, b.r); r++) {
    for (let c = Math.min(a.c, b.c); c <= Math.max(a.c, b.c); c++) {
      const cell = getCell(data, c, r)
      if (!cell) return { err: 'badref' }
      let n: number | null
      if (cell.f) {
        const sub = formulaCell(cell, refName(c, r), data, visited)
        if ('err' in sub) return sub
        n = sub.v
      } else n = tableNum(cell)
      if (n !== null) vals.push(n)
    }
  }
  return { vals }
}

function formula(f: string, data: TableSpec, visited: Record<string, boolean>): FormulaResult {
  if (typeof f !== 'string' || f.charAt(0) !== '=') return { err: 'invalid' }
  const m = /^=(SUM|AVG|COUNT|MIN|MAX)\(([A-H][1-9][0-9]*):([A-H][1-9][0-9]*)\)$/.exec(f)
  if (m) {
    const a = cellRef(m[2])
    const b = cellRef(m[3])
    if (!a || !b) return { err: 'badref' }
    const res = rangeVals(data, a, b, visited)
    if ('err' in res) return res
    const vals = res.vals
    if (m[1] === 'COUNT') return { v: vals.length }
    if (!vals.length) return { err: 'nonum' }
    const sum = vals.reduce((x, y) => x + y, 0)
    const money = data.cols.some((col) => col.type === 'money')
    if (m[1] === 'SUM') return { v: money ? moneySum(vals) : round6(sum) }
    if (m[1] === 'AVG') return { v: round6(sum / vals.length) }
    return { v: m[1] === 'MIN' ? Math.min(...vals) : Math.max(...vals) }
  }
  let bad: string | null = null
  const sub = f.slice(1).replace(/[A-H][1-9][0-9]*/g, (ref) => {
    const rc = cellRef(ref)
    if (!rc) { bad = 'badref'; return '0' }
    const cl = getCell(data, rc.c, rc.r)
    if (!cl) { bad = 'badref'; return '0' }
    if (cl.f) {
      const sv = formulaCell(cl, ref, data, visited)
      if ('err' in sv) { bad = sv.err; return '0' }
      return String(sv.v)
    }
    const n = tableNum(cl)
    if (n === null) { bad = 'nonum'; return '0' }
    return String(n)
  })
  if (bad) return { err: bad }
  const out = laeEval(sub)
  return out === null ? { err: 'invalid' } : { v: out }
}

function formulaCell(
  cell: TableCell,
  ref: string,
  data: TableSpec,
  visited: Record<string, boolean>,
): FormulaResult {
  if (visited[ref]) return { err: 'circular' }
  visited[ref] = true
  const r = formula(cell.f || '', data, visited)
  delete visited[ref]
  return r
}

/** Compute every formula cell once. Keys are ref names (A1, B2…). */
export function computeTable(data: TableSpec): Record<string, FormulaResult> {
  const res: Record<string, FormulaResult> = {}
  for (let r = 0; r < data.rows.length; r++) {
    for (let c = 0; c < data.cols.length; c++) {
      const cell = data.rows[r][c]
      if (cell && cell.f) res[refName(c, r)] = formulaCell(cell, refName(c, r), data, {})
    }
  }
  return res
}
