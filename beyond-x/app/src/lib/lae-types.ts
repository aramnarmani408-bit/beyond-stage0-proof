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
/** Q2 (JD35): a course doing carries one of three states. `created`
 *  = the course was actually built in this answer; `available_on_request`
 *  = planned, buildable on request, not built now; `not_created` = no
 *  course exists yet. The direct line must never claim a course is ready
 *  unless its state is `created`. Absent (legacy) means `created`. */
export type CourseState = 'created' | 'not_created' | 'available_on_request'
/** Channel for the build-on-request button (CourseView → AppViews).
 *  A window event, not prop threading: threading through MessageBubble
 *  would push it over the publishsourcefiles envelope limit. */
export const COURSE_BUILD_EVENT = 'beyondx:build-course'
export interface CourseSpec {
  title: string
  lessons: Lesson[]
  questions?: QuizQuestion[]
  engineUrl?: string
  state?: CourseState
}
/** Q1 (JD35): the optional structured long explanation. The gateway
 *  normalizes it (object {content, sections} or a plain string);
 *  absent means the old style — render nothing extra. */
export interface LongExplanation {
  content: string
  sections?: Array<{ heading?: string; content: string }>
}
export function asLongExplanation(x: unknown): LongExplanation | null {
  if (!x) return null
  if (typeof x === 'string') {
    const c = x.trim()
    return c ? { content: c } : null
  }
  if (!isObj(x) || typeof x.content !== 'string' || !x.content.trim()) return null
  const sections = Array.isArray(x.sections)
    ? x.sections
        .filter((s): s is Record<string, unknown> => isObj(s) && typeof s.content === 'string' && !!s.content.trim())
        .slice(0, 12)
        .map((s) => ({
          heading: typeof s.heading === 'string' ? s.heading.slice(0, 200) : '',
          content: (s.content as string).trim().slice(0, 6000),
        }))
    : []
  return { content: x.content.trim().slice(0, 12000), sections }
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
