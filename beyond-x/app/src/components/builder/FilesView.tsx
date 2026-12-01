import { useState } from 'react'
import { listBuilt, removeBuilt, downloadText, type BuiltItem } from '../../lib/builder-store'
import { fileExt } from '../../lib/code-langs'
import { Box, Btn, Note, CodeBlock } from './panel-ui'

/** Files: built websites / apps / code, saved on-device. */

export default function FilesView() {
  const [items, setItems] = useState<BuiltItem[]>(() => listBuilt())
  const [open, setOpen] = useState<BuiltItem | null>(null)

  return (
    <Box title="ستا فایلونه">
      {!items.length && <Note>لا هېڅ شی نه دی جوړ شوی — لومړی یو سایټ، اپ یا کوډ جوړ کړه.</Note>}
      {items.map((it) => (
        <div key={it.id} className="flex items-center gap-2 rounded-xl border border-line bg-white p-2 dark:bg-[#3a3a3a] dark:border-[#555]">
          <button type="button" onClick={() => setOpen(it)} className="flex-1 text-right">
            <div className="text-sm font-semibold text-ink dark:text-white">{it.title}</div>
            <div className="text-xs text-muted">
              {it.kind === 'website' ? 'ویب پاڼه' : it.kind === 'app' ? 'اپ' : 'کوډ'} —{' '}
              {new Date(it.createdAt).toLocaleDateString('ps')}
            </div>
          </button>
          <Btn
            onClick={() =>
              downloadText(
                it.kind === 'code' ? 'main.' + fileExt(it.lang ?? 'txt') : it.kind + '.html',
                it.content,
                'text/plain',
              )
            }
          >
            ډاونلوډ
          </Btn>
          <Btn
            onClick={() => {
              removeBuilt(it.id)
              if (open?.id === it.id) setOpen(null)
              setItems(listBuilt())
            }}
          >
            ړنګ کړه
          </Btn>
        </div>
      ))}
      {open && open.kind !== 'code' && (
        <iframe
          title={open.title}
          srcDoc={open.content}
          sandbox="allow-scripts"
          className="h-[420px] w-full rounded-xl border border-line bg-white"
        />
      )}
      {open && open.kind === 'code' && <CodeBlock code={open.content} lang={open.lang} />}
    </Box>
  )
}
