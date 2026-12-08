// Phase 15: code-run global daily cap + public-exposure minimization.
// Real SQLite, mocked GitHub (App token, Contents PUT, dispatch).
// Per-IP race seeded 19/20 and global race seeded 99/100, each hit
// with 10 parallel requests: exactly one admitted, counters stop at
// cap, rejected attempts increment neither counter.
import worker from "../gateway/gateway-phase15-candidate.js";
import { randomBytes, generateKeyPairSync } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

let failures = 0;
const check = (name, cond, detail) => {
  console.log((cond ? "PASS" : "FAIL") + " " + name + (detail ? " — " + detail : ""));
  if (!cond) failures++;
};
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
const q = db._sqlite;
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const pem = privateKey.export({ type: "pkcs8", format: "pem" });
const env = { DB: db, SESSION_SIGNING_KEY: randomBytes(32).toString("hex"),
  BEYOND_GATEWAY_SECRET: randomBytes(32).toString("hex"),
  GITHUB_APP_PRIVATE_KEY: pem,
  AI: { async run() { throw new Error("mock ai unused"); } } };
const puts = [], dispatches = [];
globalThis.fetch = async (url, opts = {}) => {
  const u = new URL(String(url));
  if (u.pathname.includes("/access_tokens"))
    return new Response(JSON.stringify({ token: "mock-token",
      expires_at: new Date(Date.now() + 3600e3).toISOString() }),
      { status: 201, headers: { "content-type": "application/json" } });
  if (u.pathname.includes("/contents/")) {
    if ((opts.method || "GET") === "PUT") {
      puts.push({ path: decodeURIComponent(u.pathname),
        body: JSON.parse(opts.body) });
      return new Response(JSON.stringify({ content: {} }),
        { status: 201, headers: { "content-type": "application/json" } });
    }
    return new Response(JSON.stringify({ message: "Not Found" }),
      { status: 404, headers: { "content-type": "application/json" } });
  }
  if (u.pathname.includes("/dispatches")) {
    dispatches.push(JSON.parse(opts.body));
    return new Response(null, { status: 204 });
  }
  return new Response(JSON.stringify({ error: "mock upstream failure" }),
    { status: 500, headers: { "content-type": "application/json" } });
};
const base = "http://localhost";
const today = new Date().toISOString().slice(0, 10);
async function call(method, path, body, headers = {}, useEnv = env) {
  const res = await worker.fetch(new Request(base + path, { method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body) }), useEnv);
  let json = null; try { json = await res.clone().json(); } catch {}
  return { status: res.status, json };
}
const guest = await call("POST", "/api/v1/x/session/guest", {});
check("guest minted", guest.status === 200 && !!guest.json?.access_token);
const auth = { Authorization: "Bearer " + guest.json.access_token };
const runBody = { language: "python",
  files: [{ path: "main.py", content: "print('salam')\n" }] };
const parallel10 = (fn) => Promise.all(Array.from({ length: 10 }, (_, i) => fn(i)));
const counter = (ip) => {
  const r = q.prepare("SELECT requests FROM beyondx_code_usage WHERE day=? AND ip=?")
    .get(today, ip);
  return r ? r.requests : null;
};

// Validation/auth happen before counting.
let r = await call("POST", "/api/v1/x/code/run", runBody,
  { "cf-connecting-ip": "203.0.113.1" });
check("unauth 401", r.status === 401);
r = await call("POST", "/api/v1/x/code/run",
  { language: "python", files: [{ path: "../main.py", content: "x" }] },
  { ...auth, "cf-connecting-ip": "203.0.113.1" });
check("unsafe path 400 before cap", r.status === 400 && counter("203.0.113.1") === null);

// Per-IP race 19/20 (global seeded 50): one admitted, global +1 only.
q.prepare("INSERT INTO beyondx_code_usage (day,ip,requests) VALUES (?,?,19)")
  .run(today, "203.0.113.10");
q.prepare("INSERT INTO beyondx_code_usage (day,ip,requests) VALUES (?,'*',50)")
  .run(today);
let rs = await parallel10(() => call("POST", "/api/v1/x/code/run", runBody,
  { ...auth, "cf-connecting-ip": "203.0.113.10" }));
check("per-IP race: exactly 1 admitted",
  rs.filter((x) => x.status === 200).length === 1);
check("per-IP race: 9 ip-scope 429",
  rs.filter((x) => x.status === 429 &&
    String(x.json?.error).includes("(20/day)")).length === 9);
check("per-IP counter stops at 20, global only +1",
  counter("203.0.113.10") === 20 && counter("*") === 51,
  `ip=${counter("203.0.113.10")} global=${counter("*")}`);
const ok1 = rs.find((x) => x.status === 200);
check("usage reports used_ip and used_global",
  ok1.json?.usage?.used_ip === 20 && ok1.json?.usage?.used_global === 51);

// Job id entropy + minimization on the admitted run.
const jobId = ok1.json?.response?.job_id || "";
check("job id format ^c[0-9a-z]+$ with 128-bit suffix",
  /^c[0-9a-z]+$/.test(jobId) && jobId.length >= 41, jobId);
check("file pushed under code-runs/<jobId>/",
  puts.length === 1 &&
  puts[0].path.endsWith("/beyond-x/code-runs/" + jobId + "/main.py"));
check("commit message generic, no guest path",
  puts[0].body.message === "BEYOND X code run");
check("dispatch job_id matches",
  dispatches.length === 1 && dispatches[0].inputs.job_id === jobId);

// Global race 99/100, distinct IPs: one admitted, rejected IPs stay 0.
q.prepare("UPDATE beyondx_code_usage SET requests=99 WHERE day=? AND ip='*'")
  .run(today);
rs = await parallel10((i) => call("POST", "/api/v1/x/code/run", runBody,
  { ...auth, "cf-connecting-ip": "203.0.113." + (20 + i) }));
check("global race: exactly 1 admitted",
  rs.filter((x) => x.status === 200).length === 1);
check("global race: 9 global-scope 429",
  rs.filter((x) => x.status === 429 &&
    String(x.json?.error).includes("all users (100/day)")).length === 9);
check("global counter stops at 100", counter("*") === 100);
const rejectedIps = Array.from({ length: 10 }, (_, i) => "203.0.113." + (20 + i))
  .filter((ip) => counter(ip) === 0);
check("rejected attempts increment neither counter (9 IPs at 0)",
  rejectedIps.length === 9);

// Fail-closed: cap store error -> 503, no push/dispatch.
const putsBefore = puts.length, dispBefore = dispatches.length;
const brokenDb = { _sqlite: q,
  prepare(sql) {
    if (sql.includes("INSERT OR IGNORE INTO beyondx_code_usage"))
      throw new Error("mock d1 failure");
    return db.prepare(sql);
  },
  batch: db.batch };
r = await call("POST", "/api/v1/x/code/run", runBody,
  { ...auth, "cf-connecting-ip": "203.0.113.99" }, { ...env, DB: brokenDb });
check("cap store failure 503 fail-closed, nothing pushed/dispatched",
  r.status === 503 && puts.length === putsBefore &&
  dispatches.length === dispBefore);

console.log(failures ? `\n${failures} FAILURES` : "\nALL PASS");
process.exit(failures ? 1 : 0);
