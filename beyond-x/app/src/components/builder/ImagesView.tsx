import { useState } from 'react'
import { generateImage } from '../../lib/gateway-extra'
import { Box, Btn, Area, Err, Note } from './panel-ui'
import ImageEdit from './ImageEdit'

/** Image studio: generate + analyze + edit + provider status. */

export default function ImagesView({ spec }: { spec: Record<string, unknown> }) {
  const [prompt, setPrompt] = useState(String(spec.prompt ?? ''))
  const [image, setImage] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function generate() {
    if (!prompt.trim()) {
      setErr('لومړی ولیکه چې کوم انځور غواړې.')
      return
    }
    setBusy(true)
    setErr('')
    try {
      const url = await generateImage(prompt)
      if (!url) throw new Error('خالي ځواب')
      setImage(url)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'نامعلومه تېروتنه')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box title="انځور سټوډیو">
      <Area value={prompt} onChange={setPrompt} placeholder="کوم انځور غواړې؟" rows={2} />
      <div className="flex gap-2">
        <Btn primary onClick={generate} disabled={busy}>
          {busy ? 'جوړېږي…' : 'انځور جوړ کړه'}
        </Btn>
      </div>
      {err && <Err msg={err} />}
      {image && (
        <div className="space-y-1">
          <img src={image} alt={prompt} className="w-full rounded-xl border border-line" />
          <Note>پر هر انځور «BEYOND X» نښه وي.</Note>
        </div>
      )}
      <ImageEdit onImage={setImage} />
    </Box>
  )
}
