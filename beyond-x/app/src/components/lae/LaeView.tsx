import type { LaeDoing, LongExplanation } from '../../lib/lae-types'
import { asLongExplanation } from '../../lib/lae-types'
import CalculatorView from './CalculatorView'
import CourseView from './CourseView'
import DiagramView from './DiagramView'
import DocumentView from './DocumentView'
import LongExplanationView from './LongExplanation'
import QuizView from './QuizView'
import SlidesView from './SlidesView'
import TableView from './TableView'

interface LaeViewProps {
  doing: LaeDoing | null
  longExplanation?: LongExplanation | string | null
}

export default function LaeView({ doing, longExplanation }: LaeViewProps) {
  let view = null

  if (doing?.spec) {
    switch (doing.type) {
      case 'calculator':
        view = <CalculatorView spec={doing.spec as import('../../lib/lae-types').CalculatorSpec} />
        break
      case 'course':
        view = <CourseView spec={doing.spec as import('../../lib/lae-types').CourseSpec} />
        break
      case 'diagram':
        view = <DiagramView spec={doing.spec as import('../../lib/lae-types').DiagramSpec} />
        break
      case 'document':
        view = <DocumentView spec={doing.spec as import('../../lib/lae-types').DocumentSpec} />
        break
      case 'quiz':
        view = <QuizView spec={doing.spec as import('../../lib/lae-types').QuizSpec} />
        break
      case 'slides':
        view = <SlidesView spec={doing.spec as import('../../lib/lae-types').SlidesSpec} />
        break
      case 'table':
        view = <TableView spec={doing.spec as import('../../lib/lae-types').TableSpec} />
        break
      default:
        view = null
    }
  }

  const explanation = asLongExplanation(longExplanation)

  if (!view && !explanation) return null

  return (
    <div className="min-w-0">
      {/* Live-main Q1 order: the long explanation FIRST (direct answer
          text sits above, in the bubble), then the doing visual. The
          delivered file rendered the doing first. */}
      {explanation && <LongExplanationView data={explanation} />}
      {view}
    </div>
  )
}
