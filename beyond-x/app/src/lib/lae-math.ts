/**
 * Safe mathematical expression evaluator.
 *
 * Supported:
 * + - * / % ^, parentheses, unary signs
 * sqrt, abs, min, max, pow, round, floor, ceil
 *
 * No eval(), Function(), dynamic code, or external dependency.
 */

export function fmt(value: number): string {
  if (!Number.isFinite(value)) return '—'
  const rounded = Math.round((value + Number.EPSILON) * 10000) / 10000
  return String(rounded)
}

/**
 * Live-main restoration (Batch 1 laemath.js): Pashto / Eastern Arabic
 * digits, the Arabic decimal separator, Unicode superscripts and
 * ×/÷ normalize to ASCII before evaluation. The delivered rewrite
 * dropped this — a user typing ۲+۳ or 2² got null. Kept verbatim
 * from live main so gateway-validated exprs evaluate the same here.
 */
const DIGITS: Record<string, string> = {
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '٫': '.',
}
const EA = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻'
const SUP_A = '0123456789+-'

export function laeDigits(s: string): string {
  let out = ''
  for (const c of s || '') out += DIGITS[c] || c
  return out
}

/** Number → Eastern Arabic digits, max 2 decimals (display only). Live main. */
export function laeFmt(v: number): string {
  const r = Math.round(v * 100) / 100
  let out = ''
  for (const c of String(r)) out += c >= '0' && c <= '9' ? EA[c.charCodeAt(0) - 48] : c
  return out
}

function supAscii(s: string): string {
  return s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g, (m) => {
    let o = '^'
    for (const c of m) o += SUP_A.charAt(SUP.indexOf(c))
    return o
  })
}

function normalizeExpr(expression: string): string {
  return supAscii(
    laeDigits(expression)
      .replace(/×/g, '*')
      .replace(/÷/g, '/'),
  )
}

type MathFunction = (...args: number[]) => number

const FUNCTIONS: Record<string, MathFunction> = {
  sqrt: (x) => Math.sqrt(x),
  abs: (x) => Math.abs(x),
  min: (...values) => Math.min(...values),
  max: (...values) => Math.max(...values),
  pow: (a, b) => Math.pow(a, b),
  // round(x) or round(x, decimals): the delivered table-formula
  // docstring promises =round(A1*1.05, 2), but the delivered arity
  // check only allowed 1 argument, so the documented example returned
  // null. Fixed to accept the optional decimals argument.
  round: (x, d = 0) => {
    const places = Number.isFinite(d) ? Math.max(0, Math.min(10, Math.trunc(d))) : 0
    const f = 10 ** places
    return Math.round(x * f) / f
  },
  floor: (x) => Math.floor(x),
  ceil: (x) => Math.ceil(x),
}

const MAX_EXPRESSION_LENGTH = 240
const MAX_TOKENS = 160
const MAX_DEPTH = 32
const MAX_ABS_RESULT = 1e100

type Token =
  | { type: 'number'; value: number }
  | { type: 'identifier'; value: string }
  | { type: 'operator'; value: string }
  | { type: 'left' }
  | { type: 'right' }
  | { type: 'comma' }

function tokenize(source: string): Token[] | null {
  if (source.length > MAX_EXPRESSION_LENGTH) return null

  const tokens: Token[] = []
  let index = 0

  while (index < source.length) {
    const char = source[index]

    if (/\s/.test(char)) {
      index++
      continue
    }

    const numberMatch = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i.exec(source.slice(index))
    if (numberMatch) {
      const value = Number(numberMatch[0])
      if (!Number.isFinite(value)) return null

      tokens.push({ type: 'number', value })
      index += numberMatch[0].length
      continue
    }

    const identifierMatch = /^[A-Za-z_][A-Za-z0-9_]*/.exec(source.slice(index))
    if (identifierMatch) {
      tokens.push({ type: 'identifier', value: identifierMatch[0] })
      index += identifierMatch[0].length
      continue
    }

    if ('+-*/%^'.includes(char)) {
      tokens.push({ type: 'operator', value: char })
      index++
      continue
    }

    if (char === '(') {
      tokens.push({ type: 'left' })
      index++
      continue
    }

    if (char === ')') {
      tokens.push({ type: 'right' })
      index++
      continue
    }

    if (char === ',') {
      tokens.push({ type: 'comma' })
      index++
      continue
    }

    return null
  }

  return tokens.length <= MAX_TOKENS ? tokens : null
}

class Parser {
  private index = 0
  private depth = 0

  constructor(
    private readonly tokens: Token[],
    private readonly vars: Record<string, number>,
  ) {}

