// Phase 16: games + appbuild global daily caps, id entropy,
// generic commit subjects. Real SQLite, mocked GitHub.
// Per-IP races seeded 2/3 and global races seeded 14/15, each hit
// with 10 parallel requests: exactly one admitted, counters stop
// at cap, rejected attempts increment neither counter.
import worker from "../gateway/gateway-phase16-candidate.js";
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
    dispatches.push({ path: u.pathname, body: JSON.parse(opts.body) });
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
const parallel10 = (fn) => Promise.all(Array.from({ length: 10 }, (_, i) => fn(i)));
const counter = (table, ip) => {
  const r = q.prepare(`SELECT requests FROM ${table} WHERE day=? AND ip=?`)
    .get(today, ip);
  return r ? r.requests : null;
};
const seed = (table, ip, n) =>
  q.prepare(`INSERT INTO ${table} (day,ip,requests) VALUES (?,?,?)`)
    .run(today, ip, n);
const gameBody = { description: "a small game" };
const appBody = (i) => ({ name: "Test", description: "d",
  files: [{ path: "index.html", content: "<html></html>" }],
  authorization: { projectId: "p1", projectVersion: 1, target: "android",
    userConfirmed: true, requestId: "phase16-" + i } });

// Validation/auth happen before counting.
let r = await call("POST", "/api/v1/x/games/request", gameBody,
  { "cf-connecting-ip": "203.0.113.1" });
check("games unauth 401", r.status === 401);
r = await call("POST", "/api/v1/x/games/request", { description: "" },
  { ...auth, "cf-connecting-ip": "203.0.113.1" });
check("games invalid 400 before cap",
  r.status === 400 && counter("beyondx_games_usage", "203.0.113.1") === null);

// Games per-IP race 2/3 (global seeded 5): one admitted, global +1.
seed("beyondx_games_usage", "203.0.113.10", 2);
seed("beyondx_games_usage", "*", 5);
let rs = await parallel10(() => call("POST", "/api/v1/x/games/request",
  gameBody, { ...auth, "cf-connecting-ip": "203.0.113.10" }));
check("games per-IP race: exactly 1 admitted",
  rs.filter((x) => x.status === 200).length === 1,
  JSON.stringify(rs.map((x) => x.status)));
check("games per-IP race: 9 ip-scope 429",
  rs.filter((x) => x.status === 429 &&
    String(x.json?.error).includes("(max 3)")).length === 9);
check("games counters: ip stops 3, global only +1",
  counter("beyondx_games_usage", "203.0.113.10") === 3 &&
  counter("beyondx_games_usage", "*") === 6);
const gameOk = rs.find((x) => x.status === 200);
const gameId = gameOk.json?.response?.game_id || "";
check("game id ^g[0-9a-z]+$ with 128-bit suffix",
  /^g[0-9a-z]+$/.test(gameId) && gameId.length >= 41, gameId);
check("game files pushed with generic subject",
  puts.length === 4 && puts.every((p) =>
    p.path.includes("/beyond-x/games/" + gameId + "/") &&
    p.body.message === "BEYOND X game"));
check("games dispatch carries game_id",
  dispatches.length === 1 &&
  dispatches[0].body.inputs.game_id === gameId);

// Games global race 14/15, distinct IPs: one admitted.
q.prepare("UPDATE beyondx_games_usage SET requests=14 WHERE day=? AND ip='*'")
  .run(today);
rs = await parallel10((i) => call("POST", "/api/v1/x/games/request",
  gameBody, { ...auth, "cf-connecting-ip": "203.0.113." + (20 + i) }));
check("games global race: exactly 1 admitted",
  rs.filter((x) => x.status === 200).length === 1,
  JSON.stringify(rs.map((x) => x.status)));
check("games global race: 9 global-scope 429",
  rs.filter((x) => x.status === 429 &&
    String(x.json?.error).includes("all users (max 15)")).length === 9);
check("games global counter stops at 15, rejected IPs at 0",
  counter("beyondx_games_usage", "*") === 15 &&
  rs.filter((x) => x.status === 429)
    .every((x) => x.json?.used === 0 && x.json?.used_global === 15));

