# Phase 13 — Workflow Re-enable Readiness Audit (Code run + Games build)

Date: 2026-12-08 (Asia/Kabul). Status: **local/read-only audit only.**
Nothing enabled, dispatched, deployed, pushed, or built/distributed as APK.
`beyond-x-appbuild.yml` stays disabled until S-3 signing/isolation
decisions. No secrets in this report; keystore untouched.

## 1. Current state (verified read-only)

- Repo head at audit: `e2f212e49bd6c00f1b26a1dcde252026f8f1fe16`
  (`git ls-remote`, main).
- Workflow states via public GitHub API (read-only):
  `code-run.yml` **disabled_manually**, `games-build.yml`
  **disabled_manually**, `beyond-x-appbuild.yml` **disabled_manually**;
  `code-probe.yml`, `android.yml`, `test.yml`, `beyond-x-test.yml`,
  `beyond-x-react-test.yml`, `godot-proof.yml` active.
- Repo workflow files (raw fetch from main) are the compact fixed
  split-job versions, not byte-identical to the verbose local copies in
  `phase4-security/workflows/` (= `phase4-release-staging/workflows/`):
  - `.github/workflows/code-run.yml` sha256
    `c7a0e8785df7273b56d06a7cbf046ad5b716e962ef69cc2f1479519ba95585d9`
    (4,082 B; local verbose copy 6,739 B)
  - `.github/workflows/games-build.yml` sha256
    `da6c779ae4f1aea66e61dfff753b4388afe4cda6809a8d38877d7bb60dbc724c`
    (4,639 B; local verbose copy 8,101 B)
  Semantic equivalence was asserted when pushed (Phase 4); this audit
  re-verified the repo copies directly (§3), so readiness rests on the
  repo bytes, not on the local copies.

## 2. Permissions split (repo copies)

Both workflows: top-level `permissions: {}`, execution job
(`run`/`build`) `permissions: {}` with checkout
`persist-credentials: false`, no `github.token`/`GH_TOKEN` reference in
the execution job, inputs passed via `env:` only (no `inputs.*` in any
`run:`), anchored input validation (`^c[0-9a-z]+$` / `^g[0-9a-z]+$`,
language/command match, `..`/`//` rejected) in both jobs.

- Code run: user code copied to `/tmp/job`, run with
  `timeout 120 env -i …`; output JSON (incl. `syntax_status`,
  `type_check_status`, `import_check_status`) via 1-day artifact;
  publish job `contents: write`, no checkout, validates artifact
  size/shape/job_id/language before `gh release create`.
- Games build: Godot import/export in the token-free build job;
  ephemeral debug keystore generated on the runner (not the official
  key); publish job `contents: write`, `if: always()`, rejects
  symlinks / >512 MB artifacts, commits only `web/` export and
  releases web zip + game APK, or a diagnostics release on failure.
  Artifact content is never executed in publish. One asymmetry:
  publish checkout uses default `persist-credentials: true` — needed
  for its `git push`, and publish runs no guest code, so acceptable;
  note it so nobody "fixes" it blindly and breaks the push.

## 3. Local/static tests run

- `python3 phase4-security/test-workflows.py` — **ALL TESTS PASSED**
  (verbose local copies: permissions split, no `inputs.*` in `run:`,
  persist-credentials, token-free execution jobs, 9 validation cases).
- Static assertions against the **repo compact copies** fetched from
  main: YAML parses, top/execution `permissions: {}`, publish
  `contents: write` only, no `inputs.*` in `run:`, execution checkout
  `persist-credentials: false`, execution job token-free, and 4
  validation behaviour cases (accept legit; reject `c1;id`,
  `../main.py`, language/command mismatch) — **PASS**.

## 4. Gateway dispatch paths, auth, caps

Source: `gateway-modern-complete-DRAFT.js` (Phase 12 candidate line).

- `POST /api/v1/x/code/run`: guest-session auth only
  (`xXAuthOnly`, deliberately outside shared chat caps), python/
  javascript only, 1–20 files, ≤64 KB total, safe relative paths,
  gateway-derived job id + command (client never supplies shell).
  Atomic per-IP cap **20/day** counted before push/dispatch.
  Files pushed to `beyond-x/code-runs/<jobId>/` on main, then
  `code-run.yml` dispatched. **No global daily cap** on this route.
- `POST /api/v1/x/games/request`: full `xXGate` (guest session +
  shared 30/IP/day, 300/global/day with Phase 6 reserve/burst),
  description ≤500 chars, atomic per-IP cap **3/day** counted before
  the model call. Model only picks validated template parameters;
  gateway authors the Godot project, pushes it, dispatches
  `games-build.yml`.
