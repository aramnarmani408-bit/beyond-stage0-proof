import { useEffect, useState } from 'react'
import AppShell from './components/AppShell'
import Header from './components/Header'
import ComposerArea, { type ComposerSeed } from './components/ComposerArea'
import ConversationView from './components/ConversationView'
import HistoryView from './components/HistoryView'
import ProfileView from './components/ProfileView'
import HomeView from './components/HomeView'
import { demoChat } from './lib/demo'
import { loadSettings, saveSettings } from './lib/store'
import { useChats } from './lib/useChats'
import { useGatewayStatus } from './lib/useGatewayStatus'
import { useSend } from './lib/useSend'
import { useShare } from './lib/useShare'
import { useToast } from './lib/useToast'
import { useVoice } from './lib/useVoice'
import type { Chat, Mode, Settings, View } from './lib/types'

export default function App() {
  const params = new URLSearchParams(window.location.search)
  const demoMode = params.get('demo') === '1'
  const viewParam = params.get('view')
  const startView: View = (
    ['conversation', 'history', 'profile'].includes(viewParam ?? '')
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
  } = useChats()
  const status = useGatewayStatus()
  const [demo] = useState<Chat | null>(() => (demoMode ? demoChat() : null))
  const [view, setView] = useState<View>(startView)
  const [mode, setMode] = useState<Mode>(null)
  const [seed, setSeed] = useState<ComposerSeed | null>(null)
  const [settings, setSettings] = useState<Settings>(() => loadSettings())
  const { toastMsg, toast } = useToast()

  const { sending, sendingText, streamId, setStreamId, send, stop, regenerate, retry } =
    useSend({ active, create, addMessage, setMessages, mode })

  const { copy, speak, shareChat } = useShare(toast)

  const { micState, toggleMic } = useVoice(
    (text) => setSeed({ text, n: Date.now(), append: true }),
    (msg) => toast(msg),
  )

  useEffect(() => saveSettings(settings), [settings])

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

  const shownChat = active ?? (demoMode && view === 'conversation' ? demo : null)
  const showComposer = view === 'home' || view === 'conversation'

  return (
    <AppShell
      toast={toastMsg}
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
            onSend={(t, f) => void send(t, f)}
            onStop={stop}
            onMic={toggleMic}
            micState={micState}
            seed={seed}
            toast={toast}
          />
        ) : undefined
      }
    >
      {view === 'home' && (
        <HomeView
          chats={chats}
          onSuggestion={(t) => void send(t)}
          onSelect={(id) => {
            select(id)
            setView('conversation')
          }}
        />
      )}
      {view === 'conversation' && (
        <ConversationView
          chat={shownChat}
          sending={sending}
          streamingId={streamId}
          onCopy={copy}
          onRegenerate={regenerate}
          onEdit={(t) => setSeed({ text: t, n: Date.now() })}
          onRetry={retry}
          onSpeak={speak}
          onStreamDone={() => setStreamId(null)}
          onSuggestion={(t) => void send(t)}
        />
      )}
      {view === 'history' && (
        <HistoryView
          chats={chats}
          activeId={activeId}
          onSelect={(id) => {
            select(id)
            setView('conversation')
          }}
          onNew={newChatGo}
          onDelete={(id) => {
            remove(id)
            toast('خبرې ړنګې شوې')
          }}
          onPin={pin}
          onRename={rename}
          onArchive={archive}
          onShare={(id) => shareChat(chats, id)}
        />
      )}
      {view === 'profile' && (
        <ProfileView settings={settings} onSettingsChange={setSettings} status={status} />
      )}
    </AppShell>
  )
}
