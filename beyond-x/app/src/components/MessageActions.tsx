import { useState } from 'react'
import { Check, Copy, Loader2, RefreshCw, RotateCcw, ThumbsDown, ThumbsUp, Volume2 } from 'lucide-react'
import { ActionBtn } from './ui/icon-btn'
import { useSpeakState, buildSpeakTextFromParts, flattenLongExplanation } from '../lib/speak'
import type { LongExplanation } from '../lib/lae-types'

interface MessageActionsProps {
  text: string
  /** R10: the longExplanation — the voice reads it too. */
  longExplanation?: LongExplanation | null
  /** JD41: the live-stream state (for the streaming indicator +
   *  the INTERRUPTED bar with its retry button). */
  streamState?: 'streaming' | 'complete' | 'interrupted'
  isLastAssistant?: boolean
  onCopy: (t: string) => void
  onRegenerate?: () => void
  onRetry?: () => void
  onSpeak?: (t: string) => void
}

/** Assistant message actions: copy, regenerate, listen, vote. Owns its copied
 *  + vote state so MessageBubble stays under the push envelope. JD41: also
 *  owns the live-stream indicator + the INTERRUPTED bar (same reason). */
export default function MessageActions({
  text,
  longExplanation,
  streamState,
  isLastAssistant,
  onCopy,
  onRegenerate,
  onRetry,
  onSpeak,
}: MessageActionsProps) {
  const [copied, setCopied] = useState(false)
  const [vote, setVote] = useState<'up' | 'down' | null>(null)
  const speakState = useSpeakState()
  const doCopy = () => {
    onCopy(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    <>
      {streamState === 'streaming' ? (
        <div className="mt-1 flex items-center gap-1.5 text-[13px] text-muted dark:text-dark-muted">
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-accent" />
          ځواب لیکل کېږي…
        </div>
      ) : null}
      {streamState === 'interrupted' ? (
        <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[14px] leading-6 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          ځواب نیمګړی پاتې شو — اړیکه پرې شوه. پورته نیمګړی ځواب خوندي دی.
          {onRetry ? (
            <button
              onClick={onRetry}
              className="mt-2 flex items-center gap-1.5 rounded-full bg-amber-600 px-3 py-1.5 text-[13px] font-medium text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" /> بیا هڅه وکړه
            </button>
          ) : null}
        </div>
      ) : null}
    <div className="mt-1 flex gap-0.5">
      <ActionBtn label="کاپي" onClick={doCopy}>
        {copied ? <Check className="h-4 w-4 text-accent" /> : <Copy className="h-4 w-4" />}
      </ActionBtn>
      {isLastAssistant && onRegenerate ? (
        <ActionBtn label="بیا جوړ کړه" onClick={onRegenerate}>
          <RefreshCw className="h-4 w-4" />
        </ActionBtn>
      ) : null}
      {onSpeak ? (
        <ActionBtn
          label={speakState === 'loading' ? 'غږېږي…' : speakState === 'playing' ? 'غږېږي — بیا ووهه' : 'واورئ'}
          onClick={() => onSpeak(buildSpeakTextFromParts(text, flattenLongExplanation(longExplanation)))}
        >
          {speakState === 'loading' ? (
            <Loader2 className="h-4 w-4 animate-spin text-accent" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
        </ActionBtn>
      ) : null}
      <ActionBtn
        label="خوښ شو"
        active={vote === 'up'}
        onClick={() => setVote(vote === 'up' ? null : 'up')}
      >
        <ThumbsUp className="h-4 w-4" />
      </ActionBtn>
      <ActionBtn
        label="نه خوښېږي"
        active={vote === 'down'}
        onClick={() => setVote(vote === 'down' ? null : 'down')}
      >
        <ThumbsDown className="h-4 w-4" />
      </ActionBtn>
    </div>
    </>
  )
}
