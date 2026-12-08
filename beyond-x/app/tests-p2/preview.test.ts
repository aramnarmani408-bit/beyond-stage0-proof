// Phase 4 P2 / R-8 — multi-file preview + error bridge proof.
// Pure builder tests: no browser, network, gateway or backend.
import { buildPreview } from '../src/lib/preview'

let passed = 0
let failed = 0
function check(name: string, condition: boolean, detail = '') {
  if (condition) passed++
  else failed++
  console.log(`${condition ? 'PASS' : 'FAIL'} — ${name}${detail ? ` — ${detail}` : ''}`)
}

const single = buildPreview([
  { path: 'index.html', content: '<!doctype html><html><head><title>یو</title></head><body><h1>سلام</h1></body></html>' },
], { nonce: 'single-nonce' })
check('single-file regression still previews', single.kind === 'html' && !!single.srcDoc?.includes('<h1>سلام</h1>'))
check('error bridge + CSP injected', !!single.srcDoc?.includes('beyondx-preview') &&
  !!single.srcDoc?.includes('single-nonce') && !!single.srcDoc?.includes('Content-Security-Policy'))
check('bridge captures runtime/promise/console errors',
  !!single.srcDoc?.includes('unhandledrejection') && !!single.srcDoc?.includes("console[level]"))

const multi = buildPreview([
  {
    path: 'index.html',
    content: `<!doctype html><html><head>
      <link rel="stylesheet" href="css/main.css">
      <link rel="icon" href="assets/logo.svg">
    </head><body>
      <img src="assets/logo.svg" alt="logo">
      <a href="about.html">زموږ په اړه</a>
      <a href="https://example.com">بهرنی</a>
      <script src="js/app.js"></script>
    </body></html>`,
  },
  { path: 'css/main.css', content: '@import "theme.css"; body{background:url("../assets/logo.svg")}' },
  { path: 'css/theme.css', content: 'h1{color:green}' },
  { path: 'assets/logo.svg', content: '<svg xmlns="http://www.w3.org/2000/svg"><text>ب</text></svg>' },
  { path: 'js/app.js', content: 'document.body.dataset.ready = "yes"; console.log("</scr" + "ipt>")' },
  { path: 'about.html', content: '<html><body>About</body></html>' },
], { nonce: 'multi-nonce' })
check('multi-file HTML/CSS/JS previews', multi.kind === 'html' && multi.entryPath === 'index.html')
check('linked CSS + @import inlined from actual files',
  !!multi.srcDoc?.includes('h1{color:green}') && !!multi.srcDoc?.includes('data-beyondx-source="css/main.css"'))
check('CSS url + img + icon resolved to data URIs',
  (multi.srcDoc?.match(/data:image\/svg\+xml;base64,/g) || []).length >= 3)
check('classic script inlined from actual file', !!multi.srcDoc?.includes('document.body.dataset.ready'))
check('local page link uses bridge navigation', !!multi.srcDoc?.includes('data-beyondx-page="about.html"'))
check('external link untouched', !!multi.srcDoc?.includes('href="https://example.com"'))
check('no unresolved multi-file assets', multi.unresolved.length === 0, multi.unresolved.join(','))

const modules = buildPreview([
  { path: 'index.html', content: '<html><body><script type="module" src="./src/main.js"></script></body></html>' },
  {
    path: 'src/main.js',
    content: "import greet, { name } from './lib.js'; import data from './data.json'; import './style.css'; document.body.textContent = greet(name) + data.mark;",
  },
  { path: 'src/lib.js', content: "export const name = 'ارمان'; export default function greet(n) { return 'سلام ' + n; }" },
  { path: 'src/data.json', content: '{"mark":"!"}' },
  { path: 'src/style.css', content: 'body{font-weight:bold}' },
])
check('bounded ES module graph bundled', modules.kind === 'html' &&
  !!modules.srcDoc?.includes('__require("src/main.js")') &&
  !!modules.srcDoc?.includes('سلام ') && !!modules.srcDoc?.includes('font-weight:bold'))

const missing = buildPreview([
  { path: 'index.html', content: '<html><head><link rel="stylesheet" href="missing.css"></head><body>Hi</body></html>' },
])
check('missing asset is reported, not hidden',
  missing.kind === 'html' && missing.unresolved.includes('missing.css'))

const react = buildPreview([
  { path: 'package.json', content: '{"dependencies":{"react":"latest"}}' },
  { path: 'src/App.tsx', content: 'export default function App(){return <h1>سلام</h1>}' },
])
check('React/TSX is honestly unsupported', react.kind === 'unsupported' && react.srcDoc === null &&
  !!react.reason?.includes('React'))

const reactShell = buildPreview([
  { path: 'index.html', content: '<html><body><script type="module" src="/src/main.tsx"></script></body></html>' },
  { path: 'src/main.tsx', content: 'export {}' },
])
check('TSX entry shell is not faked as runtime', reactShell.kind === 'unsupported' && reactShell.srcDoc === null)

const nested = buildPreview([
  { path: 'index.html', content: '<html><body><iframe src="frame.html"></iframe></body></html>' },
  { path: 'frame.html', content: '<html><head><link rel="stylesheet" href="frame.css"></head><body>Frame</body></html>' },
  { path: 'frame.css', content: 'body{color:blue}' },
])
check('nested local page previews recursively', !!nested.srcDoc?.includes('srcdoc=') &&
  !!nested.srcDoc?.includes('color:blue'))

console.log(`\n${passed}/${passed + failed} passed`)
if (failed) process.exit(1)
