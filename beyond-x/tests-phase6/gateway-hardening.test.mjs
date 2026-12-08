// Phase 6 tests: G-1 replay/HMAC v2 + publish .github block,
// G-2 ensureSchema memoize/batch call counts, G-3 fair-use caps.
// Imports the phase6 CANDIDATE bundle. Real SQLite via node:sqlite;
// throwaway keys generated in-process; fetch stubbed for GitHub.
import worker from "../gateway/gateway-phase6-candidate.js";
import backend from "../backend/worker.js";
import { randomBytes, createHmac, createHash, generateKeyPairSync } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

let failures = 0;
function check(name, cond, detail) {
  console.log((cond ? "PASS" : "FAIL") + " " + name + (detail ? " — " + detail : ""));
  if (!cond) failures++;
}
function makeDb() {
  const sqlite = new DatabaseSync(":memory:");
  const db = { _sqlite: sqlite, calls: 0, batchCalls: 0,
    prepare(sql) { let args = []; const stmt = {
      _sql: sql, _args: () => args,
      bind(...a) { args = a; return stmt; },
      async run() { db.calls++; const r = sqlite.prepare(sql).run(...args);
        return { success: true, meta: { changes: Number(r.changes) } }; },
      async first() { db.calls++; const row = sqlite.prepare(sql).get(...args);
        return row === undefined ? null : row; },
      async all() { db.calls++; return { results: sqlite.prepare(sql).all(...args) }; },
    }; return stmt; },
    async batch(stmts) { db.calls++; db.batchCalls++;
      sqlite.exec("BEGIN"); try {
        const out = stmts.map((st) => { const r = sqlite.prepare(st._sql).run(...st._args());
          return { success: true, meta: { changes: Number(r.changes) } }; });
        sqlite.exec("COMMIT"); return out;
      } catch (e) { sqlite.exec("ROLLBACK"); throw e; } },
  };
  return db;
}
const db = makeDb();
const gatewaySecret = randomBytes(32).toString("hex");
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const env = { DB: db, SESSION_SIGNING_KEY: randomBytes(32).toString("hex"),
  BEYOND_GATEWAY_SECRET: gatewaySecret,
  GITHUB_APP_PRIVATE_KEY: privateKey.export({ type: "pkcs8", format: "pem" }) };
const base = "http://localhost";
const today = new Date().toISOString().slice(0, 10);
const hour = new Date().toISOString().slice(0, 13);
async function call(method, path, body, headers = {}) {
  const req = new Request(base + path, { method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body) });
  const res = await worker.fetch(req, env);
  let json = null; try { json = await res.clone().json(); } catch {}
  return { status: res.status, json };
}
function sign(method, path, bodyText, opts = {}) {
  const ts = opts.ts || String(Math.floor(Date.now() / 1000));
  const rid = opts.rid || randomBytes(16).toString("hex");
  const bodyHash = createHash("sha256").update(bodyText).digest("hex");
  const version = opts.version || "1";
  const signed = version === "2"
    ? `v2.${method}.${path}.${ts}.${rid}.${bodyHash}`
    : `${ts}.${rid}.${bodyHash}`;
  const sig = createHmac("sha256", gatewaySecret).update(signed).digest("hex");
  const headers = { "x-beyond-timestamp": ts, "x-beyond-request-id": rid,
    "x-beyond-signature": sig };
  if (version !== "1") headers["x-beyond-signature-version"] = version;
  return { headers, rid, ts };
}
async function callHmac(method, path, body, opts = {}) {
  const bodyText = body === undefined ? "" : JSON.stringify(body);
  const { headers, rid } = sign(method, path, bodyText, opts);
  const req = new Request(base + path, { method,
    headers: { "Content-Type": "application/json", ...headers },
    body: method === "GET" ? undefined : bodyText });
  const res = await worker.fetch(req, env);
  let json = null; try { json = await res.clone().json(); } catch {}
  return { status: res.status, json, rid, headers, bodyText };
}

// ---- G-2: cold vs warm D1 calls, unauthorized chat ----
db.calls = 0;
const cold = await call("POST", "/api/v1/x/chat", { message: { text: "سلام" } });
const coldCalls = db.calls;
check("cold unauthorized chat 401", cold.status === 401, "status=" + cold.status);
check("cold D1 calls materially below 50 (batch schema)", coldCalls < 10,
  "calls=" + coldCalls + " batch=" + db.batchCalls);
db.calls = 0;
const warm = await call("POST", "/api/v1/x/chat", { message: { text: "سلام" } });
check("warm unauthorized chat 401, no schema work", warm.status === 401 && db.calls <= 2,
  "status=" + warm.status + " calls=" + db.calls);
const tables = db._sqlite.prepare(
  "SELECT COUNT(*) n FROM sqlite_master WHERE type='table'").get().n;
