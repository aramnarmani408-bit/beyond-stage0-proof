import { useMemo, useState } from 'react'
import { fmt } from '../../lib/lae-math'
import type { DiagramSpec } from '../../lib/lae-types'

const clamp = (value: number, min: number, max: number, fallback: number) =>
  Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback

export default function DiagramView({ spec }: { spec: DiagramSpec }) {
  const shape = ['rect', 'square', 'circle', 'triangle'].includes(spec?.shape)
    ? spec.shape
    : 'rect'

  const [width, setWidth] = useState(() =>
    clamp(Number(spec?.w), 40, 320, 120),
  )
  const [height, setHeight] = useState(() =>
    clamp(Number(spec?.h), 40, 240, 80),
  )

  const w = shape === 'square' ? Math.min(width, 240) : width
  const h = shape === 'square' ? w : height

  const measurements = useMemo(() => {
    if (shape === 'circle') {
      const radius = Math.min(w, h) / 2
      return {
        area: Math.PI * radius * radius,
        perimeter: 2 * Math.PI * radius,
      }
    }

    if (shape === 'triangle') {
      return {
        area: (w * h) / 2,
        perimeter: w + h + Math.hypot(w / 2, h) * 2,
      }
    }

    return {
      area: w * h,
      perimeter: 2 * (w + h),
    }
  }, [shape, w, h])

  const shapeElement = (() => {
    if (shape === 'circle') {
      const radius = Math.max(1, Math.min(w, h) / 2 - 3)
      return (
        <circle
          cx={w / 2}
          cy={h / 2}
          r={radius}
          fill="#10a37f33"
          stroke="#10a37f"
          strokeWidth="2"
        />
      )
    }

    if (shape === 'triangle') {
      return (
        <polygon
          points={`${w / 2},3 ${w - 3},${h - 3} 3,${h - 3}`}
          fill="#10a37f33"
          stroke="#10a37f"
          strokeWidth="2"
        />
      )
    }

    return (
      <rect
        x="2"
        y="2"
        width={Math.max(1, w - 4)}
        height={Math.max(1, h - 4)}
        rx="6"
        fill="#10a37f33"
        stroke="#10a37f"
        strokeWidth="2"
      />
    )
  })()

  return (
    <section className="my-2 rounded-xl border border-line bg-surface p-3 dark:border-dark-surface dark:bg-dark-surface">
      <div className="flex justify-center overflow-hidden py-2">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          width="100%"
          height="180"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={`د ${shape} هندسي شکل`}
        >
          {shapeElement}
        </svg>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-2 text-[13px]">
        <label className="flex flex-col gap-1">
          <span className="text-muted dark:text-dark-muted">اوږدوالی</span>
          <input
            type="number"
            min="40"
            max="320"
            value={width}
            onChange={(event) => setWidth(clamp(Number(event.target.value), 40, 320, 120))}
            disabled={shape === 'circle'}
            className="w-full rounded-lg border border-line bg-white px-2 py-1 dark:border-dark-surface dark:bg-dark-bg"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-muted dark:text-dark-muted">لوړوالی</span>
          <input
            type="number"
            min="40"
            max="240"
            value={height}
            onChange={(event) => setHeight(clamp(Number(event.target.value), 40, 240, 80))}
            disabled={shape === 'circle' || shape === 'square'}
            className="w-full rounded-lg border border-line bg-white px-2 py-1 dark:border-dark-surface dark:bg-dark-bg"
          />
        </label>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-2 text-center text-[13px] dark:border-dark-surface">
        <div>
          <div className="text-muted dark:text-dark-muted">مساحت</div>
          <div className="font-semibold tabular-nums" dir="ltr">
            {fmt(measurements.area)} واحد²
          </div>
        </div>
        <div>
          <div className="text-muted dark:text-dark-muted">محیط</div>
          <div className="font-semibold tabular-nums" dir="ltr">
            {fmt(measurements.perimeter)} واحد
          </div>
        </div>
      </div>
    </section>
  )
}
