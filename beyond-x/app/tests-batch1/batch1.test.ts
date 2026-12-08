// Batch 1 (#16314) — 12 tests, mapped to ChatGPT's §8 test plan.
// Runs in Node with fetch stubbed: the gateway is NEVER contacted.
// What this proves is the CLIENT side: semantic parsing, validation,
// versioning, confirmation gating, stable requestId, session caching,
// and visible 404 errors. Live-gateway understanding of «پروږرام»
// (doc tests 1-3, 5-6 end-to-end) still needs a live gateway proof.
import { clearSession } from '../src/lib/gateway'
import { understandRequest } from '../src/lib/semantic-intent'
import { routeSend } from '../src/lib/send'
import { generateProject } from '../src/lib/project-builder'
import { buildProjectApk } from '../src/lib/project-apk'
import { createRecord, getRecord } from '../src/lib/project-record'
import { appBuildStatus } from '../src/lib/cap-appbuild'

type Json = Record<string, unknown>

let fetchCalls = 0
let sessionCalls = 0
let capturedBodies: { url: string; body: Json }[] = []
let laeDoing: { type: string; spec?: unknown } | null = null
let laeText = ''
let genMode: 'ok' | 'notfound' = 'ok'
let genProject: Json | null = null

function resp(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

;(globalThis as unknown as { fetch: unknown }).fetch = async (
  url: string,
  init?: { body?: string },
) => {
  fetchCalls++
  const body = init?.body ? (JSON.parse(init.body) as Json) : {}
  if (url.includes('/session/guest')) {
    sessionCalls++
    return resp(200, { access_token: 'tok-test' })
  }
  if (url.includes('/intent')) return resp(200, { route: null })
  if (url.includes('/living-answer')) {
    return resp(200, {
      response: { lae: { doing: laeDoing, text: laeText } },
      execution: { lane: 'test', model: 'test-model' },
    })
  }
  if (url.includes('/projects/generate')) {
    capturedBodies.push({ url, body })
    if (genMode === 'notfound') return resp(404, { error: 'not found' })
    return resp(200, {
      status: 'success',
      response: {
        identity: 'beyondx',
        project: genProject,
        summary: 'Project generated',
        changedFiles: ['src/App.tsx'],
        questions: [],
      },
    })
  }
  if (url.includes('/app-builds/status')) {
    return resp(200, {
      status: 'success',
      response: {
        identity: 'beyondx',
        build_id: 'b1',
        status: 'ready',
        apk_url: 'https://example.invalid/app.apk',
        reason: null,
      },
    })
  }
  if (url.includes('/app-builds')) {
    capturedBodies.push({ url, body })
    return resp(200, {
      status: 'success',
      response: { identity: 'beyondx', build_id: 'b1', status: 'queued' },
    })
  }
  return resp(404, { error: 'unexpected ' + url })
}

const results: { name: string; ok: boolean; detail: string }[] = []
function check(name: string, cond: boolean, detail: string) {
  results.push({ name, ok: cond, detail })
  console.log((cond ? 'PASS' : 'FAIL') + ' — ' + name + ' — ' + detail)
}
function expectThrow(
  name: string,
  fn: () => Promise<unknown> | unknown,
  want: string,
) {
  return (async () => {
    try {
      await fn()
      check(name, false, 'did NOT throw (wanted "' + want + '")')
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      check(name, msg.includes(want), 'threw "' + msg + '"')
    }
  })()
}

const V1_FILES = [
  { path: 'package.json', content: '{"name":"todo"}' },
  { path: 'src/App.tsx', content: 'export default function App(){return null}' },
]
const V1_PROJECT = {
  name: 'Todo App',
  type: 'app',
  framework: 'react',
  language: 'typescript',
  toolchain: 'capacitor',
  files: V1_FILES,
  dependencies: [],
  scripts: {},
  targets: ['web', 'android'],
}
let appProjectId = ''

async function main() {
  // 1. «پروږرام راته جوړ کړه» → appbuilder (gateway doing → semantic intent)
  laeDoing = { type: 'appbuilder', spec: { prompt: 'پروږرام راته جوړ کړه' } }
  laeText = 'appbuilder'
  const t1 = await understandRequest('پروږرام راته جوړ کړه')
  check(
    '1 appbuilder intent',
    t1.intent?.action === 'appbuilder' &&
      (t1.intent.spec as Json).prompt === 'پروږرام راته جوړ کړه',
    'action=' + t1.intent?.action,
  )

  // 2. «یو ویب‌سایټ راته جوړ کړه» → website
  laeDoing = { type: 'website', spec: { prompt: 'یو ویب‌سایټ راته جوړ کړه' } }
  const t2 = await understandRequest('یو ویب‌سایټ راته جوړ کړه')
  check('2 website intent', t2.intent?.action === 'website', 'action=' + t2.intent?.action)

  // 3. «پروګرام جوړ کړه» → code
  laeDoing = { type: 'code', spec: { prompt: 'پروګرام جوړ کړه' } }
  const t3 = await understandRequest('پروګرام جوړ کړه')
  check('3 code intent', t3.intent?.action === 'code', 'action=' + t3.intent?.action)

  // 4. «پروګرام څه شی دی؟» → ordinary explanation, NOT Builder (via routeSend)
  laeDoing = null
  laeText = 'پروګرام د کمپیوټر لپاره لارښوونې دي.'
  const t4 = await routeSend('پروګرام څه شی دی؟', null)
  check(
    '4 plain question, no builder',
    t4.doing === null && t4.text === laeText,
    'doing=' + JSON.stringify(t4.doing) + ' text="' + t4.text.slice(0, 20) + '…"',
  )

  // 5. Unknown doing type → intent null, never guessed (text still flows)
  laeDoing = { type: 'teleport', spec: {} }
  laeText = 'some answer'
  const t5 = await understandRequest('ناپېژندل شوې غوښتنه')
  check(
    '5 unknown tool never guessed',
    t5.intent === null && t5.text === 'some answer' && t5.doing?.type === 'teleport',
    'intent=' + JSON.stringify(t5.intent) + ' doing=' + t5.doing?.type,
  )

  // 6. Empty text → no gateway call at all
  fetchCalls = 0
  const t6 = await understandRequest('   ')
  check(
    '6 empty request',
    t6.text === '' && t6.intent === null && fetchCalls === 0,
    'fetchCalls=' + fetchCalls,
  )

  // 7. New project → record created, version-2 snapshot, files stored
  genMode = 'ok'
  genProject = V1_PROJECT
  capturedBodies = []
  const g1 = await generateProject('زما لپاره یو اپ جوړ کړه')
  appProjectId = g1.record.manifest.projectId
  check(
    '7 new project recorded',
    g1.record.manifest.name === 'Todo App' &&
      g1.record.manifest.version === 2 &&
      g1.record.manifest.files.length === 2 &&
      g1.record.versions.length === 2 &&
      g1.record.workState === 'reviewing' &&
      g1.result.summary === 'Project generated',
    'version=' + g1.record.manifest.version + ' files=' + g1.record.manifest.files.length,
  )

  // 8. Second change → previous files + requirements sent, version 3
  genProject = {
    ...V1_PROJECT,
    files: [
      ...V1_FILES,
      { path: 'src/Login.tsx', content: 'export default function Login(){return null}' },
    ],
  }
  capturedBodies = []
  const g2 = await generateProject('د Login برخه اضافه کړه', { projectId: appProjectId })
  const sent = capturedBodies[0]?.body as unknown as {
    existingFiles: { path: string }[]
    requirements: string[]
    projectVersion: number
  }
  check(
    '8 continue keeps previous files',
    sent.projectVersion === 2 &&
      sent.existingFiles.length === 2 &&
      sent.existingFiles.some((f) => f.path === 'src/App.tsx') &&
      sent.requirements.length >= 1 &&
      g2.record.manifest.version === 3 &&
      g2.record.manifest.files.length === 3 &&
      g2.record.versions.length === 3,
    'sentVersion=' + sent.projectVersion + ' sentFiles=' + sent.existingFiles.length +
      ' newVersion=' + g2.record.manifest.version,
  )

  // 9. Gateway 404 → visible error, no fake success
  genMode = 'notfound'
  await expectThrow('9 gateway 404 is visible', () => generateProject('یو اپ جوړ کړه'), 'NotFound')
  genMode = 'ok'

  // 10. APK needs confirmation; only app projects build
  await expectThrow(
    '10a APK without confirmation',
    () => buildProjectApk(appProjectId, false),
    'تایید',
  )
  const site = createRecord('My Site', 'website', 'یو ویب‌سایټ جوړ کړه')
  await expectThrow(
    '10b APK for website project',
    () => buildProjectApk(site.manifest.projectId, true),
    'Only app projects',
  )

  // 11. APK retry → SAME requestId for the same project version
  capturedBodies = []
  const a1 = await buildProjectApk(appProjectId, true)
  const a2 = await buildProjectApk(appProjectId, true)
  const ids = capturedBodies
    .filter((c) => c.url.includes('/app-builds') && !c.url.includes('status'))
    .map((c) => (c.body.authorization as Json).requestId as string)
  check(
    '11 APK retry reuses requestId',
    ids.length === 2 && !!ids[0] && ids[0] === ids[1] &&
      a1.status === 'ready' && a2.status === 'ready' &&
      a1.apk_url === 'https://example.invalid/app.apk',
    'requestIds=' + ids.join(','),
  )

  // 12. Guest Session kept: two capability calls → one session fetch
  clearSession()
  sessionCalls = 0
  await appBuildStatus('b1')
  await appBuildStatus('b1')
  check('12 guest session cached', sessionCalls === 1, 'sessionCalls=' + sessionCalls)

  // Sanity: record still retrievable afterwards
  const back = getRecord(appProjectId)
  check(
    'sanity record persisted',
    back !== null && back.manifest.version === 3,
    'version=' + back?.manifest.version,
  )

  const failed = results.filter((r) => !r.ok).length
  console.log('\n' + (results.length - failed) + '/' + results.length + ' passed')
  if (failed > 0) process.exit(1)
}

main().catch((e) => {
  console.error('HARNESS ERROR', e)
  process.exit(2)
})