check("fresh schema created (tables exist)", tables >= 30, "tables=" + tables);

// ---- guest + gated route + G-3 caps ----
const guest = await call("POST", "/api/v1/x/session/guest", {});
check("guest minted", guest.status === 200 && !!guest.json?.access_token);
const auth = { Authorization: "Bearer " + guest.json.access_token };
function seed(day, ip, n) {
  db._sqlite.prepare("INSERT INTO beyondx_usage (day,ip,requests) VALUES (?,?,?) " +
    "ON CONFLICT(day,ip) DO UPDATE SET requests=excluded.requests").run(day, ip, n);
}
function usage(day, ip) {
  const r = db._sqlite.prepare("SELECT requests FROM beyondx_usage WHERE day=? AND ip=?").get(day, ip);
  return r ? r.requests : 0;
}
db._sqlite.exec("DELETE FROM beyondx_usage");
const one = await call("POST", "/api/v1/x/search", { query: "test" },
  { ...auth, "cf-connecting-ip": "203.0.113.10" });
check("gated search admitted, counters once",
  one.status === 200 && usage(today, "203.0.113.10") === 1 &&
  usage(today, "*") === 1 && usage("H" + hour, "203.0.113.10") === 1,
  "status=" + one.status);
// hourly burst cap
seed("H" + hour, "203.0.113.11", 15);
const burst = await call("POST", "/api/v1/x/search", { query: "x" },
  { ...auth, "cf-connecting-ip": "203.0.113.11" });
check("hourly burst cap 15 -> 429, daily uncounted",
  burst.status === 429 && usage(today, "203.0.113.11") === 0, "status=" + burst.status);
// fair-use reserve: global at soft cap 240
db._sqlite.exec("DELETE FROM beyondx_usage");
seed(today, "*", 240); seed(today, "203.0.113.12", 10);
const heavy = await call("POST", "/api/v1/x/search", { query: "x" },
  { ...auth, "cf-connecting-ip": "203.0.113.12" });
check("reserve: heavy IP (10 used) blocked at global 240",
  heavy.status === 429 && usage(today, "*") === 240, "status=" + heavy.status);
const light = await call("POST", "/api/v1/x/search", { query: "x" },
  { ...auth, "cf-connecting-ip": "203.0.113.13" });
check("reserve: light IP admitted from reserve",
  light.status === 200 && usage(today, "*") === 241, "status=" + light.status);
// hard global cap still 300 for light IP
db._sqlite.exec("DELETE FROM beyondx_usage");
seed(today, "*", 299);
const last = await call("POST", "/api/v1/x/search", { query: "x" },
  { ...auth, "cf-connecting-ip": "203.0.113.14" });
check("light IP takes final global unit to 300",
  last.status === 200 && usage(today, "*") === 300, "status=" + last.status);
const over = await call("POST", "/api/v1/x/search", { query: "x" },
  { ...auth, "cf-connecting-ip": "203.0.113.15" });
check("global 300 hard cap -> 429", over.status === 429, "status=" + over.status);
// session caps atomic
db._sqlite.prepare("INSERT INTO beyondx_session_limits (ip,hour,count) VALUES (?,?,10) " +
  "ON CONFLICT(ip,hour) DO UPDATE SET count=10").run("203.0.113.16", hour);
const sessCap = await call("POST", "/api/v1/x/session/guest", {},
  { "cf-connecting-ip": "203.0.113.16" });
check("session per-IP hourly cap -> 429", sessCap.status === 429, "status=" + sessCap.status);
db._sqlite.prepare("INSERT INTO beyondx_session_limits (ip,hour,count) VALUES ('*',?,120) " +
  "ON CONFLICT(ip,hour) DO UPDATE SET count=120").run(hour);
const sessGlobal = await call("POST", "/api/v1/x/session/guest", {},
  { "cf-connecting-ip": "203.0.113.17" });
check("session global hourly cap -> 429", sessGlobal.status === 429, "status=" + sessGlobal.status);
db._sqlite.exec("DELETE FROM beyondx_session_limits WHERE ip='*'");

// ---- G-1: HMAC replay / v2 / publish block / normal publish+build ----
// GitHub fetch stub
const realFetch = globalThis.fetch;
let ghPuts = [];
globalThis.fetch = async (url, opts = {}) => {
  const u = String(url);
  if (u.includes("/access_tokens"))
    return Response.json({ token: "test-token",
      expires_at: new Date(Date.now() + 3600000).toISOString() });
  if (u.includes("/contents/") && (opts.method || "GET") === "GET")
    return new Response("not found", { status: 404 });
  if (u.includes("/contents/") && opts.method === "PUT") {
    ghPuts.push(u);
    return Response.json({ content: { sha: "abc123" }, commit: { sha: "def456" } },
      { status: 201 });
  }
  return realFetch(url, opts);
};
const pubBody = { owner: "aramnarmani408-bit", repo: "beyond-stage0-proof",
  branch: "main", message: "phase6 test",
  files: [{ path: "beyond-x/app/phase6-probe.txt", content: "hello" }] };
