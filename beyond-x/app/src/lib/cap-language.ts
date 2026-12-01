import { capCall } from './cap-core'

/** Language clients (gateway §3). Langs: ps, en, fa, ar, ur; translate
 *  also accepts from "auto" (resolved client-side: Arabic script → ps,
 *  Latin → en, else ps — the vanilla langOf rule). Cap 50/day/IP each. */

export type Lang = 'ps' | 'en' | 'fa' | 'ar' | 'ur'

function detectLang(text: string): Lang {
  if (/[\u0600-\u06FF]/.test(text)) return 'ps'
  if (/[A-Za-z]/.test(text)) return 'en'
  return 'ps'
}

export interface TranslateResult {
  translation: string
  from: string
  to: string
  lane?: string
  reason?: string
}
export async function translate(
  text: string,
  from: Lang | 'auto',
  to: Lang,
): Promise<TranslateResult> {
  const f = from === 'auto' ? detectLang(text) : from
  const r = await capCall<TranslateResult>('POST', '/language/translate', {
    text,
    from: f,
    to,
  })
  if (!r.translation) throw new Error('Failed: ' + (r.reason || 'empty translation'))
  return r
}

export interface GrammarResult {
  corrected: string
  rule: string
  explanation: string
  lane?: string
  reason?: string
}
export async function checkGrammar(text: string, lang: Lang = 'ps'): Promise<GrammarResult> {
  const r = await capCall<GrammarResult>('POST', '/language/grammar', { text, lang })
  if (!r.corrected) throw new Error('Failed: ' + (r.reason || 'no correction'))
  return r
}

export interface WordResult {
  word: string
  lang: string
  meaning: string
  meaning_lang: string
  example: string
  example_translation: string
  source: string
  lane?: string
  reason?: string
}
export async function lookupWord(word: string, lang: Lang = 'ps'): Promise<WordResult> {
  const r = await capCall<WordResult>('POST', '/language/word', { word, lang })
  if (!r.meaning) throw new Error('Failed: ' + (r.reason || 'no meaning'))
  return r
}
