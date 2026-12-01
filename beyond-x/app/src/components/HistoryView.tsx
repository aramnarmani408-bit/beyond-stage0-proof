import { useMemo, useState } from 'react'
import { Archive, Clock, Plus, Search } from 'lucide-react'
import type { Chat } from '../lib/types'
import { ChatActionSheet, HistoryRow } from './HistorySheet'

interface HistoryViewProps {
  chats: Chat[]
  activeId: string | null
  onSelect: (id: string) => void
  onNew: () => void
  onDelete: (id: string) => void
  onPin: (id: string) => void
  onRename: (id: string, title: string) => void
  onArchive: (id: string) => void
  onShare: (id: string) => void
}

export default function HistoryView({
  chats,
  activeId,
  onSelect,
  onNew,
  onDelete,
  onPin,
  onRename,
  onArchive,
  onShare,
}: HistoryViewProps) {
  const [q, setQ] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const [visible, setVisible] = useState(20)
  const [sheetChat, setSheetChat] = useState<Chat | null>(null)
  const [renaming, setRenaming] = useState(false)
  const [renameVal, setRenameVal] = useState('')

  const filtered = useMemo(() => {
    const query = q.trim()
    const list = chats.filter((c) => (showArchived ? c.archived : !c.archived))
    const matched = query ? list.filter((c) => c.title.includes(query)) : list
    const pinned = matched
      .filter((c) => c.pinned)
      .sort((a, b) => b.updatedAt - a.updatedAt)
    const rest = matched
      .filter((c) => !c.pinned)
      .sort((a, b) => b.updatedAt - a.updatedAt)
    return [...pinned, ...rest]
  }, [chats, q, showArchived])

  const shown = filtered.slice(0, visible)
  const archivedCount = chats.filter((c) => c.archived).length

  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 border-b border-line px-4 pb-3 pt-3 dark:border-dark-surface">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[19px] font-semibold text-ink dark:text-dark-ink">تاریخچه</h2>
          <button
            onClick={onNew}
            aria-label="نوې خبرې"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-white"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>
        <div className="flex items-center gap-2 rounded-full bg-surface px-3 py-2 dark:bg-dark-surface">
          <Search className="h-4 w-4 shrink-0 text-muted dark:text-dark-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="لټون…"
            aria-label="لټون"
            className="min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-muted focus:outline-none dark:text-dark-ink"
          />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {shown.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
            <Clock className="h-10 w-10 text-muted dark:text-dark-muted" />
            <div className="text-[16px] font-medium text-ink dark:text-dark-ink">
              هېڅ خبرې نشته
            </div>
            <div className="text-[14px] text-muted dark:text-dark-muted">
              نوې خبرې پیل کړئ — دلته به خوندي شي.
            </div>
          </div>
        ) : (
          shown.map((c) => (
            <HistoryRow
              key={c.id}
              chat={c}
              active={c.id === activeId}
              onSelect={() => onSelect(c.id)}
              onMenu={() => {
                setSheetChat(c)
                setRenaming(false)
                setRenameVal(c.title)
              }}
            />
          ))
        )}
        {filtered.length > visible ? (
          <button
            onClick={() => setVisible((v) => v + 20)}
            className="w-full py-3 text-[14px] text-accent"
          >
            نور وښیه
          </button>
        ) : null}
        {archivedCount > 0 ? (
          <button
            onClick={() => setShowArchived((s) => !s)}
            className="flex w-full items-center justify-center gap-2 py-3 text-[14px] text-muted dark:text-dark-muted"
          >
            <Archive className="h-4 w-4" /> آرشیف شوي ({archivedCount}){' '}
            {showArchived ? '— پټول' : '— ښودل'}
          </button>
        ) : null}
      </div>
      <ChatActionSheet
        chat={sheetChat}
        renaming={renaming}
        renameVal={renameVal}
        onRenaming={setRenaming}
        onRenameVal={setRenameVal}
        onClose={() => setSheetChat(null)}
        onPin={onPin}
        onRename={onRename}
        onArchive={onArchive}
        onShare={onShare}
        onDelete={onDelete}
      />
    </div>
  )
}
