import { FileText } from 'lucide-react'
import type { ProjectFile } from '../../lib/project-record'
import { cn } from '../../lib/cn'

/** Workspace Prototype v1 — File System UI (system 3 of 4).
 *  Lists the active ProjectRecord manifest files; click a file to
 *  open it (the Code tab shows its content via the existing
 *  CodeBlock pattern). No fake files — only manifest.files. */
export default function FileTree({
  files,
  selected,
  onSelect,
}: {
  files: ProjectFile[]
  selected: string | null
  onSelect: (path: string) => void
}) {
  if (files.length === 0) {
    return (
      <div className="p-3 text-[14px] leading-6 text-muted dark:text-dark-muted">
        تر اوسه هېڅ فایل نشته — لومړی یو اپ جوړ کړه.
      </div>
    )
  }
  return (
    <div className="p-2" role="tree" aria-label="فایلونه">
      <div className="px-2 pb-1 text-[13px] font-semibold text-muted dark:text-dark-muted">
        فایلونه ({files.length})
      </div>
      {files.map((f) => {
        const active = f.path === selected
        const size = new TextEncoder().encode(f.content).length
        return (
          <button
            key={f.path}
            role="treeitem"
            aria-selected={active}
            onClick={() => onSelect(f.path)}
            className={cn(
              'flex w-full items-center gap-2 rounded-lg px-2 py-2 text-start text-[14px] leading-5',
              active
                ? 'bg-accent/10 font-medium text-accent-deep dark:text-accent'
                : 'text-ink hover:bg-surface dark:text-dark-ink dark:hover:bg-dark-surface',
            )}
          >
            <FileText className="h-4 w-4 shrink-0" />
            <span dir="ltr" className="min-w-0 flex-1 truncate">
              {f.path}
            </span>
            <span className="shrink-0 text-[12px] text-muted dark:text-dark-muted">
              {size >= 1024 ? (size / 1024).toFixed(1) + ' KB' : size + ' B'}
            </span>
          </button>
        )
      })}
    </div>
  )
}
