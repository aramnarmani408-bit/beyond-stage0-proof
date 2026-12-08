# Phase 11 — POST /v1/images Cap Audit + Observability (local only)

Date: 2026-12-08 (Asia/Kabul). Status: **implemented and verified
locally only. Nothing deployed, pushed, enabled/dispatched, or
built/distributed as APK. No approval card triggered.** The existing
Phase 6 Allow card was not touched and no push was rerun. Phase 10
candidate preserved byte-identical as rollback. Backend unchanged.
No secrets in this report; keystore untouched.

## 1. Audit — caller, semantics, costs, existing caps

- Route: `POST /v1/images`, HMAC-gated like every `/v1/` route
  (Phase 6: global single-use request ids, 10-minute replay store;
  v2 signatures bind method+path+query, v1 still accepted). The
  caller is the trusted BEYOND artifact signer, not the public app:
  the app's image route is `POST /api/v1/x/images/generate` behind
  guest-session auth. Prompt ≤2,000 chars, never stored (SHA-256
  audit only), raw image bytes returned with metadata headers.
- Models (allowlist only): `@cf/black-forest-labs/flux-1-schnell`
  (default, `steps` 1–8, default 4, fixed output size) and
  `@cf/black-forest-labs/flux-2-klein-4b` (multipart input;
  retired SDXL id aliases to it). klein-9b is deliberately NOT
  allowlisted (1,364 neurons/image would eat the shared pool).
- Provider cost: Workers AI free pool is 10,000 neurons/day on the
  account, shared with text and voice. Local records state
  FLUX.1-schnell ≈43 neurons at 512×512 and ≈173 at 1024×1024
  (4 steps). No local record states a klein-4b neuron rate, so no
  rate was invented for it.
- Existing caps elsewhere: X-route FLUX 10/day/IP (atomic,
  Phase 8, Pollinations fallback); `/v1/text` 300 req/day +
  6,000 estimated neurons/day (atomic reservation, Phase 9);
  voice/TTS/browser global budgets likewise atomic. `/v1/images`
  was the only uncapped Workers AI consumer.
- The one written cap for this route is in
  `companion-api-contract.md` §7.19: "Cap 5/day (PROPOSED)" — for a
  future per-user APK surface (`generateimage` action, signed-in
  user), a different caller and response shape from today's
  artifact-signer route. Historical audit volume is small
  (31 rows total at the Day-3 audit: 30 schnell, 1 klein), but
  legitimate artifact batches (e.g. slide/course images) have no
  recorded daily bound.
- Abuse/replay impact after Phase 6: a captured signature is
  single-use globally, so replay cannot loop this route. The
  remaining risk is a buggy or compromised trusted signer draining
  the shared 10,000-neuron pool, starving text/voice/X-image lanes
  for the rest of the UTC day. That is a safety-ceiling question,
  not a per-user fairness cap.

## 2. Decision — observability now, exact cap options recorded

Semantics are not clear enough to impose a cap safely: 5/day would
break artifact batches, and any larger number would be invented
without measured daily use. Per the phase scope, Phase 11 therefore
implements non-breaking observability and records exact options:

- **Option A (recommended once measured):** global atomic ceiling
  on this route only, e.g. 60 requests/day AND 3,000 estimated
  schnell neurons/day (klein counted at a measured rate once
  known), 429 with used/cap in the body, reservation refunded on
  provider failure — the Phase 9 text-budget pattern. Set the
  numbers from `image_usage` after a week of real use.
- **Option B:** companion-contract 5/day, but only on a future
  per-user surface with user identity; never on the artifact route.
- **Option C:** hourly burst ceiling (e.g. 20/hour) with no daily
  cap — bounds a signer loop's drain rate while preserving batches.
  Composes with A.

## 3. Implemented — atomic daily counter, no admission change

- New table `image_usage` (day PK, requests, schnell_requests,
  klein_requests, schnell_steps), created by `ensureSchema`;
  included in Phase 8 counter retention (daily rows, 90 days,
  bounded cleanup). No user content, prompts, or image bytes.
- `xImageUsageCount`: one atomic upsert (`... ON CONFLICT(day) DO
  UPDATE ... RETURNING`) before the provider call, so parallel
  generations cannot lose counts. Admission never depends on it.
- `xImageUsageRefund`: provider failure or unexpected response
  shape refunds the increment, so the counter records successful
  generations only. Shape validation now runs before the `images`
  audit insert too (previously an unexpected shape still wrote an
  audit row). Counter-store failure is best-effort: generation
  still serves, header reports `unknown`.
- Response headers added: `x-beyond-image-used-today` (successful
  generations today including this one, or `unknown`) and
  `x-beyond-image-daily-cap: none` (explicit, so no caller assumes
  a cap exists). Existing headers/body unchanged.

