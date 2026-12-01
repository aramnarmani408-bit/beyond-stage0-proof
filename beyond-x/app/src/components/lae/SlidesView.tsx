import { useState } from 'react'
import { ChevronLeft, ChevronRight, Image as ImageIcon } from 'lucide-react'
import type { SlidesSpec } from '../../lib/lae-types'
import { generateImage } from '../../lib/gateway-extra'

/** Slides deck: one slide at a time with prev/next + dots. An image is
 *  generated only when the user taps «انځور جوړ کړه» for that slide
 *  (one image call, user-initiated — never auto-generated). */
export default function SlidesView({ spec }: { spec: SlidesSpec }) {
  const slides = Array.isArray(spec.slides) ? spec.slides : []
  const [idx, setIdx] = useState(0)
  const [imgs, setImgs] = useState<Record<number, string>>({})
  const [busy, setBusy] = useState(false)
  const [imgErr, setImgErr] = useState(false)
  if (!slides.length) return null
  const sl = slides[Math.min(idx, slides.length - 1)]
  const makeImage = async () => {
    if (!sl.imagePrompt || busy) return
    setBusy(true)
    setImgErr(false)
    try {
      const url = await generateImage(sl.imagePrompt)
      setImgs((p) => ({ ...p, [idx]: url }))
    } catch {
      setImgErr(true)
    }
    setBusy(false)
  }
  return (
    <div className="my-2 rounded-xl border border-line bg-surface p-3 dark:border-dark-surface dark:bg-dark-surface">
      {spec.title ? <div className="mb-2 text-[16px] font-bold leading-7">{spec.title}</div> : null}
      <div className="rounded-lg bg-white p-3 dark:bg-dark-bg">
        <div className="text-[15.5px] font-semibold leading-7">{sl.title}</div>
        <ul className="mt-1 list-disc space-y-0.5 ps-5 text-[15px] leading-7">
          {sl.bullets.map((b, bi) => <li key={bi}>{b}</li>)}
        </ul>
        {imgs[idx] ? (
          <img src={imgs[idx]} alt="د سلایډ انځور" className="mt-2 max-h-64 w-full rounded-lg object-cover" />
        ) : null}
        {sl.imagePrompt ? (
          <button
            onClick={makeImage}
            disabled={busy}
            className="mt-2 flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[13px] text-muted disabled:opacity-50 dark:border-dark-surface dark:text-dark-muted"
          >
            <ImageIcon className="h-4 w-4" />
            {busy ? 'جوړېږي…' : imgs[idx] ? 'بل انځور جوړ کړه' : 'انځور جوړ کړه'}
          </button>
        ) : null}
        {imgErr ? <div className="mt-1 text-[13px] text-red-500">انځور جوړ نه شو</div> : null}
      </div>
      <div className="mt-2 flex items-center justify-between">
        <button
          onClick={() => setIdx((v) => Math.max(0, v - 1))}
          disabled={idx === 0}
          aria-label="مخکینی سلایډ"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-line disabled:opacity-40 dark:border-dark-surface"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <span className="text-[13px] text-muted dark:text-dark-muted">
          سلایډ {idx + 1} / {slides.length}
        </span>
        <button
          onClick={() => setIdx((v) => Math.min(slides.length - 1, v + 1))}
          disabled={idx >= slides.length - 1}
          aria-label="راتلونکی سلایډ"
          className="flex h-8 w-8 items-center justify-center rounded-full border border-line disabled:opacity-40 dark:border-dark-surface"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>
      {spec.videoRequested ? (
        <div className="mt-1 text-[13px] text-muted dark:text-dark-muted">ویډیو غوښتل شوې ده — د صحنې ویډیو جلا سیستم دی.</div>
      ) : null}
    </div>
  )
}
