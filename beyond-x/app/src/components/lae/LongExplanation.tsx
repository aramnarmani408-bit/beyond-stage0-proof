import { renderMarkdown } from '../../lib/markdown'
import type { LongExplanation } from '../../lib/lae-types'

/** Q1 (JD35): the structured long explanation, rendered AFTER the direct
 *  answer text and BEFORE the living doing. Optional — the gateway omits
 *  it for simple or explicitly short questions; nothing renders then. */
export default function LongExplanation({ value }: { value: LongExplanation }) {
  return (
    <div className="mt-2 rounded-xl border border-line bg-surface p-3 dark:border-dark-surface dark:bg-dark-surface">
      <div className="mb-1 text-[14px] font-semibold text-muted dark:text-dark-muted">اوږد تشریح</div>
      <div className="whitespace-pre-wrap break-words text-[15.5px] leading-7 text-ink dark:text-dark-ink">
        {renderMarkdown(value.content)}
      </div>
      {value.sections?.map((s, i) => (
        <div key={i} className="mt-2 border-t border-line pt-2 dark:border-dark-surface">
          {s.heading ? <div className="mb-1 text-[15px] font-semibold">{s.heading}</div> : null}
          <div className="whitespace-pre-wrap break-words text-[15.5px] leading-7 text-ink dark:text-dark-ink">
            {renderMarkdown(s.content)}
          </div>
        </div>
      ))}
    </div>
  )
}
