/**
 * Safe formulas for LAE tables.
 *
 * Supported:
 *   =A1+B1
 *   =price*quantity
 *   =round(A1*1.05, 2)
 *
 * Cell references are relative to the current data row:
 * row 1 means the current row's first data cell.
 *
 * All actual arithmetic goes through lae-math.evalExpr.
 */

import { evalExpr } from './lae-math'
import type { TableCell, TableCol, TableSpec } from './lae-types'

const MAX_FORMULA_LENGTH = 200
const CELL_REF = /^([A-Z]{1,3})([1-9]\d{0,3})$/

export function toNum(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }

  if (typeof value !== 'string') return null

  const text = value.trim().replace(/,/g, '')
  if (!text || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) {
    return null
  }

  const number = Number(text)
  return Number.isFinite(number) ? number : null
}

export function fmtMoney(value: number): string {
  if (!Number.isFinite(value)) return '—'

  try {
    return new Intl.NumberFormat('en-US', {
      maximumFractionDigits: 2,
    }).format(value)
  } catch {
    return String(Math.round(value * 100) / 100)
  }
}

function columnIndex(letters: string): number {
  let result = 0

  for (const letter of letters) {
    result = result * 26 + letter.charCodeAt(0) - 64
    if (result > 10000) return -1
  }

  return result - 1
}

function formulaBody(formula: string): string {
  const trimmed = formula.trim()
  return trimmed.startsWith('=') ? trimmed.slice(1).trim() : trimmed
}

export function validateFormula(
  formula: string,
  columnCount?: number,
): { ok: boolean; error?: string } {
  if (typeof formula !== 'string') {
    return { ok: false, error: 'not-a-string' }
  }

  const body = formulaBody(formula)

  if (!body) return { ok: false, error: 'empty' }
  if (body.length > MAX_FORMULA_LENGTH) return { ok: false, error: 'too-long' }

  // No quotes, property access, brackets, semicolons, HTML, or other syntax.
  if (!/^[0-9A-Za-z_\s+\-*/%^(),.=]+$/.test(body)) {
    return { ok: false, error: 'bad-characters' }
  }

  let depth = 0

  for (const char of body) {
    if (char === '(') {
      depth++
      if (depth > 24) return { ok: false, error: 'too-deep' }
    }

    if (char === ')') {
      depth--
      if (depth < 0) return { ok: false, error: 'unbalanced-parens' }
    }
  }

  if (depth !== 0) return { ok: false, error: 'unbalanced-parens' }

  // Only the first data row is addressable in a per-row formula.
  const references = body.match(/[A-Z]{1,3}[1-9]\d{0,3}/g) ?? []

  for (const reference of references) {
    const match = CELL_REF.exec(reference)
    if (!match) return { ok: false, error: 'invalid-cell-reference' }

    if (Number(match[2]) !== 1) {
      return { ok: false, error: 'row-out-of-range' }
    }

    if (columnCount != null && columnIndex(match[1]) >= columnCount) {
      return { ok: false, error: 'column-out-of-range' }
    }
  }

  return { ok: true }
}

function makeColumnVariables(
  row: readonly TableCell[],
  columns: readonly TableCol[],
): Record<string, number> {
  const variables: Record<string, number> = Object.create(null)

  columns.forEach((column, index) => {
    const name = String(column?.name ?? '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')

    if (!/^[a-z_][a-z0-9_]{0,39}$/.test(name)) return

    const value = toNum(row[index]?.v)
    if (value != null) variables[name] = value
  })

  return variables
}

export function evalTableFormula(
  formula: string,
  row: readonly TableCell[],
  columns: readonly TableCol[],
): number | null {
  if (!Array.isArray(row) || !Array.isArray(columns)) return null

  const validation = validateFormula(formula, columns.length)
  if (!validation.ok) return null

  const body = formulaBody(formula)
  const variables = makeColumnVariables(row, columns)

  // Replace cell references with numeric values only.
  const expanded = body.replace(
    /\b([A-Z]{1,3})([1-9]\d{0,3})\b/g,
    (_match, letters: string) => {
      const index = columnIndex(letters)

      if (index < 0 || index >= columns.length) return 'INVALID_CELL'

      const number = toNum(row[index]?.v)
      return number == null ? 'INVALID_CELL' : String(number)
    },
  )

  if (expanded.includes('INVALID_CELL')) return null

  // Do not allow an identifier to become a variable unless the column exists.
  const identifiers = expanded.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? []
  const allowedFunctions = new Set([
    'sqrt', 'abs', 'min', 'max', 'pow', 'round', 'floor', 'ceil',
  ])

  for (const identifier of identifiers) {
    const key = identifier.toLowerCase()

    if (
      !allowedFunctions.has(key) &&
      !Object.prototype.hasOwnProperty.call(variables, key)
    ) {
      return null
    }
  }

  return evalExpr(expanded, variables)
}

/**
 * Live-main restoration: the multi-row formula engine (Batch 1 port of
 * officeTableX.js, JD35). The gateway's LAE contract is multi-row —
 * =SUM/=AVG/=COUNT/=MIN/=MAX over a range, or arithmetic with cell
 * refs across rows (worker.js X_LAE_SYSTEM: first row is the header,
 * the total row is the LAST row, its SUM range covers the data rows;
 * the gateway normalizes every table to header-in-rows and shifts
 * refs). The delivered per-row evalTableFormula above rejects A2, so
 * it CANNOT evaluate a real gateway totals formula such as
 * =SUM(B2:B3) — TableView uses computeTable below for formula cells.
 * The single evaluator rule still holds: formula() evaluates through
 * evalExpr (laeEval is its alias); nothing here evals code.
 */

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
  const out = evalExpr(sub)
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
