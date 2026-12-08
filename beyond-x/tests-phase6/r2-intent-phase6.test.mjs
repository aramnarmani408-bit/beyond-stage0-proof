// R-2 local API test: POST /api/v1/x/intent on the built r2 bundle.
// Run: node ~/workspace/beyond-ai/tests-phase4-p1/r2-intent.test.mjs
// Throwaway signing key + guest token are generated in-process only;
// nothing secret is written to disk or printed.
import worker from "../gateway/gateway-phase6-candidate.js";
import { randomBytes } from "node:crypto";

// Minimal D1 stub: enough for ensureSchema (DDL/seed run()), the guest
// session route (limit select/insert + session insert) and
// xValidateSession (session select). All other first() -> null.
function makeDb() {
  const sessions = new Map();
  return {
    prepare(sql) {
      let args = [];
      const stmt = {
        bind(...a) { args = a; return stmt; },
        async run() {
          if (/INSERT INTO beyondx_sessions/i.test(sql)) {
            sessions.set(args[0], { session_id: args[0], revoked: 0, product: args[3] });
          }
          return { success: true, meta: { changes: 1 } };
        },
        async first() {
          if (/FROM beyondx_sessions/i.test(sql)) return sessions.get(args[0]) || null;
          return null;
        },
        async all() { return { results: [] }; },
      };
      return stmt;
    },
  };
}

const env = { DB: makeDb(), SESSION_SIGNING_KEY: randomBytes(32).toString("hex") };
const base = "http://localhost";
let failures = 0;
function check(name, cond, detail) {
  console.log((cond ? "PASS" : "FAIL") + " " + name + (detail ? " — " + detail : ""));
  if (!cond) failures++;
}
async function call(method, path, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const req = new Request(base + path, {
    method, headers,
    body: body === undefined ? undefined : (typeof body === "string" ? body : JSON.stringify(body)),
  });
  const res = await worker.fetch(req, env);
  let json = null;
  try { json = await res.json(); } catch { /* non-JSON */ }
  return { status: res.status, json };
}

// Mint a real guest token through the bundle's own session route.
const guest = await call("POST", "/api/v1/x/session/guest", {});
check("guest session minted", guest.status === 200 && typeof guest.json?.access_token === "string",
  "status=" + guest.status);
const token = guest.json.access_token;

// 1. Valid token + Pashto build request (arman's پروږرام spelling).
const build = await call("POST", "/api/v1/x/intent",
  { message: { text: "یو پروږرام جوړ کړه" } }, token);
check("build request 200", build.status === 200, "status=" + build.status);
check("route.doing present", typeof build.json?.route?.doing === "string" && !!build.json.route.doing,
  "doing=" + build.json?.route?.doing);
check("shape matches intent.ts (route{doing,panel?,spec?,reply?})",
  build.json?.route?.doing === "code" &&
  typeof build.json?.route?.reply === "string" &&
  typeof build.json?.route?.spec?.prompt === "string",
  JSON.stringify(build.json?.route));
check("0-cap usage nulls", build.json?.usage?.used_global === null && build.json?.usage?.used_ip === null);

// 2. Plain question -> 200 with doing null (frontend falls back locally).
const plain = await call("POST", "/api/v1/x/intent",
  { message: { text: "سلام، څنګه یې؟" } }, token);
check("plain text 200 doing=null", plain.status === 200 && plain.json?.route?.doing === null,
  "status=" + plain.status + " doing=" + plain.json?.route?.doing);

// 3. Empty text -> 400.
const empty = await call("POST", "/api/v1/x/intent", { message: { text: "   " } }, token);
check("empty text 400", empty.status === 400, "status=" + empty.status);

// 4. Invalid JSON -> 400.
const badJson = await call("POST", "/api/v1/x/intent", "{nope", token);
check("invalid JSON 400", badJson.status === 400, "status=" + badJson.status);

// 5. No auth -> 401; bad token -> 401.
const noAuth = await call("POST", "/api/v1/x/intent", { message: { text: "یو پروګرام جوړ کړه" } });
check("no auth 401", noAuth.status === 401, "status=" + noAuth.status);
const badAuth = await call("POST", "/api/v1/x/intent",
  { message: { text: "یو پروګرام جوړ کړه" } }, "bad.token.value");
check("bad auth 401", badAuth.status === 401, "status=" + badAuth.status);

// 6. Wrong method -> not the 200 route (404 from the X catch-all).
const wrongMethod = await call("GET", "/api/v1/x/intent", undefined, token);
check("GET intent not 200", wrongMethod.status !== 200, "status=" + wrongMethod.status);

console.log(failures === 0 ? "ALL PASS" : failures + " FAILURE(S)");
process.exit(failures === 0 ? 0 : 1);
