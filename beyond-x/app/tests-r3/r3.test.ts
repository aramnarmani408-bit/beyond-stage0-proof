// R-3 (Phase 4 P0, audit A-07-03/A-07-04) — manifest-overwrite proof.
// Runs in Node with fetch stubbed: the gateway is NEVER contacted.
// Proves the audit's verification scenario: a 3-file Workspace project
// survives a plain-chat website build (old builder path) untouched,
// explicit-projectId generate updates only specified files, delete is
// explicit, the revision guard refuses stale/concurrent writes, and a
// prior version restores exactly. The old-view lines simulated here
// are the exact createRecord()+recordFiles() calls now in
// WebsiteView.tsx / AppBuilderView.tsx (grep proof is in the report).
import { generateProject } from '../src/lib/project-builder'
import {
  createRecord,
  getActiveProjectId,
  getRecord,
  manifestHash,
  setActiveProjectId,
} from '../src/lib/project-record'
import {
  deleteFiles,
  recordCodeFile,
  recordFiles,
  restoreVersion,
} from '../src/lib/project-versions'

type Json = Record<string, unknown>
let genProject: Json | null = null
let duringGenerate: (() => void) | null = null
let lastGenBody: Json = {}

function resp(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

;(globalThis as unknown as { fetch: unknown }).fetch = async (
  url: string,
  init?: { body?: string },
) => {
  const body = init?.body ? (JSON.parse(init.body) as Json) : {}
  if (url.includes('/session/guest'))
    return resp(200, { access_token: 'test-session', expires_in: 3600 })
  if (url.includes('/projects/generate')) {
    lastGenBody = body
    if (duringGenerate) {
      const hook = duringGenerate
      duringGenerate = null
      hook()
    }
    return resp(200, {
      status: 'success',
      response: {
        identity: 'beyondx',
        project: genProject,
        summary: 'Project generated',
        changedFiles: [],
        questions: [],
      },
    })
  }
  return resp(404, { error: 'unexpected ' + url })
}

const results: { name: string; ok: boolean; detail: string }[] = []
function check(name: string, ok: boolean, detail = '') {
  results.push({ name, ok, detail })
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : ''))
}
const filesOf = (id: string) =>
  (getRecord(id)?.manifest.files ?? []).map((f) => f.path + '=' + f.content).join('|')

const A_FILES = [
  { path: 'index.html', content: '<html>A</html>' },
  { path: 'src/App.tsx', content: 'export default function App(){return 1}' },
  { path: 'src/style.css', content: 'body{color:red}' },
]
const project = (files: { path: string; content: string }[]) => ({
  name: 'Project A',
  type: 'website',
  framework: 'html',
  language: 'html',
  toolchain: 'static',
  files,
  dependencies: [],
  scripts: {},
  targets: ['web'],
})

