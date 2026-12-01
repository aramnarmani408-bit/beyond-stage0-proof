import { useState } from 'react'
import { codeGenerate } from '../../lib/cap-code'
import { appBuildRequest, pollAppBuild, type AppBuildStatus } from '../../lib/cap-appbuild'
import { saveBuilt } from '../../lib/builder-store'
import { Box, Btn, Input, Area, Err, Note } from './panel-ui'
import AppBuildStatusView, { type BuildStep } from './AppBuildStatus'

/** APK builder: describe an app → generate it → preview live →
 *  build APK → status → download link. The build backend is a
 *  separate spec (jd38-appbuild-backend-spec.md) the parent wires;
 *  until it lands, the "build APK" step shows the honest pending state. */

export default function AppBuilderView({ spec }: { spec: Record<string, unknown> }) {
  const [name, setName] = useState('')
  const [desc, setDesc] = useState(String(spec.prompt ?? ''))
  const [html, setHtml] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [step, setStep] = useState<BuildStep>('describe')
  const [build, setBuild] = useState<AppBuildStatus | null>(null)
  const [saved, setSaved] = useState(false)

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
      setStep('preview')
      setSaved(false)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  async function buildApk() {
    const appName = name.trim() || 'زما اپ'
    setBusy(true)
    setErr('')
    setStep('building')
    try {
      const r = await appBuildRequest(appName, desc, [{ path: 'index.html', content: html }])
      const s = await pollAppBuild(r.build_id, setBuild)
      setBuild(s)
      setStep(s.status === 'ready' ? 'done' : 'building')
      if (s.status === 'failed') setErr(s.reason || 'جوړول ناکام شول')
    } catch (e) {
      if (e instanceof Error && /NotFound|404/.test(e.message)) setStep('pending')
      else {
        setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
        setStep('preview')
      }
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
        {step === 'preview' && html && (
          <>
            <Btn
              onClick={() => {
                saveBuilt({ kind: 'app', title: (name || 'زما اپ').slice(0, 60), content: html })
                setSaved(true)
              }}
              disabled={saved}
            >
              {saved ? 'خوندي شو ✓' : 'خوندي کړه'}
            </Btn>
            <Btn primary onClick={buildApk} disabled={busy}>
              APK جوړ کړه
            </Btn>
          </>
        )}
      </div>
      {err && <Err msg={err} />}
      {html && step !== 'describe' && (
        <iframe
          title={name || 'اپ'}
          srcDoc={html}
          sandbox="allow-scripts"
          className="h-[420px] w-full rounded-xl border border-line bg-white"
        />
      )}
      <AppBuildStatusView step={step} build={build} name={name} />
      <Note>اپ لومړی ژوندی جوړېږي او ښودل کېږي، بیا APK ترې جوړېږي — هماغه لاره چې د BEYOND X خپل APK ترې جوړېږي.</Note>
    </Box>
  )
}
