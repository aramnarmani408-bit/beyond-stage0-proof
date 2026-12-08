/** Phase 4 closure — real React/TSX preview runtime (core).
 *
 * Architecture (measured in phase4-react-preview.md, proven in
 * phase4-react-preview-proof/):
 *  1. Sucrase transforms the project's actual TSX/TS/JSX files to JS in
 *     the HOST page. That is a pure string transform — no eval, no
 *     execution of project code in the parent origin.
 *  2. React + ReactDOM production UMD (the app's existing react 18.3.1
 *     dependency, passed in as strings by react-preview.ts) and the
 *     transformed modules are inlined into one srcDoc carrying the
 *     IDENTICAL CSP and error bridge as the HTML preview (preview.ts).
 *  3. Execution happens only inside the existing sandboxed iframe
 *     (sandbox="allow-scripts", opaque origin, no allow-same-origin).
 *     The CSP has no 'unsafe-eval'; nothing here weakens it.
 *
 * This module is only ever loaded through a dynamic import, so the
 * transpiler + UMD strings form a lazy chunk that HTML projects and
 * first load on the A10 never pay for.
 *
 * Honest boundary: bare imports other than react / react-dom /
 * react-dom/client / react/jsx-runtime, and dynamic import(), are
 * reported as unsupported with the exact specifier — never mocked.
 */
import { transform } from 'sucrase'
import {
  PREVIEW_CSP,
  bridgeScript,
  normalizePreviewPath,
  reactPreviewEntry,
  type PreviewFile,
  type PreviewResult,
} from './preview'

const EXTERNALS = ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime']
const RESOLVE_EXTS = ['', '.tsx', '.ts', '.jsx', '.js', '.mjs', '.json', '.css',
  '/index.tsx', '/index.ts', '/index.jsx', '/index.js']
const ASSET_MIME: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
  webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon', avif: 'image/avif',
}
const MAX_MODULES = 200
const MAX_TOTAL_BYTES = 2_000_000

function ext(path: string): string {
  const dot = path.lastIndexOf('.')
  return dot >= 0 ? path.slice(dot + 1).toLowerCase() : ''
}

function escapeScript(js: string): string {
  return js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')
}

function dataUri(file: PreviewFile): string {
  const mime = ASSET_MIME[ext(file.path)] || 'application/octet-stream'
  const bytes = new TextEncoder().encode(file.content)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return `data:${mime};base64,${btoa(binary)}`
}

export interface ReactPreviewRuntime {
  reactUmd: string
  reactDomUmd: string
}

/** Build a runnable React preview srcDoc from the actual project files.
 *  Throws Error with a plain technical message on unsupported imports,
 *  missing modules, or syntax errors; the caller shows it in Pashto
 *  with the detail kept, exactly like preview runtime errors. */
