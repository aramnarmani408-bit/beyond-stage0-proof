// Phase 8: atomic FLUX cap + bounded counter retention.
// Imports phase8 candidate + backend; real SQLite, mocked providers.
import worker from "../gateway/gateway-phase8-candidate.js";
import backend from "../backend/worker.js";
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { signGatewayRequest } from "./hmac-v2-signer.mjs";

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
      async run() { const r = sqlite.prepare(sql).run(...args);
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
const gatewaySecret = randomBytes(32).toString("hex");
let aiCalls = 0;
const jpeg = new Uint8Array(1500); jpeg[0] = 0xff; jpeg[1] = 0xd8; jpeg[2] = 0xff;
const env = { DB: db, SESSION_SIGNING_KEY: randomBytes(32).toString("hex"),
  BEYOND_GATEWAY_SECRET: gatewaySecret,
  AI: { async run() { aiCalls++; return jpeg.buffer; } } };
const base = "http://localhost";
const today = new Date().toISOString().slice(0, 10);
const hour = new Date().toISOString().slice(0, 13);
const oldDay = new Date(Date.now() - 100 * 86400000).toISOString().slice(0, 10);
const recentDay = new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10);
const oldHour = new Date(Date.now() - 72 * 3600000).toISOString().slice(0, 13);
async function call(method, path, body, headers = {}) {
  const res = await worker.fetch(new Request(base + path, { method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body) }), env);
  let json = null; try { json = await res.clone().json(); } catch {}
  return { status: res.status, json };
}
const guest = await call("POST", "/api/v1/x/session/guest", {});
check("guest minted", guest.status === 200 && !!guest.json?.access_token);
const auth = { Authorization: "Bearer " + guest.json.access_token };

// Retention seeds (before first gated call triggers cleanup).
const q = db._sqlite;
q.prepare("INSERT INTO beyondx_usage (day,ip,requests) VALUES (?,?,1)").run("H" + oldHour, "198.51.100.1");
q.prepare("INSERT INTO beyondx_usage (day,ip,requests) VALUES (?,?,1)").run(oldDay, "198.51.100.1");
q.prepare("INSERT INTO beyondx_usage (day,ip,requests) VALUES (?,?,1)").run(recentDay, "198.51.100.1");
q.prepare("INSERT INTO beyondx_code_usage (day,ip,requests) VALUES (?,?,1)").run(oldDay, "198.51.100.1");
q.prepare("INSERT INTO text_usage (day,requests,neurons) VALUES (?,1,1)").run(oldDay);
for (let i = 0; i < 600; i++)
  q.prepare("INSERT INTO beyondx_session_limits (ip,hour,count) VALUES (?,?,1)")
    .run("198.51.101." + i, oldHour);
q.prepare("INSERT INTO beyond_hmac_requests (request_id,method,route,seen_at,expires_at) VALUES ('old-rid-1234','POST','/v1/reports',?,?)")
  .run(Date.now() - 3600000, Date.now() - 1800000);
const gated = await call("POST", "/api/v1/x/search", { query: "test" },
  { ...auth, "cf-connecting-ip": "203.0.113.20" });
check("gated call admitted", gated.status === 200, "status=" + gated.status);
const count = (sql, ...a) => q.prepare(sql).get(...a).n;
check("old hourly usage deleted", count("SELECT COUNT(*) n FROM beyondx_usage WHERE day=?", "H" + oldHour) === 0);
check("old daily usage deleted, recent kept",
  count("SELECT COUNT(*) n FROM beyondx_usage WHERE day=?", oldDay) === 0 &&
  count("SELECT COUNT(*) n FROM beyondx_usage WHERE day=?", recentDay) === 1);
check("old code/text usage deleted",
  count("SELECT COUNT(*) n FROM beyondx_code_usage WHERE day=?", oldDay) === 0 &&
  count("SELECT COUNT(*) n FROM text_usage WHERE day=?", oldDay) === 0);
