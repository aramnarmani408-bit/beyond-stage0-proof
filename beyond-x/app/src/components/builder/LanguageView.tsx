import { useState } from 'react'
import { translate, checkGrammar, lookupWord, type Lang } from '../../lib/cap-language'
import { Box, Btn, Area, Input, Err, Note, LangPick } from './panel-ui'

/** Language studio: translate / grammar / word meaning. */

type Tab = 'translate' | 'grammar' | 'word'
const TAB_LABEL: Record<Tab, string> = { translate: 'ژباړه', grammar: 'ګرامر', word: 'کلمه' }

export default function LanguageView({ spec }: { spec: Record<string, unknown> }) {
  const [tab, setTab] = useState<Tab>('translate')
  const [text, setText] = useState(String(spec.prompt ?? ''))
  const [from, setFrom] = useState('auto')
  const [to, setTo] = useState<Lang>('en')
  const [lang, setLang] = useState<Lang>('ps')
  const [out, setOut] = useState('')
  const [detail, setDetail] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function go() {
    if (!text.trim()) {
      setErr('لومړی متن ولیکه.')
      return
    }
    setBusy(true)
    setErr('')
    setOut('')
    setDetail('')
    try {
      if (tab === 'translate') {
        const r = await translate(text, from as Lang | 'auto', to)
        setOut(r.translation)
      } else if (tab === 'grammar') {
        const r = await checkGrammar(text, lang)
        setOut(r.corrected)
        setDetail((r.rule ? 'قاعده: ' + r.rule + '\n' : '') + (r.explanation || ''))
      } else {
        const r = await lookupWord(text.trim(), lang)
        setOut(r.meaning)
        setDetail(
          (r.example ? 'بېلګه: ' + r.example + (r.example_translation ? ' — ' + r.example_translation : '') : '') +
            (r.source ? '\nسرچینه: ' + r.source : ''),
        )
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box title="ژبې — ژباړه، ګرامر، کلمه">
      <div className="flex flex-wrap gap-1">
        {(['translate', 'grammar', 'word'] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={
              'rounded-full px-3 py-1.5 text-xs ' +
              (tab === t ? 'bg-accent text-white' : 'border border-line bg-white text-ink dark:bg-[#3a3a3a] dark:text-white dark:border-[#555]')
            }
          >
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>
      {tab === 'translate' ? (
        <div className="flex items-center gap-2">
          <LangPick value={from} onChange={setFrom} auto />
          <span className="text-muted">→</span>
          <LangPick value={to} onChange={(v) => setTo(v as Lang)} />
        </div>
      ) : (
        <LangPick value={lang} onChange={(v) => setLang(v as Lang)} />
      )}
      {tab === 'word' ? (
        <Input value={text} onChange={setText} placeholder="کلمه ولیکه…" />
      ) : (
        <Area value={text} onChange={setText} placeholder="متن ولیکه…" rows={3} />
      )}
      <Btn primary onClick={go} disabled={busy}>
        {busy ? '…' : tab === 'translate' ? 'ژباړه' : tab === 'grammar' ? 'وګوره' : 'معنی وګوره'}
      </Btn>
      {err && <Err msg={err} />}
      {out && (
        <div className="rounded-xl bg-surface p-3 text-sm leading-relaxed text-ink dark:bg-[#3a3a3a] dark:text-white">
          {out}
        </div>
      )}
      {detail && (
        <p className="whitespace-pre-wrap text-xs leading-relaxed text-muted dark:text-[#a8a8a8]">{detail}</p>
      )}
      <Note>هره ژباړه/ګرامر/کلمه د ګیټوې له لارې کېږي — په ورځ کې ۵۰ ځله هره برخه.</Note>
    </Box>
  )
}
