# Phase 12 — DNS-Rebinding SSRF Mitigation (local only)

Date: 2026-12-08 (Asia/Kabul). Status: **implemented and verified
locally only. Nothing deployed, pushed, enabled/dispatched, or
built/distributed as APK. No approval card triggered.** Phase 11
candidate preserved byte-identical as rollback. Backend unchanged.
No secrets in this report; keystore untouched. (The intent-
judgement follow-up was cancelled by arman/parent before any work
on it; no separate changes were made for it.)

## 1. Audit — what Workers can and cannot do

- Phase 5's shared validator judged hostnames as written; a public
  name resolving to a private address (DNS rebinding / split
  horizon / hostile authoritative DNS) passed every user-URL path:
  `/v1/fetch`, research fetch+browse legs, `/v1/browse`,
  `/api/v1/x/browse`, and browser subresources/redirects.
- Cloudflare Workers `fetch()` and Browser Rendering resolve names
  internally; there is no API to pin a connection to a checked IP
  while preserving Host/SNI, and no `dns.lookup` in this bundle's
  runtime configuration. `node:dns` exists under nodejs_compat
  (itself DoH-backed), but adopting it would change deploy config;
  direct DoH JSON needs no config change and is mockable in tests.
  Cloudflare's DoH JSON endpoint is documented at
  developers.cloudflare.com/1.1.1.1/encrypted-dns/dns-over-https/
  make-api-requests/dns-json (`GET ?name=&type=`,
  `Accept: application/dns-json`, numeric record types).
- Therefore the strongest feasible defence is a resolved-IP check
  immediately before use, re-checked per redirect hop and per
  browser request, with the check→connect TOCTOU window stated
  honestly as a residual (zero-TTL hostile DNS can still answer
  differently to the subsequent internal resolution). This phase
  does not claim rebinding is "solved"; it closes the stable-
  answer case (private A/AAAA, CNAME-to-internal, split-horizon)
  and narrows the race to that window.

## 2. Implemented — `xAssertPublicDns`

- Non-literal hostnames are resolved over DoH against **two
  independent resolvers in parallel** (`cloudflare-dns.com`,
  `dns.google`), A and AAAA each (4 queries, 3 s timeout each).
- **Any** private/reserved/unparseable address in **any** answer
  (either resolver, either family, mixed public+private included)
  rejects with the existing SSRF 400 before the target is fetched.
  Address judgement reuses the Phase 5 IPv4/IPv6 blocklists
  (incl. mapped/NAT64/6to4 embedded-IPv4 decoding).
- CNAMEs: a target that is itself a blocked/internal name rejects;
  CNAME-only answers are followed recursively (depth ≤5, loop-safe)
  until addresses are judged. Addresses present alongside a CNAME
  are judged directly.
- Fail-closed: NXDOMAIN, NODATA, SERVFAIL, malformed or transport
  failure on **both** resolvers rejects; one resolver down with the
  other resolving fully public still serves (availability).
  A resolver disagreement where one says private blocks even if
  the other says public (no resolver shopping).
- IP literals skip DoH entirely — the sync validator already
  judged the exact address that will be connected to.
- No caching across requests (a cached public answer would widen
  the rebinding window). The browser request guard only
  de-duplicates concurrent checks for the same host in-flight.
- Wired into every user-URL path: `ssrfGuardedFetch` (initial URL
  **and every redirect hop**, so research fetch leg and `/v1/fetch`
  inherit it), `browseOnePageText` (initial URL before any browser
  budget is spent, plus final-URL recheck), `/v1/browse` initial
  URL before binding/budget, and `xInstallSsrfRequestGuard` (now
  async: every subresource/redirect request is sync-validated and
  DNS-checked before `continue()`, aborted otherwise).
  `/api/v1/x/browse` now surfaces an SSRF rejection as 400 instead
  of 502. Search-provider results are not fetched by the gateway
  and keep sync validation only; any later browse/fetch of a
  result is DNS-checked then.
- Research behaviour preserved: a DNS rejection in the fetch leg
  is an SSRF rejection (400) and is never escalated to the browser
  leg, exactly like a sync-validator rejection.

## 3. Candidate and hashes

Generated mirroring `rebuild-canonical.sh` (source as
`worker-src.js`, `@cloudflare/puppeteer@2.0.1`, gateway esbuild
0.28.2). Route-literal set identical Phase 11 → Phase 12 (52/52).

- `gateway/gateway-phase12-candidate.js`
  `354fcda24e850dca839c76e39c581adb68489f68b60d12b146376a0c7c064676`
  (1,278,110 B)
- `gateway-modern-complete-DRAFT.js` (editable source)
  `cb714ea05fe35f689f953f2044fd714d012955d2cca73ee1a6a9e1c599f73750`
- `gateway/gateway-phase11-candidate.js` (rollback, unchanged)
  `65a99f914d137c988599343ed4ea5a98d57a7c614ba47bb2fcc44153206c9b45`
- `backend/worker.js` (unchanged)
  `f02f640574cb7bb614997009709cfbf433b92624318aae027f262bb2a8f4600e`
- `tests-phase12/gateway-dns-rebinding.test.mjs`
  `9bf0fcf927b598521c07c3fe2b20620b61cb53fda595720a815925a9ce26531b`
