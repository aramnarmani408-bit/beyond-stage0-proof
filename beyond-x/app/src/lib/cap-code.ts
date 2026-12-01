import { capCall } from './cap-core'

/** Code + games clients (gateway §1–2). generate is the only code route
 *  that spends a shared-cap unit; run/status/languages are auth-only.
 *  Games: 3 requests/day/IP; status polls every 15 s, max 40 polls. */

export type CodeTask = 'generate' | 'explain' | 'fix' | 'convert'
export interface CodeGenerateResult {
  code: string | null
  patch: string | null
  explanation: string | null
  language: string
  target: string | null
  reason?: string
  lane?: string
}

export async function codeGenerate(
  task: CodeTask,
  text: string,
  language: string,
  target?: string,
): Promise<CodeGenerateResult> {
  const r = await capCall<CodeGenerateResult>('POST', '/code/generate', {
    task,
    text,
    language,
    target,
  })
  if (!r.code && !r.patch && !r.explanation)
    throw new Error('Failed: ' + (r.reason || 'no result'))
  return r
}

export interface CodeRunResult { job_id: string; status: string }
export async function codeRun(
  language: 'python' | 'javascript',
  files: { path: string; content: string }[],
): Promise<CodeRunResult> {
  return capCall<CodeRunResult>('POST', '/code/run', { language, files })
}

export interface CodeStatusResult {
  job_id: string
  status: string
  exit_code: number | null
  stdout: string | null
  stderr: string | null
  reason: string | null
}
export async function codeStatus(jobId: string): Promise<CodeStatusResult> {
  return capCall<CodeStatusResult>('GET', '/code/status?id=' + encodeURIComponent(jobId))
}

export interface CodeLanguage {
  id: string
  name: string
  found: boolean
  version: string | null
  runnable: boolean
}
export async function codeLanguages(): Promise<{ languages: CodeLanguage[]; probe: unknown }> {
  return capCall<{ languages: CodeLanguage[]; probe: unknown }>('GET', '/code/languages')
}

export interface GameRequestResult { game_id: string; title: string; status: string }
export async function gameRequest(description: string): Promise<GameRequestResult> {
  return capCall<GameRequestResult>('POST', '/games/request', { description })
}

export interface GameStatusResult {
  game_id: string
  status: string
  play_url: string | null
  apk_url: string | null
  reason: string | null
}
export async function gameStatus(gameId: string): Promise<GameStatusResult> {
  return capCall<GameStatusResult>('GET', '/games/status?id=' + encodeURIComponent(gameId))
}