## 4. Candidate and hashes

Generated mirroring `rebuild-canonical.sh` (source as
`worker-src.js`, `@cloudflare/puppeteer@2.0.1`, gateway esbuild
0.28.2). Route-literal set identical Phase 10 → Phase 11 (52/52).

- `gateway/gateway-phase11-candidate.js`
  `65a99f914d137c988599343ed4ea5a98d57a7c614ba47bb2fcc44153206c9b45`
  (1,274,633 B)
- `gateway-modern-complete-DRAFT.js` (editable source)
  `77e4c999b6ef2868c75fa85f1380964d98f056a41b6f72ec2a8cfe0e48fca21f`
- `gateway/gateway-phase10-candidate.js` (rollback, unchanged)
  `b87936d956e58c4a1fe1398b438a41ea9fe1b3a5d8409676558b104c2cc9b06a`
- `backend/worker.js` (unchanged)
  `f02f640574cb7bb614997009709cfbf433b92624318aae027f262bb2a8f4600e`
- `tests-phase11/gateway-images-usage.test.mjs`
  `0ec3b69fee857310d6fe317b66525454a62115c0a910d4ebf84ac957ca435a14`
- Backup (do not push/deploy):
  `gateway-modern-complete-DRAFT.pre-phase11-2026-12-08.js`

## 5. Verification (local, 2026-12-08)

```text
node tests-phase11/gateway-images-usage.test.mjs  ALL PASS (10)
  unauthenticated 401, non-allowlisted 403, no counter row
  10 parallel schnell: all 200 (no cap), used-today headers 1..10
  exactly once, daily-cap header "none", counter 10/10/0/40 steps
  SDXL alias counted as klein (11 requests, 1 klein)
  provider failure + unexpected shape refunded (stays 11)
  audit rows only for successes (11)
Phase 6 hardening + gate/SSRF, Phase 8, Phase 9 atomic-caps,
  Phase 10 intent suites re-pointed at Phase 11 candidate: ALL PASS
node tests-phase4-p1/b2-b4-ratelimit.test.mjs   32/32
node tests-phase4-p1/r6-projects.test.mjs        76/76
cd beyond-x/app && npm test                     13/13 suites
npm run build                                   exit 0 (425.74 kB/gzip 128.34)
npm run test:smoke                              2/2 read-only health
node --check gateway source + phase11 candidate OK
```

## 6. One combined batched push manifest (prepared, NOT pushed)

Updated combined batch: Phase 6–11, **27 files, one connector
batch, one Allow card** when arman decides — never repeated small
pushes, and not while the existing Phase 6 card is undecided.
Staged hash-verified at `phase4-release-staging/phase6-11-combined/`
+ `phase4-release-staging/phase6-11-combined-paths.bin` (earlier
stagings left untouched):

- Phase 6–10 (25): as in `phase10-active-project-intent.md` §5.
- Phase 11 (2): `beyond-x/docs/phase11-images-cap.md`,
  `beyond-x/tests-phase11/gateway-images-usage.test.mjs`
  (4,989 B; publishsourcefiles-eligible in size, but kept in the
  one batch so the phase is not split across routes).

Route choice: one batched connector push (several files exceed the
~4,957-char publishsourcefiles limit). Publishsourcefiles remains
the no-card route for future eligible small text files. Never used
to bypass a denied/stopped approval. Gateway/backend sources stay
deploy artefacts off-repo, as before. App tree has zero changed
files this phase.

## 7. Deploy / rollback sequence (parent executes after Allow)

1. Gateway only (backend unchanged): deploy
   `gateway/gateway-phase11-candidate.js`. `image_usage`
   self-creates via `ensureSchema`. Verify `/health`, guest mint,
   one `/intent`, one benign v1 publishsourcefiles call, and one
   benign HMAC `/v1/images` call checking
   `x-beyond-image-used-today` increments and
   `x-beyond-image-daily-cap: none`.
2. Rollback: redeploy Phase 10 candidate `b87936d9…`;
   `image_usage` may be left in place (additive).
3. One combined batched repo push per §6.
4. No APK, no workflow enable/dispatch.

## 8. Remaining risks

- The route remains uncapped by design until measured use supports
  Option A/C numbers; a compromised/buggy signer can still drain
  the shared neuron pool within a day (replay cannot).
- klein-4b neuron cost is unmeasured locally; the counter records
  klein request counts so the rate can be derived against the
  account pool before any neuron ceiling is set.
- Counter is best-effort on store failure (header `unknown`);
  worker death between count and provider result can leave one
  counted-but-failed generation. Both are observability-grade,
  never admission bypasses.
- V1 HMAC still does not bind method/path until the artifact signer
  moves to v2 (Phase 8 transition plan); single-use request ids +
  `.github` publish block contain impact meanwhile.