- Dispatch token: GitHub App installation token scoped
  `{actions: write, contents: read}`; file pushes use a separate
  `{contents: write}` token (Phase 6 removed `workflows: write`).
  `/v1/builds` HMAC allowlist still names both workflows (bare
  filenames) — trusted-signer path, unchanged.

## 5. Blockers / risks before re-enable

No S-1-class blocker remains: guest code no longer shares a job with a
write token. Remaining items, in order:

1. **Unproven checkout under `permissions: {}`** (S-1 caveat, still
   open): first benign dispatch is the proof. If checkout fails on the
   public repo, fallback is execution-job `contents: read` +
   `persist-credentials: false` — never restore write.
2. **No `timeout-minutes` / concurrency in either workflow.** Code
   execution itself is capped at 120 s, but a hung checkout/publish or
   Godot/sdkmanager step can occupy a runner up to the 6 h default;
   parallel guest runs are unbounded across IPs. Recommend adding
   `timeout-minutes` (code run 10 / publish 5; games build 30 /
   publish 10) and a modest concurrency group before or with
   re-enable. This is a workflow-file change = one more batched push,
   not a dispatch blocker if arman accepts the exposure for the first
   benign test.
3. **No global code-run cap + guest files land on public main.**
   20/day/IP with rotating IPs can still burn Actions minutes and
   pollute the public repo with code-run dirs/releases (guest code is
   world-readable). Games route is bounded by the global gate; code
   route is not. Longer-term: global cap and/or move execution off
   this repo (S-1 §5). Accept explicitly or add a global cap first.
4. **Actions pinned by major tag, not SHA** (`checkout@v4`,
   `upload/download-artifact@v4`, `setup-java@v4`,
   `setup-android@v3`, third-party `chickensoft-games/setup-godot@v2`).
   Publish jobs run `download-artifact@v4` with a write token, so a
   compromised action there is the residual supply-chain path.
   SHA-pinning needs verified SHAs; do it as its own change.
5. Minor correctness: re-running a code-run job id fails at
   `gh release create` (tag exists); games publish
   `download-artifact` can fail if the build produced no artifact
   (`if-no-files-found: ignore` on upload), losing the diagnostics
   release. Neither blocks a benign first dispatch.

## 6. Benign dispatch test plan (parent executes, one at a time)

Order: Code run first (smaller, faster), Games second, appbuild never
in this phase. Enable exactly one, test, then decide on the next.

1. Enable `code-run.yml` only. One benign dispatch through the real
   gateway route (guest session → `POST /api/v1/x/code/run`,
   `main.py` printing a fixed line). Verify: run job shows
   `permissions: {}`, checkout succeeds, publish creates
   `code-run-<jobId>` pre-release, gateway status reaches `done`
   with exit_code 0 and syntax passed. Then one negative check only
   if needed (syntax-error file → `failed`, not fake done).
2. If checkout under `permissions: {}` fails: disable again, apply
   the `contents: read` + `persist-credentials: false` fallback in
   one batched push, re-test once. Do not restore write.
3. Enable `games-build.yml`. One benign dispatch via
   `POST /api/v1/x/games/request` with a simple Pashto description.
   Verify: build job token-free, web export committed under
   `beyond-x/games/<id>/web`, release with web zip + game APK,
   gateway status `ready` with play/APK URLs. Confirm the game APK
   is signed by the ephemeral runner debug key, not the official
   cert.
4. Record run ids, release tags, and outcomes in the phase report
   update; only then leave both enabled.

## 7. Rollback / disable steps (exact)

- Disable: GitHub → repo → Actions → workflow → `···` → Disable
  workflow (or parent-approved API equivalent:
  `PUT /repos/aramnarmani408-bit/beyond-stage0-proof/actions/workflows/<file>/disable`).
  Disabling stops new dispatches; in-flight runs finish or can be
  cancelled from the run page. Gateway routes then fail visibly
  (dispatch error → 502 / job `failed`), no silent fake success.
- No data rollback needed: code-run dirs, game dirs, and pre-releases
  created by benign tests are inert; delete only on arman's order.
- Workflow-file rollback: previous fixed copies are in
  `phase4-security/workflows/`; the pre-fix vulnerable versions must
  never be restored.

## 8. Push manifest

This report joins the accumulated batched push with Phase 12
(one connector batch, prepared not pushed):
`phase4-release-staging/phase12-13-combined/` +
`phase12-13-combined-paths.bin` — Phase 12 report + 2 tests, plus
`beyond-x/docs/phase13-workflow-readiness.md`. No workflow files in
this batch (repo copies already live); timeout/concurrency/SHA-pin
changes, if approved, ride a later single batch. Never bypass a
denied/stopped approval.
