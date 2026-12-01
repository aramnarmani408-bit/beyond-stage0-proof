import { useEffect, useRef } from 'react'
import { Mic, Plus, Send, Square, X } from 'lucide-react'
import ModeSelector from './ModeSelector'
import type { Mode } from '../lib/types'
import type { MicState } from '../lib/useVoice'
import { cn } from '../lib/cn'

export interface AttachmentPreview {
  name: string
  url: string
}

interface ComposerProps {
  value: string
  onChange: (v: string) => void
  sending: boolean
  mode: Mode
  onModeChange: (m: Mode) => void
  onSend: () => void
  onStop: () => void
  onOpenAttach: () => void
  onMic: () => void
  micState: MicState
  attachment: AttachmentPreview | null
  onRemoveAttachment: () => void
}

/** One compact, expandable input container (directive §7). Auto-resizes to 132px,
 *  fixed above the bottom edge, Pashto RTL (textarea dir=auto). */
export default function Composer({
  value,
  onChange,
  sending,
  mode,
  onModeChange,
  onSend,
  onStop,
  onOpenAttach,
  onMic,
  micState,
  attachment,
  onRemoveAttachment,
}: ComposerProps) {
  const taRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const el = taRef.current
    if (!el) return
    el.style.height = 'auto'
    // +2: the 1px border sits outside scrollHeight under border-box.
    el.style.height = Math.min(el.scrollHeight + 2, 134) + 'px'
  }, [value])

  const canSend = (value.trim().length > 0 || attachment !== null) && !sending

  return (
    <div className="safe-bottom shrink-0 border-t border-line bg-white px-3 pb-3 pt-2 dark:border-dark-surface dark:bg-dark-bg">
      <ModeSelector mode={mode} onChange={onModeChange} />
      {attachment ? (
        <div className="mb-2 flex items-center gap-2 rounded-xl bg-surface p-1.5 dark:bg-dark-surface">
          <img src={attachment.url} alt="" className="h-10 w-10 rounded-lg object-cover" />
          <span className="min-w-0 flex-1 truncate text-[13px] text-ink dark:text-dark-ink">
            {attachment.name}
          </span>
          <button
            onClick={onRemoveAttachment}
            aria-label="لرې کول"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted hover:bg-line dark:hover:bg-dark-bg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}
      <div className="flex items-end gap-1.5">
        <button
          onClick={onOpenAttach}
          aria-label="ضمیمه"
          className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink dark:text-dark-muted dark:hover:bg-dark-surface"
        >
          <Plus className="h-5 w-5" />
        </button>
        <textarea
          ref={taRef}
          rows={1}
          dir="auto"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              if (canSend) onSend()
            }
          }}
          placeholder="پیغام ولیکئ…"
          aria-label="پیغام"
          className="no-scrollbar max-h-[132px] min-h-[40px] flex-1 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-[15.5px] leading-6 text-ink placeholder:text-muted focus:border-accent focus:bg-white focus:outline-none dark:border-dark-surface dark:bg-dark-surface dark:text-dark-ink dark:focus:bg-dark-bg"
        />
        <button
          onClick={onMic}
          aria-label={micState === 'recording' ? 'ثبت بندول' : 'غږیزه داخلېدنه'}
          className={cn(
            'mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
            micState === 'recording'
              ? 'animate-pulse bg-red-500 text-white'
              : 'text-muted hover:bg-surface hover:text-ink dark:text-dark-muted dark:hover:bg-dark-surface',
          )}
        >
          <Mic className="h-5 w-5" />
        </button>
        {sending ? (
          <button
            onClick={onStop}
            aria-label="ودرول"
            className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-white dark:bg-dark-ink dark:text-dark-bg"
          >
            <Square className="h-4 w-4" />
          </button>
        ) : (
          <button
            onClick={onSend}
            disabled={!canSend}
            aria-label="لېږل"
            className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-white hover:bg-accent-deep disabled:opacity-40"
          >
            <Send className="h-4 w-4 -scale-x-100" />
          </button>
        )}
      </div>
    </div>
  )
}
