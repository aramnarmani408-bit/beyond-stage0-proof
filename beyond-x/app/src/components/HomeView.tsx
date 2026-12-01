import { Clock, Sparkles } from 'lucide-react'
import type { Chat } from '../lib/types'
import { HOME_SUGGESTIONS } from '../lib/demo'

interface HomeViewProps {
  chats: Chat[]
  onSuggestion: (t: string) => void
  onSelect: (id: string) => void
}

/** Minimal home (directive §5): identity, one welcome line, a short subtitle,
 *  a small number of useful suggestions. No capability catalog. */
export default function HomeView({ chats, onSuggestion, onSelect }: HomeViewProps) {
  const recent = chats
    .filter((c) => !c.archived && c.messages.length > 0)
    .slice(0, 3)
  return (
    <div className="flex h-full flex-col overflow-y-auto px-5 pb-4 pt-10">
      <div className="flex flex-col items-center text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-white">
          <Sparkles className="h-7 w-7" />
        </div>
        <h1 className="text-[26px] font-semibold leading-9 text-ink dark:text-dark-ink">
          سلام، زه BEYOND X یم
        </h1>
        <p className="mt-1.5 max-w-[420px] text-[15px] leading-6 text-muted dark:text-dark-muted">
          ستا پښتو ملګری — پوښتنه وکړه، سند جوړ کړه، درس واخله، انځور جوړ کړه.
        </p>
      </div>
      <div className="mx-auto mt-7 grid w-full max-w-[520px] grid-cols-1 gap-2 sm:grid-cols-2">
        {HOME_SUGGESTIONS.map((s) => (
          <button
            key={s}
            onClick={() => onSuggestion(s)}
            className="rounded-xl border border-line bg-white px-4 py-3.5 text-start text-[15px] text-ink hover:bg-surface dark:border-dark-surface dark:bg-dark-bg dark:text-dark-ink dark:hover:bg-dark-surface"
          >
            {s}
          </button>
        ))}
      </div>
      {recent.length > 0 ? (
        <div className="mx-auto mt-7 w-full max-w-[520px]">
          <div className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-muted dark:text-dark-muted">
            <Clock className="h-4 w-4" /> وروستۍ خبرې
          </div>
          {recent.map((c) => (
            <button
              key={c.id}
              onClick={() => onSelect(c.id)}
              className="w-full truncate rounded-lg px-2 py-2.5 text-start text-[15px] text-ink hover:bg-surface dark:text-dark-ink dark:hover:bg-dark-surface"
            >
              {c.title}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
