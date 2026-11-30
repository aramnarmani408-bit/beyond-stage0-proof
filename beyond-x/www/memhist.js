// Item 5 — full-chat memory: sendHistory + saveFullChat trim.
// memHistText(q): history-prefixed message.text for the gateway.
// History = AppState.messages minus the just-asked question (the last
// message, when it is the current question: sendQuestion adds it before
// askBeyond runs; retries and "continue" resend the same text). Whole
// messages only, most recent first, oldest dropped first, trimmed to
// the 2,000-char gateway cap. Never a partial message, never over cap.
// memHistInfo(): what the last send attached {sent, left, attached} —
// left > 0 means the oldest messages were NOT sent, so the app never
// silently forgets. memHistTrim(): saveFullChat byte cap (100 KB per
// chat, oldest dropped first, counted) — cap by storage, not by count.
var MEMHIST_CAP = 2000;
var MEMHIST_MARK = 60;
var MEMHIST_HEAD = "[مخکینۍ خبرې]\n";
var MEMHIST_SEP = "\n[نوې پوښتنه]\n";
var memHistLast = { sent: 0, left: 0, attached: false };
function memHistLine(m) { return (m.who === "ai" ? "BEYOND X: " : "کاروونکی: ") + (m.text || ""); }
function memHistText(q) {
  var info = { sent: 0, left: 0, attached: false };
  try {
    q = String(q);
    if (typeof AppState === "undefined" || !Array.isArray(AppState.messages)) { memHistLast = info; return q; }
    var msgs = AppState.messages, hist = msgs.slice();
    var last = hist[hist.length - 1];
    if (last && last.who === "user" && typeof last.text === "string" && q.indexOf(last.text) === 0) hist.pop();
    info.left = hist.length;
    if (!hist.length) { memHistLast = info; return q; }
    var budget = MEMHIST_CAP - q.length - MEMHIST_MARK;
    if (budget <= 0) { memHistLast = info; return q; }
    var lines = [], used = 0, i, line;
    for (i = hist.length - 1; i >= 0; i--) {
      line = memHistLine(hist[i]);
      if (used + line.length + 1 > budget) break;
      lines.unshift(line); used += line.length + 1;
    }
    if (!lines.length) { memHistLast = info; return q; }
    info.sent = lines.length; info.left = hist.length - lines.length; info.attached = true;
    memHistLast = info;
    return MEMHIST_HEAD + lines.join("\n") + MEMHIST_SEP + q;
  } catch (e) { memHistLast = info; return q; }
}
function memHistInfo() { return memHistLast; }
var CHAT_STORE_MAX_BYTES = 100000;
function memHistTrim(msgs) {
  var kept = (msgs || []).slice(), dropped = 0;
  function bytes(a) { try { return JSON.stringify(a).length; } catch (e) { return 0; } }
  while (kept.length > 1 && bytes(kept) > CHAT_STORE_MAX_BYTES) { kept.shift(); dropped++; }
  return { messages: kept, dropped: dropped };
}
