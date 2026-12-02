import { useEffect, useState } from 'react'
import { codeGenerate, codeLanguages, type CodeLanguage } from '../../lib/cap-code'
import { LANG_NAMES, RUNNABLE, fileExt } from '../../lib/code-langs'
import { saveBuilt, downloadText } from '../../lib/builder-store'
import { recordCodeFile } from '../../lib/project-versions'
import { renderMarkdown } from '../../lib/markdown'
import { Box, Btn, Area, Err, CodeBlock } from './panel-ui'
import CodeRun from './CodeRun'
import LangSelect from './LangSelect'

/** Programming: generate / explain / fix / convert + run + fix. */

type Task = 'generate' | 'explain' | 'fix' | 'convert'
const LABEL: Record<Task, string> = {
  generate: 'لیکل',
  explain: 'تشریح',
  fix: 'سمول',
  convert: 'بدلول',
}
const TAB = 'rounded-full px-3 py-1.5 text-xs '
const TAB_OFF =
  'border border-line bg-white text-ink dark:bg-[#3a3a3a] dark:text-white dark:border-[#555]'

export default function CodeView({ spec }: { spec: Record<string, unknown> }) {
  const [task, setTask] = useState<Task>('generate')
  const [lang, setLang] = useState('python')
  const [target, setTarget] = useState('javascript')
  const [prompt, setPrompt] = useState(String(spec.prompt ?? ''))
  const [code, setCode] = useState('')
  const [explanation, setExplanation] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [langs, setLangs] = useState<CodeLanguage[] | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let alive = true
    codeLanguages()
      .then((r) => alive && setLangs(r.languages.length ? r.languages : null))
      .catch(() => alive && setLangs(null))
    return () => {
      alive = false
    }
  }, [])

  async function generate(fixFromRun?: string) {
    const text = fixFromRun
      ? `دا تېروتنه سمه کړه: ${fixFromRun}\n\n${code.slice(0, 3000)}`
      : task === 'fix'
        ? `${prompt || 'دا کوډ سم کړه'}\n\n${code.slice(0, 3000)}`
        : prompt
    if (!text.trim()) {
      setErr('لومړی ولیکه چې څه کوډ غواړې.')
      return
    }
    setBusy(true)
    setErr('')
    try {
      const r = await codeGenerate(
        fixFromRun ? 'fix' : task,
        text,
        lang,
        task === 'convert' ? target : undefined,
      )
      const next = r.patch || r.code || ''
      if (!next && !r.explanation) throw new Error(r.reason || 'خالي ځواب')
      if (next) setCode(next)
      setExplanation(r.explanation || '')
      setSaved(false)
      if (next) recordCodeFile(lang, next, prompt)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box title="پروګرام جوړونه">
      <div className="flex flex-wrap gap-1">
        {(['generate', 'explain', 'fix', 'convert'] as Task[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTask(t)}
            className={TAB + (task === t ? 'bg-accent text-white' : TAB_OFF)}
          >
            {LABEL[t]}
          </button>
        ))}
      </div>
      <LangSelect
        lang={lang}
        setLang={setLang}
        target={target}
        setTarget={setTarget}
        convert={task === 'convert'}
        langs={langs}
      />
      <Area value={prompt} onChange={setPrompt} placeholder="څه کوډ غواړې؟" rows={3} />
      <div className="flex flex-wrap gap-2">
        <Btn primary onClick={() => generate()} disabled={busy}>
          {busy ? 'لیکي…' : 'کوډ ولیکه'}
        </Btn>
        {code && (
          <>
            <Btn
              onClick={() => {
                saveBuilt({ kind: 'code', title: (prompt || lang + ' کوډ').slice(0, 60), content: code, lang })
                setSaved(true)
              }}
              disabled={saved}
            >
              {saved ? 'خوندي شو ✓' : 'خوندي کړه'}
            </Btn>
            <Btn onClick={() => downloadText('main.' + fileExt(lang), code, 'text/plain')}>ډاونلوډ</Btn>
            <Btn
              onClick={() => {
                navigator.clipboard?.writeText(code).catch(() => undefined)
              }}
            >
              کاپي
            </Btn>
          </>
        )}
      </div>
      {err && <Err msg={err} />}
      {code && <CodeBlock code={code} lang={LANG_NAMES[lang] ?? lang} />}
      {explanation && (
        <div className="text-sm leading-relaxed text-ink dark:text-white">{renderMarkdown(explanation)}</div>
      )}
      {code && (langs?.find((l) => l.id === lang)?.runnable ?? RUNNABLE.includes(lang)) && (
        <CodeRun code={code} lang={lang} onFix={generate} />
      )}
    </Box>
  )
}
