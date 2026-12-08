# Phase 16 — Games + Appbuild Global Caps / Public-Exposure Minimization (local only)

Date: 2026-12-08 (Asia/Kabul). Status: **implemented and verified
locally only. Nothing deployed, pushed, enabled/dispatched, or
built/distributed as APK. No approval card triggered.** Phase 15
candidate preserved byte-identical as rollback. Backend unchanged.
No secrets in this report; keystore untouched. Workflow-file push
remains blocked — not retried. The appbuild workflow remains
disabled (S-3); this phase only bounds gateway dispatch attempts.

Governing direction noted (arman, no scope change here): within the
existing organized plan, the build experience follows Lovable as
inspected live — Dashboard, Project Workspace, Chat/Preview/Code,
Build/Chat/Plan, Visual Editing, Database, Version History,
Publish/Deploy; useless systems are removed; BEYOND X advantages
stay: Pashto, APK+Web, light A10 performance.

## 1. Audit — semantics before this phase

Source: `gateway-modern-complete-DRAFT.js` (Phase 15 line), Phase 13
readiness audit, Phase 15 report (code-run pattern).

- `POST /api/v1/x/games/request`: shared chat gate + guest session,
  description 1–500 chars, model picks validated template params
  only (never code). Atomic per-IP cap **3/day** counted before the
  model call/push/dispatch. **No global cap**: rotating IPs could
  burn unbounded Godot+Android Actions runs (30 min timeout each)
  and pollute the public repo. Files pushed to
  `beyond-x/games/<id>/` on public `main`, then `games-build.yml`
  dispatched. Status route is guest-authenticated; the play route
  is public for ready games (iframe cannot send a Bearer token),
  scoped to `index.*` export files of a ready game.
- Game id was `g` + base36 timestamp + **~20-bit** random suffix
  (4 base36 chars) — guessable around a known time, exposing the
  public path, release tags, status and play URL of other guests'
  games. Commit subject repeated the full path
  (`BEYOND X game: beyond-x/games/<id>/<file>`).
- `POST /api/v1/x/app-builds`: guest-session auth, explicit
  reviewed-project authorization + idempotency requestId (retry
  returns the same build before quota), 1–20 files ≤500 KB total,
  `index.html` required. Atomic per-IP cap **3/day** before
  push/dispatch. **No global cap**. Files pushed to
  `beyond-x/appbuilds/<buildId>/` on public `main` via
  `xCodePushFile`, whose Phase 15 generic subject read
  `BEYOND X code run` — misleading for app builds. Build id was
  `ab` + 12 biased base36 chars (~48-bit, from 6 bytes); the status
  route regex required exactly 12 chars. Success usage reported
  `used_global: null`.
- Cap-store DB errors on both routes propagated as unhandled 500s
  (fail-closed in effect, not deliberate).

## 2. Implemented

- **Global daily caps 15/day** for both games
  (`X_GAMES_GLOBAL_DAILY_MAX`) and appbuild
  (`X_APPBUILD_GLOBAL_DAILY_MAX`), in addition to the unchanged
  per-IP 3/day. 15 = five full per-IP quotas (same ratio as Phase
  15 code-run 100 = 5×20); personal use is preserved — one IP can
  still use its full 3/day.
- **Atomic both-or-neither admission**: new shared `xDailyCap`
  helper (table name is an internal constant only) uses one UPDATE
  over the ip row and the `*` global row gated on a MATERIALIZED
  snapshot, same pattern as `xCodeCap`/`xXGateCount`. A global
  rejection never consumes per-IP quota and vice versa; rejected
  attempts increment neither counter. Counted before
  model/push/dispatch, as before. `*` can never be a client ip
  (sanitized to `unknown`).
- **Fail-closed**: cap-store DB error → 503 (`game request limit
  unavailable` / `APPBUILD_LIMIT_UNAVAILABLE`), nothing
  pushed/dispatched. Distinct 429s for per-IP vs global scope on
  both routes, carrying `used` + `used_global`. Appbuild success
  usage now reports the real `used_global`.
- **Id entropy → 128 bits** on both routes (16 random bytes, 32
  hex chars). Game id stays `^g[0-9a-z]+$` (author validation
  widened 32→64 chars; workflow/status/play regexes already
  unbounded). Build id is `ab` + 32 hex; the status regex accepts
  `{12,32}` so pre-Phase-16 build ids keep working. The public
  path / release tag / status handle is no longer guessable.
- **Generic commit subjects**: games pushes now commit as
  `BEYOND X game` (was the full guest path); `xCodePushFile` takes
  a message parameter and appbuild pushes commit as
  `BEYOND X app build` (was `BEYOND X code run`). File paths
  themselves are unchanged (workflows depend on them).

## 3. Public-exposure minimization — design (not implemented)

Same position as Phase 15 §3: guest game/appbuild files on public
`main` remain world-readable, including in git history after any
later deletion. Gateway-only changes cannot make them private; the
complete fix is moving execution off the public repo (private
execution repo / non-GitHub runner, S-3 isolated template for user
APKs). Bounded retention deletion is destructive and needs arman's
explicit order. Until then, guests must be told builds are public;
that app copy is a product decision for arman/parent. Entropy +
generic subjects reduce discoverability, not readability.

## 4. Candidate and hashes

Generated mirroring `rebuild-canonical.sh` (source as
`worker-src.js`, `@cloudflare/puppeteer@2.0.1`, gateway esbuild
0.28.2).

