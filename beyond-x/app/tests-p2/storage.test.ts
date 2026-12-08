// W-1/W-2/W-3 regression tests (Claude audit v2 triage).
import { createRecord, listRecords, saveRecord, type ProjectRecord } from '../src/lib/project-record'
import { bridgeScript } from '../src/lib/preview'

let passed = 0
let failed = 0
function check(name: string, condition: boolean) {
  if (condition) passed++
  else failed++
  console.log(`${condition ? 'PASS' : 'FAIL'} — ${name}`)
}

class FakeLS {
  map = new Map<string, string>()
  failSet = false
  getItem(k: string) { return this.map.get(k) ?? null }
  setItem(k: string, v: string) {
    if (this.failSet) throw new Error('QuotaExceededError')
    this.map.set(k, v)
  }
  removeItem(k: string) { this.map.delete(k) }
}
const ls = new FakeLS()
;(globalThis as Record<string, unknown>).localStorage = ls

function fakeRecord(id: string, name: string): ProjectRecord {
  return {
    manifest: {
      projectId: id, version: 1, name, type: 'website', framework: 'html',
      language: 'html', toolchain: 'static', files: [], dependencies: [],
      scripts: {}, targets: ['web'],
    },
    requirements: [], decisions: [], artifacts: [], workState: 'planning',
    activity: [], versions: [],
  }
}

// W-2: 20 fit, 21st refused, none evicted, candidate named.
for (let i = 1; i <= 20; i++) saveRecord(fakeRecord('pj' + i, 'P' + i))
const refused = saveRecord(fakeRecord('pj21', 'P21'))
check('W-2 21st project refused with project-limit', !refused.ok && refused.reason === 'project-limit')
check('W-2 all 20 originals intact, oldest named as candidate',
  listRecords().length === 20 && listRecords().some((r) => r.manifest.projectId === 'pj1') &&
  !refused.ok && refused.candidate === 'P1')
let threw = false
try { createRecord('Overflow', 'website', 'x') } catch { threw = true }
check('W-2 createRecord surfaces the limit instead of phantom success', threw && listRecords().length === 20)

// LRU: updating the oldest moves it to front.
saveRecord(fakeRecord('pj1', 'P1-updated'))
check('W-2 update reorders to most-recent (true LRU)', listRecords()[0]?.manifest.projectId === 'pj1')

// W-1: quota failure is reported, not swallowed.
ls.failSet = true
const quota = saveRecord(fakeRecord('pj1', 'P1-quota'))
check('W-1 quota save returns ok:false quota', !quota.ok && quota.reason === 'quota')
ls.failSet = false

// W-1 bonus: corrupt JSON is backed up, not overwritten blindly.
ls.map.set('beyondx-projects-v1', '{corrupt')
check('W-1 corrupt store loads empty but keeps raw backup',
  listRecords().length === 0 && ls.map.get('beyondx-projects-v1-corrupt-backup') === '{corrupt')

// W-3: preview bridge carries in-memory storage shim, no same-origin.
const bridge = bridgeScript('nonce-test')
check('W-3 bridge installs localStorage/sessionStorage shim',
  bridge.includes("['localStorage', 'sessionStorage']") && bridge.includes('new Map()'))

console.log(`\n${passed}/${passed + failed} passed`)
if (failed) process.exit(1)
