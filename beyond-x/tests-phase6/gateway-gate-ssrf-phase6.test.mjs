// Phase 5 local tests: atomic xXGate counters + shared SSRF validator.
// Run: node ~/workspace/beyond-ai/tests-phase5/gateway-gate-ssrf.test.mjs
// Imports the phase5 CANDIDATE bundle (not deployed). The D1 stub is
// backed by a real SQLite database (node:sqlite) so the gate's single
// UPDATE ... RETURNING runs with real SQL semantics; throwaway keys
// are generated in-process only, nothing secret is written/printed.
// No live network: global fetch is stubbed for the redirect tests.
import worker from "../gateway/gateway-phase6-candidate.js";
import { randomBytes, createHmac, createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

let failures = 0;
function check(name, cond, detail) {
  console.log((cond ? "PASS" : "FAIL") + " " + name + (detail ? " — " + detail : ""));
  if (!cond) failures++;
}

// D1-shaped shim over real SQLite.
function makeDb() {
  const sqlite = new DatabaseSync(":memory:");
  const db = {
    _sqlite: sqlite,
    prepare(sql) {
      let args = [];
      const stmt = {
        bind(...a) { args = a; return stmt; },
        async run() {
          const r = sqlite.prepare(sql).run(...args);
          return { success: true, meta: { changes: Number(r.changes) } };
        },
        async first() {
          const row = sqlite.prepare(sql).get(...args);
          return row === undefined ? null : row;
        },
        async all() {
          return { results: sqlite.prepare(sql).all(...args) };
        },
      };
      return stmt;
    },
  };
  return db;
}

const db = makeDb();
const gatewaySecret = randomBytes(32).toString("hex");
const env = {
  DB: db,
  SESSION_SIGNING_KEY: randomBytes(32).toString("hex"),
  BEYOND_GATEWAY_SECRET: gatewaySecret,
};
const base = "http://localhost";
const today = new Date().toISOString().slice(0, 10);

async function call(method, path, body, headers = {}) {
  const req = new Request(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const res = await worker.fetch(req, env);
  let json = null;
  try { json = await res.clone().json(); } catch { /* non-JSON */ }
  return { status: res.status, json, res };
}
function hmacHeaders(bodyText) {
  const ts = String(Math.floor(Date.now() / 1000));
  const rid = randomBytes(16).toString("hex");
  const bodyHash = createHash("sha256").update(bodyText).digest("hex");
  const sig = createHmac("sha256", gatewaySecret)
    .update(`${ts}.${rid}.${bodyHash}`).digest("hex");
  return {
    "x-beyond-timestamp": ts,
    "x-beyond-request-id": rid,
    "x-beyond-signature": sig,
  };
}
async function callHmac(path, body) {
  const bodyText = JSON.stringify(body);
  const req = new Request(base + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...hmacHeaders(bodyText) },
    body: bodyText,
  });
  const res = await worker.fetch(req, env);
  let json = null;
  try { json = await res.clone().json(); } catch { /* raw bytes */ }
  return { status: res.status, json, res };
}
function seedUsage(ip, requests) {
  db._sqlite.prepare(
    "INSERT INTO beyondx_usage (day, ip, requests) VALUES (?, ?, ?) " +
    "ON CONFLICT(day, ip) DO UPDATE SET requests = excluded.requests"
  ).run(today, ip, requests);
}
function usage(ip) {
  const row = db._sqlite.prepare(
    "SELECT requests FROM beyondx_usage WHERE day = ? AND ip = ?"
  ).get(today, ip);
  return row ? row.requests : 0;
}

// Mint a guest token through the bundle's own session route.
const guest = await call("POST", "/api/v1/x/session/guest", {});
check("guest session minted", guest.status === 200 &&
  typeof guest.json?.access_token === "string", "status=" + guest.status);
const auth = { Authorization: "Bearer " + guest.json.access_token };

// --- Gate semantics: admitted request counts once, usage = before+1.
db._sqlite.exec("DELETE FROM beyondx_usage");
const one = await call("POST", "/api/v1/x/search", { query: "test" },
  { ...auth, "cf-connecting-ip": "203.0.113.10" });
check("search admitted 200", one.status === 200, "status=" + one.status);
check("usage reported as before+1",
  one.json?.usage?.used_ip === 1 && one.json?.usage?.used_global === 1,
  JSON.stringify(one.json?.usage));
check("counters incremented once",
  usage("203.0.113.10") === 1 && usage("*") === 1,
  `ip=${usage("203.0.113.10")} global=${usage("*")}`);

// --- Race proof 1: ip at 29/30, global at 299/300, 50 parallel.
// Exactly one may be admitted; counters land exactly on the caps.
seedUsage("203.0.113.20", 29);
seedUsage("*", 299);
const race1 = await Promise.all(Array.from({ length: 50 }, () =>
  call("POST", "/api/v1/x/search", { query: "race" },
    { ...auth, "cf-connecting-ip": "203.0.113.20" })));
