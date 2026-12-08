// Phase 12: DNS-rebinding mitigation (DoH resolved-IP check).
// Mocked DNS (both resolvers) + mocked target fetch; no live network.
// A private/reserved answer from either resolver, either family, or
// a CNAME chain must reject BEFORE the target is fetched.
import worker from "../gateway/gateway-phase12-candidate.js";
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
const secret = randomBytes(32).toString("hex");
const env = { DB: db, SESSION_SIGNING_KEY: randomBytes(32).toString("hex"),
  BEYOND_GATEWAY_SECRET: secret };
async function call(path, body) {
  const bodyText = JSON.stringify(body);
  const headers = signGatewayRequest({ secret, method: "POST",
    route: path, bodyText, version: "2" });
  const res = await worker.fetch(new Request("http://localhost" + path,
    { method: "POST", headers: { "Content-Type": "application/json", ...headers },
      body: bodyText }), env);
  let json = null; try { json = await res.clone().json(); } catch {}
  return { status: res.status, json };
}

// DNS mock: dnsFn(endpointHost, name, type) -> {Status, Answer} | "fail"
const PUB4 = "93.184.216.34";
const PUB6 = "2606:2800:220:1:248:1893:25c8:1946";
const ans = (name, type, data) => ({ name, type, TTL: 60, data });
const publicDns = (name, type) => type === "A"
  ? { Status: 0, Answer: [ans(name, 1, PUB4)] }
  : { Status: 0, Answer: [ans(name, 28, PUB6)] };
let dnsFn = (ep, name, type) => publicDns(name, type);
let targetFn = () => new Response("hello",
  { status: 200, headers: { "content-type": "text/plain" } });
let dohCalls = [], targetCalls = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url) => {
  const u = new URL(String(url));
  if (u.hostname === "cloudflare-dns.com" || u.hostname === "dns.google") {
    const name = u.searchParams.get("name"), type = u.searchParams.get("type");
    dohCalls.push(u.hostname + " " + name + " " + type);
    const r = dnsFn(u.hostname, name, type);
    if (r === "fail") throw new Error("mock DoH transport failure");
    return new Response(JSON.stringify(r),
      { status: 200, headers: { "content-type": "application/dns-json" } });
  }
  targetCalls.push(String(url));
  return targetFn(String(url));
};
const reset = () => { dohCalls = []; targetCalls = [];
  dnsFn = (ep, name, type) => publicDns(name, type);
  targetFn = () => new Response("hello",
    { status: 200, headers: { "content-type": "text/plain" } }); };

