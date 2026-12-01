/** Deterministic scene drawing (canvas). Same seed → same scene. */

export type ScenePreset = 'mountains' | 'sea' | 'desert'

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function drawScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  preset: ScenePreset,
) {
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  if (preset === 'desert') {
    sky.addColorStop(0, '#ffe0b2')
    sky.addColorStop(1, '#ffcc80')
  } else if (preset === 'sea') {
    sky.addColorStop(0, '#81d4fa')
    sky.addColorStop(1, '#e1f5fe')
  } else {
    sky.addColorStop(0, '#90caf9')
    sky.addColorStop(1, '#e3f2fd')
  }
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#ffeb3b'
  ctx.beginPath()
  ctx.arc(w * 0.8, h * 0.2, 22, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  for (let i = 0; i < 3; i++) {
    const cx = ((t * 12 + i * 130) % (w + 120)) - 60
    ctx.beginPath()
    ctx.ellipse(cx, 30 + i * 28, 34, 12, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  if (preset === 'sea') {
    ctx.fillStyle = '#0288d1'
    ctx.fillRect(0, h * 0.6, w, h * 0.4)
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'
    for (let i = 0; i < 4; i++) {
      const y = h * 0.65 + i * 18
      ctx.beginPath()
      for (let x = 0; x <= w; x += 10) {
        const yy = y + Math.sin(x / 40 + t * 2 + i) * 4
        if (x === 0) ctx.moveTo(x, yy)
        else ctx.lineTo(x, yy)
      }
      ctx.stroke()
    }
  } else {
    const rnd = mulberry32(preset === 'desert' ? 7 : 3)
    ctx.fillStyle = preset === 'desert' ? '#d7a05b' : '#4caf50'
    ctx.beginPath()
    ctx.moveTo(0, h)
    for (let x = 0; x <= w; x += 20) ctx.lineTo(x, h * (0.55 + rnd() * 0.25))
    ctx.lineTo(w, h)
    ctx.closePath()
    ctx.fill()
    if (preset === 'mountains') {
      ctx.fillStyle = '#78909c'
      for (let i = 0; i < 3; i++) {
        const bx = 40 + i * 110
        ctx.beginPath()
        ctx.moveTo(bx - 60, h * 0.7)
        ctx.lineTo(bx, h * 0.35)
        ctx.lineTo(bx + 60, h * 0.7)
        ctx.closePath()
        ctx.fill()
      }
    }
  }
  ctx.strokeStyle = '#37474f'
  ctx.lineWidth = 2
  for (let i = 0; i < 3; i++) {
    const bx = ((t * 30 + i * 90) % (w + 60)) - 30
    const by = 60 + i * 18 + Math.sin(t * 3 + i) * 6
    ctx.beginPath()
    ctx.moveTo(bx - 8, by)
    ctx.quadraticCurveTo(bx, by - 6, bx + 8, by)
    ctx.stroke()
  }
}
