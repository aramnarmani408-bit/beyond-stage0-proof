// Phase 4 P2 / R-10 — Workspace Prototype regression tests.
// Pure client logic only: no network, no gateway, no backend.
import { needsPlanCard } from '../src/lib/plan-card'
import { createRecord, getRecord, listRecords } from '../src/lib/project-record'
import { recordFiles } from '../src/lib/project-versions'
import { suggestStack } from '../src/lib/stack-select'

let passed = 0
let failed = 0
function check(name: string, condition: boolean, detail = '') {
  if (condition) passed++
  else failed++
  console.log(`${condition ? 'PASS' : 'FAIL'} — ${name}${detail ? ` — ${detail}` : ''}`)
}

const school = suggestStack('د ښوونځي د مدیریت یو عصري اپ جوړ کړه', 'appbuilder')
check('school app stack is light HTML', school.framework === 'html' && school.storage === 'localStorage')
check('school stack explains A10/preview choice', school.reason.includes('A10') && school.previewNote.includes('Preview'))

const react = suggestStack('یو React اپ جوړ کړه', 'appbuilder')
check('explicit React request stays React', react.framework === 'react')
check('React stack note says preview runs for real', react.previewNote.includes('په رښتیا چلېږي'))

const code = suggestStack('پروګرام جوړ کړه', 'code')
check('code request needs no app stack', code.framework === 'html' && code.android === '—')

const plan = needsPlanCard('د ښوونځي د مدیریت یو عصري اپ جوړ کړه')
check('creation request gets a plan card', plan !== null && plan.doing === 'appbuilder')
check('plan carries the suggested stack', plan?.stack?.framework === 'html')
check('ordinary question gets no plan card', needsPlanCard('پروګرام څه شی دی؟') === null)

const rec = createRecord('P2 workspace test', 'app', 'test prompt')
const saved = recordFiles(rec.manifest.projectId, [
  { path: 'index.html', content: '<h1>سلام</h1>' },
  { path: 'style.css', content: 'h1{color:green}' },
  { path: 'app.js', content: 'console.log("ok")' },
])
check('workspace record stores all project files', saved?.manifest.files.length === 3)
check('workspace record is listable/openable by explicit id',
  listRecords().some((r) => r.manifest.projectId === rec.manifest.projectId) &&
  getRecord(rec.manifest.projectId)?.manifest.name === 'P2 workspace test')

console.log(`\n${passed}/${passed + failed} passed`)
if (failed) process.exit(1)