// Appbuild per-IP race 2/3 (global seeded 5).
const putsBeforeApp = puts.length, dispBeforeApp = dispatches.length;
seed("beyondx_appbuild_usage", "203.0.113.40", 2);
seed("beyondx_appbuild_usage", "*", 5);
rs = await parallel10((i) => call("POST", "/api/v1/x/app-builds",
  appBody("ip-" + i), { ...auth, "cf-connecting-ip": "203.0.113.40" }));
check("appbuild per-IP race: exactly 1 admitted (201)",
  rs.filter((x) => x.status === 201).length === 1,
  JSON.stringify(rs.map((x) => x.status)));
check("appbuild per-IP race: 9 ip-scope 429",
  rs.filter((x) => x.status === 429 &&
    x.json?.code === "APPBUILD_DAILY_LIMIT" &&
    String(x.json?.error).includes("(3/day)")).length === 9);
check("appbuild counters: ip stops 3, global only +1",
  counter("beyondx_appbuild_usage", "203.0.113.40") === 3 &&
  counter("beyondx_appbuild_usage", "*") === 6);
const appOk = rs.find((x) => x.status === 201);
const buildId = appOk.json?.response?.build_id || "";
check("build id ab + 128-bit hex suffix",
  /^ab[0-9a-f]{32}$/.test(buildId), buildId);
check("appbuild usage reports used_global",
  appOk.json?.usage?.used_ip === 3 && appOk.json?.usage?.used_global === 6);
check("appbuild files pushed with generic subject",
  puts.length === putsBeforeApp + 1 &&
  puts[putsBeforeApp].path.endsWith(
    "/beyond-x/appbuilds/" + buildId + "/index.html") &&
  puts[putsBeforeApp].body.message === "BEYOND X app build");
check("appbuild dispatch carries build_id",
  dispatches.length === dispBeforeApp + 1 &&
  dispatches[dispBeforeApp].body.inputs.build_id === buildId);
r = await call("GET", "/api/v1/x/app-builds/status?id=" + buildId,
  undefined, auth);
check("new build id accepted by status route", r.status === 200,
  "status=" + r.status);

// Appbuild global race 14/15, distinct IPs.
q.prepare("UPDATE beyondx_appbuild_usage SET requests=14 WHERE day=? AND ip='*'")
  .run(today);
rs = await parallel10((i) => call("POST", "/api/v1/x/app-builds",
  appBody("global-" + i),
  { ...auth, "cf-connecting-ip": "203.0.113." + (50 + i) }));
check("appbuild global race: exactly 1 admitted",
  rs.filter((x) => x.status === 201).length === 1,
  JSON.stringify(rs.map((x) => x.status)));
check("appbuild global race: 9 global-scope 429",
  rs.filter((x) => x.status === 429 &&
    String(x.json?.error).includes("all users (15/day)")).length === 9);
check("appbuild global counter stops at 15, rejected IPs at 0",
  counter("beyondx_appbuild_usage", "*") === 15 &&
  rs.filter((x) => x.status === 429)
    .every((x) => x.json?.used === 0 && x.json?.used_global === 15));

// Fail-closed: cap-store error -> 503, nothing pushed/dispatched.
const brokenDb = { ...db, _sqlite: q,
  prepare(sql) {
    if (sql.startsWith("INSERT OR IGNORE INTO beyondx_games_usage") ||
        sql.startsWith("INSERT OR IGNORE INTO beyondx_appbuild_usage"))
      throw new Error("mock cap store failure");
    return db.prepare(sql);
  },
  batch: (stmts) => db.batch(stmts) };
const brokenEnv = { ...env, DB: brokenDb };
const putsBefore = puts.length, dispBefore = dispatches.length;
r = await call("POST", "/api/v1/x/games/request", gameBody,
  { ...auth, "cf-connecting-ip": "203.0.113.70" }, brokenEnv);
check("games cap-store failure 503 fail-closed", r.status === 503,
  "status=" + r.status);
r = await call("POST", "/api/v1/x/app-builds", appBody("broken"),
  { ...auth, "cf-connecting-ip": "203.0.113.71" }, brokenEnv);
check("appbuild cap-store failure 503 fail-closed", r.status === 503,
  "status=" + r.status);
check("fail-closed pushed/dispatched nothing",
  puts.length === putsBefore && dispatches.length === dispBefore);

console.log(failures ? `FAILURES: ${failures}` : "ALL PASS");
process.exit(failures ? 1 : 0);
