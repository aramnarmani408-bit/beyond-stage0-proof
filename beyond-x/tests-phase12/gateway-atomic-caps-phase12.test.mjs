// Phase 9 atomic caps, re-pointed at Phase 12 candidate.
// Phase 12: fetch stub answers DoH public so /v1/browse DNS check passes.
// real SQLite, mocked providers/fetch. Every changed family is
// seeded one below its cap and hit with 10 parallel requests:
// exactly one may be admitted and the counter must stop at cap.
import worker from "../gateway/gateway-phase12-candidate.js";
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { signGatewayRequest } from "../tests-phase8/hmac-v2-signer.mjs";

let failures = 0;
function check(name, cond, detail) {
  console.log((cond ? "PASS" : "FAIL") + " " + name + (detail ? " — " + detail : ""));
  if (!cond) failures++;
}
function makeDb() {
  const sqlite = new DatabaseSync(":memory:");
  const db = { _sqlite: sqlite,
    prepare(sql) { let args = []; const stmt = { _sql: sql, _args: () => args,
      bind(...a) { args = a; return stmt; },
      async run() { // Hold the browser reservation open briefly so
        // parallel /v1/browse calls truly contend for it.
        if (sql.startsWith("UPDATE browser_usage SET"))
          await new Promise((r) => setTimeout(r, 300));
        const r = sqlite.prepare(sql).run(...args);
        return { success: true, meta: { changes: Number(r.changes) } }; },
      async first() { const row = sqlite.prepare(sql).get(...args);
        return row === undefined ? null : row; },
      async all() { return { results: sqlite.prepare(sql).all(...args) }; } };
      return stmt; },
    async batch(stmts) { sqlite.exec("BEGIN"); try {
      const out = stmts.map((st) => { const r = sqlite.prepare(st._sql).run(...st._args());
        return { success: true, meta: { changes: Number(r.changes) } }; });
      sqlite.exec("COMMIT"); return out;
    } catch (e) { sqlite.exec("ROLLBACK"); throw e; } } };
  return db;
}
const db = makeDb();
const q = db._sqlite;
const gatewaySecret = randomBytes(32).toString("hex");
let aiMode = "ok";
const aiCalls = { text: 0, whisper: 0, tts: 0 };
const env = { DB: db, SESSION_SIGNING_KEY: randomBytes(32).toString("hex"),
  BEYOND_GATEWAY_SECRET: gatewaySecret, BROWSER: {},
  AI: { async run(model) {
    if (aiMode === "fail") throw new Error("mock ai failure");
    const m = String(model);
    if (m.includes("whisper")) { aiCalls.whisper++; return { text: "ok" }; }
    if (m.includes("aura") || m.includes("melotts")) { aiCalls.tts++;
      return { audio: Buffer.from("fake-mp3").toString("base64") }; }
    aiCalls.text++;
    return { choices: [{ message: { content: "hello" }, finish_reason: "stop" }],
      usage: { prompt_tokens: 2, completion_tokens: 1 }, model: m };
  } } };
globalThis.fetch = async (url) => {
  const u = new URL(String(url));
  if (u.hostname === "cloudflare-dns.com" || u.hostname === "dns.google") {
    const type = u.searchParams.get("type");
    return new Response(JSON.stringify({ Status: 0, Answer: [
      type === "A" ? { name: "example.com", type: 1, TTL: 60, data: "93.184.216.34" }
                   : { name: "example.com", type: 28, TTL: 60, data: "2606:2800:220:1:248:1893:25c8:1946" }] }),
      { status: 200, headers: { "content-type": "application/dns-json" } });
  }
  return new Response(JSON.stringify({ error: "mock upstream failure" }),
    { status: 500, headers: { "content-type": "application/json" } });
};
const base = "http://localhost";
const today = new Date().toISOString().slice(0, 10);
async function call(method, path, body, headers = {}) {
  const res = await worker.fetch(new Request(base + path, { method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body) }), env);
  let json = null; try { json = await res.clone().json(); } catch {}
  return { status: res.status, json };
}
async function hmacCall(path, body) {
  const bodyText = JSON.stringify(body);
  const headers = signGatewayRequest({ secret: gatewaySecret,
    method: "POST", route: path, bodyText, version: "2" });
  const res = await worker.fetch(new Request(base + path, { method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: bodyText }), env);
  let json = null; try { json = await res.clone().json(); } catch {}
  return { status: res.status, json };
}
const guest = await call("POST", "/api/v1/x/session/guest", {});
check("guest minted", guest.status === 200 && !!guest.json?.access_token);
const auth = { Authorization: "Bearer " + guest.json.access_token };
const parallel10 = (fn) => Promise.all(Array.from({ length: 10 }, (_, i) => fn(i)));
const cap429 = (rs, needle) => rs.filter((r) => r.status === 429 &&
  String(r.json?.error || "").includes(needle)).length;

