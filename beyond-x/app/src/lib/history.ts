import type { ChatMessage } from './types'

/** Chat history for the gateway (JD39 P0 fix (c)) — mirrors the vanilla
 *  app's memhist.js exactly: history-prefixed message.text, same markers,
 *  same 2,000-char gateway cap, whole messages only, most recent first.
 *  The gateway already accepts this shape (the vanilla app sends it on
 *  every call) — no new field, no server-side table (that needs a JD).
 *  N is bounded two ways: at most the last 10 messages, and the 2,000
 *  char budget (the char cap usually binds first — ~10 short messages
 *  fit; longer chats send fewer, never a partial message). */
const HIST_CAP = 2000
const HIST_MARK = 60
const HIST_HEAD = '[مخکینۍ خبرې]\n'
const HIST_SEP = '\n[نوې پوښتنه]\n'
const HIST_MAX_MSGS = 10

function histLine(m: ChatMessage): string {
  return (m.role === 'assistant' ? 'BEYOND X: ' : 'کاروونکی: ') + (m.text || '')
}

/** Build the history-prefixed question text. `messages` is the chat
 *  BEFORE the current question (useSend passes the pre-add snapshot);
 *  the last message is still dropped defensively if it IS the current
 *  question (its text ends the question being sent). Returns the plain
 *  question when there is no history or no budget for even one line. */
export function buildHistoryText(messages: ChatMessage[], q: string): string {
  const hist = messages.slice(-HIST_MAX_MSGS)
  const last = hist[hist.length - 1]
  if (
    last &&
    last.role === 'user' &&
    typeof last.text === 'string' &&
    last.text &&
    (q.indexOf(last.text) === 0 || q.endsWith(last.text))
  )
    hist.pop()
  if (!hist.length) return q
  const budget = HIST_CAP - q.length - HIST_MARK
  if (budget <= 0) return q
  const lines: string[] = []
  let used = 0
  for (let i = hist.length - 1; i >= 0; i--) {
    const line = histLine(hist[i])
    if (used + line.length + 1 > budget) break
    lines.unshift(line)
    used += line.length + 1
  }
  if (!lines.length) return q
  return HIST_HEAD + lines.join('\n') + HIST_SEP + q
}
