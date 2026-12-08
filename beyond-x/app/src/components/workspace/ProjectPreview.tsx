import { useEffect, useMemo, useRef, useState } from 'react'
import { buildPreview, reactPreviewEntry, type PreviewFile, type PreviewResult } from '../../lib/preview'
import { Err } from '../builder/panel-ui'

interface PreviewMessage {
  source?: string
  nonce?: string
  kind?: string
  message?: string
  detail?: string
}

interface PreviewError {
  kind: string
  message: string
  detail: string
}

/** R-8: real multi-file preview in the existing sandboxed iframe.
 *  The iframe gets scripts only — no same-origin access to BEYOND X.
 *  Runtime/console/resource errors return through a nonce-checked
 *  bridge and are shown in Pashto with the technical detail kept. */
export default function ProjectPreview({
  files,
  previewKey,
}: {
  files: PreviewFile[]
  previewKey: string
}) {
  const [entryPath, setEntryPath] = useState<string | null>(null)
  const [errors, setErrors] = useState<PreviewError[]>([])
  const [ready, setReady] = useState(false)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const nonce = useMemo(
    () => `preview-${previewKey.replace(/[^A-Za-z0-9_-]/g, '')}-${entryPath || 'entry'}`,
    [previewKey, entryPath],
  )
  // React/TSX projects run for real through a lazy chunk (sucrase +
  // React UMD) that HTML previews and first load never download/parse.
  // Transform happens in this page as a pure string operation; project
  // code executes only inside the sandboxed iframe below.
  const reactEntry = useMemo(
    () => (entryPath ? null : reactPreviewEntry(files)),
    [files, entryPath],
  )
  const htmlPreview = useMemo(
    () => (reactEntry ? null : buildPreview(files, { entryPath, nonce })),
    [files, entryPath, nonce, reactEntry],
  )
  const [reactPreview, setReactPreview] = useState<PreviewResult | null>(null)
  const [reactError, setReactError] = useState<string | null>(null)
  useEffect(() => {
    if (!reactEntry) {
      setReactPreview(null)
      setReactError(null)
      return
    }
    let cancelled = false
    setReactPreview(null)
    setReactError(null)
    import('../../lib/react-preview')
      .then((mod) => {
        if (!cancelled) setReactPreview(mod.buildReactPreviewLazy(files, nonce))
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setReactError(error instanceof Error ? error.message : String(error))
        }
      })
    return () => { cancelled = true }
  }, [files, nonce, reactEntry])
  const preview: PreviewResult | null = reactEntry ? reactPreview : htmlPreview

  useEffect(() => {
    setEntryPath(null)
  }, [previewKey])

  useEffect(() => {
    setErrors([])
    setReady(false)
  }, [preview?.srcDoc])

  useEffect(() => {
    const onMessage = (event: MessageEvent<PreviewMessage>) => {
      if (event.source !== iframeRef.current?.contentWindow) return
      const data = event.data
      if (!data || data.source !== 'beyondx-preview' || data.nonce !== nonce) return
      if (data.kind === 'ready') {
        setReady(true)
        return
      }
      if (data.kind === 'navigate' && data.message) {
        if (files.some((f) => f.path === data.message)) setEntryPath(data.message)
        return
      }
      setErrors((prev) => {
        const next = {
          kind: data.kind || 'runtime',
          message: data.message || 'نامعلومه تېروتنه',
          detail: data.detail || '',
        }
        if (prev.some((e) => e.kind === next.kind && e.message === next.message && e.detail === next.detail)) {
          return prev
        }
        return [...prev, next].slice(-20)
      })
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [files, nonce])

  if (reactEntry && reactError) {
    return (
      <div>
        <Err msg="React مخکتنه ونه چلېده — لاندې تخنیکي لامل وګوره. فایلونه په Code tab کې شته؛ جعلي مخکتنه نه ښودل کېږي." />
        <div dir="ltr" className="mt-2 whitespace-pre-wrap text-left font-mono text-[12.5px] text-muted dark:text-dark-muted">
          {reactError}
        </div>
      </div>
    )
  }
  if (reactEntry && !preview) {
    return <div className="text-[13.5px] leading-6 text-muted dark:text-dark-muted">React مخکتنه چمتو کېږي…</div>
  }
  if (!preview || preview.kind === 'unsupported' || !preview.srcDoc) {
    return <Err msg={preview?.reason || 'دا پروژه په مخکتنه کې نه چلېږي.'} />
  }

  return (
    <div>
      <iframe
        ref={iframeRef}
        title="ژوندۍ مخکتنه"
        srcDoc={preview.srcDoc}
        sandbox="allow-scripts"
        className="h-[420px] w-full rounded-xl border border-line bg-white dark:border-dark-surface"
      />
      <div className="mt-2 flex flex-wrap items-center gap-2 text-[13.5px] leading-6 text-muted dark:text-dark-muted">
        <span>
          {ready ? 'مخکتنه چمتو ده' : 'مخکتنه بارېږي…'} · {preview.entryPath} · {files.length} فایلونه
        </span>
        {entryPath && entryPath !== 'index.html' ? (
          <button
            onClick={() => setEntryPath(null)}
            className="rounded-full border border-line px-2.5 py-0.5 font-medium text-accent-deep hover:bg-accent/10 dark:border-dark-surface dark:text-accent"
          >
            اصلي پاڼې ته ستنېدل
          </button>
        ) : null}
      </div>

      {preview.unresolved.length > 0 ? (
        <div className="mt-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-[13.5px] leading-6 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          <div className="font-semibold">ځینې فایلونه ونه موندل شول — مخکتنه ښايي نیمګړې وي:</div>
          <div dir="ltr" className="text-left font-mono text-[12.5px]">
            {preview.unresolved.join('\n')}
          </div>
        </div>
      ) : null}

      {preview.warnings.length > 0 ? (
        <div className="mt-2 rounded-xl border border-line bg-surface p-3 text-[13.5px] leading-6 text-muted dark:border-dark-surface dark:bg-dark-surface dark:text-dark-muted">
          <div className="font-semibold">د مخکتنې یادونې:</div>
          <div dir="ltr" className="whitespace-pre-wrap text-left font-mono text-[12.5px]">
            {preview.warnings.join('\n')}
          </div>
        </div>
      ) : null}

      {errors.length > 0 ? (
        <div className="mt-2 rounded-xl border border-red-300 bg-red-50 p-3 text-[13.5px] leading-6 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100">
          <div className="font-semibold">د مخکتنې تېروتنې ({errors.length}) — اپ په چلولو کې ستونزه لري:</div>
          {errors.map((error, i) => (
            <div key={`${error.kind}-${i}`} dir="ltr" className="mt-1 whitespace-pre-wrap text-left font-mono text-[12.5px]">
              [{error.kind}] {error.message}{error.detail ? `\n${error.detail}` : ''}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}
