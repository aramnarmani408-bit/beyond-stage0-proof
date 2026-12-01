import { useEffect, useState } from 'react'
import { analyzeImage, fileToB64 } from '../../lib/gateway-extra'
import { editImage, imageStatus } from '../../lib/cap-media'
import { Input, Err, Note } from './panel-ui'

/** Image analyze + edit (edit gated on the live engine status —
 *  hf-pix2pix is DOWN, so edit is honestly disabled until it recovers). */

/** The gateway's image routes take JPEG only — convert PNG/WebP
 *  uploads to JPEG client-side so any picked image works. */
async function toJpeg(file: File): Promise<{ b64: string; mimeType: string }> {
  const { b64, mimeType } = await fileToB64(file)
  if (mimeType === 'image/jpeg') return { b64, mimeType }
  const img = new Image()
  await new Promise((res, rej) => {
    img.onload = res
    img.onerror = rej
    img.src = 'data:' + mimeType + ';base64,' + b64
  })
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  canvas.getContext('2d')?.drawImage(img, 0, 0)
  const dataUrl = canvas.toDataURL('image/jpeg', 0.9)
  return { b64: dataUrl.split(',')[1], mimeType: 'image/jpeg' }
}

export default function ImageEdit({ onImage }: { onImage: (url: string) => void }) {
  const [analysis, setAnalysis] = useState('')
  const [editText, setEditText] = useState('')
  const [editOk, setEditOk] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    let alive = true
    imageStatus()
      .then((s) => alive && setEditOk(s.providers?.['hf-pix2pix']?.ok === true))
      .catch(() => alive && setEditOk(false))
    return () => {
      alive = false
    }
  }, [])

  async function analyze(file: File) {
    setBusy(true)
    setErr('')
    try {
      const { b64, mimeType } = await toJpeg(file)
      const text = await analyzeImage(b64, mimeType, 'دا انځور تشریح کړه')
      setAnalysis(text || 'هېڅ متن ونه موندل شو.')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  async function edit(file: File) {
    if (!editText.trim()) {
      setErr('لومړی ولیکه چې انځور څنګه بدل کړم.')
      return
    }
    setBusy(true)
    setErr('')
    try {
      const { b64 } = await toJpeg(file)
      const r = await editImage(b64, editText)
      onImage('data:' + r.mimeType + ';base64,' + r.image)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <label className="inline-block cursor-pointer rounded-full border border-line bg-white px-3 py-2 text-sm text-ink dark:bg-[#3a3a3a] dark:text-white dark:border-[#555]">
        انځور وڅېړه
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) analyze(f)
          }}
        />
      </label>
      {analysis && (
        <div className="rounded-xl bg-surface p-3 text-sm text-ink dark:bg-[#3a3a3a] dark:text-white">
          {analysis}
        </div>
      )}
      <Input value={editText} onChange={setEditText} placeholder="انځور څنګه بدل کړم؟" />
      <div className="flex items-center gap-2">
        <label
          className={
            'rounded-full border border-line px-3 py-2 text-sm ' +
            (editOk === false
              ? 'cursor-not-allowed bg-surface text-muted opacity-60 dark:bg-[#3a3a3a]'
              : 'cursor-pointer bg-white text-ink dark:bg-[#3a3a3a] dark:text-white dark:border-[#555]')
          }
        >
          انځور سمول
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={editOk === false || busy}
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) edit(f)
            }}
          />
        </label>
        {editOk === false && (
          <Note>د سمولو انجن (hf-pix2pix) اوس بند دی — سمول به هغه وخت کار وکړي چې انجن بېرته راشي.</Note>
        )}
      </div>
      {err && <Err msg={err} />}
    </div>
  )
}
