import { useState } from 'react'
import { gameRequest, gameStatus } from '../../lib/cap-code'
import { Box, Btn, Area, Err, Note } from './panel-ui'

/** Game builder: describe a game → generate → play in-chat → APK. */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export default function GamesView({ spec }: { spec: Record<string, unknown> }) {
  const [desc, setDesc] = useState(String(spec.prompt ?? ''))
  const [playUrl, setPlayUrl] = useState('')
  const [apkUrl, setApkUrl] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function request() {
    if (!desc.trim()) {
      setErr('لومړی ولیکه چې کومه لوبه غواړې.')
      return
    }
    setBusy(true)
    setErr('')
    setStatus('queued')
    try {
      const job = await gameRequest(desc)
      let s = await gameStatus(job.game_id)
      for (let i = 0; i < 40 && s.status !== 'ready' && s.status !== 'failed'; i++) {
        await sleep(15000)
        s = await gameStatus(job.game_id)
        setStatus(s.status)
      }
      if (s.status === 'ready' && s.play_url) {
        setPlayUrl(s.play_url)
        setApkUrl(s.apk_url ?? '')
      } else {
        setErr(s.reason || 'لوبه جوړه نه شوه — بیا هڅه وکړه.')
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box title="لوبه جوړونه">
      <Area value={desc} onChange={setDesc} placeholder="کومه لوبه غواړې؟ مثلاً: د پښتو کلمو یوه ساده لوبه" rows={2} />
      <div className="flex gap-2">
        <Btn primary onClick={request} disabled={busy}>
          {busy ? 'جوړېږي…' : 'لوبه جوړه کړه'}
        </Btn>
      </div>
      {err && <Err msg={err} />}
      {busy && status && <Note>حالت: {status} — جوړول څو دقیقې وخت نیسي.</Note>}
      {playUrl && (
        <div className="space-y-2">
          <iframe
            title="لوبه"
            src={playUrl}
            sandbox="allow-scripts"
            className="h-[420px] w-full rounded-xl border border-line bg-white"
          />
          {apkUrl && (
            <a
              href={apkUrl}
              className="inline-block rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white"
            >
              د لوبې APK ډاونلوډ کړه
            </a>
          )}
        </div>
      )}
      <Note>په ورځ کې ۳ لوبې جوړېدای شي. لوبه په خوندي چوکاټ کې لوبېږي.</Note>
    </Box>
  )
}