- `tests-phase12/gateway-atomic-caps-phase12.test.mjs`
  `f5765719e6159cf4b7e5f926aabaf42a944ddcb4999583454d051ff0f69be4f7`
  (Phase 9 suite re-pointed at Phase 12; its fetch stub now answers
  DoH public, since the old stub's blanket 500 correctly fails the
  new DNS check closed)
- Backup (do not push/deploy):
  `gateway-modern-complete-DRAFT.pre-phase12-2026-12-08.js`

## 4. Verification (local, 2026-12-08)

```text
node tests-phase12/gateway-dns-rebinding.test.mjs   ALL PASS (22)
  public A+AAAA 200 (both resolvers, 4 queries); A->private,
  AAAA->ULA, mixed public+private, A->169.254.169.254 all 400
  with target never fetched; CNAME->.internal 400; CNAME chain
  ->public 200; CNAME chain->loopback 400; one resolver private
  400; one resolver down + other public 200; both down 400
  fail-closed; NXDOMAIN 400; SERVFAIL 400; unparseable AAAA 400;
  redirect->rebinding host 400 (hop never fetched); redirect
  public->public 200 with DNS rechecked both hops; IPv4/IPv6
  literals 200 with zero DoH calls; mapped-loopback 400;
  /v1/browse rebinding 400 before binding, public passes to 500
node tests-phase12/gateway-atomic-caps-phase12.test.mjs  ALL PASS
  (browser race 9x429 + 1 admitted preserved with DNS check)
Phase 6 hardening (25), Phase 8 (14), Phase 10 intent (16),
  Phase 11 images (10) suites re-pointed at Phase 12: ALL PASS
node tests-phase4-p1/b2-b4-ratelimit.test.mjs   32/32
node tests-phase4-p1/r6-projects.test.mjs        76/76
cd beyond-x/app && npm test                     13/13 suites
npm run build                                   exit 0 (425.74 kB/gzip 128.34)
npm run test:smoke                              2/2 read-only health
node --check gateway source + phase12 candidate OK
```

Not directly unit-tested: the async browser request guard's
subresource path (no fake Browser Rendering binding exists
locally); it calls the same `xAssertPublicDns` proven above, and
its wiring was inspected. First live browse after deploy is the
proof for subresource behaviour.

## 5. One batched push manifest (prepared, NOT pushed)

Phase 6–11 was already pushed (`e2f212e4…` per the staging sync
record), so this manifest is Phase 12 only — **3 files, one
connector batch, one Allow card** when arman decides. Staged
hash-verified at `phase4-release-staging/phase12/` +
`phase4-release-staging/phase12-paths.bin`:

| Local file | Repo path |
|---|---|
| `phase12-dns-rebinding.md` | `beyond-x/docs/phase12-dns-rebinding.md` |
| `tests-phase12/gateway-dns-rebinding.test.mjs` | `beyond-x/tests-phase12/gateway-dns-rebinding.test.mjs` |
| `tests-phase12/gateway-atomic-caps-phase12.test.mjs` | `beyond-x/tests-phase12/gateway-atomic-caps-phase12.test.mjs` |

All three exceed the ~4,957-char publishsourcefiles limit, so one
batched connector push is the route. Never bypass a denied/stopped
approval. Gateway/backend sources stay deploy artefacts off-repo.
App tree has zero changed files this phase.

## 6. Deploy / rollback sequence (parent executes)

1. Gateway only (backend unchanged): deploy
   `gateway/gateway-phase12-candidate.js`. Verify `/health`, guest
   mint, one `/intent`, one benign HMAC `/v1/fetch` of a public
   page (200), one `/v1/fetch` of a name known to resolve private
   or NXDOMAIN (400, e.g. a nonexistent subdomain), and one benign
   `/v1/browse` of a public page (subresources load; guard proof).
2. Rollback: redeploy Phase 11 candidate `65a99f91…`. No schema
   or data change to undo.
3. One batched repo push per §5.
4. No APK, no workflow enable/dispatch.

## 7. Remaining risks

- **TOCTOU residual (stated, not solved):** Workers cannot pin
  the checked address; hostile zero-TTL DNS can answer public to
  DoH and private to the fetch/browser's own resolution moments
  later. The check closes stable private answers and narrows the
  race; it cannot eliminate it inside Workers.
- Availability: if both DoH resolvers are unreachable from the
  Worker, user-URL fetch/browse fails closed (400) while the rest
  of the gateway is unaffected. Names with no A/AAAA (SVCB-only,
  split-horizon internal names) are rejected — intended for
  internal names, a possible false positive for exotic public
  setups. Each checked host costs up to 4 DoH subrequests;
  subresource-heavy pages pay per distinct host (concurrent
  duplicates de-duplicated, sequential repeats rechecked).
- Hostnames are now sent to two public resolvers (Cloudflare +
  Google) on user-URL paths — the same names DNS resolution
  already exposes, but to one additional operator (Google).
- WebSocket connections from browsed pages remain outside request
  interception (pre-existing residual, unchanged).
- DoH answers are trusted as returned over HTTPS; DNSSEC
  validation is the resolvers', not verified in-Worker.
