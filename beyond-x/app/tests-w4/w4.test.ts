// W-4 — existing-project edit intent from chat.
// Proves: with an active project, Pashto/English edit phrases get an
// edit plan carrying that projectId; confirming it opens the
// Workspace on the same record (no duplicate record, no plain-chat
// routeSend/fetch). Without an active project behaviour is
// unchanged, and creation phrases still create.
import { confirmPlan, needsPlanCard, OPEN_WORKSPACE_EVENT } from '../src/lib/plan-card'
import {
  createRecord,
  getActiveProjectId,
  listRecords,
} from '../src/lib/project-record'
import { makePlanMessage, type Chat, type ChatMessage } from '../src/lib/types'

let passed = 0
let failed = 0
function check(name: string, condition: boolean, detail = '') {
  if (condition) passed++
  else failed++
  console.log(`${condition ? 'PASS' : 'FAIL'} — ${name}${detail ? ` — ${detail}` : ''}`)
}

// Fetch is stubbed: the gateway is never contacted. Counting calls
// proves the edit confirm never takes the plain-chat route.
let fetchCalls = 0
function resp(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}
;(globalThis as unknown as { fetch: unknown }).fetch = async (url: string) => {
  fetchCalls++
  if (url.includes('/session/guest')) return resp(200, { access_token: 'test-token' })
  if (url.includes('/intent')) return resp(200, { route: null })
  return resp(404, { error: 'unexpected ' + url })
}

// Minimal window/CustomEvent so confirmPlan's workspace-open event
// can be captured in Node.
const events: Array<{ type: string; detail: unknown }> = []
class TestCustomEvent {
  constructor(public type: string, public init?: { detail?: unknown }) {}
  get detail() { return this.init?.detail }
}
;(globalThis as unknown as { CustomEvent: unknown }).CustomEvent = TestCustomEvent
;(globalThis as unknown as { window: unknown }).window = {
  dispatchEvent: (e: { type: string; detail: unknown }) => {
    events.push({ type: e.type, detail: e.detail })
    return true
  },
  addEventListener: () => {},
  removeEventListener: () => {},
}

function chatWithPlan(text: string): { chat: Chat; planId: string } {
  const plan = needsPlanCard(text)
  if (!plan) throw new Error('expected a plan for: ' + text)
  const user: ChatMessage = { id: 'u1', role: 'user', text, createdAt: 1 }
  const chat: Chat = {
    id: 'c1', title: 't', createdAt: 1, updatedAt: 1,
    messages: [user, makePlanMessage(plan)],
  }
  return { chat, planId: plan.id }
}

function optsFor(chat: Chat, added: ChatMessage[]) {
  return {
    active: chat,
    addMessage: (_id: string, m: ChatMessage) => { added.push(m) },
    setMessages: (_id: string, m: ChatMessage[]) => { chat.messages = m },
    mode: null,
    setSending: () => {},
    setSendingText: () => {},
    setStreamId: () => {},
  }
}

async function main() {
  // --- No active project: unchanged behaviour. ---
  check('no active project: Pashto edit phrase gets no plan (plain chat as before)',
    needsPlanCard('دا اپ کې تیاره حالت زیات کړه') === null)
  check('no active project: English edit phrase gets no plan',
    needsPlanCard('Add dark mode to this app') === null)
  const creationNoActive = needsPlanCard('د ښوونځي د مدیریت یو عصري اپ جوړ کړه')
  check('no active project: creation phrase still gets a creation plan',
    creationNoActive !== null && !creationNoActive.projectId)

  // --- Active project exists. ---
  const active = createRecord('W4 active project', 'app', 'seed prompt')
  const activeId = active.manifest.projectId
  check('seed project is the active project', getActiveProjectId() === activeId)

  const pashtoEdits = [
    'دا اپ کې تیاره حالت زیات کړه',
    'رنګ بدل کړه',
    'دا تڼۍ لرې کړه',
    'نوم سم کړه',
    'نوې پاڼه ور اضافه کړه',
  ]
  for (const t of pashtoEdits) {
    const p = needsPlanCard(t)
    check(`Pashto edit → existing project plan: ${t}`,
      p?.projectId === activeId && p.doing === 'appbuilder')
  }
  const englishEdits = [
    'Add dark mode to this app',
    'Fix the login button',
    'Change the color to green',
    'Remove the banner',
    'Make it faster',
  ]
  for (const t of englishEdits) {
    const p = needsPlanCard(t)
    check(`English edit → existing project plan: ${t}`,
      p?.projectId === activeId && p.doing === 'appbuilder')
  }

  // --- Creation still creates, even with an active project. ---
  const creation = needsPlanCard('د ښوونځي د مدیریت یو عصري اپ جوړ کړه')
  check('active project: creation phrase still creates (no projectId)',
    creation !== null && !creation.projectId)
  const explicitNewEn = needsPlanCard('Create a new app and add dark mode')
  check('explicit new app + edit verb still creates',
    explicitNewEn !== null && !explicitNewEn.projectId)
  const explicitNewPs = needsPlanCard('یو نوی اپ جوړ کړه او تیاره حالت ورزیات کړه')
  check('explicit نوی اپ + edit verb still creates',
    explicitNewPs !== null && !explicitNewPs.projectId)

  // --- Ordinary questions are not hijacked. ---
  check('ordinary question gets no plan', needsPlanCard('پروګرام څه شی دی؟') === null)
  check('edit noun question gets no plan', needsPlanCard('بدلون څه دی؟') === null)
  check('text edit is not hijacked to the project', needsPlanCard('دا جمله سم کړه') === null)
  check('English text edit is not hijacked', needsPlanCard('Fix this sentence') === null)

  // --- Confirming an edit: workspace-open on same record only. ---
  const before = listRecords().length
  fetchCalls = 0
  events.length = 0
  const editChat = chatWithPlan('دا اپ کې تیاره حالت زیات کړه')
  const added: ChatMessage[] = []
  const ok = await confirmPlan(optsFor(editChat.chat, added), editChat.planId)
  check('edit confirm succeeds', ok === true)
  check('edit confirm creates NO duplicate record', listRecords().length === before)
  check('edit confirm keeps the same active project', getActiveProjectId() === activeId)
  check('edit confirm never takes the plain-chat route (zero fetch)', fetchCalls === 0)
  const open = events.find((e) => e.type === OPEN_WORKSPACE_EVENT)
  const detail = open?.detail as { projectId?: string; prompt?: string } | undefined
  check('edit confirm opens workspace on the existing project with the prompt',
    detail?.projectId === activeId && detail?.prompt === 'دا اپ کې تیاره حالت زیات کړه')

  // --- Confirming creation still creates a record. ---
  events.length = 0
  const createChat = chatWithPlan('د ښوونځي د مدیریت یو عصري اپ جوړ کړه')
  const added2: ChatMessage[] = []
  const ok2 = await confirmPlan(optsFor(createChat.chat, added2), createChat.planId)
  check('creation confirm succeeds', ok2 === true)
  check('creation confirm creates exactly one new record',
    listRecords().length === before + 1)
  check('creation confirm does not open an existing workspace',
    !events.some((e) => e.type === OPEN_WORKSPACE_EVENT))

  console.log(`\n${passed}/${passed + failed} passed`)
  if (failed) process.exit(1)
}

void main()
