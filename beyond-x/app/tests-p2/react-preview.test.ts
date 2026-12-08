// Phase 4 closure — real React/TSX preview runtime proof (builder level).
// Execution in a sandboxed iframe is proven headlessly in
// beyond-ai/phase4-react-preview-proof/; here the actual app builder is
// checked for detection, transform, CSP/bridge, and honest boundaries.
import { readFileSync } from 'node:fs'
import { reactPreviewEntry } from '../src/lib/preview'
import { buildReactPreview } from '../src/lib/react-preview-core'

let passed = 0
let failed = 0
function check(name: string, condition: boolean, detail = '') {
  if (condition) passed++
  else failed++
  console.log(`${condition ? 'PASS' : 'FAIL'} — ${name}${detail ? ` — ${detail}` : ''}`)
}

const runtime = {
  reactUmd: readFileSync('node_modules/react/umd/react.production.min.js', 'utf8'),
  reactDomUmd: readFileSync('node_modules/react-dom/umd/react-dom.production.min.js', 'utf8'),
}

const project = [
  {
    path: 'index.html',
    content: '<!doctype html><html><head><title>React</title><link rel="stylesheet" href="src/shell.css"></head>' +
      '<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>',
  },
  { path: 'src/shell.css', content: 'body{margin:0}' },
  {
    path: 'src/main.tsx',
    content: "import { createRoot } from 'react-dom/client'\nimport App from './App'\n" +
      "createRoot(document.getElementById('root')!).render(<App title=\"سلام\" />)",
  },
  {
    path: 'src/App.tsx',
    content: "import { useState } from 'react'\nimport data from './data.json'\nimport './app.css'\n" +
      'interface Props { title: string }\n' +
      'export default function App({ title }: Props) {\n' +
      '  const [n, setN] = useState<number>(0)\n' +
      '  return <main><h1>{title}{data.mark}</h1><button onClick={() => setN(n + 1)}>count:{n}</button></main>\n}',
  },
  { path: 'src/data.json', content: '{"mark":"!"}' },
  { path: 'src/app.css', content: 'h1{color:green}' },
]

const detected = reactPreviewEntry(project)
check('HTML shell -> TSX entry detected',
  detected?.entryPath === 'src/main.tsx' && detected?.shellPath === 'index.html' && !detected?.componentOnly)
check('plain HTML project is not React',
  reactPreviewEntry([{ path: 'index.html', content: '<html><body>hi</body></html>' }]) === null)
check('App-only project detected as componentOnly',
  reactPreviewEntry([{ path: 'src/App.tsx', content: 'export default function App(){return <h1>x</h1>}' }])?.componentOnly === true)

const built = buildReactPreview(project, { nonce: 'react-nonce', runtime })
check('React preview builds html srcDoc', built.kind === 'html' && built.entryPath === 'src/main.tsx' && !!built.srcDoc)
check('CSP + nonce bridge identical to HTML preview',
  !!built.srcDoc?.includes("default-src 'none'") && !!built.srcDoc?.includes('react-nonce') &&
  !!built.srcDoc?.includes('beyondx-preview') && !built.srcDoc?.includes('unsafe-eval'))
check('TSX transformed: types stripped, jsx-runtime external, no raw TSX',
  !!built.srcDoc?.includes('external:react/jsx-runtime') &&
  !built.srcDoc?.includes('interface Props') && !built.srcDoc?.includes('useState<number>'))
check('actual project code + CSS + JSON + shell CSS inlined',
  !!built.srcDoc?.includes('count:') && !!built.srcDoc?.includes('h1{color:green}') &&
  !!built.srcDoc?.includes('body{margin:0}') && !!built.srcDoc?.includes('"mark":"!"'))
check('React UMD runtime inlined', (built.srcDoc?.length || 0) > 140_000)
check('shell TSX script tag removed, root kept',
  !built.srcDoc?.includes('/src/main.tsx') && !!built.srcDoc?.includes('id="root"'))

const appOnly = buildReactPreview(
  [{ path: 'src/App.tsx', content: 'export default function App(){return <h1>یوازې</h1>}' }],
  { nonce: 'app-nonce', runtime })
check('component-only mounts default export with disclosed warning',
  !!appOnly.srcDoc?.includes('یوازې') && appOnly.warnings.some((w) => w.includes('default export')))

function throwsWith(files: { path: string; content: string }[], needle: string): boolean {
  try {
    buildReactPreview(files, { nonce: 'x', runtime })
    return false
  } catch (error) {
    return error instanceof Error && error.message.includes(needle)
  }
}
check('unsupported bare import reported by name, not mocked',
  throwsWith([
    { path: 'src/main.tsx', content: "import { Star } from 'lucide-react'\nconsole.log(Star)" },
  ], 'lucide-react'))
check('missing relative module reported',
  throwsWith([
    { path: 'src/main.tsx', content: "import App from './Nope'\nconsole.log(App)" },
  ], './Nope'))
check('syntax error reported with file path',
  throwsWith([
    { path: 'src/main.tsx', content: 'export default function App( { return <h1>' },
  ], 'src/main.tsx'))
check('dynamic import reported unsupported',
  throwsWith([
    { path: 'src/main.tsx', content: "const m = import('./App')\nconsole.log(m)" },
    { path: 'src/App.tsx', content: 'export default function App(){return <h1>x</h1>}' },
  ], 'Dynamic import'))

console.log(`\n${passed}/${passed + failed} passed`)
if (failed) process.exit(1)
