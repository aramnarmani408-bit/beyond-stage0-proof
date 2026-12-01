import type { PanelKind } from '../../lib/builder-panels'
import CodeView from './CodeView'
import WebsiteView from './WebsiteView'
import AppBuilderView from './AppBuilderView'
import BrowserView from './BrowserView'
import ImagesView from './ImagesView'
import GamesView from './GamesView'
import LanguageView from './LanguageView'
import BooksView from './BooksView'
import IslamicView from './IslamicView'
import { BridgeView, MobileView } from './PanelsA'
import DecisionView from './DecisionView'
import DesignView from './DesignView'
import TrainingView from './TrainingView'
import FilesView from './FilesView'
import OrnateView from './OrnateView'
import SceneView from './SceneView'
import LessonView from './LessonView'
import MathView from './MathView'

/** Builder dispatcher: a builder doing renders its view, nothing else.
 *  Living-answer doings (calculator/diagram/quiz/document/table/slides/
 *  course) are rendered by LaeView, never here. */

export function isBuilderDoing(doing: string | null | undefined): boolean {
  return (
    doing === 'code' ||
    doing === 'website' ||
    doing === 'appbuilder' ||
    doing === 'browser' ||
    doing === 'panel'
  )
}

export default function BuilderView({
  doing,
  spec,
}: {
  doing: string | null | undefined
  spec: unknown
}) {
  const s = (spec ?? {}) as Record<string, unknown>
  if (doing === 'code') return <CodeView spec={s} />
  if (doing === 'website') return <WebsiteView spec={s} />
  if (doing === 'appbuilder') return <AppBuilderView spec={s} />
  if (doing === 'browser') return <BrowserView spec={s} />
  if (doing === 'panel') {
    const panel = s.panel as PanelKind
    switch (panel) {
      case 'images':
        return <ImagesView spec={s} />
      case 'games':
        return <GamesView spec={s} />
      case 'language':
        return <LanguageView spec={s} />
      case 'books':
        return <BooksView spec={s} />
      case 'islamic':
        return <IslamicView spec={s} />
      case 'bridge':
        return <BridgeView />
      case 'mobile':
        return <MobileView />
      case 'decision':
        return <DecisionView />
      case 'design':
        return <DesignView />
      case 'training':
        return <TrainingView />
      case 'files':
        return <FilesView />
      case 'ornate':
        return <OrnateView />
      case 'scene':
        return <SceneView />
      case 'lesson':
        return <LessonView />
      case 'math':
        return <MathView />
      default:
        return null
    }
  }
  return null
}
