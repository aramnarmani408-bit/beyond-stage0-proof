import { useEffect, useState } from 'react'
import { Check, Copy, Pencil, RotateCcw, Sparkles } from 'lucide-react'
import type { ChatMessage } from '../lib/types'
import { renderMarkdown } from '../lib/markdown'
import { asDoing } from '../lib/lae-types'
import LaeView from './lae/LaeView'
import BuilderView, { isBuilderDoing } from './builder/BuilderView'
import PlanCard from './PlanCard'
import { ActionBtn } from './ui/icon-btn'
import MessageActions from './MessageActions'

interface MessageBubbleProps {
  message: ChatMessage
  stream?: boolean
  isLastAssistant?: boolean
  onCopy: (t: string) => void
  onRegenerate?: () => void
  onEdit?: (t: string) => void
  onRetry?: () => void
  onSpeak?: (t: string) => void
  onStreamDone?: () => void
}

export default function MessageBubble({
  message,
  stream,
  isLastAssistant,
  onCopy,
  onRegenerate,
  onEdit,
  onRetry,
  onSpeak,
  onStreamDone,
}: MessageBubbleProps) {
  const len = message.text.length
  const [shown, setShown] = useState(stream ? 0 : len)
  const [copied, setCopied] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    setShown(stream ? 0 : len)
    setDone(false)
  }, [message.id, stream])

  useEffect(() => {
    if (!stream || shown >= len) return
    const t = setTimeout(() => setShown((s) => Math.min(len, s + 12)), 16)
    return () => clearTimeout(t)
  }, [stream, shown, len])

  useEffect(() => {
    if (stream && shown >= len && !done) {
      setDone(true)
      onStreamDone?.()
    }
  }, [stream, shown, len, done, onStreamDone])

  const text = stream ? message.text.slice(0, shown) : message.text
  // JD41: streamed = one continuous answer.
  const le = message.streamed ? null : message.longExplanation
  const doCopy = () => {
    onCopy(message.text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  if (message.role === 'user') {
    return (
      <div className="flex justify-end px-4 py-1.5">
        <div className="max-w-[85%]">
          <div className="whitespace-pre-wrap break-words rounded-[18px] bg-surface px-3.5 py-2.5 text-[15.5px] leading-7 text-ink dark:bg-dark-surface dark:text-dark-ink">
            {renderMarkdown(text)}
          </div>
          <div className="mt-1 flex justify-end gap-0.5">
            <ActionBtn label="کاپي" onClick={doCopy}>
              {copied ? <Check className="h-4 w-4 text-accent" /> : <Copy className="h-4 w-4" />}
            </ActionBtn>
            {onEdit ? (
              <ActionBtn label="سمول" onClick={() => onEdit(message.text)}>
                <Pencil className="h-4 w-4" />
              </ActionBtn>
            ) : null}
          </div>
        </div>
      </div>
    )
  }

  if (message.doing === 'error') {
    return (
      <div className="px-4 py-2">
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-[15px] leading-7 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {message.text}
          {message.errorDetail && message.errorDetail !== message.text ? (
            <div dir="ltr" className="mt-1 break-words text-left text-[13px] leading-5 opacity-80">
              {message.errorDetail}
            </div>
          ) : null}
          {onRetry ? (
            <button
              onClick={onRetry}
              className="mt-2 flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1.5 text-[13px] font-medium text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" /> بیا هڅه وکړه
            </button>
          ) : null}
        </div>
      </div>
    )
  }

  return (
    <div className="flex gap-2.5 px-4 py-2">
      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-white">
        <Sparkles className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="whitespace-pre-wrap break-words text-[16.5px] leading-7 text-ink dark:text-dark-ink">
          {renderMarkdown(text)}
          {stream && shown < len ? (
            <span className="ml-0.5 inline-block h-4 w-2 animate-pulse bg-accent align-middle" />
          ) : null}
        </div>
        {message.plan ? <PlanCard plan={message.plan} /> : null}
        {(() => {
          if (isBuilderDoing(message.doing))
            return <BuilderView doing={message.doing} spec={message.doingSpec} />
          return <LaeView doing={asDoing(message.doing, message.doingSpec)} longExplanation={le} />
        })()}
        {message.imageUrl ? (
          <img src={message.imageUrl} alt="جوړ شوی انځور" className="mt-2 max-h-80 w-full rounded-xl object-cover" />
        ) : null}
        <MessageActions text={message.text} longExplanation={le} streamState={message.streamState} isLastAssistant={isLastAssistant} onCopy={onCopy} onRegenerate={onRegenerate} onRetry={onRetry} onSpeak={onSpeak} />
      </div>
    </div>
  )
}
