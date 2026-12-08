import { useEffect } from 'react'
import ConversationView from './ConversationView'
import HistoryView from './HistoryView'
import HomeView from './HomeView'
import ProfileView from './ProfileView'
import WorkspaceView from './workspace/WorkspaceView'
import type { Chat, GatewayStatus, Settings, View } from '../lib/types'
import { COURSE_BUILD_EVENT } from '../lib/lae-types'

/** The four views (split out of App.tsx, Guardian NF10: App.tsx was
 *  over the push limit). All navigation lives in App; this file only
 *  renders the active view. */

export interface AppViewsProps {
  view: View
  chats: Chat[]
  activeId: string | null
  shownChat: Chat | null
  sending: boolean
  streamId: string | null
  settings: Settings
  status: GatewayStatus
  onSuggestion: (t: string) => void
  onSelectChat: (id: string) => void
  onNewChat: () => void
  onCopy: (t: string) => void
  onRegenerate: () => void
  onEdit: (t: string) => void
  onRetry: () => void
  onSpeak: (t: string) => void
  onStreamDone: () => void
  onDelete: (id: string) => void
  onPin: (id: string) => void
  onRename: (id: string, title: string) => void
  onArchive: (id: string) => void
  onShare: (id: string) => void
  onSettingsChange: (s: Settings) => void
  /** Workspace Prototype v1: dashboard + workspace wiring. */
  wsKey: number
  wsProjectId: string | null
  wsPrompt: { text: string; n: number; projectId?: string } | null
  onNewProject: () => void
  onOpenProject: (id: string) => void
  onDashboardSubmit: (t: string) => void
  onWorkspaceBack: () => void
}

export default function AppViews(p: AppViewsProps) {
  // Q2 (JD35): the build-on-request channel. A non-created course card
  // (CourseView) dispatches COURSE_BUILD_EVENT with its title; the
  // request is sent as a normal user message, so the gateway builds
  // the course and returns it as a `created` doing.
  useEffect(() => {
    const onBuild = (e: Event) => {
      const t = (e as CustomEvent<{ title?: string }>).detail?.title
      if (t) p.onSuggestion('دا کورس جوړ کړه: ' + t)
    }
    window.addEventListener(COURSE_BUILD_EVENT, onBuild)
    return () => window.removeEventListener(COURSE_BUILD_EVENT, onBuild)
  }, [p.onSuggestion])
  if (p.view === 'home')
    return (
      <HomeView
        chats={p.chats}
        onSuggestion={p.onSuggestion}
        onSelect={p.onSelectChat}
        onNewProject={p.onNewProject}
        onOpenProject={p.onOpenProject}
        onDashboardSubmit={p.onDashboardSubmit}
      />
    )
  if (p.view === 'workspace')
    return (
      <WorkspaceView
        key={p.wsKey}
        projectId={p.wsProjectId}
        initialPrompt={p.wsPrompt}
        onBack={p.onWorkspaceBack}
        onNewProject={p.onNewProject}
      />
    )
  if (p.view === 'conversation')
    return (
      <ConversationView
        chat={p.shownChat}
        sending={p.sending}
        streamingId={p.streamId}
        onCopy={p.onCopy}
        onRegenerate={p.onRegenerate}
        onEdit={p.onEdit}
        onRetry={p.onRetry}
        onSpeak={p.onSpeak}
        onStreamDone={p.onStreamDone}
        onSuggestion={p.onSuggestion}
      />
    )
  if (p.view === 'history')
    return (
      <HistoryView
        chats={p.chats}
        activeId={p.activeId}
        onSelect={p.onSelectChat}
        onNew={p.onNewChat}
        onDelete={p.onDelete}
        onPin={p.onPin}
        onRename={p.onRename}
        onArchive={p.onArchive}
        onShare={p.onShare}
      />
    )
  return <ProfileView settings={p.settings} onSettingsChange={p.onSettingsChange} status={p.status} />
}
