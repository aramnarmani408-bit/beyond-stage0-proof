/** Living-answer doing specs — shapes taken from the gateway prompt
 *  (worker.js X_LAE_SYSTEM, line ~728) + xLaeValidSpec. The gateway
 *  downgrades an invalid spec to {type:"none"}; renderers here must
 *  still defend against malformed specs (never crash the chat). */

export interface CalcVar { key: string; label: string; value: number }
export interface CalcOutput { key: string; label: string; expr: string }
export interface CalculatorSpec { vars: CalcVar[]; outputs: CalcOutput[] }
export interface DiagramSpec {
  shape: 'rect' | 'square' | 'circle' | 'triangle'
  w: number
  h: number
}
export interface QuizQuestion { q: string; options: string[]; answer: number }
export interface QuizSpec { questions: QuizQuestion[] }
export interface DocMark {
  b?: boolean
  i?: boolean
  u?: boolean
  c?: string | null
  hl?: boolean
}
export interface DocBlock {
  k: 'p' | 'h1' | 'h2' | 'h3' | 'ul' | 'ol' | 'quote' | 'code' | 'math'
  text: string
  marks?: DocMark
}
export interface DocumentSpec { title: string; blocks: DocBlock[] }
export interface TableCol { name: string; type: 'text' | 'number' | 'money' | 'date' }
export interface TableCell { v: string | number; f?: string | null }
export interface TableSpec {
  title: string
  cols: TableCol[]
  rows: TableCell[][]
  totals?: boolean
  sortCol?: number | null
  sortDir?: 1 | -1
}
export interface Slide { title: string; bullets: string[]; imagePrompt?: string | null }
export interface SlidesSpec {
  title: string
  slides: Slide[]
  videoRequested?: boolean
}
export interface Lesson { title: string; text?: string; bullets?: string[] }
export interface CourseSpec {
  title: string
  lessons: Lesson[]
  questions?: QuizQuestion[]
  engineUrl?: string
}
export type LaeSpec =
  | CalculatorSpec
  | DiagramSpec
  | QuizSpec
  | DocumentSpec
  | TableSpec
  | SlidesSpec
  | CourseSpec
export interface LaeDoing { type: string; spec?: LaeSpec | null }

export function isObj(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === 'object' && !Array.isArray(x)
}

export function asDoing(type: string | null | undefined, spec: unknown): LaeDoing | null {
  if (!type || type === 'none' || type === 'error') return null
  return { type, spec: isObj(spec) ? (spec as unknown as LaeSpec) : null }
}