// Voice (X transcribe) 19/20.
q.prepare("INSERT INTO beyondx_voice_usage (day,ip,kind,requests) VALUES (?,?,?,19)")
  .run(today, "203.0.113.31", "transcribe");
const audio = Buffer.alloc(300, 7).toString("base64");
let rs = await parallel10(() => call("POST", "/api/v1/x/voice/transcribe",
  { audio, mimeType: "audio/webm", lang: "ps" },
  { ...auth, "cf-connecting-ip": "203.0.113.31" }));
check("voice race: 9 cap-429 at 19/20", cap429(rs, "transcribe limit") === 9,
  JSON.stringify(rs.map((r) => r.status)));
check("voice counter stops at 20", q.prepare(
  "SELECT requests FROM beyondx_voice_usage WHERE day=? AND ip=? AND kind='transcribe'")
  .get(today, "203.0.113.31").requests === 20);

// Language translate 49/50.
q.prepare("INSERT INTO beyondx_language_usage (day,ip,route,requests) VALUES (?,?,?,49)")
  .run(today, "203.0.113.32", "translate");
rs = await parallel10(() => call("POST", "/api/v1/x/language/translate",
  { text: "hello", from: "en", to: "ps" },
  { ...auth, "cf-connecting-ip": "203.0.113.32" }));
check("language race: 9 cap-429 at 49/50", cap429(rs, "translate limit") === 9,
  JSON.stringify(rs.map((r) => r.status)));
check("language counter stops at 50", q.prepare(
  "SELECT requests FROM beyondx_language_usage WHERE day=? AND ip=? AND route='translate'")
  .get(today, "203.0.113.32").requests === 50);

// Games 2/3.
q.prepare("INSERT INTO beyondx_games_usage (day,ip,requests) VALUES (?,?,2)")
  .run(today, "203.0.113.33");
rs = await parallel10(() => call("POST", "/api/v1/x/games/request",
  { description: "a small game" },
  { ...auth, "cf-connecting-ip": "203.0.113.33" }));
check("games race: 9 cap-429 at 2/3", cap429(rs, "game requests") === 9,
  JSON.stringify(rs.map((r) => r.status)));
check("games counter stops at 3", q.prepare(
  "SELECT requests FROM beyondx_games_usage WHERE day=? AND ip=?")
  .get(today, "203.0.113.33").requests === 3);

// Appbuild 2/3 (distinct idempotency requestIds).
q.prepare("INSERT INTO beyondx_appbuild_usage (day,ip,requests) VALUES (?,?,2)")
  .run(today, "203.0.113.34");
rs = await parallel10((i) => call("POST", "/api/v1/x/app-builds",
  { name: "Test", description: "d",
    files: [{ path: "index.html", content: "<html></html>" }],
    authorization: { projectId: "p1", projectVersion: 1, target: "android",
      userConfirmed: true, requestId: "phase9-" + i } },
  { ...auth, "cf-connecting-ip": "203.0.113.34" }));
check("appbuild race: 9 cap-429 at 2/3",
  rs.filter((r) => r.json?.code === "APPBUILD_DAILY_LIMIT").length === 9,
  JSON.stringify(rs.map((r) => [r.status, r.json?.code])));