async function main() {
  // 1. Workspace: generate a 3-file project A (it becomes the active
  //    pointer target — the old hazard precondition).
  genProject = project(A_FILES)
  const g1 = await generateProject('د پروژې A جوړول')
  const aId = g1.record.manifest.projectId
  const aV = g1.record.manifest.version
  check(
    '1 workspace 3-file project A generated',
    g1.record.manifest.files.length === 3 && getActiveProjectId() === aId,
    'version=' + aV + ' files=' + filesOf(aId),
  )
  const aHash = manifestHash(getRecord(aId)!.manifest)

  // 2. AUDIT SCENARIO: build a website in plain chat (old builder
  //    path, exactly as WebsiteView now does) while A is active.
  const site = createRecord('Plain Site', 'website', 'یو ویب‌سایټ جوړ کړه')
  recordFiles(site.manifest.projectId, [{ path: 'index.html', content: '<html>SITE</html>' }])
  const aAfterSite = getRecord(aId)!
  check(
    '2 plain-chat website leaves A untouched',
    manifestHash(aAfterSite.manifest) === aHash &&
      aAfterSite.manifest.version === aV &&
      aAfterSite.manifest.files.length === 3 &&
      site.manifest.projectId !== aId &&
      filesOf(site.manifest.projectId) === 'index.html=<html>SITE</html>',
    'A files=' + filesOf(aId),
  )

  // 3. Same for the old app builder + code view paths.
  setActiveProjectId(aId) // A open/active again, worst case
  const app = createRecord('Plain App', 'app', 'یو اپ جوړ کړه')
  recordFiles(app.manifest.projectId, [{ path: 'index.html', content: '<html>APP</html>' }])
  setActiveProjectId(aId)
  recordCodeFile('python', 'print(1)', 'کوډ ولیکه')
  check(
    '3 plain-chat app + code leave A untouched',
    manifestHash(getRecord(aId)!.manifest) === aHash &&
      getRecord(aId)!.manifest.files.length === 3,
    'A files=' + filesOf(aId),
  )

  // 4. Explicit projectId generate: model returns ONLY one changed
  //    file; the other two must be preserved (rules 1+2+3).
  genProject = project([{ path: 'src/App.tsx', content: 'export default function App(){return 2}' }])
  const g2 = await generateProject('App بدل کړه', { projectId: aId })
  check(
    '4 generate(projectId) updates only specified files',
    lastGenBody.projectId === aId &&
      (lastGenBody.existingFiles as unknown[]).length === 3 &&
      g2.record.manifest.version === aV + 1 &&
      filesOf(aId) ===
        'index.html=<html>A</html>|src/App.tsx=export default function App(){return 2}|src/style.css=body{color:red}',
    'sent projectId=' + String(lastGenBody.projectId) + ' A files=' + filesOf(aId),
  )

  // 5. recordFiles merge: one file updated, others + other projects intact.
  const siteHash = manifestHash(getRecord(site.manifest.projectId)!.manifest)
  const r5 = recordFiles(aId, [{ path: 'src/style.css', content: 'body{color:blue}' }])
  check(
    '5 recordFiles merges, never replaces',
    r5 !== null &&
      r5.manifest.files.length === 3 &&
      filesOf(aId).includes('src/style.css=body{color:blue}') &&
      filesOf(aId).includes('index.html=<html>A</html>') &&
      manifestHash(getRecord(site.manifest.projectId)!.manifest) === siteHash,
    'A files=' + filesOf(aId),
  )

  // 6. Revision guard: stale expected version/hash refused, no write.
  const curV = getRecord(aId)!.manifest.version
  const stale1 = recordFiles(aId, [{ path: 'index.html', content: 'STALE' }], {
    expectedVersion: curV - 1,
  })
  const stale2 = recordFiles(aId, [{ path: 'index.html', content: 'STALE' }], {
    expectedHash: aHash,
  })
  check(
    '6 stale revision/hash writes refused',
    stale1 === null &&
      stale2 === null &&
      getRecord(aId)!.manifest.version === curV &&
      !filesOf(aId).includes('STALE'),
    'version still ' + getRecord(aId)!.manifest.version,
  )

  // 7. Concurrent generate: A changes while the gateway call is in
  //    flight → conflict error, fresh change preserved, generated
  //    change NOT applied (rule 5).
  genProject = project([{ path: 'index.html', content: '<html>CONCURRENT</html>' }])
  duringGenerate = () => {
    recordFiles(aId, [{ path: 'src/extra.ts', content: 'export const x = 1' }])
  }
  let conflict = ''
  try {
    await generateProject('هممهاله بدلون', { projectId: aId })
  } catch (e) {
    conflict = e instanceof Error ? e.message : String(e)
  }
  check(
    '7 concurrent generate conflicts, fresh change kept',
    /revision conflict/.test(conflict) &&
      filesOf(aId).includes('src/extra.ts=export const x = 1') &&
      !filesOf(aId).includes('CONCURRENT'),
    'error=' + conflict.slice(0, 60) + ' A files=' + filesOf(aId),
  )

  // 8. Delete is explicit only: named path removed, others kept;
  //    deleting a missing path writes nothing.
  const vBeforeDelete = getRecord(aId)!.manifest.version
  const del = deleteFiles(aId, ['src/extra.ts'])
  const delMissing = deleteFiles(aId, ['src/nope.ts'])
  check(
    '8 explicit delete only',
    del !== null &&
      del.manifest.version === vBeforeDelete + 1 &&
      del.manifest.files.length === 3 &&
      delMissing === null &&
      getRecord(aId)!.manifest.version === vBeforeDelete + 1,
    'A files=' + filesOf(aId),
  )

  // 9. Unknown projectId: error, never a fallback to the active
  //    project; empty id writes nothing.
  setActiveProjectId(aId)
  let notFound = ''
  try {
    await generateProject('نامعلومه پروژه', { projectId: 'pj-does-not-exist' })
  } catch (e) {
    notFound = e instanceof Error ? e.message : String(e)
  }
  check(
    '9 unknown projectId errors, no active-pointer fallback',
    /Project not found/.test(notFound) &&
      recordFiles('', [{ path: 'index.html', content: 'X' }]) === null &&
      getRecord(aId)!.manifest.files.length === 3,
    'error=' + notFound,
  )

  // 10. Version restore (A-07-04): restore A's original 3-file
  //     version exactly, as a NEW version; the pre-restore manifest
  //     remains in versions[] (restore is reversible).
  const preRestore = getRecord(aId)!
  const restored = restoreVersion(aId, aV)
  check(
    '10 restore recovers prior manifest exactly',
    restored !== null &&
      restored.manifest.version === preRestore.manifest.version + 1 &&
      filesOf(aId) === A_FILES.map((f) => f.path + '=' + f.content).join('|') &&
      restored.versions.some(
        (v) => v.version === preRestore.manifest.version &&
          v.files.some((f) => f.content === 'body{color:blue}'),
      ),
    'restored to v' + aV + ' content as version ' + restored?.manifest.version +
      ' files=' + filesOf(aId),
  )

  const failed = results.filter((r) => !r.ok).length
  console.log('\n' + (results.length - failed) + '/' + results.length + ' passed')
  if (failed > 0) process.exit(1)
}

main().catch((e) => {
  console.error('HARNESS ERROR', e)
  process.exit(2)
})