- `gateway/gateway-phase16-candidate.js`
  `33754dce8d61529ecaadbf931f3828d53fa3580f04d75df8ffe804d38eca5522`
  (1,281,781 B)
- `gateway-modern-complete-DRAFT.js` (editable source)
  `8f6ca8430ce8113a010224e297d04b0a156a80b8d65de96acfc1c478890c4bd8`
- `gateway/gateway-phase15-candidate.js` (rollback, unchanged)
  `8d03a85719833a4ec9b79f9c0818aec9563d2b88e4b7a0af2bec419abb5e3f25`
- `tests-phase16/gateway-games-appbuild-caps.test.mjs`
  `50d3096b897cb9f6cc0d2a616be136d0c4bb9e14f98c70b3b22a08ed4e1e48ad`
- Backup (do not push/deploy):
  `gateway-modern-complete-DRAFT.pre-phase16-2026-12-08.js`
- Route-literal set identical Phase 15 → Phase 16 (52/52, none
  added/removed). Backend unchanged
  (`f02f640574cb7bb614997009709cfbf433b92624318aae027f262bb2a8f4600e`).

## 5. Verification (local, 2026-12-08)

```text
node tests-phase16/gateway-games-appbuild-caps.test.mjs  ALL PASS (26)
  games unauth 401; invalid description 400 before counting
  games per-IP race 2/3 (global 5): 1 admitted, 9 ip-429,
    ip=3, global +1 only; id ^g[0-9a-z]+$ 128-bit suffix;
    4 files generic subject; dispatch game_id matches
  games global race 14/15 distinct IPs: 1 admitted, 9 global-429,
    global=15, rejected IPs increment neither counter
  appbuild per-IP race 2/3 (global 5): 1 admitted (201), 9 ip-429,
    ip=3, global +1; build id ab+32hex; used_global reported;
    generic subject; dispatch build_id matches; status accepts id
  appbuild global race 14/15 distinct IPs: 1 admitted,
    9 global-429, global=15, rejected IPs at 0
  cap-store failure both routes 503 fail-closed,
    nothing pushed/dispatched
Phase 15 code-run suite on Phase 16 candidate    ALL PASS
Phase 12 DNS-rebinding suite on Phase 16 candidate   ALL PASS
Phase 12 atomic-caps suite on Phase 16 candidate     ALL PASS
Phase 10 active-project intent on Phase 16 candidate ALL PASS
Phase 11 images-usage suite on Phase 16 candidate    ALL PASS
node tests-phase4-p1/r6-projects.test.mjs            76/76
cd beyond-x/app && npm test                          13/13 suites
npm run build                                        exit 0
npm run test:smoke                                   2/2 read-only health
node --check gateway source + phase16 candidate      OK
```

Repointed regression copies live in `tests-phase16/*` (import line
only; assertions unchanged).

## 6. Accumulated batched push manifest (prepared, NOT pushed)

Staged hash-verified at `phase4-release-staging/phase12-16-combined/`
+ `phase12-16-combined-paths.bin` (Phase 12–15 batch plus this
phase's report + test = 12 files, one connector batch):

- `beyond-x/docs/phase12-dns-rebinding.md`
- `beyond-x/tests-phase12/gateway-dns-rebinding.test.mjs`
- `beyond-x/tests-phase12/gateway-atomic-caps-phase12.test.mjs`
- `beyond-x/docs/phase13-workflow-readiness.md`
- `beyond-x/docs/phase14-workflow-hardening.md`
- `beyond-x/tests-phase14/workflow-hardening.test.py`
- `beyond-x/docs/phase15-code-run-global-cap.md`
- `beyond-x/tests-phase15/gateway-code-run-global-cap.test.mjs`
- `beyond-x/docs/phase16-games-appbuild-caps.md`
- `beyond-x/tests-phase16/gateway-games-appbuild-caps.test.mjs`
- `.github/workflows/code-run.yml` — **held**: workflow-file push
  is blocked by the GitHub App workflows permission; do not retry
  until that permission exists. Split these two out of the batch
  if the rest is pushed first.
- `.github/workflows/games-build.yml` — **held**, same as above.

Gateway/backend sources stay deploy artefacts off-repo, as before.
Never bypass a denied/stopped approval.

## 7. Deploy / rollback sequence (parent executes)

1. Gateway only (backend unchanged): deploy
   `gateway/gateway-phase16-candidate.js`. Verify `/health`, guest
   mint, one `/intent`; games/appbuild dispatch proof only if the
   workflows are separately re-enabled (appbuild stays disabled
   until S-3). Rollback: Phase 15 candidate `8d03a857…`; the `*`
   counter rows are additive and may stay.
2. One accumulated batched repo push per §6 (workflow files held
   until the workflows permission exists).
3. No APK, no workflow enable/dispatch in this phase.

## 8. Remaining risks

- Guest game/appbuild files are still public on `main` + history
  until execution moves off the public repo (§3).
- Global caps are hard daily ceilings: 15 game builds and 15 app
  builds per day across all users, then 429 until 00:00 UTC.
  Raise the constants deliberately if real usage approaches them;
  never delete counter rows to bypass.
- D1 MATERIALIZED-snapshot UPDATE proven on real SQLite (same
  pattern already live for the chat gate), not yet on live D1 for
  these two tables; first live dispatch after deploy is the proof.
  Failure mode is fail-closed 503/429, not cap bypass.
- Games status/play and appbuild status remain id-as-handle
  routes; 128-bit ids make enumeration infeasible, but anyone
  given an id can read status (and play a ready game). Owner-bound
  status needs registered identity on these routes — later phase.
