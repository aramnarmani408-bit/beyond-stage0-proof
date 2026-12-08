/** Phase 4 P2 / R-8 — real multi-file HTML/CSS/JS preview.
 *
 * The generated project stays exactly as stored. For preview only, the
 * entry HTML is assembled into one sandboxed srcDoc: local stylesheets,
 * classic scripts, bounded ES-module graphs, images/media and CSS
 * assets are resolved from the actual project files. Nothing is mocked.
 * React/TSX projects are detected by reactPreviewEntry() below and run
 * for real through the lazy runtime in react-preview.ts; this
 * synchronous builder still reports them unsupported rather than
 * faking a render, and remains the HTML/CSS/JS path unchanged.
 */

export interface PreviewFile {
  path: string
  content: string
}

export interface PreviewResult {
  kind: 'html' | 'unsupported'
  entryPath: string | null
  srcDoc: string | null
  /** Pashto, user-facing explanation when kind is unsupported. */
  reason: string | null
  unresolved: string[]
  warnings: string[]
}

export interface PreviewOptions {
  entryPath?: string | null
  /** Correlates iframe bridge messages with this exact preview. */
  nonce?: string
}

const MIME: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif',
  webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon',
  avif: 'image/avif', bmp: 'image/bmp', mp3: 'audio/mpeg', wav: 'audio/wav',
  ogg: 'audio/ogg', m4a: 'audio/mp4', mp4: 'video/mp4', webm: 'video/webm',
  mov: 'video/quicktime', woff: 'font/woff', woff2: 'font/woff2',
  ttf: 'font/ttf', otf: 'font/otf', json: 'application/json',
  txt: 'text/plain', pdf: 'application/pdf', css: 'text/css',
  js: 'text/javascript', mjs: 'text/javascript', html: 'text/html',
}