const admitted1 = race1.filter((r) => r.status === 200).length;
const rejected1 = race1.filter((r) => r.status === 429).length;
check("race ip+global: heavy IP blocked by reserve at global 299 (phase6)",
  admitted1 === 0 && rejected1 === 50,
  `admitted=${admitted1} rejected=${rejected1}`);
check("race ip+global: counters unchanged, no overshoot",
  usage("203.0.113.20") === 29 && usage("*") === 299,
  `ip=${usage("203.0.113.20")} global=${usage("*")}`);
const sample429 = race1.find((r) => r.status === 429);
check("429 shape preserved (daily limit + used counts)",
  sample429?.json?.error === "daily limit reached" &&
  sample429?.json?.used_ip === 29 && sample429?.json?.used_global === 299,
  JSON.stringify(sample429?.json));

// --- Race proof 2: global at 299/300, 50 parallel distinct IPs.
db._sqlite.exec("DELETE FROM beyondx_usage");
seedUsage("*", 299);
const race2 = await Promise.all(Array.from({ length: 50 }, (_, i) =>
  call("POST", "/api/v1/x/search", { query: "race" },
    { ...auth, "cf-connecting-ip": `198.51.100.${i + 1}` })));
const admitted2 = race2.filter((r) => r.status === 200).length;
check("race global-only: exactly 1 of 50 admitted",
  admitted2 === 1, `admitted=${admitted2}`);
check("race global-only: global exactly 300, rejected IPs uncounted",
  usage("*") === 300 &&
  Array.from({ length: 50 }, (_, i) => usage(`198.51.100.${i + 1}`))
    .filter((n) => n === 1).length === 1,
  `global=${usage("*")}`);

// --- Fail closed: DB error in the counter path -> 503, never admit.
const realPrepare = db.prepare.bind(db);
db.prepare = (sql) => {
  if (/INSERT OR IGNORE INTO beyondx_usage/.test(sql))
    throw new Error("simulated D1 failure");
  return realPrepare(sql);
};
const closed = await call("POST", "/api/v1/x/search", { query: "x" },
  { ...auth, "cf-connecting-ip": "203.0.113.30" });
db.prepare = realPrepare;
check("fail-closed: counter DB error -> 503 (not admitted)",
  closed.status === 503 && closed.json?.error === "rate limit unavailable",
  "status=" + closed.status);

// --- SSRF table via /v1/browse (HMAC; validation precedes browser).
const blockedUrls = [
  "http://localhost/", "http://localhost./", "http://foo.localhost/",
  "http://printer.local/", "http://db.internal/",
  "http://metadata.google.internal/", "http://metadata/",
  "http://instance-data/", "http://intranet/",
  "http://0.0.0.0/", "http://0.1.2.3/",           // 0/8
  "http://10.0.0.5/", "http://127.0.0.1/", "http://127.1.2.3/",
  "http://2130706433/", "http://0x7f.1/",          // exotic loopback forms
  "http://100.64.0.1/", "http://100.127.255.254/", // 100.64/10
  "http://169.254.169.254/",                        // link-local / metadata IP
  "http://172.16.0.1/", "http://172.31.255.255/",   // 172.16/12
  "http://192.0.0.1/", "http://192.0.2.1/",         // 192.0.0/24, TEST-NET-1
  "http://192.88.99.1/", "http://192.168.1.1/",
  "http://198.18.0.1/", "http://198.19.255.255/",   // 198.18/15
  "http://198.51.100.1/", "http://203.0.113.1/",    // TEST-NET-2/3
  "http://224.0.0.1/", "http://240.0.0.1/", "http://255.255.255.255/",
  "http://[::]/", "http://[::1]/",                  // unspecified, loopback
  "http://[::127.0.0.1]/",                          // v4-compatible
  "http://[::ffff:127.0.0.1]/", "http://[::ffff:10.0.0.1]/",
  "http://[::ffff:7f00:1]/",                        // mapped, hex form
  "http://[64:ff9b::a9fe:a9fe]/",                   // NAT64 -> 169.254.169.254
  "http://[64:ff9b:1::1]/",
  "http://[100::1]/", "http://[2001::1]/", "http://[2001:db8::1]/",
  "http://[2002:7f00:1::]/",                        // 6to4 -> 127.0.0.1
  "http://[fc00::1]/", "http://[fd12:3456::1]/",    // ULA
  "http://[fe80::1]/", "http://[febf::1]/",         // link-local
  "http://[fec0::1]/", "http://[ff02::1]/",         // site-local, multicast
  "https://user:pass@example.com/",                 // credentials
  "https://user@example.com/",
  "http://example.com:8080/", "https://example.com:8443/",
  "http://example.com:22/",                         // non-standard ports
  "ftp://example.com/", "file:///etc/passwd", "gopher://example.com/",
  "not a url", "",
];
let blockedOk = 0;
for (const u of blockedUrls) {
  const r = await callHmac("/v1/browse", { url: u, format: "text" });
  if (r.status === 400) blockedOk++;
  else console.log("  NOT BLOCKED:", u, "status=" + r.status);
}
check(`SSRF table: all ${blockedUrls.length} blocked URLs -> 400`,
  blockedOk === blockedUrls.length, `${blockedOk}/${blockedUrls.length}`);