const pub1 = await callHmac("POST", "/v1/publish-source", pubBody);
check("normal publish v1 auth passes (mock GitHub)",
  pub1.status === 200 && pub1.json?.ok === true && ghPuts.length === 1,
  "status=" + pub1.status + " " + JSON.stringify(pub1.json).slice(0, 160));
// exact replay of same signed request
const replayReq = new Request(base + "/v1/publish-source", { method: "POST",
  headers: { "Content-Type": "application/json", ...pub1.headers },
  body: pub1.bodyText });
const replayRes = await worker.fetch(replayReq, env);
const replayJson = await replayRes.json().catch(() => null);
check("same signed request replay rejected",
  replayRes.status === 401 && /replay/.test(replayJson?.detail || ""),
  "status=" + replayRes.status + " " + JSON.stringify(replayJson));
// same rid, different route (valid v1 signature for that body)
const cross = await callHmac("POST", "/v1/reports",
  { kind: "status", title: "t", body: "b" }, { rid: pub1.rid });
check("same rid different route rejected",
  cross.status === 401 && /replay/.test(cross.json?.detail || ""),
  "status=" + cross.status + " " + JSON.stringify(cross.json));
// expired timestamp
const expired = await callHmac("POST", "/v1/reports",
  { kind: "status", title: "t", body: "b" },
  { ts: String(Math.floor(Date.now() / 1000) - 3600) });
check("expired timestamp rejected",
  expired.status === 401 && /timestamp/.test(expired.json?.detail || ""),
  "status=" + expired.status);
// .github publish blocked
const ghBlock = await callHmac("POST", "/v1/publish-source",
  { ...pubBody, files: [{ path: ".github/workflows/code-run.yml", content: "x" }] });
check("publish .github path rejected 403, no GitHub PUT",
  ghBlock.status === 403 && ghPuts.length === 1, "status=" + ghBlock.status);
const ghBlock2 = await callHmac("POST", "/v1/publish-source",
  { ...pubBody, files: [{ path: "beyond-x/.GitHub/workflows/x.yml", content: "x" }] });
check("publish nested .github segment rejected", ghBlock2.status === 403,
  "status=" + ghBlock2.status);
// v2 signature binds method+route
const v2 = await callHmac("POST", "/v1/reports",
  { kind: "status", title: "v2", body: "b" }, { version: "2" });
check("v2 signed request passes", v2.status === 200, "status=" + v2.status);
// v2 signature made for one route, sent to another -> bad signature
const v2body = JSON.stringify({ kind: "status", title: "v2", body: "b" });
const v2sig = sign("POST", "/v1/reports", v2body, { version: "2" });
const v2tamper = await worker.fetch(new Request(base + "/v1/publish-source",
  { method: "POST", headers: { "Content-Type": "application/json", ...v2sig.headers },
    body: v2body }), env);
check("v2 route tamper rejected", v2tamper.status === 401, "status=" + v2tamper.status);
// build route auth passes (allowlist refusal proves auth ok, not 401)
const build = await callHmac("POST", "/v1/builds",
  { owner: "aramnarmani408-bit", repo: "beyond-stage0-proof",
    workflow: "not-allowlisted.yml", ref: "main" });
check("build auth passes (not 401)", build.status !== 401,
  "status=" + build.status + " " + JSON.stringify(build.json).slice(0, 160));
globalThis.fetch = realFetch;

// ---- backend G-2 ----
const bdb = makeDb();
const benv = { DB: bdb, SESSION_SIGNING_KEY: randomBytes(32).toString("hex") };
bdb.calls = 0;
const bcold = await backend.fetch(new Request(base + "/health"), benv);
const bColdCalls = bdb.calls;
check("backend cold health 200, calls < 10",
  bcold.status === 200 && bColdCalls < 10,
  "status=" + bcold.status + " calls=" + bColdCalls + " batch=" + bdb.batchCalls);
bdb.calls = 0;
const bwarm = await backend.fetch(new Request(base + "/health"), benv);
check("backend warm health 200, no schema work",
  bwarm.status === 200 && bdb.calls <= 2,
  "status=" + bwarm.status + " calls=" + bdb.calls);
const btables = bdb._sqlite.prepare(
  "SELECT COUNT(*) n FROM sqlite_master WHERE type='table'").get().n;
check("backend fresh schema created", btables >= 12, "tables=" + btables);

console.log(failures === 0 ? "ALL PASS" : failures + " FAILURES");
process.exit(failures === 0 ? 0 : 1);
