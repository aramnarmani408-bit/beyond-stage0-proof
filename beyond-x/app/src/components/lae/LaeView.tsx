import type {
  CalculatorSpec,
  CourseSpec,
  DiagramSpec,
  DocumentSpec,
  LaeDoing,
  LongExplanation as LongExplanationValue,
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
import LongExplanation from './LongExplanation'

/** Living-answer renderer: the Q1 long explanation first (direct answer
 *  text sits above, in the bubble), then the doing visual. Unknown types
 *  and malformed specs render nothing — the text answer above still shows,
 *  so the chat never breaks on a bad spec. `doing` may be null (a long
 *  answer with no living artifact is the common Q1 case). */
export default function LaeView({
  doing,
  longExplanation,
}: {
  doing: LaeDoing | null
  longExplanation?: LongExplanationValue | null
}) {
  const s = doing?.spec ?? null
  return (
    <>
      {longExplanation ? <LongExplanation value={longExplanation} /> : null}
      {!doing || !s ? null : (
        <>
          {doing.type === 'calculator' ? <CalculatorView spec={s as CalculatorSpec} /> : null}
          {doing.type === 'diagram' ? <DiagramView spec={s as DiagramSpec} /> : null}
          {doing.type === 'quiz' ? <QuizView spec={s as QuizSpec} /> : null}
          {doing.type === 'document' ? <DocumentView spec={s as DocumentSpec} /> : null}
          {doing.type === 'table' ? <TableView spec={s as TableSpec} /> : null}
          {doing.type === 'slides' ? <SlidesView spec={s as SlidesSpec} /> : null}
          {doing.type === 'course' ? <CourseView spec={s as CourseSpec} /> : null}
        </>
      )}
    </>
  )
}
