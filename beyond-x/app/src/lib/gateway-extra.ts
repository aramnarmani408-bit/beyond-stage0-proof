import { GATEWAY_BASE, guestSession } from './gateway'

async function authed(path: string, body: unknown, ms = 60000, signal?: AbortSignal): Promise<unknown> {
  const t = await guestSession()
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  const onExt = () => ctrl.abort()
  signal?.addEventListener('abort', onExt)
  try {
    const r = await fetch(GATEWAY_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    })
    if (!r.ok) throw new Error(path + ' ' + r.status)
    return (await r.json()) as unknown
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onExt)
  }
}

export async function generateImage(prompt: string): Promise<string> {
  const raw = (await authed('/images/generate', { prompt })) as {
    response?: { image?: string; mimeType?: string; url?: string }
    image?: string
    mimeType?: string
    url?: string
  }
  const r = raw.response ?? raw
  if (r.url) return r.url
  if (r.image) return 'data:' + (r.mimeType || 'image/png') + ';base64,' + r.image
  throw new Error('image empty')
}

export async function analyzeImage(b64: string, mimeType: string, question: string): Promise<string> {
  const raw = (await authed('/images/analyze', { image: b64, mimeType, question })) as {
    response?: { text?: string; answer?: string }
    text?: string
    answer?: string
  }
  const r = raw.response ?? raw
  return r.text ?? r.answer ?? ''
}

export async function transcribeAudio(b64: string, mimeType: string): Promise<string> {
  const raw = (await authed('/voice/transcribe', { audio: b64, mimeType, lang: 'ps' })) as {
    response?: { text?: string; transcript?: string }
    text?: string
    transcript?: string
  }
  const r = raw.response ?? raw
  return r.text ?? r.transcript ?? ''
}

export async function speakText(text: string, lang = 'ps', signal?: AbortSignal): Promise<string> {
  const raw = (await authed('/voice/speak', { text, lang }, 60000, signal)) as {
    response?: { audio?: string; mimeType?: string }
    audio?: string
    mimeType?: string
  }
  const r = raw.response ?? raw
  if (!r.audio) throw new Error('speak empty')
  return 'data:' + (r.mimeType || 'audio/mpeg') + ';base64,' + r.audio
}

export function fileToB64(file: File): Promise<{ b64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const rd = new FileReader()
    rd.onload = () => {
      const s = String(rd.result || '')
      const i = s.indexOf(',')
      resolve({ b64: i >= 0 ? s.slice(i + 1) : s, mimeType: file.type || 'image/png' })
    }
    rd.onerror = () => reject(new Error('read file'))
    rd.readAsDataURL(file)
  })
}
