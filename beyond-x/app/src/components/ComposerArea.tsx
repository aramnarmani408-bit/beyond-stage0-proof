import { useEffect, useRef, useState } from 'react'
import Composer, { type AttachmentPreview } from './Composer'
import AttachmentSheet from './AttachmentSheet'
import type { Mode } from '../lib/types'
import type { MicState } from '../lib/useVoice'

export interface ComposerSeed {
  text: string
  n: number
  append?: boolean
}

interface ComposerAreaProps {
  sending: boolean
  mode: Mode
  onModeChange: (m: Mode) => void
  onSend: (text: string, file: File | null) => void
  onStop: () => void
  onMic: () => void
  micState: MicState
  seed: ComposerSeed | null
  toast: (msg: string) => void
}

/** Owns the composer text + the pending attachment + the + sheet + the hidden
 *  file inputs. App only passes the seed (edit loads text here) and receives
 *  (text, file) on send. */
export default function ComposerArea({
  sending,
  mode,
  onModeChange,
  onSend,
  onStop,
  onMic,
  micState,
  seed,
  toast,
}: ComposerAreaProps) {
  const [value, setValue] = useState('')
  const [attachOpen, setAttachOpen] = useState(false)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [pendingUrl, setPendingUrl] = useState<string | null>(null)
  const urlRef = useRef<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const seedRef = useRef(0)

  useEffect(() => {
    if (seed && seed.n !== seedRef.current) {
      seedRef.current = seed.n
      setValue((v) => (seed.append ? (v ? v + ' ' : '') + seed.text : seed.text))
    }
  }, [seed])

  const clearAttachment = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = null
    setPendingFile(null)
    setPendingUrl(null)
  }

  const onFilePicked = (f: File | null) => {
    if (!f) return
    if (!f.type.startsWith('image/')) {
      toast('یوازې انځورونه')
      return
    }
    if (f.size > 10 * 1024 * 1024) {
      toast('انځور ډېر لوی دی')
      return
    }
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    const url = URL.createObjectURL(f)
    urlRef.current = url
    setPendingFile(f)
    setPendingUrl(url)
    setAttachOpen(false)
  }

  const attachment: AttachmentPreview | null =
    pendingFile && pendingUrl ? { name: pendingFile.name, url: pendingUrl } : null

  const sendNow = () => {
    if (!value.trim() && !pendingFile) return
    const file = pendingFile
    onSend(value, file)
    setValue('')
    clearAttachment()
  }

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    onFilePicked(e.target.files?.[0] ?? null)
    e.target.value = ''
  }

  return (
    <>
      <Composer
        value={value}
        onChange={setValue}
        sending={sending}
        mode={mode}
        onModeChange={onModeChange}
        onSend={sendNow}
        onStop={onStop}
        onOpenAttach={() => setAttachOpen(true)}
        onMic={onMic}
        micState={micState}
        attachment={attachment}
        onRemoveAttachment={clearAttachment}
      />
      <AttachmentSheet
        open={attachOpen}
        onClose={() => setAttachOpen(false)}
        onPickImage={() => fileRef.current?.click()}
        onPickCamera={() => cameraRef.current?.click()}
        onQuickDoc={() => {
          setValue('ما ته یو سند جوړ کړه: ')
          setAttachOpen(false)
        }}
        onQuickImage={() => {
          onModeChange('image')
          setAttachOpen(false)
        }}
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={pick}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={pick}
      />
    </>
  )
}
