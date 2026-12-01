import type {
  CalculatorSpec,
  CourseSpec,
  DiagramSpec,
  DocumentSpec,
  LaeDoing,
  QuizSpec,
  SlidesSpec,
  TableSpec,
} from '../../lib/lae-types'
import CalculatorView from './CalculatorView'
import DiagramView from './DiagramView'
import QuizView from './QuizView'
import DocumentView from './DocumentView'
import TableView from './TableView'
import SlidesView from './SlidesView'
import CourseView from './CourseView'

/** Living-answer renderer: picks the component for the doing type.
 *  Unknown types and malformed specs render nothing — the text answer
 *  above still shows, so the chat never breaks on a bad spec. */
export default function LaeView({ doing }: { doing: LaeDoing }) {
  const s = doing.spec
  if (!s) return null
  switch (doing.type) {
    case 'calculator':
      return <CalculatorView spec={s as CalculatorSpec} />
    case 'diagram':
      return <DiagramView spec={s as DiagramSpec} />
    case 'quiz':
      return <QuizView spec={s as QuizSpec} />
    case 'document':
      return <DocumentView spec={s as DocumentSpec} />
    case 'table':
      return <TableView spec={s as TableSpec} />
    case 'slides':
      return <SlidesView spec={s as SlidesSpec} />
    case 'course':
      return <CourseView spec={s as CourseSpec} />
    default:
      return null
  }
}
