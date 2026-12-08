// R-5 (Phase 4 P1) — 409 needs_clarification flow proof.
// Runs in Node with fetch stubbed: the gateway is NEVER contacted.
// Proves: capCall surfaces the gateway's clarification questions as a
// typed error (never generic 'Network'), other 409s keep the old
// behaviour, generateProject propagates it creating/modifying NO
// record, and the combined resume prompt carries original + questions
// + answer (and a resumed generation then succeeds on the same id).
import { capCall, NeedsClarificationError } from '../src/lib/cap-core'
import {
  combineClarificationPrompt,
  generateProject,
} from '../src/lib/project-builder'
import {
  createRecord,
  getRecord,
  listRecords,
  manifestHash,
} from '../src/lib/project-record'

type Json = Record<string, unknown>
let mode: 'clarify' | 'conflict' | 'clarify-no-questions' | 'ok' = 'clarify'
let lastGenBody: Json = {}

const QUESTIONS = ['کوم چوکاټ غواړې؟', 'د چا لپاره دی؟']
const SUMMARY = 'د پروژې له جوړولو مخکې وضاحت ته اړتیا ده.'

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
    if (mode === 'clarify')
      // Exact gateway envelope (409, error: null).
      return resp(409, {
        request_id: 'req-r5-1',
        status: 'needs_clarification',
        response: {
          identity: 'beyondx',
          project: null,
          summary: SUMMARY,
          changedFiles: [],
          questions: QUESTIONS,
        },
        error: null,
      })
    if (mode === 'clarify-no-questions')
      return resp(409, {
        request_id: 'req-r5-2',
        status: 'needs_clarification',
        response: { identity: 'beyondx', project: null, summary: SUMMARY },
        error: null,
      })
    if (mode === 'conflict')
      return resp(409, { status: 'failed', error: 'revision conflict' })
    return resp(200, {
      status: 'success',
      response: {
        identity: 'beyondx',
        project: {
          name: 'Resumed',
          type: 'website',
          framework: 'html',
          language: 'html',
          toolchain: 'static',
          files: [{ path: 'index.html', content: '<html>OK</html>' }],
          dependencies: [],
          scripts: {},
          targets: ['web'],
        },
        summary: 'Project generated',
        changedFiles: ['index.html'],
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

async function main() {
  // (a) capCall 409 needs_clarification → typed error, never 'Network'.
  mode = 'clarify'
  let a: unknown = null
  try {
    await capCall('POST', '/projects/generate', { prompt: 'x' })
  } catch (e) {
    a = e
  }
  check(
    'a capCall 409 needs_clarification → NeedsClarificationError',
    a instanceof NeedsClarificationError &&
      a.questions.join('|') === QUESTIONS.join('|') &&
      a.summary === SUMMARY &&
      a.requestId === 'req-r5-1' &&
      a.message !== 'Network',
    a instanceof Error ? 'message=' + a.message : String(a),
  )

  // (b) Other 409s keep the old behaviour exactly.
  mode = 'conflict'
  let b: unknown = null
  try {
    await capCall('POST', '/projects/generate', { prompt: 'x' })
  } catch (e) {
    b = e
  }
  check(
    'b 409 without needs_clarification → old behaviour (gateway message)',
    b instanceof Error &&
      !(b instanceof NeedsClarificationError) &&
      b.message === 'revision conflict',
    b instanceof Error ? 'message=' + b.message : String(b),
  )
  mode = 'clarify-no-questions'
  let b2: unknown = null
  try {
    await capCall('POST', '/projects/generate', { prompt: 'x' })
  } catch (e) {
    b2 = e
  }
  check(
    'b2 needs_clarification without questions array → old behaviour',
    b2 instanceof Error &&
      !(b2 instanceof NeedsClarificationError) &&
      b2.message === 'Network',
    b2 instanceof Error ? 'message=' + b2.message : String(b2),
  )

  // (c) generateProject propagates the typed error; NO record created
  //     or modified (existing project and create-new paths both).
  const existing = createRecord('Existing', 'website', 'لومړنۍ غوښتنه')
  const exId = existing.manifest.projectId
  const beforeJson = JSON.stringify(listRecords())
  const beforeHash = manifestHash(getRecord(exId)!.manifest)
  const beforeCount = listRecords().length
  mode = 'clarify'
  let c1: unknown = null
  try {
    await generateProject('بدلون وکړه', { projectId: exId, framework: 'html' })
  } catch (e) {
    c1 = e
  }
  let c2: unknown = null
  try {
    await generateProject('نوې پروژه جوړه کړه', { framework: 'react' })
  } catch (e) {
    c2 = e
  }
  check(
    'c generateProject propagates typed error, no record created/modified',
    c1 instanceof NeedsClarificationError &&
      c2 instanceof NeedsClarificationError &&
      listRecords().length === beforeCount &&
      JSON.stringify(listRecords()) === beforeJson &&
      manifestHash(getRecord(exId)!.manifest) === beforeHash,
    'records=' + listRecords().length + ' (was ' + beforeCount + ')',
  )

  // (d) Combined prompt: original + numbered questions + answer, in order.
  const combined = combineClarificationPrompt(
    'د ښوونځي اپ جوړ کړه',
    QUESTIONS,
    'HTML، د ښوونکو لپاره',
  )
  check(
    'd combined prompt includes original + questions + answer in order',
    combined.includes('د ښوونځي اپ جوړ کړه') &&
      combined.includes('1. ' + QUESTIONS[0]) &&
      combined.includes('2. ' + QUESTIONS[1]) &&
      combined.includes('HTML، د ښوونکو لپاره') &&
      combined.indexOf('د ښوونځي اپ') < combined.indexOf(QUESTIONS[0]) &&
      combined.indexOf(QUESTIONS[1]) < combined.indexOf('HTML،'),
    combined.replace(/\n/g, ' / '),
  )

  // (e) Resume: the combined prompt + SAME projectId/framework
  //     generates successfully onto the existing record.
  mode = 'ok'
  const resumed = await generateProject(combined, {
    projectId: exId,
    framework: 'html',
  })
  check(
    'e resumed generation succeeds on same projectId/framework',
    resumed.record.manifest.projectId === exId &&
      lastGenBody.projectId === exId &&
      lastGenBody.framework === 'html' &&
      String(lastGenBody.prompt).includes('HTML، د ښوونکو لپاره') &&
      getRecord(exId)!.manifest.files.length === 1,
    'sent projectId=' + String(lastGenBody.projectId) +
      ' framework=' + String(lastGenBody.framework),
  )

  const failed = results.filter((r) => !r.ok).length
  console.log('\n' + (results.length - failed) + '/' + results.length + ' passed')
  if (failed > 0) process.exit(1)
}

main().catch((e) => {
  console.error('HARNESS ERROR', e)
  process.exit(2)
})
