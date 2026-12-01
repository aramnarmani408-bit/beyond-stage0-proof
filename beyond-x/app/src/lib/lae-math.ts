/** Port of the old app's laemath.js: safe evaluator + - * / ^ (right-assoc),
 *  no parens, no eval, ≤60 chars. Eastern Arabic digits + Unicode
 *  superscripts normalize to ASCII before evaluation. */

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

/** Number → Eastern Arabic digits, max 2 decimals (display only). */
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

export function laeEval(expr: string): number | null {
  const s = supAscii(
    laeDigits(expr || '')
      .replace(/\s+/g, '')
      .replace(/×/g, '*')
      .replace(/÷/g, '/'),
  )
  if (!s || s.length > 60 || !/^[0-9+\-*/.^]+$/.test(s)) return null
  const nums: number[] = []
  const ops: string[] = []
  let cur = ''
  for (const c of s) {
    if ('+-*/^'.includes(c)) {
      if (cur === '' && c === '-') { cur = '-'; continue }
      if (cur === '' || cur === '-') return null
      const v = parseFloat(cur)
      if (isNaN(v)) return null
      nums.push(v)
      ops.push(c)
      cur = ''
    } else cur += c
  }
  if (cur === '' || cur === '-') return null
  const last = parseFloat(cur)
  if (isNaN(last)) return null
  nums.push(last)
  let p = nums.slice()
  let po = ops.slice()
  for (let h = po.length - 1; h >= 0; h--) {
    if (po[h] === '^') {
      const pw = Math.pow(p[h], p[h + 1])
      if (!isFinite(pw)) return null
      p.splice(h, 2, pw)
      po.splice(h, 1)
    }
  }
  const n2 = [p[0]]
  const o2: string[] = []
  for (let j = 0; j < po.length; j++) {
    if (po[j] === '*' || po[j] === '/') {
      if (po[j] === '/' && p[j + 1] === 0) return null
      n2[n2.length - 1] = po[j] === '*' ? n2[n2.length - 1] * p[j + 1] : n2[n2.length - 1] / p[j + 1]
    } else { o2.push(po[j]); n2.push(p[j + 1]) }
  }
  let v = n2[0]
  for (let k = 0; k < o2.length; k++) v = o2[k] === '+' ? v + n2[k + 1] : v - n2[k + 1]
  if (!isFinite(v)) return null
  return Math.round(v * 1000000) / 1000000
}