check("appbuild counter stops at 3", q.prepare(
  "SELECT requests FROM beyondx_appbuild_usage WHERE day=? AND ip=?")
  .get(today, "203.0.113.34").requests === 3);

// Text budget 299/300 requests.
q.prepare("INSERT INTO text_usage (day,requests,neurons) VALUES (?,299,0)").run(today);
rs = await parallel10(() => hmacCall("/v1/text", { prompt: "hello" }));
check("text race: exactly one 200 at 299/300",
  rs.filter((r) => r.status === 200).length === 1 && aiCalls.text === 1,
  JSON.stringify(rs.map((r) => r.status)) + " ai=" + aiCalls.text);
check("text counter stops at 300, neurons settled > 0", (() => {
  const r = q.prepare("SELECT requests,neurons FROM text_usage WHERE day=?").get(today);
  return r.requests === 300 && r.neurons > 0; })());
// Text refund on AI failure.
q.prepare("UPDATE text_usage SET requests=0, neurons=0 WHERE day=?").run(today);
aiMode = "fail";
let one = await hmacCall("/v1/text", { prompt: "hello" });
aiMode = "ok";
check("text failure refunds reservation", one.status === 502 && (() => {
  const r = q.prepare("SELECT requests,neurons FROM text_usage WHERE day=?").get(today);
  return r.requests === 0 && r.neurons === 0; })(), "status=" + one.status);

// Voice usage (HMAC transcribe) 99/100.
q.prepare("INSERT INTO voice_usage (day,requests,bytes) VALUES (?,99,0)").run(today);
rs = await parallel10(() => hmacCall("/v1/voice/transcribe",
  { audio_b64: Buffer.alloc(300, 3).toString("base64"), language: "ps" }));
check("voice-usage race: exactly one 200 at 99/100",
  rs.filter((r) => r.status === 200).length === 1,
  JSON.stringify(rs.map((r) => r.status)));
check("voice-usage counter stops at 100", q.prepare(
  "SELECT requests FROM voice_usage WHERE day=?").get(today).requests === 100);

// TTS budget 4/5.
q.prepare("INSERT INTO tts_usage (day,requests,neurons) VALUES (?,4,0)").run(today);
rs = await parallel10(() => hmacCall("/v1/voice/speak",
  { text: "hello", lang: "EN" }));
check("tts race: exactly one 200 at 4/5",
  rs.filter((r) => r.status === 200).length === 1,
  JSON.stringify(rs.map((r) => r.status)));
check("tts counter stops at 5", q.prepare(
  "SELECT requests FROM tts_usage WHERE day=?").get(today).requests === 5);
// TTS refund on AI failure.
q.prepare("UPDATE tts_usage SET requests=0, neurons=0 WHERE day=?").run(today);
aiMode = "fail";
one = await hmacCall("/v1/voice/speak", { text: "hello", lang: "EN" });
aiMode = "ok";
check("tts failure refunds reservation", one.status === 502 && (() => {
  const r = q.prepare("SELECT requests,neurons FROM tts_usage WHERE day=?").get(today);
  return r.requests === 0 && r.neurons === 0; })(), "status=" + one.status);

// Browser budget: 480000/600000 ms used, one 120 s reservation fits.
q.prepare("INSERT INTO browser_usage (day,ms_used) VALUES (?,480000)").run(today);
rs = await parallel10(() => hmacCall("/v1/browse",
  { url: "https://example.com/", caller: "beyondx", priority: "P1" }));
check("browser race: 9 budget-429, one admitted",
  cap429(rs, "browser budget") === 9 &&
  rs.filter((r) => r.status !== 429).length === 1,
  JSON.stringify(rs.map((r) => r.status)));
check("browser reservation settled to real elapsed (no 120 s leak)", (() => {
  const r = q.prepare("SELECT ms_used FROM browser_usage WHERE day=?").get(today);
  return r.ms_used >= 480000 && r.ms_used < 600000; })(),
  "ms=" + q.prepare("SELECT ms_used FROM browser_usage WHERE day=?").get(today).ms_used);

console.log(failures ? failures + " FAILURES" : "ALL PASS");
process.exitCode = failures ? 1 : 0;
