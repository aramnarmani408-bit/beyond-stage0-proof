import { useEffect, useState } from 'react'
import AppShell from './components/AppShell'
import AppViews from './components/AppViews'
import Header from './components/Header'
import ComposerArea, { type ComposerSeed } from './components/ComposerArea'
import { demoChat } from './lib/demo'
import { loadSettings, saveSettings } from './lib/store'
import { useChats } from './lib/useChats'
import { useGatewayStatus } from './lib/useGatewayStatus'
import { useSend } from './lib/useSend'
import { useShare } from './lib/useShare'
import { useToast } from './lib/useToast'
import { useVoice } from './lib/useVoice'
import type { Mode, Settings, View } from './lib/types'
import { OPEN_WORKSPACE_EVENT, type OpenWorkspaceDetail } from './lib/plan-card'

export default function App() {
  const params = new URLSearchParams(window.location.search)
  const demoMode = params.get('demo') === '1'
  const viewParam = params.get('view')
  const startView = (
    ['conversation', 'history', 'profile', 'workspace'].includes(viewParam ?? '')
      ? viewParam
      : 'home'
  ) as View
  const {
    chats,
    active,
    activeId,
    create,
    select,
    remove,
    pin,
    archive,
    rename,
    setMessages,
    addMessage,
    updateMessage,
  } = useChats()
  const status = useGatewayStatus()
  const [demo] = useState(() => (demoMode ? demoChat() : null))
  const [view, setView] = useState<View>(startView)
  const [mode, setMode] = useState<Mode>(null)
  const [seed, setSeed] = useState<ComposerSeed | null>(null)
  const [settings, setSettings] = useState<Settings>(() => loadSettings())
  // Workspace Prototype v1: active project + opening prompt. wsKey
  // remounts the Workspace on every New Project / open, so stale
  // workspace state can never leak into the next project.
  const [wsProjectId, setWsProjectId] = useState<string | null>(null)
  const [wsPrompt, setWsPrompt] = useState<{ text: string; n: number; projectId?: string } | null>(null)
  const [wsKey, setWsKey] = useState(0)
  const { toastMsg, toast } = useToast()

  const { sending, sendingText, streamId, setStreamId, send, stop, regenerate, retry } =
    useSend({ active, create, addMessage, setMessages, updateMessage, mode, memory: settings.memory })

  const { copy, speak, shareChat } = useShare(toast)

  const { micState, toggleMic } = useVoice(
    (text) => setSeed({ text, n: Date.now(), append: true }),
    (msg) => toast(msg),
  )

  useEffect(() => saveSettings(settings), [settings])

  // W-4: a confirmed chat edit opens the Workspace on the SAME
  // project; the prompt carries its projectId so WorkspaceView
  // generates against that record (never a new one, never chat).
  useEffect(() => {
    const onOpen = (e: Event) => {
      const d = (e as CustomEvent<OpenWorkspaceDetail>).detail
      if (!d?.projectId) return
      setWsProjectId(d.projectId)
      setWsPrompt({ text: d.prompt, n: Date.now(), projectId: d.projectId })
      setWsKey((k) => k + 1)
      setView('workspace')
    }
    window.addEventListener(OPEN_WORKSPACE_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_WORKSPACE_EVENT, onOpen)
  }, [])

  useEffect(() => {
    const dark =
      settings.theme === 'dark' ||
      (settings.theme === 'system' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches)
    document.documentElement.classList.toggle('dark', dark)
  }, [settings.theme])

  const newChatGo = () => {
    create()
    setMode(null)
    setView('conversation')
  }

  /** Workspace Prototype v1: New Project is distinct from new chat —
   *  it opens the Workspace, not a conversation. */
  const newProjectGo = () => {
    setWsProjectId(null)
    setWsPrompt(null)
    setWsKey((k) => k + 1)
    setView('workspace')
  }

  const openProjectGo = (id: string) => {
    setWsProjectId(id)
    setWsPrompt(null)
    setWsKey((k) => k + 1)
    setView('workspace')
  }

  /** Dashboard central input: a request opens the Workspace with
   *  the prompt, which the Workspace recognises (plan + stack). */
  const dashboardSubmitGo = (t: string) => {
    setWsProjectId(null)
    setWsPrompt({ text: t, n: Date.now() })
    setWsKey((k) => k + 1)
    setView('workspace')
  }

  // Sending from home must open the new conversation (otherwise the
  // user message and the answer land in a chat the user never sees).
  const sendGo = (t: string, f?: File | null) => {
    setView('conversation')
    void send(t, f)
  }

  const selectChatGo = (id: string) => {
    select(id)
    setView('conversation')
  }

  const shownChat = active ?? (demoMode && view === 'conversation' ? demo : null)
  const showComposer = view === 'home' || view === 'conversation'

  return (
    <AppShell
      toast={toastMsg}
      wide={view === 'workspace'}
      header={
        <Header
          status={status}
          sending={sending}
          sendingText={sendingText}
          onNewChat={newChatGo}
          onOpenHistory={() => setView('history')}
          onOpenProfile={() => setView('profile')}
        />
      }
      composer={
        showComposer ? (
          <ComposerArea
            sending={sending}
            mode={mode}
            onModeChange={setMode}
            onSend={sendGo}
            onStop={stop}
            onMic={toggleMic}
            micState={micState}
            seed={seed}
            toast={toast}
          />
        ) : undefined
      }
    >
      <AppViews
        view={view}
        chats={chats}
        activeId={activeId}
        shownChat={shownChat}
        sending={sending}
        streamId={streamId}
        settings={settings}
        status={status}
        onSuggestion={sendGo}
        onSelectChat={selectChatGo}
        onNewChat={newChatGo}
        onCopy={copy}
        onRegenerate={regenerate}
        onEdit={(t) => setSeed({ text: t, n: Date.now() })}
        onRetry={retry}
        onSpeak={speak}
        onStreamDone={() => setStreamId(null)}
        onDelete={(id) => {
          remove(id)
          toast('خبرې ړنګې شوې')
        }}
        onPin={pin}
        onRename={rename}
        onArchive={archive}
        onShare={(id) => shareChat(chats, id)}
        onSettingsChange={setSettings}
        wsKey={wsKey}
        wsProjectId={wsProjectId}
        wsPrompt={wsPrompt}
        onNewProject={newProjectGo}
        onOpenProject={openProjectGo}
        onDashboardSubmit={dashboardSubmitGo}
        onWorkspaceBack={() => setView('home')}
      />
    </AppShell>
  )
}