  private peek(): Token | undefined {
    return this.tokens[this.index]
  }

  private take(): Token | undefined {
    return this.tokens[this.index++]
  }

  private enter(): void {
    this.depth++
    if (this.depth > MAX_DEPTH) throw new Error('expression-too-deep')
  }

  private leave(): void {
    this.depth--
  }

  parse(): number {
    const value = this.parseExpression()

    if (this.index !== this.tokens.length) {
      throw new Error('unexpected-token')
    }

    return this.checked(value)
  }

  private checked(value: number): number {
    if (!Number.isFinite(value) || Math.abs(value) > MAX_ABS_RESULT) {
      throw new Error('invalid-result')
    }
    return value
  }

  private parseExpression(): number {
    let value = this.parseTerm()

    while (true) {
      const token = this.peek()
      if (token?.type !== 'operator' || (token.value !== '+' && token.value !== '-')) break

      this.take()
      const right = this.parseTerm()
      value = this.checked(token.value === '+' ? value + right : value - right)
    }

    return value
  }

  private parseTerm(): number {
    let value = this.parseUnary()

    while (true) {
      const token = this.peek()
      if (token?.type !== 'operator' || !['*', '/', '%'].includes(token.value)) break

      this.take()
      const right = this.parseUnary()

      if ((token.value === '/' || token.value === '%') && right === 0) {
        throw new Error('division-by-zero')
      }

      if (token.value === '*') value *= right
      else if (token.value === '/') value /= right
      else value %= right

      value = this.checked(value)
    }

    return value
  }

  private parseUnary(): number {
    const token = this.peek()

    if (token?.type === 'operator' && (token.value === '+' || token.value === '-')) {
      this.take()
      const value = this.parseUnary()
      return this.checked(token.value === '-' ? -value : value)
    }

    return this.parsePower()
  }

  private parsePower(): number {
    const base = this.parsePrimary()
    const token = this.peek()

    if (token?.type === 'operator' && token.value === '^') {
      this.take()
      const exponent = this.parseUnary()
      return this.checked(Math.pow(base, exponent))
    }

    return base
  }

  private parsePrimary(): number {
    this.enter()

    try {
      const token = this.take()

      if (!token) throw new Error('missing-value')

      if (token.type === 'number') return token.value

      if (token.type === 'left') {
        const value = this.parseExpression()
        if (this.take()?.type !== 'right') throw new Error('missing-close-paren')
        return value
      }

      if (token.type === 'identifier') {
        const name = token.value
        const next = this.peek()

        if (next?.type === 'left') {
          this.take()
          const args: number[] = []

          if (this.peek()?.type !== 'right') {
            args.push(this.parseExpression())

            while (this.peek()?.type === 'comma') {
              this.take()
              args.push(this.parseExpression())
            }
          }

          if (this.take()?.type !== 'right') throw new Error('missing-close-paren')

          const fn = FUNCTIONS[name.toLowerCase()]
          if (!fn) throw new Error('unknown-function')

          const arityValid =
            name.toLowerCase() === 'min' || name.toLowerCase() === 'max'
              ? args.length >= 1 && args.length <= 12
              : name.toLowerCase() === 'pow'
                ? args.length === 2
                : name.toLowerCase() === 'round'
                  ? args.length >= 1 && args.length <= 2
                  : args.length === 1

          if (!arityValid) throw new Error('invalid-function-arguments')

          return this.checked(fn(...args))
        }

        if (!Object.prototype.hasOwnProperty.call(this.vars, name)) {
          throw new Error('unknown-variable')
        }

        const value = this.vars[name]
        if (!Number.isFinite(value)) throw new Error('invalid-variable')
        return value
      }

      throw new Error('invalid-primary')
    } finally {
      this.leave()
    }
  }
}

export function evalExpr(
  expression: string,
  variables: Record<string, number> = {},
): number | null {
  if (typeof expression !== 'string' || !expression.trim()) return null

  // Live-main behaviour: normalize Eastern Arabic digits, Unicode
  // superscripts and ×/÷ before tokenizing (see laeDigits above).
  const tokens = tokenize(normalizeExpr(expression))
  if (!tokens) return null

  const safeVariables: Record<string, number> = {}

  for (const [key, value] of Object.entries(variables)) {
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,39}$/.test(key)) continue
    if (typeof value !== 'number' || !Number.isFinite(value)) continue
    safeVariables[key] = value
  }

  try {
    return new Parser(tokens, safeVariables).parse()
  } catch {
    return null
  }
}

/** Compatibility alias. evalExpr remains the single implementation. */
export const laeEval = evalExpr
