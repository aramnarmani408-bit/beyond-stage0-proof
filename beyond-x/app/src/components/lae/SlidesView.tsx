import { useState } from 'react'
import { ChevronLeft, ChevronRight, Image as ImageIcon } from 'lucide-react'
import type { SlidesSpec } from '../../lib/lae-types'
import { generateImage } from '../../lib/gateway-extra'

export default function SlidesView({ spec }: { spec: SlidesSpec }) {
  const slides = Array.isArray(spec?.slides) ? spec.slides.slice(0, 40) : []

  const [index, setIndex] = useState(0)
  const [images, setImages] = useState<Record<number, string>>({})
  const [busyIndex, setBusyIndex] = useState<number | null>(null)
  const [errorIndex, setErrorIndex] = useState<number | null>(null)

  if (!slides.length) return null

  const safeIndex = Math.min(index, slides.length - 1)
  const slide = slides[safeIndex]

  const makeImage = async () => {
    if (!slide?.imagePrompt || busyIndex !== null || images[safeIndex]) return

    setBusyIndex(safeIndex)
    setErrorIndex(null)

    try {
      const url = await generateImage(slide.imagePrompt)

      // Live-main behaviour: generateImage returns a data:image/... URL
      // when the gateway answers with base64 instead of a URL — the
      // delivered https-only check rejected those images outright.
      if (typeof url !== 'string' || !/^(https?:\/\/|data:image\/)/i.test(url)) {
        throw new Error('Invalid image URL')
      }

      setImages((previous) => ({ ...previous, [safeIndex]: url }))
    } catch {
      setErrorIndex(safeIndex)
    } finally {
      setBusyIndex(null)
    }
  }

  const previous = () => setIndex((value) => Math.max(0, value - 1))
  const next = () => setIndex((value) => Math.min(slides.length - 1, value + 1))

  return (
    <section className="my-2 rounded-xl border border-line bg-surface p-3 dark:border-dark-surface dark:bg-dark-surface">
      {spec.title ? (
        <h3 className="mb-2 text-[16px] font-bold leading-7">{spec.title}</h3>
      ) : null}

      <article className="rounded-lg bg-white p-3 dark:bg-dark-bg">
        <h4 className="text-[15.5px] font-semibold leading-7">
          {slide.title || `سلاید ${safeIndex + 1}`}
        </h4>

        {Array.isArray(slide.bullets) && slide.bullets.length > 0 && (
          <ul className="mt-2 list-disc space-y-1 ps-5 text-[14px] leading-7">
            {slide.bullets.slice(0, 20).map((bullet, bulletIndex) => (
              <li key={bulletIndex}>{bullet}</li>
            ))}
          </ul>
        )}

        {images[safeIndex] ? (
          <img
            src={images[safeIndex]}
            alt="د سلاید انځور"
            loading="lazy"
            className="mt-3 max-h-64 w-full rounded-lg object-cover"
          />
        ) : null}

        {slide.imagePrompt && (
          <button
            type="button"
            onClick={makeImage}
            disabled={busyIndex !== null || !!images[safeIndex]}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[13px] text-muted disabled:opacity-50 dark:border-dark-surface dark:text-dark-muted"
          >
            <ImageIcon className="h-4 w-4" />
            {busyIndex === safeIndex
              ? 'انځور جوړېږي...'
              : images[safeIndex]
                ? 'انځور جوړ شو'
                : 'انځور جوړ کړه'}
          </button>
        )}

        {errorIndex === safeIndex && (
          <p role="alert" className="mt-2 text-[13px] text-red-500">
            انځور جوړ نه شو. بیا هڅه کولای شې.
          </p>
        )}
      </article>

      <div className="mt-3 flex items-center justify-between">
        <button
          type="button"
          onClick={previous}
          disabled={safeIndex === 0}
          aria-label="مخکینۍ سلاید"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line disabled:opacity-40 dark:border-dark-surface"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        <span className="text-[13px] text-muted dark:text-dark-muted" aria-live="polite">
          سلاید {safeIndex + 1} / {slides.length}
        </span>

        <button
          type="button"
          onClick={next}
          disabled={safeIndex >= slides.length - 1}
          aria-label="راتلونکۍ سلاید"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-line disabled:opacity-40 dark:border-dark-surface"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      {slides.length <= 12 && (
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {slides.map((_, slideIndex) => (
            <button
              key={slideIndex}
              type="button"
              onClick={() => setIndex(slideIndex)}
              aria-label={`سلاید ${slideIndex + 1}`}
              aria-current={slideIndex === safeIndex ? 'step' : undefined}
              className={`h-2.5 w-2.5 rounded-full ${
                slideIndex === safeIndex
                  ? 'bg-black dark:bg-white'
                  : 'bg-black/20 dark:bg-white/20'
              }`}
            />
          ))}
        </div>
      )}

      {spec.videoRequested && (
        <p className="mt-3 text-[13px] text-muted dark:text-dark-muted">
          ویډیو غوښتل شوې ده؛ دا مهال سلایدونه وړاندې کېږي، نه ویډیو.
        </p>
      )}
    </section>
  )
}
