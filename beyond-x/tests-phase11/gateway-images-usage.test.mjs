// Phase 11: POST /v1/images observability counter (not a cap).
// Real SQLite, mocked Workers AI. Parallel successful generations
// must all be admitted and counted exactly once; failures refund.
import worker from "../gateway/gateway-phase11-candidate.js";
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { signGatewayRequest } from "../tests-phase8/hmac-v2-signer.mjs";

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
const secret = randomBytes(32).toString("hex");
let aiMode = "ok";
let aiCalls = 0;
const env = { DB: db, SESSION_SIGNING_KEY: randomBytes(32).toString("hex"),
  BEYOND_GATEWAY_SECRET: secret,
  AI: { async run() { aiCalls++;
    if (aiMode === "fail") throw new Error("mock ai failure");
    if (aiMode === "shape") return { unexpected: true };
    return new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer; } } };
const today = new Date().toISOString().slice(0, 10);
async function image(body, signed = true) {
  const bodyText = JSON.stringify(body);
  const headers = signed ? signGatewayRequest({ secret, method: "POST",
    route: "/v1/images", bodyText, version: "2" }) : {};
  const res = await worker.fetch(new Request("http://localhost/v1/images",
    { method: "POST", headers: { "Content-Type": "application/json", ...headers },
      body: bodyText }), env);
  let json = null; try { json = await res.clone().json(); } catch {}
  return { status: res.status, json, headers: res.headers };
}
const usage = () => q.prepare("SELECT * FROM image_usage WHERE day=?").get(today);

// Unauthenticated and non-allowlisted calls never reach the counter.
let r = await image({ prompt: "a cat" }, false);
check("unauthenticated rejected", r.status === 401, "status=" + r.status);
r = await image({ prompt: "a cat", model: "@cf/not-allowlisted" });
check("non-allowlisted model rejected", r.status === 403, "status=" + r.status);
check("no counter row from rejected calls",
  q.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='image_usage'").get().n === 1
  && !usage());

// Race: 10 parallel schnell generations — all admitted (no cap),
// counter exactly 10, used-today headers are exactly 1..10.
const rs = await Promise.all(Array.from({ length: 10 }, () =>
  image({ prompt: "a mountain", num_steps: 4 })));
check("10 parallel generations all admitted",
  rs.every((x) => x.status === 200), JSON.stringify(rs.map((x) => x.status)));
check("used-today headers are 1..10 exactly once",
  JSON.stringify(rs.map((x) => Number(x.headers.get("x-beyond-image-used-today"))).sort((a, b) => a - b))
    === JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]));
check("daily-cap header states none",
  rs.every((x) => x.headers.get("x-beyond-image-daily-cap") === "none"));
let u = usage();
check("counter: 10 requests, 10 schnell, 40 steps",
  u.requests === 10 && u.schnell_requests === 10 && u.klein_requests === 0
  && u.schnell_steps === 40, JSON.stringify(u));

// SDXL alias counts as klein.
r = await image({ prompt: "a lake", model: "@cf/stabilityai/stable-diffusion-xl-base-1.0" });
u = usage();
check("klein alias counted as klein",
  r.status === 200 && u.requests === 11 && u.klein_requests === 1
  && r.headers.get("x-beyond-image-model") === "@cf/black-forest-labs/flux-2-klein-4b",
  JSON.stringify(u));

// Provider failure and unexpected shape refund the count.
aiMode = "fail";
r = await image({ prompt: "a forest" });
aiMode = "shape";
const r2 = await image({ prompt: "a forest" });
aiMode = "ok";
u = usage();
check("failure + unexpected shape refunded",
  r.status === 502 && r2.status === 502 && u.requests === 11,
  "statuses=" + r.status + "," + r2.status + " " + JSON.stringify(u));
check("audit rows only for successes",
  q.prepare("SELECT COUNT(*) AS n FROM images").get().n === 11);

console.log(failures ? failures + " FAILURES" : "ALL PASS");
process.exitCode = failures ? 1 : 0;