check("session-limit cleanup bounded at 500",
  count("SELECT COUNT(*) n FROM beyondx_session_limits WHERE hour=?", oldHour) === 100);
check("expired HMAC row deleted",
  count("SELECT COUNT(*) n FROM beyond_hmac_requests WHERE request_id='old-rid-1234'") === 0);

// FLUX race: seed 9/10, 20 parallel image requests same IP.
q.exec("DELETE FROM beyondx_usage");
q.prepare("INSERT INTO beyondx_usage (day,ip,requests) VALUES (?,?,9)")
  .run(today, "flux:203.0.113.21");
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts = {}) => {
  const u = String(url);
  if (u.includes("pollinations.ai"))
    return new Response(jpeg, { status: 200, headers: { "content-type": "image/jpeg" } });
  return realFetch(url, opts);
};
const results = await Promise.all(Array.from({ length: 20 }, () =>
  call("POST", "/api/v1/x/images/generate",
    { prompt: "a mountain", provider: "flux" },
    { ...auth, "cf-connecting-ip": "203.0.113.21" })));
globalThis.fetch = realFetch;
const fluxCount = q.prepare("SELECT requests FROM beyondx_usage WHERE day=? AND ip=?")
  .get(today, "flux:203.0.113.21")?.requests;
check("FLUX race: exactly one admitted at 9/10", aiCalls === 1, "aiCalls=" + aiCalls);
check("FLUX counter stops at cap 10", fluxCount === 10, "count=" + fluxCount);
check("FLUX race responses do not overshoot provider",
  results.filter((r) => r.json?.response?.provider === "flux").length === 1,
  JSON.stringify(results.map((r) => [r.status, r.json?.status, r.json?.response?.provider, r.json?.response?.reason])));

// Backend rate-limit retention, bounded.
const bdb = makeDb();
const benv = { DB: bdb, SESSION_SIGNING_KEY: randomBytes(32).toString("hex"),
  AUDIT_SIGNING_KEY: randomBytes(32).toString("hex") };
await backend.fetch(new Request("http://test/health"), benv, {});
for (let i = 0; i < 600; i++)
  bdb._sqlite.prepare("INSERT INTO rate_limits (ip,endpoint,hour,count) VALUES (?,?,?,1)")
    .run("198.51.102." + i, "login", oldDay + "T00");
bdb._sqlite.prepare("INSERT INTO rate_limits (ip,endpoint,hour,count) VALUES (?,?,?,1)")
  .run("198.51.102.999", "login", recentDay + "T00");
const login = await backend.fetch(new Request("http://test/auth/login", {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email: "nobody@example.com", password: "wrong-password" }) }), benv, {});
const oldLeft = bdb._sqlite.prepare("SELECT COUNT(*) n FROM rate_limits WHERE hour=?")
  .get(oldDay + "T00").n;
const recentLeft = bdb._sqlite.prepare("SELECT COUNT(*) n FROM rate_limits WHERE hour=?")
  .get(recentDay + "T00").n;
check("backend login reached rate limiter", [401, 429].includes(login.status),
  "status=" + login.status);
check("backend rate-limit cleanup bounded at 500, recent kept",
  oldLeft === 100 && recentLeft === 1, `old=${oldLeft} recent=${recentLeft}`);

// HMAC signer transition: v2 reference signer + v1 compatibility.
for (const version of ["2", "1"]) {
  const bodyText = JSON.stringify({ kind: "status", title: "phase8-" + version, body: "b" });
  const headers = signGatewayRequest({ secret: gatewaySecret, method: "POST",
    route: "/v1/reports", bodyText, version });
  const res = await worker.fetch(new Request(base + "/v1/reports", { method: "POST",
    headers: { "Content-Type": "application/json", ...headers }, body: bodyText }), env);
  check("HMAC signer v" + version + " accepted", res.status === 200, "status=" + res.status);
}
console.log(failures ? failures + " FAILURES" : "ALL PASS");
process.exitCode = failures ? 1 : 0;
