import { useEffect, useRef, useState } from 'react'
import { ArrowDown, Sparkles } from 'lucide-react'
import type { Chat } from '../lib/types'
import MessageBubble from './MessageBubble'
import { HOME_SUGGESTIONS } from '../lib/demo'

interface ConversationViewProps {
  chat: Chat | null
  sending: boolean
  streamingId: string | null
  onCopy: (t: string) => void
  onRegenerate: () => void
  onEdit: (t: string) => void
  onRetry: () => void
  onSpeak: (t: string) => void
  onStreamDone: () => void
  onSuggestion: (t: string) => void
}

export default function ConversationView({
  chat,
  sending,
  streamingId,
  onCopy,
  onRegenerate,
  onEdit,
  onRetry,
  onSpeak,
  onStreamDone,
  onSuggestion,
}: ConversationViewProps) {
  const ref = useRef<HTMLDivElement>(null)
  const stick = useRef(true)
  const [showJump, setShowJump] = useState(false)

  const scrollBottom = () => {
    const el = ref.current
    if (el) el.scrollTop = el.scrollHeight
  }

  const onScroll = () => {
    const el = ref.current
    if (!el) return
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120
    stick.current = near
    setShowJump(!near && (chat?.messages.length ?? 0) > 2)
  }

  const count = chat?.messages.length ?? 0
  useEffect(() => {
    if (stick.current) scrollBottom()
  }, [count, sending])

  useEffect(() => {
    if (!sending && !streamingId) return
    const t = setInterval(() => {
      if (stick.current) scrollBottom()
    }, 200)
    return () => clearInterval(t)
  }, [sending, streamingId])

  const lastAssistantId = [...(chat?.messages ?? [])]
    .reverse()
    .find((m) => m.role === 'assistant')?.id

  if (!chat || chat.messages.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-accent/10 text-accent">
          <Sparkles className="h-7 w-7" />
        </div>
        <div className="text-[19px] font-semibold text-ink dark:text-dark-ink">څه درته وکړم؟</div>
        <div className="grid w-full max-w-[420px] grid-cols-1 gap-2">
          {HOME_SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => onSuggestion(s)}
              className="rounded-xl border border-line bg-white px-4 py-3 text-start text-[15px] text-ink hover:bg-surface dark:border-dark-surface dark:bg-dark-bg dark:text-dark-ink dark:hover:bg-dark-surface"
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="relative h-full">
      <div ref={ref} onScroll={onScroll} className="h-full overflow-y-auto py-2">
        {chat.messages.map((m) => (
          <MessageBubble
            key={m.id}
            message={m}
            stream={streamingId === m.id}
            isLastAssistant={m.id === lastAssistantId}
            onCopy={onCopy}
            onRegenerate={onRegenerate}
            onEdit={onEdit}
            onRetry={onRetry}
            onSpeak={onSpeak}
            onStreamDone={onStreamDone}
          />
        ))}
        {sending && chat.messages[chat.messages.length - 1]?.role === 'user' ? (
          <div className="flex gap-2.5 px-4 py-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="flex items-center gap-2 text-[15px] text-muted dark:text-dark-muted">
              <span className="flex gap-1">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.3s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.15s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" />
              </span>
              ځواب لیکل کېږي…
            </div>
          </div>
        ) : null}
        <div className="h-2" />
      </div>
      {showJump ? (
        <button
          onClick={scrollBottom}
          className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full border border-line bg-white px-3 py-1.5 text-[13px] text-ink shadow-md dark:border-dark-surface dark:bg-dark-surface dark:text-dark-ink"
        >
          <ArrowDown className="h-4 w-4" /> وروستی
        </button>
      ) : null}
    </div>
  )
}
