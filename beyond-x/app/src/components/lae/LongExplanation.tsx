import { useState } from 'react'
import { ChevronDown, BookOpen } from 'lucide-react'
import type { LongExplanation } from '../../lib/lae-types'
import { Markdown } from '../../lib/markdown'

export default function LongExplanationView({ data }: { data: LongExplanation }) {
  const [open, setOpen] = useState(false)

  if (!data || typeof data.content !== 'string' || !data.content.trim()) return null

  const sections = Array.isArray(data.sections) ? data.sections.slice(0, 12) : []

  return (
    <section className="my-2 rounded-xl border border-line bg-surface p-3 dark:border-dark-surface dark:bg-dark-surface">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-2 text-start text-[14.5px] font-semibold"
      >
        <span className="flex items-center gap-2">
          <BookOpen className="h-4 w-4" />
          بشپړ تشریح
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="mt-3 space-y-3 text-[14px] leading-7">
          <Markdown text={data.content} />

          {sections.map((section, index) => (
            <section key={index} className="border-t border-line pt-3 dark:border-dark-surface">
              {section.heading ? (
                <h4 className="mb-1 text-[15px] font-semibold">{section.heading}</h4>
              ) : null}
              <Markdown text={section.content} />
            </section>
          ))}
        </div>
      )}
    </section>
  )
}
