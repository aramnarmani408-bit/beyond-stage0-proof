/**
 * Living Answer Engine contracts.
 *
 * These types describe the existing gateway's structured response.
 * The UI validates unknown runtime data before rendering it.
 */

export interface CalcVar {
  key: string
  label: string
  value: number
}

export interface CalcOutput {
  key: string
  label: string
  expr: string
}

export interface CalculatorSpec {
  vars: CalcVar[]
  outputs: CalcOutput[]
}

export interface DiagramSpec {
  shape: 'rect' | 'square' | 'circle' | 'triangle'
  w: number
  h: number
}

export interface QuizQuestion {
  q: string
  options: string[]
  answer: number
}

export interface QuizSpec {
  questions: QuizQuestion[]
}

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

export interface DocumentSpec {
  title: string
  blocks: DocBlock[]
}

export interface TableCol {
  name: string
  type: 'text' | 'number' | 'money' | 'date'
}

export interface TableCell {
  v: string | number
  f?: string | null
}

export interface TableSpec {
  title: string
  cols: TableCol[]
  rows: TableCell[][]
  totals?: boolean
  sortCol?: number | null
  sortDir?: 1 | -1
}

export interface Slide {
  title: string
  bullets: string[]
  imagePrompt?: string | null
}

export interface SlidesSpec {
  title: string
  slides: Slide[]
  videoRequested?: boolean
}

export interface Lesson {
  title: string
  text?: string
  bullets?: string[]
}

export type CourseState = 'created' | 'not_created' | 'available_on_request'

export const COURSE_BUILD_EVENT = 'beyondx:build-course'

export interface CourseSpec {
  title: string
  lessons: Lesson[]
  questions?: QuizQuestion[]
  engineUrl?: string
  state?: CourseState
}

export interface LongExplanation {
  content: string
  sections?: Array<{
    heading?: string
    content: string
  }>
}

export type LaeSpec =
  | CalculatorSpec
  | DiagramSpec
  | QuizSpec
  | DocumentSpec
  | TableSpec
  | SlidesSpec
  | CourseSpec

export interface LaeDoing {
  type: string
  spec?: LaeSpec | null
}

export interface LaePayload {
  direct?: string
  understanding?: unknown
  claims?: unknown[]
  doing?: LaeDoing | null
  next?: unknown
  [key: string]: unknown
}

export interface GatewayLivingAnswerResponse {
  request_id?: string
  status?: string
  response?: {
    id?: string
    type?: string
    text?: string
    lae?: LaePayload | null
    language?: string
    identity?: string
    citations?: unknown[]
    attachments?: unknown[]
  }
  execution?: Record<string, unknown>
  intelligence?: Record<string, unknown>
  usage?: Record<string, unknown>
  error?: unknown
}

export function isObj(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function cleanText(value: unknown, max = 12000): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function cleanSections(value: unknown): LongExplanation['sections'] {
  if (!Array.isArray(value)) return []

  return value
    .filter((section): section is Record<string, unknown> =>
      isObj(section) && typeof section.content === 'string' && !!section.content.trim(),
    )
    .slice(0, 12)
    .map((section) => ({
      heading: cleanText(section.heading, 200),
      content: cleanText(section.content, 6000),
    }))
}

export function asLongExplanation(value: unknown): LongExplanation | null {
  if (typeof value === 'string') {
    const content = cleanText(value)
    return content ? { content } : null
  }

  if (!isObj(value)) return null

  const content = cleanText(value.content)
  if (!content) return null

  return {
    content,
    sections: cleanSections(value.sections),
  }
}

function validSpecForType(type: string, spec: Record<string, unknown>): boolean {
  switch (type) {
    case 'calculator':
      return Array.isArray(spec.vars) && Array.isArray(spec.outputs)
    case 'diagram':
      return ['rect', 'square', 'circle', 'triangle'].includes(String(spec.shape))
    case 'quiz':
      return Array.isArray(spec.questions)
    case 'document':
      return Array.isArray(spec.blocks)
    case 'table':
      return Array.isArray(spec.cols) && Array.isArray(spec.rows)
    case 'slides':
      return Array.isArray(spec.slides)
    case 'course':
      return Array.isArray(spec.lessons)
    default:
      return false
  }
}

/**
 * Backward-compatible conversion used by MessageBubble:
 * asDoing(message.doing, message.doingSpec)
 */
export function asDoing(
  type: string | null | undefined,
  spec: unknown,
): LaeDoing | null {
  if (!type || type === 'none' || type === 'error') return null
  if (!isObj(spec) || !validSpecForType(type, spec)) return null

  return {
    type,
    spec: spec as unknown as LaeSpec,
  }
}

/** Extract a doing object when a payload already contains one. */
export function asLaeDoing(value: unknown): LaeDoing | null {
  if (!isObj(value) || typeof value.type !== 'string') return null
  return asDoing(value.type, value.spec)
}

/** Safely reads a structured LAE response without changing its gateway shape. */
export function asLaePayload(value: unknown): LaePayload | null {
  if (!isObj(value)) return null

  const doing = asLaeDoing(value.doing)

  // Fix vs delivered: the delivered spread kept the RAW doing even when
  // asLaeDoing rejected it ({...value} re-added value.doing), so an
  // invalid doing survived a function documented as safe. The raw
  // doing is dropped unless it validates.
  const { doing: _rawDoing, ...rest } = value

  return {
    ...rest,
    ...(doing ? { doing } : {}),
  }
}
