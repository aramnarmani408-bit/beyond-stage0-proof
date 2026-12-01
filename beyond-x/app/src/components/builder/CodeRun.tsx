import { useState } from 'react'
import { codeRun, codeStatus, type CodeStatusResult } from '../../lib/cap-code'
import { RUNNABLE } from '../../lib/code-langs'
import { Btn, Err, Note } from './panel-ui'

/** Run a generated program (Python / JavaScript only) + fix loop. */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export default function CodeRun({
  code,
  lang,
  onFix,
}: {
  code: string
  lang: string
  onFix: (err: string) => void
}) {
  const [run, setRun] = useState<CodeStatusResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function runCode() {
    if (!RUNNABLE.includes(lang)) {
      setErr('یوازې Python او JavaScript چلېدای شي.')
      return
    }
    setBusy(true)
    setErr('')
    try {
      const name = lang === 'python' ? 'main.py' : 'main.js'
      const job = await codeRun(lang as 'python' | 'javascript', [{ path: name, content: code }])
      let s = await codeStatus(job.job_id)
      for (let i = 0; i < 30 && s.status !== 'done' && s.status !== 'failed'; i++) {
        await sleep(10000)
        s = await codeStatus(job.job_id)
      }
      setRun(s)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'چلولو کې تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  const failed =
    run && (run.status === 'failed' || (run.exit_code !== null && run.exit_code !== 0))

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Btn onClick={runCode} disabled={busy}>
          {busy ? 'چلېږي…' : 'چلوه'}
        </Btn>
        {run && run.status !== 'done' && run.status !== 'failed' && (
          <Btn
            onClick={async () => {
              setBusy(true)
              try {
                setRun(await codeStatus(run.job_id))
              } finally {
                setBusy(false)
              }
            }}
          >
            بیا وګوره
          </Btn>
        )}
        {failed && (
          <Btn primary onClick={() => onFix(run.stderr || run.reason || 'تېروتنه')}>
            تېروتنه سمه کړه
          </Btn>
        )}
      </div>
      {err && <Err msg={err} />}
      {run && (
        <div className="space-y-1">
          <Note>
            حالت: {run.status}
            {run.exit_code !== null ? ` — exit ${run.exit_code}` : ''}
          </Note>
          {run.stdout && (
            <pre dir="ltr" className="max-h-48 overflow-auto rounded-xl bg-[#1e1e1e] p-3 text-left text-xs text-[#a5d6a7]">
              {run.stdout}
            </pre>
          )}
          {(run.stderr || run.reason) && (
            <pre dir="ltr" className="max-h-48 overflow-auto rounded-xl bg-[#1e1e1e] p-3 text-left text-xs text-[#ef9a9a]">
              {run.stderr || run.reason}
            </pre>
          )}
        </div>
      )}
    </div>
  )
}
