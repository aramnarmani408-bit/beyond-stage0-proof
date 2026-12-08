import { useEffect, useRef, useState } from 'react'
import { Code2, Eye, MessageSquare, Send } from 'lucide-react'
import type { ChatMessage, Plan, WorkspaceMode } from '../../lib/types'
import { uid } from '../../lib/store'
import { cn } from '../../lib/cn'
import { needsPlanCard } from '../../lib/plan-card'
import {
  combineClarificationPrompt,
  generateProject,
  NeedsClarificationError,
} from '../../lib/project-builder'
import { restoreVersion } from '../../lib/project-versions'
import {
  getRecord,
  manifestHash,
  setActiveProjectId,
  type ProjectRecord,
} from '../../lib/project-record'
import { routeSend } from '../../lib/send'
import { hasBackendSession } from '../../lib/backend'
import {
  appendProjectMessage,
  loadProjectMessages,
  pullServerProjects,
  syncProjectToBackend,
} from '../../lib/project-sync'
import { WorkspaceModeSelector } from '../ModeSelector'
import MessageBubble from '../MessageBubble'
import { Btn, CodeBlock } from '../builder/panel-ui'
import FileTree from './FileTree'
import ProjectPreview from './ProjectPreview'

export type WorkspaceTab = 'chat' | 'preview' | 'code'

const TABS: Array<{ id: WorkspaceTab; label: string; icon: typeof MessageSquare }> = [
  { id: 'chat', label: 'خبرې', icon: MessageSquare },
  { id: 'preview', label: 'مخکتنه', icon: Eye },
  { id: 'code', label: 'کوډ', icon: Code2 },
]

function pickEntry(rec: ProjectRecord): string | null {
  const files = rec.manifest.files
  if (files.length === 0) return null
  return files.find((f) => f.path === 'index.html')?.path ?? files[0].path
}

function userMsg(text: string): ChatMessage {
  return { id: uid(), role: 'user', text, createdAt: Date.now() }
}

function asstMsg(text: string): ChatMessage {
  return { id: uid(), role: 'assistant', text, createdAt: Date.now() }
}

/** The gateway's real error, in plain Pashto — never a fake success.
 *  `detail` is the gateway's own text, shown under the Pashto line. */
function generationError(raw: string): { text: string; detail: string } {
  if (/model did not generate a project/i.test(raw))
    return {
      text: 'ماډل پروژه جوړه نه کړه. بیا هڅه وکړئ، یا لنډه غوښتنه ولیکئ — لومړی یو ساده بنسټ جوړ کړئ، بیا یې پراخ کړئ.',
      detail: raw,
    }
  if (raw === 'RateLimit')
    return { text: 'د ورځې حد ډک شوی دی — لږ وروسته بیا هڅه وکړئ.', detail: 'RateLimit (429)' }
  if (raw === 'Timeout')
    return { text: 'وخت پای ته ورسېد — انټرنیټ وګورئ او بیا هڅه وکړئ.', detail: 'Timeout' }
  if (raw === 'Network') return { text: 'انټرنیټ ته لاسرسی نشته.', detail: 'Network' }
  if (raw === 'NotFound')
    return { text: 'د پروژې لاره ونه موندل شوه (404) — ګیټوې تازه نه دی.', detail: 'NotFound (404)' }
  return { text: 'پروژه جوړه نه شوه — لاندې تېروتنه وګورئ او بیا هڅه وکړئ.', detail: raw }
}

/** Workspace Prototype v1 — Project Workspace.
 *
 * Chat / Preview / Code tabs. MOBILE: only ONE tab at a time (the tab
 * state renders exactly one pane below the md breakpoint — never three
 * panels together). DESKTOP (wide screens): Chat + Preview may sit side
 * by side; the Code tab is still a tab (full width when active).
 *
 * Modes are separate behaviour: Build (plan → confirm → generate),
 * Chat (plain answers via routeSend, no project generation), Plan
 * (confirm shows plan + stack and STOPS — Build starts only on the
 * separate explicit Build action). No APK, no Deployment, no Terminal,
 * no Visual Editor, no Git Sync, no Self-Repair — none of that is
 * built or called here. */
