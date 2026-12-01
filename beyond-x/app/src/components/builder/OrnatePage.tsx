import { Note } from './panel-ui'

/** Ornate book page: decorated frame, verbatim Arabic + translation. */

export default function OrnatePage({
  arabic,
  translation,
  citation,
}: {
  arabic: string
  translation: string
  citation: string
}) {
  return (
    <div className="rounded-2xl border-4 border-double border-amber-600 bg-[#fffdf5] p-4 dark:bg-[#2a2416]">
      <p className="text-right text-xl leading-loose text-ink dark:text-white">{arabic}</p>
      <p className="mt-3 text-sm leading-relaxed text-ink dark:text-white">{translation}</p>
      <Note>{citation}</Note>
    </div>
  )
}
