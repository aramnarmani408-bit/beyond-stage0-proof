/** R10 (JD40): the voice button — debounce + cancel-previous + loading
 *  state. Exactly ONE voice plays at a time. A tap while a request is
 *  in flight or audio is playing CANCELS it and starts fresh (the
 *  latest tap wins); taps inside 350 ms of the last accepted tap are
 *  ignored (one physical tap must not spawn two voices). The state is
 *  module-level so every speak button sees the same voice. */

import { useEffect, useState } from 'react'
import { speakText } from './gateway-extra'
import type { LongExplanation } from './lae-types'

export type SpeakState = 'idle' | 'loading' | 'playing'

const DEBOUNCE_MS = 350
/** The gateway caps /voice/speak at 500 chars/request. */
const SPEAK_MAX = 500

let state: SpeakState = 'idle'
let audio: HTMLAudioElement | null = null
let ctrl: AbortController | null = null
let lastTap = 0
const listeners = new Set<(s: SpeakState) => void>()

function setState(s: SpeakState): void {
  state = s
  listeners.forEach((f) => f(s))
}

export function getSpeakState(): SpeakState { return state }
export function subscribeSpeak(fn: (s: SpeakState) => void): () => void {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
export function useSpeakState(): SpeakState {
  const [s, setS] = useState<SpeakState>(state)
  useEffect(() => subscribeSpeak(setS), [])
  return s
}

/** Stop the current voice: abort the in-flight TTS fetch (saves data
 *  on a slow connection) + pause the playing audio. */
export function stopCurrentVoice(): void {
  try { ctrl?.abort() } catch { /* ignore */ }
  ctrl = null
  if (audio) {
    try { audio.pause() } catch { /* ignore */ }
    audio = null
  }
  if (state !== 'idle') setState('idle')
}

export async function speakManaged(text: string, onError: (msg: string) => void): Promise<void> {
  const now = Date.now()
  if (now - lastTap < DEBOUNCE_MS) return
  lastTap = now
  stopCurrentVoice()
  const t = text.slice(0, SPEAK_MAX)
  if (!t.trim()) return
  setState('loading')
  ctrl = new AbortController()
  const myCtrl = ctrl
  try {
    const url = await speakText(t, 'ps', myCtrl.signal)
    if (myCtrl.signal.aborted) return
    const a = new Audio(url)
    audio = a
    a.onended = () => {
      if (audio === a) { audio = null; setState('idle') }
    }
    a.onerror = () => {
      if (audio === a) { audio = null; setState('idle'); onError('غږ نه شو غږېدلای') }
    }
    setState('playing')
    await a.play()
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') return
    setState('idle')
    onError('غږ نه شو غږېدلای')
  } finally {
    if (ctrl === myCtrl) ctrl = null
  }
}

/** Flatten a longExplanation into speakable text (content first,
 *  then each section's heading + content). */
export function flattenLongExplanation(le: LongExplanation | null | undefined): string {
  if (!le) return ''
  const parts = [le.content]
  for (const s of le.sections ?? [])
    parts.push((s.heading ? s.heading + ': ' : '') + s.content)
  return parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()
}

/** Build the speak text from the direct answer + a pre-flattened
 *  longExplanation: the answer gets up to half, the explanation the rest. */
export function buildSpeakTextFromParts(main: string, extra: string): string {
  if (!extra) return main.slice(0, SPEAK_MAX)
  const m = main.slice(0, 250)
  const e = extra.slice(0, Math.max(0, SPEAK_MAX - m.length - 1))
  return (m + (e ? ' ' + e : '')).slice(0, SPEAK_MAX)
}

/** Build the speak text: the direct answer first, then the
 *  longExplanation after it — fitted into the 500-char gateway limit. */
export function buildSpeakText(main: string, le?: LongExplanation | null): string {
  return buildSpeakTextFromParts(main, flattenLongExplanation(le))
}
