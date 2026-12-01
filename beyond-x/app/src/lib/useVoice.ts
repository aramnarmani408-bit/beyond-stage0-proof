import { useRef, useState } from 'react'
import { fileToB64, transcribeAudio } from './gateway-extra'

export type MicState = 'idle' | 'recording' | 'busy'

/** Voice input: MediaRecorder → base64 → POST /voice/transcribe (lang ps).
 *  Tap to start, tap again to stop and transcribe into the composer. */
export function useVoice(
  onTranscript: (text: string) => void,
  onError: (msg: string) => void,
) {
  const [micState, setMicState] = useState<MicState>('idle')
  const recRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])

  const toggleMic = async () => {
    if (micState === 'recording') {
      recRef.current?.stop()
      return
    }
    if (micState === 'busy') return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const rec = new MediaRecorder(stream)
      chunksRef.current = []
      rec.ondataavailable = (e) => {
        if (e.data.size) chunksRef.current.push(e.data)
      }
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        setMicState('busy')
        try {
          const blob = new Blob(chunksRef.current, {
            type: rec.mimeType || 'audio/webm',
          })
          const { b64, mimeType } = await fileToB64(
            new File([blob], 'voice.webm', { type: blob.type }),
          )
          const text = await transcribeAudio(b64, mimeType)
          if (text.trim()) onTranscript(text.trim())
          else onError('غږ ونه پېژندل شو')
        } catch {
          onError('غږ ثبت نه شو')
        }
        setMicState('idle')
      }
      recRef.current = rec
      rec.start()
      setMicState('recording')
    } catch {
      onError('مایک ته لاسرسی نشته')
    }
  }

  return { micState, toggleMic }
}
