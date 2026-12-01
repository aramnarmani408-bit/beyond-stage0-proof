import type { CodeLanguage } from '../../lib/cap-code'
import { LANG_NAMES, FALLBACK_LANGS, RUNNABLE } from '../../lib/code-langs'

/** Language pickers for the code view (main + convert target).
 *  Server data first (name + runnable flag); static fallback if the
 *  languages route fails. */

const SEL =
  'rounded-xl border border-line bg-white px-2 py-2 text-sm dark:bg-[#3a3a3a] dark:text-white dark:border-[#555]'

const FALLBACK: CodeLanguage[] = FALLBACK_LANGS.map((id) => ({
  id,
  name: LANG_NAMES[id] ?? id,
  found: true,
  version: null,
  runnable: RUNNABLE.includes(id),
}))

export default function LangSelect({
  lang,
  setLang,
  target,
  setTarget,
  convert,
  langs,
}: {
  lang: string
  setLang: (v: string) => void
  target: string
  setTarget: (v: string) => void
  convert: boolean
  langs: CodeLanguage[] | null
}) {
  const list = langs && langs.length ? langs : FALLBACK
  return (
    <div className="flex gap-2">
      <select value={lang} onChange={(e) => setLang(e.target.value)} className={SEL}>
        {list.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
            {l.runnable ? ' ✓' : ''}
          </option>
        ))}
      </select>
      {convert && (
        <select value={target} onChange={(e) => setTarget(e.target.value)} className={SEL}>
          {FALLBACK.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}