export default function WorkspaceView({
  projectId,
  initialPrompt,
  onBack,
  onNewProject,
}: {
  projectId: string | null
  initialPrompt: { text: string; n: number; projectId?: string } | null
  onBack: () => void
  onNewProject: () => void
}) {
  const [record, setRecord] = useState<ProjectRecord | null>(null)
  const [tab, setTab] = useState<WorkspaceTab>('chat')
  const [wsMode, setWsMode] = useState<WorkspaceMode>('build')
  const [messages, setMessages] = useState<ChatMessage[]>([
    asstMsg('سلام! دلته یو اپ یا ویب پاڼه جوړوو. خپله غوښتنه ولیکه — لکه: «د ښوونځي د مدیریت یو عصري اپ جوړ کړه».'),
  ])
  const [pendingPlan, setPendingPlan] = useState<Plan | null>(null)
  const [planConfirmed, setPlanConfirmed] = useState(false)
  const [selectedFile, setSelectedFile] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)
  const [syncStatus, setSyncStatus] = useState('')
  const [input, setInput] = useState('')
  const [lastGen, setLastGen] = useState<{ prompt: string; framework: 'html' | 'react' } | null>(null)
  // R-5: pending gateway clarification. While set, the next user send
  // IS the answer (never plan-card/chat routing) and generation
  // resumes with the same framework + same projectId. Cleared on
  // success, mode switch, project change, back, or new project.
  const [pendingClarification, setPendingClarification] = useState<{
    promptText: string
    framework: 'html' | 'react'
    projectId: string | null
    questions: string[]
    requestId: string | null
  } | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  // Load an existing project (Dashboard → open) on mount. Local copy
  // shows first; a signed-in pull/sync then runs without ever deleting
  // local work when offline or when the backend route is unavailable.
  useEffect(() => {
    setPendingClarification(null) // project change abandons a pending question
    if (!projectId) return
    const rec = getRecord(projectId)
    if (!rec) return
    setActiveProjectId(rec.manifest.projectId)
    setRecord(rec)
    setSelectedFile(pickEntry(rec))
    const stored = loadProjectMessages(rec.manifest.projectId)
    setMessages(stored.length > 0
      ? stored.map((m) => ({ id: m.id, role: m.role === 'system' ? 'assistant' : m.role, text: m.content, createdAt: m.createdAt }))
      : [asstMsg(
          `پروژه «${rec.manifest.name}» پرانیستل شوه — نسخه ${rec.manifest.version}، ${rec.manifest.files.length} فایلونه. د بدلون لپاره یې په Build حالت کې ولیکه.`,
        )])
    if (!hasBackendSession()) {
      setSyncStatus('یوازې په دې وسیله کې خوندي ده')
      return
    }
    let cancelled = false
    void (async () => {
      const pulled = await pullServerProjects()
      if (cancelled) return
      const fresh = getRecord(rec.manifest.projectId) ?? rec
      setRecord(fresh)
      setSelectedFile(pickEntry(fresh))
      const freshMessages = loadProjectMessages(fresh.manifest.projectId)
      if (freshMessages.length > 0) {
        setMessages(freshMessages.map((m) => ({
          id: m.id, role: m.role === 'system' ? 'assistant' : m.role, text: m.content, createdAt: m.createdAt,
        })))
      }
      if (pulled.status === 'conflict') {
        setSyncStatus(pulled.message)
        return
      }
      const synced = await syncProjectToBackend(fresh)
      if (!cancelled) setSyncStatus(synced.message)
    })()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId])

  const addMsg = (m: ChatMessage, projectIdForMessage = record?.manifest.projectId) => {
    setMessages((prev) => [...prev, m])
    if (projectIdForMessage && (m.role === 'user' || m.role === 'assistant')) {
      appendProjectMessage(projectIdForMessage, {
        id: m.id,
        role: m.role,
        content: m.text,
        createdAt: m.createdAt,
      })
    }
  }

  const onCopy = (t: string) => {
    try {
      void navigator.clipboard?.writeText(t)
    } catch {
      /* clipboard unavailable — copy is best-effort */
    }
  }

  /** Start generation via the gateway (the FIRST real caller of
   *  generateProject). Throws are shown honestly, never faked.
   *  HTML stack (R-8): index.html is the entry; separate CSS/JS files
   *  are allowed and really previewed, as long as paths are relative
   *  and no build step is needed. */
  const startGeneration = async (
    promptText: string,
    framework: 'html' | 'react',
    // R-5: explicit target (null = create new). Defaults to the open
    // project; a clarification answer passes the id captured when the
    // question was asked, so ownership/context cannot drift.
    targetProjectId: string | null = record?.manifest.projectId ?? null,
  ) => {
    if (generating) return
    setGenerating(true)
    setLastGen({ prompt: promptText, framework })
    const genPrompt =
      framework === 'html'
        ? promptText +
          ' — اصلي پاڼه index.html وي؛ CSS او JS بېل فایلونه کېدای شي، خو لارې یې relative وي او build step ته اړتیا ونه لري.'
        : promptText
    try {
      const { record: rec, result, truncatedFiles } = await generateProject(genPrompt, {
        // R-3 rule 1: pass the OPEN project's id explicitly; omitting
        // it (no open project) creates a new one. The global active
        // pointer is never used to choose the write target.
        projectId: targetProjectId ?? undefined,
        framework,
      })
      const fresh = getRecord(rec.manifest.projectId) ?? rec
      setRecord(fresh)
      setSelectedFile(pickEntry(fresh))
      setPendingClarification(null)
      setPendingPlan(null)
      setPlanConfirmed(false)
      const note =
        truncatedFiles > 0
          ? ` یادونه: د ۲۰ فایلونو له حد څخه ${truncatedFiles} فایلونه ونه ساتل شول — یوازې لومړني ۲۰ خوندي شول.`
          : ''
      appendProjectMessage(fresh.manifest.projectId, {
        id: `prompt-${fresh.manifest.projectId}-${fresh.manifest.version}`,
        role: 'user',
        content: promptText,
        createdAt: Date.now(),
      })
      addMsg(
        asstMsg(
          `پروژه جوړه شوه — ${result.summary || fresh.manifest.name} (${fresh.manifest.files.length} فایلونه، نسخه ${fresh.manifest.version}).${note} فایلونه په Code tab کې وګوره، مخکتنه په Preview tab کې.`,
        ),
        fresh.manifest.projectId,
      )
      setTab('code')
      const synced = await syncProjectToBackend(fresh)
      setSyncStatus(synced.message)
    } catch (e) {
      if (e instanceof NeedsClarificationError) {
        // R-5: ask, don't error. The next send is the answer; a
        // repeated 409 simply replaces this pending context with the
        // combined prompt + new questions.
        setPendingClarification({
          promptText,
          framework,
          projectId: targetProjectId,
          questions: e.questions,
          requestId: e.requestId,
        })
        setPendingPlan(null)
        setPlanConfirmed(false)
        const numbered = e.questions.map((q, i) => `${i + 1}. ${q}`).join('\n')
        addMsg(
          asstMsg(
            `${e.summary || 'د پروژې له جوړولو مخکې وضاحت ته اړتیا ده.'}\n${numbered}\nځواب ولیکه — پروژه به همداسې جوړه شي.`,
          ),
        )
        return
      }
      const raw = e instanceof Error ? e.message : 'نامعلومه تېروتنه'
      const err = generationError(raw)
      addMsg({
        id: uid(),
        role: 'assistant',
        text: err.text,
        createdAt: Date.now(),
        doing: 'error',
        errorDetail: err.detail,
      })
    } finally {
      setGenerating(false)
    }
  }

  /** One send from the Workspace chat input. Build/Plan: a creation
   *  request shows its plan (+ stack); Chat: plain answers only. */
  const handlePrompt = async (text: string) => {
    const t = text.trim()
    if (!t || generating) return
    addMsg(userMsg(t))
    if (pendingClarification) {
      // R-5: this send answers the gateway's questions — resume the
      // SAME generation (same framework, same projectId) with the
      // combined context. Plan-card/chat routing never sees it.
      const pending = pendingClarification
      await startGeneration(
        combineClarificationPrompt(pending.promptText, pending.questions, t),
        pending.framework,
        pending.projectId,
      )
      return
    }
    if (wsMode === 'chat') {
      try {
        const r = await routeSend(t, null, null, null)
        // Text only: the Workspace never renders the old single-file
        // builder (BuilderView) inline — generation lives in Build mode.
        addMsg(asstMsg(r.text || 'ځواب راغی.'))
      } catch (e) {
        const raw = e instanceof Error ? e.message : 'نامعلومه تېروتنه'
        addMsg({
          id: uid(),
          role: 'assistant',
          text: 'وبښئ — ځواب رانه غی. بیا هڅه وکړئ.',
          createdAt: Date.now(),
          doing: 'error',
          errorDetail: raw,
        })
      }
      return
    }
    const plan = needsPlanCard(t)
    if (plan) {
      setPendingPlan(plan)
      setPlanConfirmed(false)
      addMsg(asstMsg('پلان چمتو دی — لاندې یې وګوره او تایید یې کړه.'))
      return
    }
    try {
      const r = await routeSend(t, null, null, null)
      addMsg(asstMsg(r.text || 'ځواب راغی.'))
    } catch (e) {
      const raw = e instanceof Error ? e.message : 'نامعلومه تېروتنه'
      addMsg({
        id: uid(),
        role: 'assistant',
        text: 'وبښئ — ځواب رانه غی. بیا هڅه وکړئ.',
        createdAt: Date.now(),
        doing: 'error',
        errorDetail: raw,
      })
    }
  }

  const handlePromptRef = useRef(handlePrompt)
  handlePromptRef.current = handlePrompt

  // Dashboard central input / suggestion → open the Workspace with a prompt.
  // W-4: a prompt carrying projectId is an already-confirmed chat
  // edit of that existing project — generate against it directly
  // (no second plan card, no new record, no plain chat).
  const initialRef = useRef(0)
  useEffect(() => {
    if (initialPrompt && initialPrompt.n !== initialRef.current) {
      initialRef.current = initialPrompt.n
      if (initialPrompt.projectId) {
        const targetId = initialPrompt.projectId
        const framework =
          getRecord(targetId)?.manifest.framework === 'react' ? 'react' : 'html'
        addMsg(userMsg(initialPrompt.text), targetId)
        void startGeneration(initialPrompt.text, framework, targetId)
      } else {
        void handlePromptRef.current(initialPrompt.text)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt])

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, pendingPlan, generating])

  const sendNow = () => {
    if (!input.trim()) return
    const t = input
    setInput('')
    void handlePrompt(t)
  }

  /** A-07-04: restore a prior version from versions[]. The restored
   *  manifest lands as a new version; the current one stays in
   *  versions[], so the restore itself can be undone the same way. */
  const onRestoreVersion = (version: number) => {
    if (!record || generating) return
    const restored = restoreVersion(record.manifest.projectId, version)
    if (!restored) return
    const fresh = getRecord(restored.manifest.projectId) ?? restored
    setRecord(fresh)
    setSelectedFile(pickEntry(fresh))
    addMsg(
      asstMsg(
        `نسخه ${version} بېرته راوړل شوه — اوس نسخه ${fresh.manifest.version} ده (${fresh.manifest.files.length} فایلونه). پخوانۍ نسخه هم په نسخو کې ساتل شوې ده.`,
      ),
    )
    void syncProjectToBackend(fresh).then((result) => setSyncStatus(result.message))
  }

  /** W-4: confirming an edit plan generates against the plan's
   *  existing projectId (keeping its framework), never a new record
   *  — even when this Workspace was opened as a new project. */
  const confirmPendingPlan = () => {
    if (!pendingPlan) return
    const targetId = pendingPlan.projectId ?? record?.manifest.projectId ?? null
    const framework = pendingPlan.projectId
      ? getRecord(pendingPlan.projectId)?.manifest.framework === 'react'
        ? 'react'
        : 'html'
      : (pendingPlan.stack?.framework ?? 'html')
    void startGeneration(pendingPlan.prompt, framework, targetId)
  }

  const retryGeneration = () => {
    if (!lastGen || generating) return
    void startGeneration(lastGen.prompt, lastGen.framework)
  }

  const files = record?.manifest.files ?? []
  const selected = files.find((f) => f.path === selectedFile) ?? null
  const lastAssistantId = [...messages].reverse().find((m) => m.role === 'assistant')?.id

  return (
    <div className="flex h-full flex-col">
      {/* Workspace header: project name + version, back, new project. */}
      <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2 dark:border-dark-surface">
        <button
          onClick={() => { setPendingClarification(null); onBack() }}
          className="rounded-full px-2.5 py-1.5 text-[14px] font-medium text-muted hover:bg-surface hover:text-ink dark:text-dark-muted dark:hover:bg-dark-surface dark:hover:text-dark-ink"
        >
          ‹ کور
        </button>
        <div className="min-w-0 flex-1 truncate text-[15px] font-semibold text-ink dark:text-dark-ink">
          {record ? record.manifest.name : 'نوې پروژه'}
          {record ? (
            <span className="ml-2 text-[12.5px] font-normal text-muted dark:text-dark-muted">
              نسخه {record.manifest.version} · {files.length} فایلونه
            </span>
          ) : null}
          {syncStatus ? (
            <span className="block truncate text-[12px] font-normal text-muted dark:text-dark-muted">
              {syncStatus}
            </span>
          ) : null}
        </div>
        <button
          onClick={() => { setPendingClarification(null); onNewProject() }}
          className="shrink-0 rounded-full bg-accent px-3 py-1.5 text-[13.5px] font-medium text-white hover:bg-accent-deep"
        >
          + نوې پروژه
        </button>
      </div>

      {/* Tab bar — one tab at a time on mobile (see panes below). */}
      <div className="flex shrink-0 gap-1 border-b border-line px-3 py-2 dark:border-dark-surface" role="tablist" aria-label="د ورکشاپ ټبونه">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              'flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13.5px] font-medium',
              tab === id
                ? 'border-accent bg-accent/10 text-accent-deep dark:text-accent'
                : 'border-line bg-surface text-muted hover:text-ink dark:border-dark-surface dark:bg-dark-surface dark:text-dark-muted dark:hover:text-dark-ink',
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Panes: mobile shows ONLY the active tab; desktop (md+) shows
          Chat + Preview side by side; Code is always a tab alone. */}
      <div className={cn('min-h-0 flex-1', tab === 'code' ? 'block' : 'md:grid md:grid-cols-2')}>
        {/* Chat pane */}
        <section
          className={cn(
            'h-full min-h-0 flex-col',
            tab === 'chat' ? 'flex' : tab === 'preview' ? 'hidden md:flex' : 'hidden',
          )}
          aria-label="خبرې"
        >
          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto py-2">
            {messages.map((m) => (
              <MessageBubble
                key={m.id}
                message={m}
                isLastAssistant={m.id === lastAssistantId}
                onCopy={onCopy}
                onRetry={retryGeneration}
              />
            ))}
            {generating ? (
              <div className="flex gap-2.5 px-4 py-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-white">
                  <MessageSquare className="h-4 w-4" />
                </div>
                <div className="flex items-center gap-2 text-[15px] text-muted dark:text-dark-muted">
                  <span className="flex gap-1">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.3s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.15s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" />
                  </span>
                  پروژه جوړېږي…
                </div>
              </div>
            ) : null}
            {pendingPlan ? (
              <div className="mx-4 mb-2 mt-2 rounded-xl border border-line bg-surface p-3 dark:border-dark-surface dark:bg-dark-surface">
                <div className="text-[14px] font-semibold text-ink dark:text-dark-ink">
                  پلان: {pendingPlan.summary}
                </div>
                <ul className="mt-1 list-disc pr-4 text-[14px] leading-6 text-muted dark:text-dark-muted">
                  {pendingPlan.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
                {pendingPlan.stack ? (
                  <div className="mt-2 rounded-lg bg-white p-2 text-[13.5px] leading-6 text-ink dark:bg-dark-bg dark:text-dark-ink">
                    <div className="font-semibold">
                      وړاندیز شوی سټېک:{' '}
                      {pendingPlan.stack.framework === 'html' ? 'HTML/CSS/JS' : 'React'}
                    </div>
                    <div>{pendingPlan.stack.reason}</div>
                    <div className="text-muted dark:text-dark-muted">
                      ساتنه: {pendingPlan.stack.storage === 'localStorage' ? 'localStorage (په دې پروټوټایپ کې)' : 'D1'} · اندروید:{' '}
                      {pendingPlan.stack.android}
                    </div>
                    <div className="text-muted dark:text-dark-muted">{pendingPlan.stack.previewNote}</div>
                  </div>
                ) : null}
                {wsMode === 'plan' && !planConfirmed ? (
                  <div className="mt-2 text-[13.5px] leading-6 text-muted dark:text-dark-muted">
                    Plan حالت دی — پلان یوازې ښودل کېږي، جوړول نه کېږي. د تایید وروسته به جلا «جوړ کړه» تڼۍ ښکاره شي.
                  </div>
                ) : null}
                <div className="mt-2 flex flex-wrap gap-2">
                  {wsMode === 'plan' && !planConfirmed ? (
                    <Btn
                      primary
                      onClick={() => setPlanConfirmed(true)}
                      disabled={generating}
                    >
                      پلان تایید کړه
                    </Btn>
                  ) : (
                    <Btn
                      primary
                      onClick={confirmPendingPlan}
                      disabled={generating}
                    >
                      {pendingPlan.projectId
                        ? 'هو، سم یې کړه'
                        : wsMode === 'plan'
                          ? 'اوس یې جوړ کړه'
                          : 'هو، جوړ یې کړه'}
                    </Btn>
                  )}
                  <Btn
                    onClick={() => {
                      setPendingPlan(null)
                      setPlanConfirmed(false)
                    }}
                    disabled={generating}
                  >
                    نه
                  </Btn>
                </div>
              </div>
            ) : null}
          </div>
          <div className="shrink-0 border-t border-line px-3 pb-2 pt-1 dark:border-dark-surface">
            <WorkspaceModeSelector mode={wsMode} onChange={(m) => { setPendingClarification(null); setWsMode(m) }} disabled={generating} />
            <div className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    sendNow()
                  }
                }}
                placeholder={
                  pendingClarification
                    ? 'د پوښتنو ځواب ولیکه…'
                    : wsMode === 'plan'
                    ? 'پلان ولیکه — جوړول به یوازې ستا په امر کېږي…'
                    : wsMode === 'chat'
                      ? 'پوښتنه وکړه…'
                      : 'یو اپ یا ویب پاڼه جوړه کړه…'
                }
                rows={2}
                dir="auto"
                disabled={generating}
                className="min-h-10 flex-1 resize-none rounded-xl border border-line bg-white px-3 py-2 text-[15px] leading-6 text-ink outline-none focus:border-accent disabled:opacity-50 dark:border-dark-surface dark:bg-dark-bg dark:text-dark-ink"
              />
              <button
                onClick={sendNow}
                disabled={generating || !input.trim()}
                aria-label="استول"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-white hover:bg-accent-deep disabled:opacity-45"
              >
                <Send className="h-5 w-5" />
              </button>
            </div>
          </div>
        </section>

        {/* Preview pane — R-8 real multi-file HTML/CSS/JS runtime in
            the sandboxed iframe; React/TSX is plainly unsupported. */}
        <section
          className={cn(
            'h-full min-h-0 overflow-y-auto p-3',
            tab === 'preview' ? 'block' : tab === 'chat' ? 'hidden md:block' : 'hidden',
          )}
          aria-label="مخکتنه"
        >
          {files.length === 0 || !record ? (
            <div className="p-3 text-[15px] leading-7 text-muted dark:text-dark-muted">
              تر اوسه هېڅ فایل نشته — لومړی په Chat tab کې یو اپ جوړ کړه، بیا دلته یې مخکتنه وګوره.
            </div>
          ) : (
            <ProjectPreview
              files={files}
              previewKey={`${record.manifest.projectId}-${record.manifest.version}-${manifestHash(record.manifest)}`}
            />
          )}
        </section>

        {/* Code pane — file tree + code display (existing CodeBlock). */}
        <section
          className={cn(
            'h-full min-h-0 flex-col',
            tab === 'code' ? 'flex' : 'hidden',
          )}
          aria-label="کوډ"
        >
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            <div className="max-h-44 shrink-0 overflow-y-auto border-b border-line md:max-h-none md:w-60 md:border-b-0 md:border-e dark:border-dark-surface">
              <FileTree files={files} selected={selectedFile} onSelect={setSelectedFile} />
              {record && record.versions.length > 1 ? (
                <div className="border-t border-line p-2 dark:border-dark-surface" aria-label="نسخې">
                  <div className="px-2 pb-1 text-[13px] font-semibold text-muted dark:text-dark-muted">
                    نسخې ({record.versions.length})
                  </div>
                  {[...record.versions].reverse().map((v, i) => (
                    <div
                      key={v.version + '-' + i}
                      className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[13.5px] text-ink dark:text-dark-ink"
                    >
                      <span className="min-w-0 flex-1 truncate">
                        نسخه {v.version} · {v.files.length} فایلونه
                        {v.version === record.manifest.version ? ' (اوسنۍ)' : ''}
                      </span>
                      {v.version !== record.manifest.version ? (
                        <button
                          onClick={() => onRestoreVersion(v.version)}
                          disabled={generating}
                          className="shrink-0 rounded-full border border-line px-2.5 py-1 text-[12.5px] font-medium text-accent-deep hover:bg-accent/10 disabled:opacity-45 dark:border-dark-surface dark:text-accent"
                        >
                          بېرته راوړه
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {selected ? (
                <>
                  <div dir="ltr" className="mb-2 truncate text-left text-[13.5px] font-semibold text-muted dark:text-dark-muted">
                    {selected.path}
                  </div>
                  <CodeBlock code={selected.content} lang="html" />
                </>
              ) : (
                <div className="text-[15px] leading-7 text-muted dark:text-dark-muted">
                  یو فایل وټاکه — یا لومړی یو اپ جوړ کړه.
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