try {
  // 1. Public A+AAAA -> fetched.
  reset();
  let r = await call("/v1/fetch", { url: "https://public.example/page" });
  check("public DNS -> 200, target fetched once",
    r.status === 200 && targetCalls.length === 1, "status=" + r.status);
  check("both resolvers queried A+AAAA",
    dohCalls.length === 4, dohCalls.join(";"));

  // 2. A resolves private (classic rebinding) -> 400, never fetched.
  reset();
  dnsFn = (ep, name, type) => type === "A"
    ? { Status: 0, Answer: [ans(name, 1, "10.0.0.5")] }
    : { Status: 0, Answer: [] };
  r = await call("/v1/fetch", { url: "https://rebind.example/" });
  check("A -> private -> 400, target never fetched",
    r.status === 400 && targetCalls.length === 0, "status=" + r.status);

  // 3. A public but AAAA private -> 400.
  reset();
  dnsFn = (ep, name, type) => type === "A"
    ? { Status: 0, Answer: [ans(name, 1, PUB4)] }
    : { Status: 0, Answer: [ans(name, 28, "fd00::1")] };
  r = await call("/v1/fetch", { url: "https://v6rebind.example/" });
  check("AAAA -> ULA private -> 400, never fetched",
    r.status === 400 && targetCalls.length === 0, "status=" + r.status);

  // 4. Mixed public+private A answers (round-robin) -> 400.
  reset();
  dnsFn = (ep, name, type) => type === "A"
    ? { Status: 0, Answer: [ans(name, 1, PUB4), ans(name, 1, "192.168.1.1")] }
    : { Status: 0, Answer: [] };
  r = await call("/v1/fetch", { url: "https://mixed.example/" });
  check("mixed public+private A -> 400", r.status === 400 && targetCalls.length === 0);

  // 5. Metadata IP via DNS -> 400.
  reset();
  dnsFn = (ep, name, type) => type === "A"
    ? { Status: 0, Answer: [ans(name, 1, "169.254.169.254")] }
    : { Status: 0, Answer: [] };
  r = await call("/v1/fetch", { url: "https://meta.example/" });
  check("A -> 169.254.169.254 -> 400", r.status === 400 && targetCalls.length === 0);

  // 6. CNAME into an internal name -> 400.
  reset();
  dnsFn = (ep, name, type) => ({ Status: 0,
    Answer: [ans(name, 5, "db.internal.")] });
  r = await call("/v1/fetch", { url: "https://alias.example/" });
  check("CNAME -> .internal -> 400", r.status === 400 && targetCalls.length === 0);

  // 7. CNAME-only chain to a public name -> followed, 200.
  reset();
  dnsFn = (ep, name, type) => name === "alias2.example"
    ? { Status: 0, Answer: [ans(name, 5, "real.example.")] }
    : publicDns(name, type);
  r = await call("/v1/fetch", { url: "https://alias2.example/" });
  check("CNAME chain -> public -> 200",
    r.status === 200 && targetCalls.length === 1, "status=" + r.status);

  // 8. CNAME chain ending private -> 400.
  reset();
  dnsFn = (ep, name, type) => name === "alias3.example"
    ? { Status: 0, Answer: [ans(name, 5, "sneaky.example.")] }
    : (type === "A" ? { Status: 0, Answer: [ans(name, 1, "127.0.0.1")] }
                    : { Status: 0, Answer: [] });
  r = await call("/v1/fetch", { url: "https://alias3.example/" });
  check("CNAME chain -> loopback -> 400", r.status === 400 && targetCalls.length === 0);

  // 9. Resolvers disagree: one private, one public -> 400.
  reset();
  dnsFn = (ep, name, type) => ep === "dns.google"
    ? (type === "A" ? { Status: 0, Answer: [ans(name, 1, "172.16.0.9")] }
                    : { Status: 0, Answer: [] })
    : publicDns(name, type);
  r = await call("/v1/fetch", { url: "https://split.example/" });
  check("one resolver private -> 400", r.status === 400 && targetCalls.length === 0);

  // 10. One resolver down, other public -> 200 (availability).
  reset();
  dnsFn = (ep, name, type) => ep === "cloudflare-dns.com"
    ? "fail" : publicDns(name, type);
  r = await call("/v1/fetch", { url: "https://resilient.example/" });
  check("one resolver down + other public -> 200",
    r.status === 200 && targetCalls.length === 1, "status=" + r.status);

  // 11. Both resolvers down -> fail closed 400.
  reset();
  dnsFn = () => "fail";
  r = await call("/v1/fetch", { url: "https://unknown.example/" });
  check("both resolvers down -> 400 fail-closed",
    r.status === 400 && targetCalls.length === 0, "status=" + r.status);

  // 12. NXDOMAIN / SERVFAIL on both -> 400.
  reset();
  dnsFn = () => ({ Status: 3 });
  r = await call("/v1/fetch", { url: "https://nx.example/" });
  check("NXDOMAIN -> 400", r.status === 400 && targetCalls.length === 0);
  reset();
  dnsFn = () => ({ Status: 2 });
  r = await call("/v1/fetch", { url: "https://servfail.example/" });
  check("SERVFAIL -> 400", r.status === 400 && targetCalls.length === 0);

  // 13. Unparseable AAAA answer -> 400 (fail closed).
  reset();
  dnsFn = (ep, name, type) => type === "AAAA"
    ? { Status: 0, Answer: [ans(name, 28, "not-an-ip")] }
    : { Status: 0, Answer: [ans(name, 1, PUB4)] };
  r = await call("/v1/fetch", { url: "https://garbled.example/" });
  check("unparseable AAAA -> 400", r.status === 400 && targetCalls.length === 0);

  // 14. Redirect hop to a rebinding host -> 400, hop never fetched.
  reset();
  dnsFn = (ep, name, type) => name === "evil.example"
    ? (type === "A" ? { Status: 0, Answer: [ans(name, 1, "10.1.2.3")] }
                    : { Status: 0, Answer: [] })
    : publicDns(name, type);
  targetFn = (url) => url.startsWith("https://start.example/")
    ? new Response(null, { status: 302,
        headers: { location: "https://evil.example/admin" } })
    : new Response("should not happen", { status: 200 });
  r = await call("/v1/fetch", { url: "https://start.example/" });
  check("redirect -> rebinding host -> 400, hop never fetched",
    r.status === 400 && targetCalls.length === 1,
    `status=${r.status} targets=${targetCalls.length}`);

  // 15. Redirect public -> public: DNS rechecked on the second hop.
  reset();
  targetFn = (url) => url.startsWith("https://ok.example/")
    ? new Response(null, { status: 302,
        headers: { location: "https://final.example/page" } })
    : new Response("hello", { status: 200,
        headers: { "content-type": "text/plain" } });
  r = await call("/v1/fetch", { url: "https://ok.example/" });
  check("redirect public -> public -> 200, DNS checked both hops",
    r.status === 200 && targetCalls.length === 2 &&
    dohCalls.some((c) => c.includes("ok.example")) &&
    dohCalls.some((c) => c.includes("final.example")),
    `status=${r.status} doh=${dohCalls.length}`);

  // 16. IP literals skip DoH entirely (exact address already judged).
  reset();
  r = await call("/v1/fetch", { url: "http://8.8.8.8/" });
  check("public IPv4 literal -> 200, zero DoH calls",
    r.status === 200 && dohCalls.length === 0,
    `status=${r.status} doh=${dohCalls.length}`);
  reset();
  r = await call("/v1/fetch", { url: "http://[2606:4700:4700::1111]/" });
  check("public IPv6 literal -> 200, zero DoH calls",
    r.status === 200 && dohCalls.length === 0, "status=" + r.status);
  reset();
  r = await call("/v1/fetch", { url: "http://[::ffff:127.0.0.1]/" });
  check("mapped-loopback literal -> 400, nothing fetched",
    r.status === 400 && targetCalls.length === 0 && dohCalls.length === 0);

  // 17. /v1/browse: rebinding host rejected before browser binding.
  reset();
  dnsFn = (ep, name, type) => type === "A"
    ? { Status: 0, Answer: [ans(name, 1, "192.168.0.1")] }
    : { Status: 0, Answer: [] };
  r = await call("/v1/browse", { url: "https://rebind.example/", format: "text" });
  check("/v1/browse rebinding host -> 400 (not 500 binding)",
    r.status === 400, "status=" + r.status);
  reset();
  r = await call("/v1/browse", { url: "https://public.example/", format: "text" });
  check("/v1/browse public DNS passes to binding check (500, no BROWSER)",
    r.status === 500, "status=" + r.status);
} finally {
  globalThis.fetch = realFetch;
}
console.log(failures === 0 ? "ALL PASS" : failures + " FAILURE(S)");
process.exit(failures === 0 ? 0 : 1);
