import { useEffect, useRef, useState } from 'react'
import { codeGenerate } from '../../lib/cap-code'
import { saveBuilt, downloadText } from '../../lib/builder-store'
import { createRecord } from '../../lib/project-record'
import { recordFiles } from '../../lib/project-versions'
import { Box, Btn, Input, Area, Err, Note, CodeBlock } from './panel-ui'

/** Website builder: generate a working site, preview it live in-chat
 *  (sandboxed iframe, no same-origin), fix by re-generating with the
 *  change instruction, save / download / open full-screen. */

export default function WebsiteView({ spec }: { spec: Record<string, unknown> }) {
  const initial = String(spec.prompt ?? '')
  const [prompt, setPrompt] = useState(initial)
  // A gateway-supplied site (doing=website from living-answer, spec
  // {title, html}) renders directly — no generate call needed.
  const [html, setHtml] = useState(String(spec.html ?? ''))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [showCode, setShowCode] = useState(false)
  const [fixText, setFixText] = useState('')
  const [saved, setSaved] = useState(false)
  const started = useRef(false)

  async function generate(p: string, change?: string) {
    if (!p.trim()) {
      setErr('لومړی ولیکه چې کومه ویب پاڼه غواړې.')
      return
    }
    setBusy(true)
    setErr('')
    try {
      const full =
        'یو بشپړ یو-پاڼه ویب سایټ جوړ کړه (یوازې HTML + CSS + JavaScript، ' +
        'په یوه فایل کې، بهرني سرچینې مه کاروه، پښتو متن پکې ولیکه): ' +
        p +
        (change ? `\nبدلون: ${change}` : '')
      const r = await codeGenerate('generate', full, 'html')
      const next = r.patch || r.code || ''
      if (!next) throw new Error(r.reason || 'خالي ځواب — بیا هڅه وکړه')
      setHtml(next)
      setSaved(false)
      // R-3: always a fresh record for this builder's own output —
      // never reuse the global active project (that silently replaced
      // a workspace project's files with this single index.html).
      const rec = createRecord(title, 'website', p)
      recordFiles(rec.manifest.projectId, [{ path: 'index.html', content: next }])
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (html) return
    if (!started.current && initial.trim()) {
      started.current = true
      generate(initial)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function openFull() {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    window.open(URL.createObjectURL(blob), '_blank')
  }

  const title = String(spec.title ?? (prompt || 'ویب پاڼه')).slice(0, 60)

  return (
    <Box title="ویب پاڼه جوړونه">
      <Area value={prompt} onChange={setPrompt} placeholder="کومه ویب پاڼه غواړې؟ مثلاً: زما د شعرونو کتابتون لپاره یوه ساده ویب پاڼه" rows={2} />
      <div className="flex flex-wrap gap-2">
        <Btn primary onClick={() => generate(prompt)} disabled={busy}>
          {busy ? 'جوړېږي…' : html ? 'بیا جوړه کړه' : 'ویب پاڼه جوړه کړه'}
        </Btn>
        {html && (
          <>
            <Btn onClick={openFull}>بشپړ وګوره</Btn>
            <Btn onClick={() => setShowCode(!showCode)}>{showCode ? 'کوډ پټ کړه' : 'کوډ وګوره'}</Btn>
            <Btn
              onClick={() => {
                saveBuilt({ kind: 'website', title, content: html })
                setSaved(true)
              }}
              disabled={saved}
            >
              {saved ? 'خوندي شوه ✓' : 'خوندي کړه'}
            </Btn>
            <Btn onClick={() => downloadText('website.html', html)}>ډاونلوډ</Btn>
          </>
        )}
      </div>
      {err && <Err msg={err} />}
      {html && (
        <iframe
          title={title}
          srcDoc={html}
          sandbox="allow-scripts"
          className="h-[420px] w-full rounded-xl border border-line bg-white"
        />
      )}
      {html && showCode && <CodeBlock code={html} lang="HTML" />}
      {html && (
        <div className="flex gap-2">
          <Input value={fixText} onChange={setFixText} placeholder="څه بدلون غواړې؟ مثلاً: رنګ شین کړه" />
          <Btn
            onClick={() => {
              if (fixText.trim()) generate(prompt, fixText)
            }}
            disabled={busy || !fixText.trim()}
          >
            سمول
          </Btn>
        </div>
      )}
      <Note>
        دا یو ریښتینی کارکوونکی سایټ دی، نه یوازې متن — په خوندي چوکاټ کې
        ښودل کېږي. د سایټ بشپړول د ګیټوې په نوي «website» ډول پورې اړه لري
        (ګیټوې ځانګړتیا: jd38-website-gateway-spec.md).
      </Note>
    </Box>
  )
}
