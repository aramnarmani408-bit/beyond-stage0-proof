# Phase 15 — Code-Run Global Cap + Public-Exposure Minimization (local only)

Date: 2026-12-08 (Asia/Kabul). Status: **implemented and verified
locally only. Nothing deployed, pushed, enabled/dispatched, or
built/distributed as APK. No approval card triggered.** Phase 12
candidate preserved byte-identical as rollback. Backend unchanged.
No secrets in this report; keystore untouched. Workflow-file push
remains blocked by the GitHub App workflows permission — not retried.

## 1. Audit — code/run semantics before this phase

Source: `gateway-modern-complete-DRAFT.js` (Phase 12 candidate line),
Phase 13 readiness audit §4–§5.3.

- `POST /api/v1/x/code/run`: guest-session auth only (`xXAuthOnly`,
  deliberately outside shared chat caps), python/javascript only,
  1–20 files, ≤64 KB total UTF-8, safe relative paths, duplicate
  paths rejected, gateway-derived job id + command (client never
  supplies shell). Validation/auth run before any counting.
- Atomic per-IP cap **20/day** counted before push/dispatch.
  **No global daily cap**: rotating IPs could burn unbounded
  Actions minutes and pollute the public repo.
- Guest files are pushed to `beyond-x/code-runs/<jobId>/` on public
  `main` (contents:write App token), then `code-run.yml` is
  dispatched (actions:write token). Result returns via the job's
  public pre-release asset; status route is guest-authenticated and
  the job id is the only handle.
- Job id was `c` + base36 timestamp + **32-bit** random suffix —
  guessable/enumerable around a known time, exposing the public
  path, release tag, and status of other guests' runs.
- Commit subject repeated the full guest path
  (`BEYOND X code run: beyond-x/code-runs/<jobId>/<file>`).

## 2. Implemented

- **Global daily cap 100/day** (`X_CODE_GLOBAL_DAILY_MAX`) across
  all IPs, in addition to the unchanged per-IP 20/day. Personal use
  is preserved: one IP can still use its full 20/day; five full IPs
  exhaust the global ceiling. Each run is a full Actions run +
  public-repo writes, so 100 bounds worst-case daily burn.
- **Atomic both-or-neither admission**: `xCodeCap` now uses one
  UPDATE over the ip row and the `*` global row gated on a
  MATERIALIZED snapshot (same pattern as `xXGateCount`). A global
  rejection never consumes per-IP quota and vice versa; rejected
  attempts increment neither counter. Counted before push/dispatch,
  as before. `*` can never be a client ip (sanitized to `unknown`).
- **Fail-closed**: cap-store DB error → 503
  `code run limit unavailable`, nothing pushed/dispatched (was an
  unhandled 500). Distinct 429s: per-IP
  `daily code run limit reached (20/day)` vs global
  `daily code run limit reached for all users (100/day) — try again
  tomorrow`; both carry `used` + `used_global`. Success usage now
  reports the real `used_global` (was `null`).
- **Job-id entropy 32 → 128 bits** (16 random bytes, 32 hex chars).
  Still matches the workflow's `^c[0-9a-z]+$` validation and the
  status route regex; result retrieval unchanged. The public path /
  release tag / status handle is no longer guessable from timing.
- **Generic commit subject**: `BEYOND X code run` — the guest path
  (job id + user filename) is no longer repeated in the public
  commit subject. File paths themselves are unchanged (imports and
  the workflow depend on them).

## 3. Public-exposure minimization — design (not implemented)

Guest code on public `main` remains world-readable, including in
git history after any later deletion. Gateway-only changes cannot
make it private; the real fixes, in order of strength:

1. **Move execution off the public repo** (Phase 13 §5.3 / S-1 §5):
   private execution repo or non-GitHub runner; gateway keeps
   result retrieval via D1. This is the only complete fix.
2. **Bounded retention**: delete `code-runs/<jobId>/` and the
   pre-release after terminal status + a short window. Reduces
   casual exposure only — history/clones keep the content — and is
   a destructive operation needing arman's explicit order; not
   implemented here.
3. Already present and kept: 64 KB / 20-file content limits, safe
   paths, no client shell, split-job workflow with token-free
   execution (Phase 4/14), 1-day output artifact.

Until (1), guests must be told code they run is public; the app
copy for that warning is a product decision for arman/parent.

## 4. Candidate and hashes

Generated mirroring `rebuild-canonical.sh` (source as
`worker-src.js`, `@cloudflare/puppeteer@2.0.1`, gateway esbuild
0.28.2).

- `gateway/gateway-phase15-candidate.js`
  `8d03a85719833a4ec9b79f9c0818aec9563d2b88e4b7a0af2bec419abb5e3f25`
  (1,279,749 B)
