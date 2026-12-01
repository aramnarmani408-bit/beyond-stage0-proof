import type { DiagramSpec } from '../../lib/lae-types'
import { laeFmt } from '../../lib/lae-math'

const NAMES: Record<string, string> = {
  rect: 'مستطیل',
  square: 'مربع',
  circle: 'دایره',
  triangle: 'مثلث',
}

/** Diagram: renders the gateway spec {shape, w, h} as SVG.
 *  (The old app's laeGwDiagram expected {shape, nums[]} and drew nothing
 *  for a gateway spec — this port renders what the gateway emits.) */
export default function DiagramView({ spec }: { spec: DiagramSpec }) {
  if (!NAMES[spec.shape] || !(spec.w > 0) || !(spec.h > 0)) return null
  const scale = Math.min(280 / spec.w, 160 / spec.h, 6)
  const w = Math.max(28, spec.w * scale)
  const h = Math.max(28, spec.h * scale)
  const fill = '#10a37f'
  const stroke = '#0b7a5f'
  return (
    <div className="my-2 rounded-xl border border-line bg-surface p-3 text-center dark:border-dark-surface dark:bg-dark-surface">
      <svg width={w + 8} height={h + 8} viewBox={`0 0 ${w + 8} ${h + 8}`} className="mx-auto">
        {spec.shape === 'circle' ? (
          <ellipse cx={(w + 8) / 2} cy={(h + 8) / 2} rx={w / 2} ry={h / 2} fill={fill} fillOpacity={0.18} stroke={stroke} strokeWidth={2} />
        ) : spec.shape === 'triangle' ? (
          <polygon points={`${(w + 8) / 2},4 4,${h + 4} ${w + 4},${h + 4}`} fill={fill} fillOpacity={0.18} stroke={stroke} strokeWidth={2} />
        ) : (
          <rect x={4} y={4} width={w} height={h} rx={6} fill={fill} fillOpacity={0.18} stroke={stroke} strokeWidth={2} />
        )}
      </svg>
      <div className="mt-1 text-[14px] text-muted dark:text-dark-muted">
        {NAMES[spec.shape]} — <span dir="ltr">{laeFmt(spec.w)} × {laeFmt(spec.h)}</span>
      </div>
    </div>
  )
}
