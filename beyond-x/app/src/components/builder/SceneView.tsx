import { useEffect, useRef, useState } from 'react'
import { drawScene, type ScenePreset } from '../../lib/scene-draw'
import { Box, Btn, Note } from './panel-ui'

/** Scene video: a deterministic animated scene (canvas) + record it
 *  as a real .webm video (MediaRecorder). Local only. */

const PRESETS: { id: ScenePreset; label: string }[] = [
  { id: 'mountains', label: 'غرونه' },
  { id: 'sea', label: 'سمندر' },
  { id: 'desert', label: 'دښت' },
]

export default function SceneView() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const recRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const [preset, setPreset] = useState<ScenePreset>('mountains')
  const [recording, setRecording] = useState(false)
  const [videoUrl, setVideoUrl] = useState('')

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const start = performance.now()
    let raf = 0
    const loop = (now: number) => {
      drawScene(ctx, canvas.width, canvas.height, (now - start) / 1000, preset)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [preset])

  function record() {
    const canvas = canvasRef.current
    if (!canvas || recording) return
    const stream = canvas.captureStream(30)
    const rec = new MediaRecorder(stream, { mimeType: 'video/webm' })
    chunksRef.current = []
    rec.ondataavailable = (e) => {
      if (e.data.size) chunksRef.current.push(e.data)
    }
    rec.onstop = () => {
      setVideoUrl(URL.createObjectURL(new Blob(chunksRef.current, { type: 'video/webm' })))
      setRecording(false)
    }
    rec.start()
    recRef.current = rec
    setRecording(true)
    setTimeout(() => {
      if (rec.state !== 'inactive') rec.stop()
    }, 5000)
  }

  return (
    <Box title="د صحنې ویډیو">
      <div className="flex flex-wrap gap-1">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPreset(p.id)}
            className={
              'rounded-full px-3 py-1.5 text-xs ' +
              (preset === p.id ? 'bg-accent text-white' : 'border border-line bg-white text-ink dark:bg-[#3a3a3a] dark:text-white dark:border-[#555]')
            }
          >
            {p.label}
          </button>
        ))}
      </div>
      <canvas ref={canvasRef} width={640} height={360} className="w-full rounded-xl border border-line" />
      <div className="flex flex-wrap gap-2">
        <Btn primary onClick={record} disabled={recording}>
          {recording ? 'ثبتېږي… (۵ ثانیې)' : 'ویډیو ثبت کړه'}
        </Btn>
        {videoUrl && (
          <a href={videoUrl} download="scene.webm" className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white">
            ویډیو ډاونلوډ کړه
          </a>
        )}
      </div>
      <Note>صحنه په ځای کې جوړېږي او ثبتېږي — یو رښتینی .webm فایل. ثبت ۵ ثانیې دوام کوي.</Note>
    </Box>
  )
}
