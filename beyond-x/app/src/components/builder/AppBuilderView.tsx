import { useState } from 'react'
import { codeGenerate } from '../../lib/cap-code'
import { saveBuilt } from '../../lib/builder-store'
import { createRecord } from '../../lib/project-record'
import { recordFiles } from '../../lib/project-versions'
import { Box, Btn, Input, Area, Err, Note } from './panel-ui'
import ApkSection from './ApkSection'

/** APK builder: describe an app → generate it → preview live. The
 *  preview is the end of building. The APK is a SEPARATE, explicit
 *  step (JD40 R1) — see ApkSection. The single-file HTML generator is
 *  the Stage 0 baseline and keeps working. */

export default function AppBuilderView({ spec }: { spec: Record<string, unknown> }) {
  const [name, setName] = useState('')
  const [desc, setDesc] = useState(String(spec.prompt ?? ''))
  const [html, setHtml] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [preview, setPreview] = useState(false)
  const [saved, setSaved] = useState(false)
  const [version, setVersion] = useState(1)
  const [projectId, setProjectId] = useState('')

  async function generate() {
    if (!desc.trim()) {
      setErr('لومړی ولیکه چې کوم اپ غواړې.')
      return
    }
    setBusy(true)
    setErr('')
    try {
      const full =
        'یو بشپړ یو-پاڼه ویب اپ جوړ کړه (یو فایل: HTML+CSS+JS، بهرني سرچینې مه کاروه، پښتو متن): ' +
        desc
      const r = await codeGenerate('generate', full, 'html')
      const next = r.patch || r.code || ''
      if (!next) throw new Error(r.reason || 'خالي ځواب — بیا هڅه وکړه')
      setHtml(next)
      setPreview(true)
      setSaved(false)
      // R-3: always a fresh record for this builder's own output —
      // never reuse the global active project (that silently replaced
      // a workspace project's files with this single index.html).
      const rec = createRecord(name.trim() || 'زما اپ', 'app', desc)
      setProjectId(rec.manifest.projectId)
      const saved_rec = recordFiles(rec.manifest.projectId, [{ path: 'index.html', content: next }])
      if (saved_rec) setVersion(saved_rec.manifest.version)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box title="اپ جوړول → APK">
      <Input value={name} onChange={setName} placeholder="د اپ نوم (مثلاً: زما شعرونه)" />
      <Area value={desc} onChange={setDesc} placeholder="اپ څه وکړي؟ مثلاً: یو اپ چې زما شعرونه وښيي، لټون ولري" rows={3} />
      <div className="flex flex-wrap gap-2">
        <Btn primary onClick={generate} disabled={busy}>
          {busy ? 'جوړېږي…' : html ? 'بیا جوړ کړه' : 'اپ جوړ کړه'}
        </Btn>
        {preview && html && (
          <Btn
            onClick={() => {
              saveBuilt({ kind: 'app', title: (name || 'زما اپ').slice(0, 60), content: html })
              setSaved(true)
            }}
            disabled={saved}
          >
            {saved ? 'خوندي شو ✓' : 'خوندي کړه'}
          </Btn>
        )}
      </div>
      {err && <Err msg={err} />}
      {html && preview && (
        <iframe
          title={name || 'اپ'}
          srcDoc={html}
          sandbox="allow-scripts"
          className="h-[420px] w-full rounded-xl border border-line bg-white"
        />
      )}
      {html && preview && <ApkSection name={name} desc={desc} html={html} version={version} projectId={projectId} />}
      <Note>اپ لومړی ژوندی جوړېږي او ښودل کېږي؛ APK یوازې ستا په تایید جوړېږي — هماغه لاره چې د BEYOND X خپل APK ترې جوړېږي.</Note>
    </Box>
  )
}