- `gateway-modern-complete-DRAFT.js` (editable source)
  `518b9e5dd32e197529eaa7a64f7612a9dfa082cce4e5939e7d68b9b62de7ac2d`
- `gateway/gateway-phase12-candidate.js` (rollback, unchanged)
  `354fcda24e850dca839c76e39c581adb68489f68b60d12b146376a0c7c064676`
- `tests-phase15/gateway-code-run-global-cap.test.mjs`
  `b6e7407d915b163f4ce4f28752f3517f0839bb180ba24bbd73bb04f505f5a9e2`
- Backup (do not push/deploy):
  `gateway-modern-complete-DRAFT.pre-phase15-2026-12-08.js`
- Route-literal set identical Phase 12 → Phase 15 (52/52, none
  added/removed). Backend unchanged.

## 5. Verification (local, 2026-12-08)

```text
node tests-phase15/gateway-code-run-global-cap.test.mjs  ALL PASS (16)
  unauth 401; unsafe path 400 before counting
  per-IP race 19/20: 1 admitted, 9 ip-429, ip=20, global +1 only
  job id ^c[0-9a-z]+$ with 128-bit suffix; push path + dispatch match
  commit subject generic, no guest path
  global race 99/100 distinct IPs: 1 admitted, 9 global-429,
  global=100, rejected IPs increment neither counter
  cap-store failure 503 fail-closed, nothing pushed/dispatched
Phase 12 DNS-rebinding suite on Phase 15 candidate   ALL PASS (22)
Phase 12 atomic-caps suite on Phase 15 candidate     ALL PASS (19)
Phase 10 active-project intent on Phase 15 candidate ALL PASS (16)
Phase 11 images-usage suite on Phase 15 candidate    ALL PASS (10)
node tests-phase4-p1/r6-projects.test.mjs            76/76
cd beyond-x/app && npm test                          13/13 suites
npm run build                                        exit 0
npm run test:smoke                                   2/2 read-only health
node --check gateway source + phase15 candidate      OK
```

Repointed regression copies live in `tests-phase15/*-phase15.test.mjs`
(import line only; assertions unchanged).

## 6. Accumulated batched push manifest (prepared, NOT pushed)

Staged hash-verified at `phase4-release-staging/phase12-15-combined/`
+ `phase12-15-combined-paths.bin` (Phase 12–14 batch plus this
phase's report + test = 10 files, one connector batch):

- `beyond-x/docs/phase12-dns-rebinding.md`
- `beyond-x/tests-phase12/gateway-dns-rebinding.test.mjs`
- `beyond-x/tests-phase12/gateway-atomic-caps-phase12.test.mjs`
- `beyond-x/docs/phase13-workflow-readiness.md`
- `beyond-x/docs/phase14-workflow-hardening.md`
- `beyond-x/tests-phase14/workflow-hardening.test.py`
- `beyond-x/docs/phase15-code-run-global-cap.md`
- `beyond-x/tests-phase15/gateway-code-run-global-cap.test.mjs`
- `.github/workflows/code-run.yml` — **held**: workflow-file push
  is blocked by the GitHub App workflows permission; do not retry
  until that permission exists. Split these two out of the batch
  if the rest is pushed first.
- `.github/workflows/games-build.yml` — **held**, same as above.

Gateway/backend sources stay deploy artefacts off-repo, as before.
Never bypass a denied/stopped approval.

## 7. Deploy / rollback sequence (parent executes)

1. Gateway only (backend unchanged): deploy
   `gateway/gateway-phase15-candidate.js`. Verify `/health`, guest
   mint, one `/intent`, and — only if code-run workflow re-enable
   is separately approved — one benign code run (new job-id length,
   `used_global` present). Rollback: Phase 12 candidate
   `354fcda2…`; the `*` counter row is additive and may stay.
2. One accumulated batched repo push per §6 (workflow files held
   until the workflows permission exists).
3. No APK, no workflow enable/dispatch in this phase.

## 8. Remaining risks

- Guest code is still public on `main` + history until execution
  moves off the public repo (§3); entropy + generic subject reduce
  discoverability, not readability.
- Global cap is a hard daily ceiling: 100 legitimate runs/day
  across all users, then 429 until 00:00 UTC. Raise the constant
  deliberately if real usage approaches it; never delete counter
  rows to bypass.
- D1 MATERIALIZED-snapshot UPDATE proven on real SQLite (same
  pattern already live for the chat gate), not yet on live D1 for
  this table; first live code run after deploy is the proof.
  Failure mode is fail-closed 503/429, not cap bypass.
- Parallelism across job ids is bounded by the global cap only in
  aggregate per day, not concurrently (Phase 14 concurrency note
  unchanged).
