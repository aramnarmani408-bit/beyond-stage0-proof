import { useState } from 'react'
import { Check, Copy, RefreshCw, ThumbsDown, ThumbsUp, Volume2 } from 'lucide-react'
import { ActionBtn } from './ui/icon-btn'

interface MessageActionsProps {
  text: string
  isLastAssistant?: boolean
  onCopy: (t: string) => void
  onRegenerate?: () => void
  onSpeak?: (t: string) => void
}

/** Assistant message actions: copy, regenerate, listen, vote. Owns its copied
 *  + vote state so MessageBubble stays under the push envelope. */
export default function MessageActions({
  text,
  isLastAssistant,
  onCopy,
  onRegenerate,
  onSpeak,
}: MessageActionsProps) {
  const [copied, setCopied] = useState(false)
  const [vote, setVote] = useState<'up' | 'down' | null>(null)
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
        <ActionBtn label="واورئ" onClick={() => onSpeak(text)}>
          <Volume2 className="h-4 w-4" />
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
