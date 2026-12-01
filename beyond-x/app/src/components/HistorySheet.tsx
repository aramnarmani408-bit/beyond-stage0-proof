import { Archive, MoreVertical, Pencil, Pin, Share2, Trash2 } from 'lucide-react'
import type { Chat } from '../lib/types'
import { BottomSheet, SheetRow } from './Sheets'
import { relDate } from '../lib/dates'
import { cn } from '../lib/cn'

export function HistoryRow({
  chat,
  active,
  onSelect,
  onMenu,
}: {
  chat: Chat
  active: boolean
  onSelect: () => void
  onMenu: () => void
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-1 border-b border-line/60 px-2 dark:border-dark-surface/60',
        active && 'bg-surface dark:bg-dark-surface',
      )}
    >
      <button onClick={onSelect} className="min-w-0 flex-1 px-2 py-3 text-start">
        <div className="flex items-center gap-1.5">
          {chat.pinned ? <Pin className="h-3.5 w-3.5 shrink-0 text-accent" /> : null}
          <span className="truncate text-[15px] text-ink dark:text-dark-ink">{chat.title}</span>
        </div>
        <div className="mt-0.5 text-[12.5px] text-muted dark:text-dark-muted">
          {relDate(chat.updatedAt)} · {chat.messages.length} پیغامونه
        </div>
      </button>
      <button
        onClick={onMenu}
        aria-label="نورې چارې"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface dark:text-dark-muted dark:hover:bg-dark-surface"
      >
        <MoreVertical className="h-5 w-5" />
      </button>
    </div>
  )
}

interface ChatActionSheetProps {
  chat: Chat | null
  renaming: boolean
  renameVal: string
  onRenaming: (v: boolean) => void
  onRenameVal: (v: string) => void
  onClose: () => void
  onPin: (id: string) => void
  onRename: (id: string, title: string) => void
  onArchive: (id: string) => void
  onShare: (id: string) => void
  onDelete: (id: string) => void
}

export function ChatActionSheet({
  chat,
  renaming,
  renameVal,
  onRenaming,
  onRenameVal,
  onClose,
  onPin,
  onRename,
  onArchive,
  onShare,
  onDelete,
}: ChatActionSheetProps) {
  return (
    <BottomSheet open={chat !== null} onClose={onClose} title={chat?.title}>
      {renaming && chat ? (
        <div className="flex gap-2 p-2">
          <input
            value={renameVal}
            onChange={(e) => onRenameVal(e.target.value)}
            aria-label="نوی نوم"
            className="min-w-0 flex-1 rounded-full border border-line bg-surface px-3 py-2 text-[15px] text-ink focus:border-accent focus:outline-none dark:border-dark-surface dark:bg-dark-bg dark:text-dark-ink"
          />
          <button
            onClick={() => {
              if (renameVal.trim()) onRename(chat.id, renameVal.trim())
              onRenaming(false)
              onClose()
            }}
            className="rounded-full bg-accent px-4 text-[14px] font-medium text-white"
          >
            خوندي
          </button>
        </div>
      ) : (
        <>
          <SheetRow
            icon={<Pin className="h-5 w-5" />}
            label={chat?.pinned ? 'له پین څخه لرې کول' : 'پین کول'}
            onClick={() => {
              if (chat) onPin(chat.id)
              onClose()
            }}
          />
          <SheetRow
            icon={<Pencil className="h-5 w-5" />}
            label="نوم بدلول"
            onClick={() => onRenaming(true)}
          />
          <SheetRow
            icon={<Share2 className="h-5 w-5" />}
            label="شریکول"
            onClick={() => {
              if (chat) onShare(chat.id)
              onClose()
            }}
          />
          <SheetRow
            icon={<Archive className="h-5 w-5" />}
            label={chat?.archived ? 'له آرشیف څخه ایستل' : 'آرشیف کول'}
            onClick={() => {
              if (chat) onArchive(chat.id)
              onClose()
            }}
          />
          <SheetRow
            icon={<Trash2 className="h-5 w-5" />}
            label="ړنګول"
            onClick={() => {
              if (chat) onDelete(chat.id)
              onClose()
            }}
          />
        </>
      )}
    </BottomSheet>
  )
}