export function buildReactPreview(
  files: PreviewFile[],
  options: { nonce: string; runtime: ReactPreviewRuntime },
): PreviewResult {
  const entry = reactPreviewEntry(files)
  if (!entry) throw new Error('No React/TSX entry found in this project.')
  const normalized = files.map((f) => ({ path: normalizePreviewPath(f.path), content: f.content }))
  const byPath = new Map(normalized.map((f) => [f.path, f]))
  const byLower = new Map(normalized.map((f) => [f.path.toLowerCase(), f]))
  const warnings = new Set<string>()
  const modules = new Map<string, string>()
  let totalBytes = 0

  const find = (path: string): PreviewFile | null =>
    byPath.get(path) ?? byLower.get(path.toLowerCase()) ?? null

  const resolveRelative = (fromPath: string, ref: string): PreviewFile | null => {
    const base = fromPath.includes('/') ? fromPath.slice(0, fromPath.lastIndexOf('/')) : ''
    const joined = normalizePreviewPath(ref.startsWith('/')
      ? ref.slice(1)
      : base ? `${base}/${ref}` : ref)
    for (const suffix of RESOLVE_EXTS) {
      const file = find(joined + suffix)
      if (file) return file
    }
    return null
  }

  const collectCss = (file: PreviewFile, seen: Set<string>): string => {
    if (seen.has(file.path)) {
      warnings.add(`CSS import cycle skipped: ${file.path}`)
      return ''
    }
    const next = new Set(seen)
    next.add(file.path)
    return file.content.replace(
      /@import\s+(?:url\(\s*)?(['"]?)([^'")\s]+)\1\s*\)?\s*;/gi,
      (whole, _q: string, ref: string) => {
        if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(ref)) return whole
        const dep = resolveRelative(file.path, ref)
        if (!dep) {
          warnings.add(`Missing CSS import "${ref}" in ${file.path}`)
          return ''
        }
        return collectCss(dep, next)
      },
    )
  }

  const collect = (file: PreviewFile): void => {
    if (modules.has(file.path)) return
    if (modules.size >= MAX_MODULES) {
      throw new Error(`React preview stopped: more than ${MAX_MODULES} modules.`)
    }
    totalBytes += file.content.length
    if (totalBytes > MAX_TOTAL_BYTES) {
      throw new Error('React preview stopped: project code is larger than 2 MB.')
    }
    const kind = ext(file.path)
    if (kind === 'css') {
      const css = collectCss(file, new Set())
      modules.set(file.path,
        `function() { const s = document.createElement('style'); s.textContent = ${JSON.stringify(css)}; document.head.appendChild(s); }`)
      return
    }
    if (kind === 'json') {
      modules.set(file.path, `function(module) { module.exports.default = ${file.content || 'null'}; }`)
      return
    }
    if (ASSET_MIME[kind]) {
      modules.set(file.path,
        `function(module) { module.exports.default = ${JSON.stringify(dataUri(file))}; }`)
      return
    }
    if (!['tsx', 'ts', 'jsx', 'js', 'mjs'].includes(kind)) {
      throw new Error(`Unsupported file type in React preview: ${file.path}`)
    }
    if (/\bimport\s*\(/.test(file.content) || /\bimport\.meta\b/.test(file.content)) {
      throw new Error(`Dynamic import/import.meta is not supported in preview (${file.path})`)
    }
    let code: string
    try {
      code = transform(file.content, {
        transforms: ['typescript', 'jsx', 'imports'],
        filePath: file.path,
        production: true,
        jsxRuntime: 'automatic',
      }).code
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error)
      throw new Error(`Syntax error in ${file.path}: ${msg}`)
    }
    const rewritten = code.replace(/require\((['"])([^'"]+)\1\)/g, (_whole, _q: string, ref: string) => {
      if (ref.startsWith('.') || ref.startsWith('/')) {
        const dep = resolveRelative(file.path, ref)
        if (!dep) throw new Error(`Missing module "${ref}" imported by ${file.path}`)
        collect(dep)
        return `__require(${JSON.stringify(dep.path)})`
      }
      if (EXTERNALS.includes(ref)) return `__require(${JSON.stringify(`external:${ref}`)})`
      throw new Error(
        `Unsupported external module import "${ref}" in ${file.path} — ` +
        'the light preview provides react and react-dom only.')
    })
    modules.set(file.path, `function(module, exports, __require) {\n${rewritten}\n}`)
  }

  const pkg = find('package.json')
  if (pkg && /"react"\s*:\s*"[^"]*(?:19|17|16)/.test(pkg.content)) {
    warnings.add('Preview provides React 18.3.1 (the app dependency), not the version in package.json.')
  }
  const entryFile = find(entry.entryPath)
  if (!entryFile) throw new Error(`React entry file not found: ${entry.entryPath}`)
  collect(entryFile)

  // Component-only project: a disclosed harness mounts the default
  // export. The component itself is the project's real code.
  let boot = `__require(${JSON.stringify(entryFile.path)});`
  if (entry.componentOnly) {
    warnings.add(`No entry file: preview mounts the default export of ${entryFile.path} into #root.`)
    boot = `const __entry = __require(${JSON.stringify(entryFile.path)});
const __App = __entry.default || __entry.App;
if (!__App) throw new Error(${JSON.stringify(`No default export in ${entryFile.path} to mount.`)});
window.ReactDOM.createRoot(document.getElementById('root')).render(window.React.createElement(__App));`
  }

  const defs = [...modules.entries()]
    .map(([path, fn]) => `${JSON.stringify(path)}: ${fn}`)
    .join(',\n')
  const runtime = `(() => {
const __externals = {
  'external:react': window.React,
  'external:react-dom': window.ReactDOM,
  'external:react-dom/client': { createRoot: window.ReactDOM.createRoot, hydrateRoot: window.ReactDOM.hydrateRoot },
  'external:react/jsx-runtime': {
    jsx: (type, props, key) => window.React.createElement(type, { ...props, key }),
    jsxs: (type, props, key) => window.React.createElement(type, { ...props, key }),
    Fragment: window.React.Fragment,
  },
};
const __modules = {\n${defs}\n};
const __cache = {};
function __require(path) {
  if (__externals[path]) return __externals[path];
  if (__cache[path]) return __cache[path].exports;
  const module = { exports: {} };
  __cache[path] = module;
  __modules[path](module, module.exports, __require);
  return module.exports;
}
${boot}
})();`

  const scripts =
    `<script>${escapeScript(options.runtime.reactUmd)}</script>` +
    `<script>${escapeScript(options.runtime.reactDomUmd)}</script>` +
    `<script>${escapeScript(runtime)}</script>`
  const headInject =
    `<meta http-equiv="Content-Security-Policy" content="${PREVIEW_CSP}">` +
    bridgeScript(options.nonce)

  // Reuse the project's HTML shell when it has one (root element, title,
  // local stylesheets); drop its TSX module script and any generated CSP.
  const shell = entry.shellPath ? find(entry.shellPath) : null
  let srcDoc: string
  if (shell) {
    let html = shell.content
    html = html.replace(/<meta\b[^>]*http-equiv\s*=\s*(['"])content-security-policy\1[^>]*>/gi, '')
    html = html.replace(
      /<script\b[^>]*\bsrc\s*=\s*(['"])[^'"]+\.(?:tsx|jsx|ts)\1[^>]*>\s*<\/script>/gi, '')
    html = html.replace(/<link\b[^>]*>/gi, (tag) => {
      const href = tag.match(/\bhref\s*=\s*(['"])([^'"]+)\1/i)?.[2] || ''
      const rel = (tag.match(/\brel\s*=\s*(['"])([^'"]+)\1/i)?.[2] || '').toLowerCase()
      if (!href || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return tag
      const file = resolveRelative(shell.path, href)
      if (!file) {
        warnings.add(`Missing shell asset "${href}" in ${shell.path}`)
        return ''
      }
      if (rel.includes('stylesheet')) {
        return `<style>${collectCss(file, new Set()).replace(/<\/style/gi, '<\\/style')}</style>`
      }
      return tag
    })
    if (!/id\s*=\s*(['"])root\1/.test(html)) {
      html = html.replace(/<body\b[^>]*>/i, (tag) => `${tag}<div id="root"></div>`)
      if (!/id\s*=\s*(['"])root\1/.test(html)) html += '<div id="root"></div>'
    }
    if (/<head\b[^>]*>/i.test(html)) {
      html = html.replace(/<head\b[^>]*>/i, (tag) => tag + headInject)
    } else {
      html = `<!doctype html><html><head>${headInject}</head><body>${html}</body></html>`
    }
    srcDoc = /<\/body>/i.test(html)
      ? html.replace(/<\/body>/i, `${scripts}</body>`)
      : html + scripts
  } else {
    srcDoc = `<!doctype html><html><head>${headInject}</head>` +
      `<body><div id="root"></div>${scripts}</body></html>`
  }

  return {
    kind: 'html',
    entryPath: entryFile.path,
    srcDoc,
    reason: null,
    unresolved: [],
    warnings: [...warnings],
  }
}