const allowedUrls = [
  "https://example.com/", "http://example.com/path?q=1",
  "https://example.com:443/", "http://example.com:80/",
  "https://sub.domain.example.co.uk/",
  "http://8.8.8.8/", "https://1.1.1.1/",
  "http://[2606:4700:4700::1111]/",                 // public IPv6
  "http://[::ffff:808:808]/",                       // mapped public 8.8.8.8
  "http://100.63.255.255/", "http://100.128.0.1/",  // just outside CGNAT
  "http://172.15.0.1/", "http://172.32.0.1/",       // just outside 172.16/12
  "http://192.0.1.1/", "http://198.20.0.1/",        // just outside specials
  "http://223.255.255.255/",                        // just below multicast
];
let allowedOk = 0;
for (const u of allowedUrls) {
  // No BROWSER binding in this env: a URL that passes validation
  // reaches the binding check (500); a blocked one would be 400.
  const r = await callHmac("/v1/browse", { url: u, format: "text" });
  if (r.status !== 400) allowedOk++;
  else console.log("  WRONGLY BLOCKED:", u, "status=" + r.status);
}
check(`SSRF table: all ${allowedUrls.length} public URLs pass validation`,
  allowedOk === allowedUrls.length, `${allowedOk}/${allowedUrls.length}`);

// --- Redirect hops revalidated (ssrfGuardedFetch via /v1/fetch).
const realFetch = globalThis.fetch;
let fetchCalls = [];
globalThis.fetch = async (url) => {
  fetchCalls.push(String(url));
  if (String(url).startsWith("https://public.example/"))
    return new Response(null, {
      status: 302, headers: { location: "http://169.254.169.254/latest/meta-data/" },
    });
  if (String(url).startsWith("https://hop.example/"))
    return new Response(null, {
      status: 302, headers: { location: "https://user:pass@public2.example/" },
    });
  if (String(url).startsWith("https://ok.example/"))
    return new Response(null, {
      status: 302, headers: { location: "https://final.example/page" },
    });
  if (String(url).startsWith("https://final.example/"))
    return new Response("hello", {
      status: 200, headers: { "content-type": "text/plain" },
    });
  throw new Error("unexpected fetch in test: " + url);
};
try {
  fetchCalls = [];
  const redirPrivate = await callHmac("/v1/fetch", { url: "https://public.example/" });
  check("redirect to link-local metadata IP -> 400, hop never fetched",
    redirPrivate.status === 400 && fetchCalls.length === 1,
    `status=${redirPrivate.status} fetches=${fetchCalls.length}`);

  fetchCalls = [];
  const redirCreds = await callHmac("/v1/fetch", { url: "https://hop.example/" });
  check("redirect to credential URL -> 400, hop never fetched",
    redirCreds.status === 400 && fetchCalls.length === 1,
    `status=${redirCreds.status} fetches=${fetchCalls.length}`);

  fetchCalls = [];
  const redirOk = await callHmac("/v1/fetch", { url: "https://ok.example/" });
  check("redirect public -> public still works (200)",
    redirOk.status === 200 && fetchCalls.length === 2,
    `status=${redirOk.status} fetches=${fetchCalls.length}`);

  fetchCalls = [];
  const directPrivate = await callHmac("/v1/fetch", { url: "http://10.0.0.1/admin" });
  check("direct private URL -> 400, never fetched",
    directPrivate.status === 400 && fetchCalls.length === 0,
    `status=${directPrivate.status} fetches=${fetchCalls.length}`);

  fetchCalls = [];
  const directPort = await callHmac("/v1/fetch", { url: "http://example.com:2375/version" });
  check("direct non-standard port -> 400, never fetched",
    directPort.status === 400 && fetchCalls.length === 0,
    `status=${directPort.status} fetches=${fetchCalls.length}`);
} finally {
  globalThis.fetch = realFetch;
}

// --- /api/v1/x/browse shares the validator (guest-gated path).
db._sqlite.exec("DELETE FROM beyondx_usage");
const xb = await call("POST", "/api/v1/x/browse",
  { url: "http://[::ffff:127.0.0.1]/" },
  { ...auth, "cf-connecting-ip": "203.0.113.40" });
check("/api/v1/x/browse mapped-loopback -> 400",
  xb.status === 400, "status=" + xb.status);

console.log(failures === 0 ? "ALL PASS" : failures + " FAILURE(S)");
process.exit(failures === 0 ? 0 : 1);
