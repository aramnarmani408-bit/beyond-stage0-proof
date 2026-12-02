import { useState } from 'react'
import { Check, Copy, Loader2, RefreshCw, ThumbsDown, ThumbsUp, Volume2 } from 'lucide-react'
import { ActionBtn } from './ui/icon-btn'
import { useSpeakState, buildSpeakTextFromParts, flattenLongExplanation } from '../lib/speak'
import type { LongExplanation } from '../lib/lae-types'

interface MessageActionsProps {
  text: string
  /** R10: the longExplanation — the voice reads it too. */
  longExplanation?: LongExplanation | null
  isLastAssistant?: boolean
  onCopy: (t: string) => void
  onRegenerate?: () => void
  onSpeak?: (t: string) => void
}

/** Assistant message actions: copy, regenerate, listen, vote. Owns its copied
 *  + vote state so MessageBubble stays under the push envelope. */
export default function MessageActions({
  text,
  longExplanation,
  isLastAssistant,
  onCopy,
  onRegenerate,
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
  )
}