function ext(path: string): string {
  const clean = path.split(/[?#]/)[0]
  const dot = clean.lastIndexOf('.')
  return dot >= 0 ? clean.slice(dot + 1).toLowerCase() : ''
}

export function normalizePreviewPath(path: string): string {
  const out: string[] = []
  for (const part of path.replace(/\\/g, '/').split('/')) {
    if (!part || part === '.') continue
    if (part === '..') out.pop()
    else out.push(part)
  }
  return out.join('/')
}

function dirname(path: string): string {
  const i = path.lastIndexOf('/')
  return i >= 0 ? path.slice(0, i) : ''
}

function isExternalRef(ref: string): boolean {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref.trim())
}

function resolveRef(fromPath: string, ref: string): string | null {
  const raw = ref.trim()
  if (!raw || isExternalRef(raw)) return null
  const withoutQuery = raw.split(/[?#]/)[0]
  let decoded = withoutQuery
  try { decoded = decodeURIComponent(withoutQuery) } catch { /* keep raw */ }
  if (decoded.startsWith('/')) return normalizePreviewPath(decoded.slice(1))
  const base = dirname(fromPath)
  return normalizePreviewPath(base ? `${base}/${decoded}` : decoded)
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function escapeStyle(css: string): string {
  return css.replace(/<\/style/gi, '<\\/style')
}

function escapeScript(js: string): string {
  return js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')
}

function dataUri(file: PreviewFile): string {
  const mime = MIME[ext(file.path)] || 'application/octet-stream'
  const bytes = new TextEncoder().encode(file.content)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return `data:${mime};base64,${btoa(binary)}`
}

interface Ctx {
  byPath: Map<string, PreviewFile>
  byLower: Map<string, PreviewFile>
  unresolved: Set<string>
  warnings: Set<string>
  nonce: string
}

function lookup(ctx: Ctx, path: string | null): PreviewFile | null {
  if (!path) return null
  return ctx.byPath.get(path) ?? ctx.byLower.get(path.toLowerCase()) ?? null
}

function localFile(ctx: Ctx, fromPath: string, ref: string): PreviewFile | null {
  const resolved = resolveRef(fromPath, ref)
  if (!resolved) return null
  const file = lookup(ctx, resolved)
  if (!file) ctx.unresolved.add(resolved)
  return file
}

function processCss(ctx: Ctx, css: string, fromPath: string, seen = new Set<string>()): string {
  let out = css.replace(
    /@import\s+(?:url\(\s*)?(['"]?)([^'")\s]+)\1\s*\)?\s*;/gi,
    (whole, _q: string, ref: string) => {
      if (isExternalRef(ref)) return whole
      const file = localFile(ctx, fromPath, ref)
      if (!file) return ''
      if (seen.has(file.path)) {
        ctx.warnings.add(`CSS import cycle skipped: ${file.path}`)
        return ''
      }
      const nextSeen = new Set(seen)
      nextSeen.add(file.path)
      return processCss(ctx, file.content, file.path, nextSeen)
    },
  )
  out = out.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (whole, _q: string, ref: string) => {
    const clean = ref.trim()
    if (isExternalRef(clean)) return whole
    const file = localFile(ctx, fromPath, clean)
    return file ? `url("${dataUri(file)}")` : whole
  })
  return out
}

function attrsOf(tag: string): Map<string, string> {
  const attrs = new Map<string, string>()
  const re = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g
  const inner = tag.replace(/^<\s*[a-z0-9-]+/i, '').replace(/\/?>$/, '')
  let m: RegExpExecArray | null
  while ((m = re.exec(inner))) {
    attrs.set(m[1].toLowerCase(), m[2] ?? m[3] ?? m[4] ?? '')
  }
  return attrs
}

function setAttr(tag: string, name: string, value: string): string {
  const re = new RegExp(`(\\s${name}\\s*=\\s*)(?:"[^"]*"|'[^']*'|[^\\s>]+)`, 'i')
  if (re.test(tag)) return tag.replace(re, `$1"${escapeAttr(value)}"`)
  return tag.replace(/\/?>$/, ` ${name}="${escapeAttr(value)}">`)
}

function removeAttr(tag: string, name: string): string {
  return tag.replace(new RegExp(`\\s${name}(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]+))?`, 'i'), '')
}

/** Bounded ES-module bundling for generated projects: relative imports
 *  (default/named/namespace/side-effect), JSON and CSS imports, and the
 *  common export forms. Anything outside that boundary is an explicit
 *  preview error, never silently approximated. */
function bundleModule(ctx: Ctx, entry: PreviewFile): string {
  const modules = new Map<string, string>()
  const visiting = new Set<string>()

  const collect = (file: PreviewFile): void => {
    if (modules.has(file.path) || visiting.has(file.path)) return
    if (ext(file.path) === 'json') {
      modules.set(file.path, `function(module) { module.exports.default = ${file.content || 'null'}; }`)
      return
    }
    if (ext(file.path) === 'css') {
      const css = processCss(ctx, file.content, file.path)
      modules.set(
        file.path,
        `function() { const s = document.createElement('style'); s.textContent = ${JSON.stringify(css)}; document.head.appendChild(s); }`,
      )
      return
    }
    visiting.add(file.path)
    let code = file.content
    const imports: string[] = []

    code = code.replace(
      /import\s+(?:([^'";]+?)\s+from\s+)?(['"])([^'"]+)\2\s*;?/g,
      (_whole, clause: string | undefined, _q: string, ref: string) => {
        if (isExternalRef(ref) || !ref.startsWith('.')) {
          throw new Error(`Unsupported external module import "${ref}" in ${file.path}`)
        }
        const dep = localFile(ctx, file.path, ref)
        if (!dep) throw new Error(`Missing module "${ref}" imported by ${file.path}`)
        collect(dep)
        const req = `__require(${JSON.stringify(dep.path)})`
        if (!clause) {
          imports.push(`${req};`)
          return ''
        }
        const c = clause.trim()
        if (c.startsWith('*')) {
          const name = c.replace(/^\*\s+as\s+/, '').trim()
          imports.push(`const ${name} = ${req};`)
        } else if (c.startsWith('{')) {
          imports.push(`const ${c.replace(/\s+as\s+/g, ': ')} = ${req};`)
        } else if (c.includes(',')) {
          const [def, rest] = c.split(',', 2).map((s) => s.trim())
          const tmp = `__mod_${modules.size}_${imports.length}`
          imports.push(`const ${tmp} = ${req}; const ${def} = ${tmp}.default;`)
          if (rest.startsWith('{')) imports.push(`const ${rest.replace(/\s+as\s+/g, ': ')} = ${tmp};`)
          else if (rest.startsWith('*')) imports.push(`const ${rest.replace(/^\*\s+as\s+/, '')} = ${tmp};`)
        } else {
          imports.push(`const ${c} = ${req}.default;`)
        }
        return ''
      },
    )

    if (/\bimport\s*\(/.test(code) || /\bimport\.meta\b/.test(code)) {
      throw new Error(`Dynamic import/import.meta is not supported in preview (${file.path})`)
    }

    const exported: Array<[string, string]> = []
    code = code.replace(/export\s+default\s+/g, 'module.exports.default = ')
    code = code.replace(
      /export\s+(const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/g,
      (_w, kind: string, name: string) => {
        exported.push([name, name])
        return `${kind} ${name}`
      },
    )
    code = code.replace(/export\s*\{([^}]+)\}\s*;?/g, (_w, list: string) => {
      for (const item of list.split(',')) {
        const parts = item.trim().split(/\s+as\s+/)
        if (parts[0]) exported.push([parts[0].trim(), (parts[1] || parts[0]).trim()])
      }
      return ''
    })
    if (/^\s*export\s/m.test(code)) {
      throw new Error(`Unsupported export form in preview module ${file.path}`)
    }
    const assigns = exported.map(([local, name]) => `exports[${JSON.stringify(name)}] = ${local};`).join('\n')
    modules.set(
      file.path,
      `function(module, exports, __require) {\n${imports.join('\n')}\n${code}\n${assigns}\n}`,
    )
    visiting.delete(file.path)
  }

  collect(entry)

  const defs = [...modules.entries()]
    .map(([path, fn]) => `${JSON.stringify(path)}: ${fn}`)
    .join(',\n')
  return `(() => {
const __modules = {\n${defs}\n};
const __cache = {};
function __require(path) {
  if (__cache[path]) return __cache[path].exports;
  const module = { exports: {} };
  __cache[path] = module;
  __modules[path](module, module.exports, __require);
  return module.exports;
}
__require(${JSON.stringify(entry.path)});
})();`
}

/** Shared with the React preview so both use the identical bridge. */
export function bridgeScript(nonce: string): string {
  const code = `(() => {
  // W-3: opaque-origin sandbox — real localStorage throws SecurityError.
  // Per-preview in-memory shim; NEVER allow-same-origin (parent storage).
  for (const name of ['localStorage', 'sessionStorage']) {
    try { void window[name].length; continue; } catch {}
    const m = new Map();
    const shim = { getItem: (k) => m.has(String(k)) ? m.get(String(k)) : null,
      setItem: (k, v) => m.set(String(k), String(v)),
      removeItem: (k) => m.delete(String(k)), clear: () => m.clear(),
      key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
    try { Object.defineProperty(window, name, { value: shim }); } catch {}
  }
  const nonce = ${JSON.stringify(nonce)};
  let sent = 0;
  const text = (value) => {
    try {
      if (value instanceof Error) return value.stack || value.message;
      if (typeof value === 'string') return value;
      return JSON.stringify(value);
    } catch { return String(value); }
  };
  const report = (kind, message, detail) => {
    if (sent >= 50) return;
    sent++;
    parent.postMessage({
      source: 'beyondx-preview', nonce, kind,
      message: String(message || '').slice(0, 2000),
      detail: String(detail || '').slice(0, 2000),
    }, '*');
  };
  window.addEventListener('error', (event) => {
    const target = event.target;
    if (target && target !== window && (target.src || target.href)) {
      report('resource', 'Resource failed to load', target.src || target.href);
      return;
    }
    report('runtime', event.message || 'Runtime error',
      [event.filename, event.lineno, event.colno].filter(Boolean).join(':'));
  }, true);
  window.addEventListener('unhandledrejection', (event) => {
    report('promise', 'Unhandled promise rejection', text(event.reason));
  });
  for (const level of ['error', 'warn']) {
    const original = console[level].bind(console);
    console[level] = (...args) => {
      report('console-' + level, args.map(text).join(' '), '');
      original(...args);
    };
  }
  document.addEventListener('click', (event) => {
    const link = event.target.closest && event.target.closest('[data-beyondx-page]');
    if (!link) return;
    event.preventDefault();
    report('navigate', link.getAttribute('data-beyondx-page'), '');
  });
  document.addEventListener('submit', (event) => {
    const form = event.target.closest && event.target.closest('[data-beyondx-page]');
    if (!form) return;
    event.preventDefault();
    report('navigate', form.getAttribute('data-beyondx-page'), '');
  });
  window.addEventListener('load', () => report('ready', 'Preview loaded', ''));
})();`
  return `<script data-beyondx-bridge="1">${escapeScript(code)}</script>`
}

/** Shared with the React preview so both use the identical CSP. */
export const PREVIEW_CSP =
  "default-src 'none'; script-src 'unsafe-inline' data: blob: https:; " +
  "style-src 'unsafe-inline' data: https:; img-src data: blob: https:; " +
  "font-src data: https:; media-src data: blob: https:; connect-src https: wss:; " +
  "frame-src https: data:; worker-src blob:; object-src 'none'; base-uri 'none'; form-action 'none'"

function buildHtml(ctx: Ctx, entry: PreviewFile, stack: string[]): string {
  let html = entry.content

  // Our CSP replaces any generated one so the boundary is predictable.
  html = html.replace(/<meta\b[^>]*http-equiv\s*=\s*(['"])content-security-policy\1[^>]*>/gi, '')

  // Local stylesheets/icons; drop local preloads (assets are inlined).
  html = html.replace(/<link\b[^>]*>/gi, (tag) => {
    const attrs = attrsOf(tag)
    const href = attrs.get('href') || ''
    const rel = (attrs.get('rel') || '').toLowerCase()
    if (!href || isExternalRef(href)) return tag
    const file = localFile(ctx, entry.path, href)
    if (!file) return ''
    if (rel.includes('stylesheet')) {
      return `<style data-beyondx-source="${escapeAttr(file.path)}">${escapeStyle(processCss(ctx, file.content, file.path))}</style>`
    }
    if (rel.includes('icon')) return setAttr(tag, 'href', dataUri(file))
    if (rel.includes('preload') || rel.includes('modulepreload')) return ''
    return setAttr(tag, 'href', dataUri(file))
  })

  // Inline <style> blocks: resolve their local url(...) assets.
  html = html.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (_w, attrs: string, css: string) =>
    `<style${attrs}>${escapeStyle(processCss(ctx, css, entry.path))}</style>`)

  // Scripts: local classic scripts inline in place; local modules are
  // bundled from the actual files. Unsupported module forms become a
  // visible preview error script instead of a silent blank page.
  html = html.replace(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
    (whole, attrText: string, body: string) => {
      const attrs = attrsOf(`<script${attrText}>`)
      const src = attrs.get('src') || ''
      const type = (attrs.get('type') || '').toLowerCase()
      if (type && type !== 'module' && type !== 'text/javascript' && type !== 'application/javascript') {
        return whole
      }
      if (!src) {
        if (type === 'module' && /\bimport\b/.test(body)) {
          ctx.warnings.add('Inline module imports are not bundled; use a local module file.')
        }
        return whole
      }
      if (isExternalRef(src)) return whole
      const file = localFile(ctx, entry.path, src)
      if (!file) return ''
      if (['ts', 'tsx', 'jsx'].includes(ext(file.path))) {
        const msg = `Preview cannot execute ${file.path} without a build step.`
        ctx.warnings.add(msg)
        return `<script>console.error(${JSON.stringify(msg)})</script>`
      }
      try {
        const code = type === 'module' || /\b(?:import|export)\b/.test(file.content)
          ? bundleModule(ctx, file)
          : file.content
        return `<script data-beyondx-source="${escapeAttr(file.path)}">${escapeScript(code)}</script>`
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error)
        ctx.warnings.add(msg)
        return `<script>console.error(${JSON.stringify(msg)})</script>`
      }
    },
  )

  // Media and embedded assets from actual files.
  html = html.replace(/<(img|source|video|audio|track|embed|input)\b[^>]*>/gi, (tag) => {
    const attrs = attrsOf(tag)
    let out = tag
    const src = attrs.get('src') || ''
    if (src && !isExternalRef(src)) {
      const file = localFile(ctx, entry.path, src)
      if (file) out = setAttr(out, 'src', dataUri(file))
    }
    const poster = attrs.get('poster') || ''
    if (poster && !isExternalRef(poster)) {
      const file = localFile(ctx, entry.path, poster)
      if (file) out = setAttr(out, 'poster', dataUri(file))
    }
    const srcset = attrs.get('srcset') || ''
    if (srcset && !isExternalRef(srcset.trim())) {
      const first = srcset.split(',')[0]?.trim().split(/\s+/)[0] || ''
      const file = first ? localFile(ctx, entry.path, first) : null
      out = removeAttr(out, 'srcset')
      if (file && !attrs.get('src')) out = setAttr(out, 'src', dataUri(file))
      ctx.warnings.add('Local srcset was reduced to its first image for preview.')
    }
    return out
  })

  html = html.replace(/<object\b[^>]*>/gi, (tag) => {
    const data = attrsOf(tag).get('data') || ''
    if (!data || isExternalRef(data)) return tag
    const file = localFile(ctx, entry.path, data)
    return file ? setAttr(tag, 'data', dataUri(file)) : tag
  })

  // Nested local pages run recursively (bounded, cycle-safe).
  html = html.replace(/<iframe\b[^>]*>/gi, (tag) => {
    const src = attrsOf(tag).get('src') || ''
    if (!src || isExternalRef(src)) return tag
    const file = localFile(ctx, entry.path, src)
    if (!file || ext(file.path) !== 'html') return tag
    if (stack.includes(file.path) || stack.length >= 3) {
      ctx.warnings.add(`Nested preview stopped at ${file.path}.`)
      return removeAttr(tag, 'src')
    }
    const nested = buildHtml(ctx, file, [...stack, file.path])
    return setAttr(removeAttr(tag, 'src'), 'srcdoc', nested)
  })

  // Local page links/forms navigate through the bridge; other local
  // downloads become data URIs. External links stay external.
  html = html.replace(/<a\b[^>]*>/gi, (tag) => {
    const href = attrsOf(tag).get('href') || ''
    if (!href || isExternalRef(href)) return tag
    const file = localFile(ctx, entry.path, href)
    if (!file) return tag
    if (ext(file.path) === 'html') {
      return setAttr(setAttr(tag, 'href', `#${file.path}`), 'data-beyondx-page', file.path)
    }
    return setAttr(tag, 'href', dataUri(file))
  })
  html = html.replace(/<form\b[^>]*>/gi, (tag) => {
    const action = attrsOf(tag).get('action') || ''
    if (!action || isExternalRef(action)) return tag
    const file = localFile(ctx, entry.path, action)
    if (!file || ext(file.path) !== 'html') return tag
    return setAttr(setAttr(tag, 'action', `#${file.path}`), 'data-beyondx-page', file.path)
  })

  // Inline style attributes with local url(...) assets.
  html = html.replace(/\sstyle\s*=\s*(['"])([\s\S]*?)\1/gi, (_w, q: string, css: string) =>
    ` style=${q}${escapeAttr(processCss(ctx, css, entry.path))}${q}`)

  const headInject =
    `<meta http-equiv="Content-Security-Policy" content="${escapeAttr(PREVIEW_CSP)}">` +
    bridgeScript(ctx.nonce)
  if (/<head\b[^>]*>/i.test(html)) {
    html = html.replace(/<head\b[^>]*>/i, (tag) => tag + headInject)
  } else if (/<html\b[^>]*>/i.test(html)) {
    html = html.replace(/<html\b[^>]*>/i, (tag) => `${tag}<head>${headInject}</head>`)
  } else {
    html = `<!doctype html><html><head>${headInject}</head><body>${html}</body></html>`
  }
  return html
}

export function buildPreview(files: PreviewFile[], options: PreviewOptions = {}): PreviewResult {
  const normalized = files.map((f) => ({ path: normalizePreviewPath(f.path), content: f.content }))
  const ctx: Ctx = {
    byPath: new Map(normalized.map((f) => [f.path, f])),
    byLower: new Map(normalized.map((f) => [f.path.toLowerCase(), f])),
    unresolved: new Set(),
    warnings: new Set(),
    nonce: options.nonce || 'preview',
  }
  const htmlFiles = normalized.filter((f) => ext(f.path) === 'html')
  const requested = options.entryPath ? lookup(ctx, normalizePreviewPath(options.entryPath)) : null
  const entry =
    (requested && ext(requested.path) === 'html' ? requested : null) ??
    lookup(ctx, 'index.html') ??
    htmlFiles[0] ??
    null

  if (!entry) {
    const reactLike = normalized.some((f) =>
      ['tsx', 'jsx'].includes(ext(f.path)) ||
      (f.path === 'package.json' && /"react"\s*:/.test(f.content)))
    return {
      kind: 'unsupported',
      entryPath: null,
      srcDoc: null,
      reason: reactLike
        ? 'دا React/TSX پروژه ده — ژوندۍ مخکتنه یې رښتیني build/runtime ته اړتیا لري او په دې سپک preview کې نه چلېږي. فایلونه په Code tab کې وګوره؛ دا مخکتنه نه ده جعلي شوې.'
        : 'په دې پروژه کې د چلولو لپاره HTML پاڼه نشته — فایلونه په Code tab کې وګوره.',
      unresolved: [],
      warnings: [],
    }
  }

  // An HTML shell that only points at TSX/JSX is not a runnable preview.
  if (/(?:src|href)\s*=\s*['"][^'"]+\.(?:tsx|jsx|ts)['"]/i.test(entry.content)) {
    return {
      kind: 'unsupported',
      entryPath: entry.path,
      srcDoc: null,
      reason: 'دا پروژه React/TypeScript build ته اړتیا لري — په دې سپک preview کې په رښتیا نه چلېږي، نو جعلي مخکتنه نه ښودل کېږي. فایلونه په Code tab کې وګوره.',
      unresolved: [],
      warnings: [],
    }
  }

  return {
    kind: 'html',
    entryPath: entry.path,
    srcDoc: buildHtml(ctx, entry, [entry.path]),
    reason: null,
    unresolved: [...ctx.unresolved],
    warnings: [...ctx.warnings],
  }
}

/** React/TSX entry detection for the lazy React preview runtime
 *  (react-preview.ts). Pure and light: importing this never loads the
 *  transpiler. Returns null for ordinary HTML projects, which keep the
 *  existing synchronous preview path unchanged. */
export interface ReactPreviewEntry {
  /** Module entry to execute (main.tsx etc.), or an App component file
   *  when `componentOnly` is true. */
  entryPath: string
  /** HTML shell that pointed at the entry, when one exists. */
  shellPath: string | null
  /** True when only a component file exists and the preview harness
   *  must mount its default export into #root. */
  componentOnly: boolean
}

export function reactPreviewEntry(files: PreviewFile[]): ReactPreviewEntry | null {
  const normalized = files.map((f) => ({ path: normalizePreviewPath(f.path), content: f.content }))
  const byPath = new Map(normalized.map((f) => [f.path, f]))
  const byLower = new Map(normalized.map((f) => [f.path.toLowerCase(), f]))
  const find = (path: string) => byPath.get(path) ?? byLower.get(path.toLowerCase()) ?? null

  // 1. An HTML shell pointing at a TSX/JSX/TS module entry.
  const shells = [find('index.html'), ...normalized.filter((f) => ext(f.path) === 'html')]
  for (const shell of shells) {
    if (!shell) continue
    const m = shell.content.match(/<script\b[^>]*\bsrc\s*=\s*(['"])([^'"]+\.(?:tsx|jsx|ts))\1/i)
    if (!m) continue
    const resolved = resolveRef(shell.path, m[2])
    const entry = resolved ? find(resolved) : null
    if (entry) return { entryPath: entry.path, shellPath: shell.path, componentOnly: false }
    // Shell points at a missing TSX entry: still a React project; the
    // React runtime reports the missing entry plainly instead of the
    // HTML preview faking a blank page.
    return { entryPath: resolved || m[2], shellPath: shell.path, componentOnly: false }
  }

  const hasHtml = normalized.some((f) => ext(f.path) === 'html')
  const codeFiles = normalized.filter((f) => ['tsx', 'jsx'].includes(ext(f.path)))
  if (hasHtml || codeFiles.length === 0) return null

  // 2. No HTML shell: a conventional module entry.
  for (const candidate of ['src/main.tsx', 'src/main.jsx', 'src/index.tsx', 'src/index.jsx',
    'main.tsx', 'main.jsx', 'index.tsx', 'index.jsx', 'src/main.ts', 'src/index.ts']) {
    const entry = find(candidate)
    if (entry) return { entryPath: entry.path, shellPath: null, componentOnly: false }
  }
  // 3. Only component file(s): mount the App/default component.
  const app = find('src/App.tsx') ?? find('src/App.jsx') ?? find('App.tsx') ?? find('App.jsx') ?? codeFiles[0]
  return { entryPath: app.path, shellPath: null, componentOnly: true }
}
