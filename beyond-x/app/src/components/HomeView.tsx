import { useEffect, useState } from 'react'
import { Clock, FolderOpen, Plus, Sparkles } from 'lucide-react'
import type { Chat } from '../lib/types'
import { HOME_SUGGESTIONS } from '../lib/demo'
import { listRecords, type ProjectRecord } from '../lib/project-record'
import { hasBackendSession } from '../lib/backend'
import { isProjectSynced, pullServerProjects } from '../lib/project-sync'

interface HomeViewProps {
  chats: Chat[]
  onSuggestion: (t: string) => void
  onSelect: (id: string) => void
  /** Workspace Prototype v1 — Dashboard pieces. */
  onNewProject: () => void
  onOpenProject: (id: string) => void
  onDashboardSubmit: (t: string) => void
}

/** Minimal home (directive §5): identity, one welcome line, a short subtitle,
 *  a small number of useful suggestions. No capability catalog.
 *  Workspace Prototype v1: the Dashboard also carries a New Project
 *  button, a CENTRAL input (a build request opens the Workspace),
 *  and recent PROJECTS (from listRecords) beside recent chats. */
export default function HomeView({ chats, onSuggestion, onSelect, onNewProject, onOpenProject, onDashboardSubmit }: HomeViewProps) {
  const recent = chats
    .filter((c) => !c.archived && c.messages.length > 0)
    .slice(0, 3)
  const [projects, setProjects] = useState<ProjectRecord[]>(() => listRecords().slice(0, 5))
  useEffect(() => {
    if (!hasBackendSession()) return
    let cancelled = false
    void pullServerProjects().then(() => {
      if (!cancelled) setProjects(listRecords().slice(0, 5))
    })
    return () => { cancelled = true }
  }, [])
  const [dashInput, setDashInput] = useState('')
  const submitDash = () => {
    const t = dashInput.trim()
    if (!t) return
    setDashInput('')
    onDashboardSubmit(t)
  }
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
      {/* Dashboard central input — a build request opens the Workspace. */}
      <div className="mx-auto mt-6 flex w-full max-w-[520px] items-end gap-2">
        <textarea
          value={dashInput}
          onChange={(e) => setDashInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submitDash()
            }
          }}
          placeholder="یو اپ یا ویب پاڼه جوړه کړه…"
          rows={2}
          dir="auto"
          className="min-h-10 flex-1 resize-none rounded-xl border border-line bg-white px-3 py-2.5 text-[15px] leading-6 text-ink outline-none focus:border-accent dark:border-dark-surface dark:bg-dark-bg dark:text-dark-ink"
        />
        <button
          onClick={submitDash}
          disabled={!dashInput.trim()}
          className="flex h-10 shrink-0 items-center rounded-full bg-accent px-4 text-[14px] font-medium text-white hover:bg-accent-deep disabled:opacity-45"
        >
          جوړ کړه
        </button>
      </div>
      <div className="mx-auto mt-3 flex w-full max-w-[520px] justify-center">
        <button
          onClick={onNewProject}
          className="flex items-center gap-1.5 rounded-full border border-accent bg-accent/10 px-4 py-2 text-[14px] font-medium text-accent-deep hover:bg-accent/20 dark:text-accent"
        >
          <Plus className="h-4 w-4" /> نوې پروژه
        </button>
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
      {projects.length > 0 ? (
        <div className="mx-auto mt-7 w-full max-w-[520px]">
          <div className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-muted dark:text-dark-muted">
            <FolderOpen className="h-4 w-4" /> وروستۍ پروژې
          </div>
          {projects.map((p) => (
            <button
              key={p.manifest.projectId}
              onClick={() => onOpenProject(p.manifest.projectId)}
              className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2.5 text-start text-[15px] text-ink hover:bg-surface dark:text-dark-ink dark:hover:bg-dark-surface"
            >
              <span className="min-w-0 flex-1 truncate">{p.manifest.name}</span>
              <span className="shrink-0 text-[12.5px] text-muted dark:text-dark-muted">
                نسخه {p.manifest.version} · {p.manifest.files.length} فایلونه · {isProjectSynced(p.manifest.projectId) ? 'sync' : 'ځايي'}
              </span>
            </button>
          ))}
        </div>
      ) : null}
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
