# Phase 14 — Workflow Hardening (Code run + Games build, local only)

Date: 2026-12-08 (Asia/Kabul). Status: **implemented and verified
locally only.** Nothing deployed, pushed, enabled, dispatched, or
built/distributed as APK. `beyond-x-appbuild.yml` unchanged and stays
disabled. Basis: Phase 13 readiness audit §5 items 2, 4, 5.

## 1. Changes (both workflows)

- **Bounded timeouts** (Phase 13 recommendation): code-run `run` 10 /
  `publish` 5 minutes; games `build` 30 / `publish` 10 minutes.
  A hung checkout/Godot/publish can no longer occupy a runner up to
  the 6 h default. Games publish is `if: always()`, so a build
  timeout still produces the diagnostics release.
- **Concurrency that cannot cancel a legitimate publish:** workflow
  group keyed by the validated id input
  (`code-run-${{ inputs.job_id }}` / `games-build-${{ inputs.game_id }}`)
  with `cancel-in-progress: false`. Only duplicate dispatches of the
  same id serialize (protecting publish from a duplicate-tag race);
  a running or queued publish is never cancelled, and distinct ids
  still run in parallel. A single global group was rejected: GitHub
  keeps only one pending run per group, so a global group could drop
  legitimate queued jobs. This does **not** bound total parallelism
  across ids — that remains the gateway global-cap decision
  (Phase 13 §5.3), unchanged here.
- **Idempotent publish (duplicate release tag):** every
  `gh release create` is now guarded by `gh release view` for the
  same tag; a re-run keeps the first publish and exits 0 instead of
  failing on the existing tag. First result stands; assets are never
  overwritten (`--clobber` deliberately not used).
- **Games diagnostics edge:** publish `download-artifact` is
  `continue-on-error: true`, and the failure branch does
  `mkdir -p artifact` before writing the diagnostics placeholder.
  If the build produced no artifact, the diagnostics release is
  still created. The success branch still re-checks
  `artifact/web/index.html`, wasm/pck and the APK and fails visibly
  if missing, so a missing artifact cannot fake success. (Verified:
  the size/symlink check on a missing `artifact/` dir sums 0.)
- **SHA-pinned actions, verified SHAs only:** every `uses:` in both
  workflows is pinned to a full commit SHA, resolved 2026-12-08 via
  read-only `git ls-remote` of the action repos' major-tag refs
  (lightweight tags pointing at these commits; nothing invented):
  - `actions/checkout@11d5960a326750d5838078e36cf38b85af677262` (v4)
  - `actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02` (v4)
  - `actions/download-artifact@d3f86a106a0bac45b974a628896c90dbdf5c8093` (v4)
  - `actions/setup-java@cf277c60eb25467037889841efdb72551f06f6c3` (v4)
  - `android-actions/setup-android@9fc6c4e9069bf8d3d10b2204b1fb8f6ef7065407` (v3)
  - `chickensoft-games/setup-godot@ac93246ea68518a384c1c280a496e5989341f2f6` (v2)
  This closes the residual supply-chain path in publish jobs
  (Phase 13 §5.4) for these two workflows. Pins freeze updates:
  bump deliberately with freshly verified SHAs.
- **Unchanged, re-asserted:** top-level `permissions: {}`, execution
  job `permissions: {}` + checkout `persist-credentials: false` +
  no token reference, publish `contents: write` only, inputs via
  `env:` only (no `inputs.*` in any `run:`), anchored id/language/
  command validation, games publish checkout credential note from
  Phase 13 §2 still applies.

## 2. Files

Exact repo files prepared from the compact copies that match the
live repo bytes (Phase 13 §1), minimal diff:

- `phase4-release-staging/phase14/.github/workflows/code-run.yml`
  (4,474 B) sha256
  `2c8d3327663b93cc9df24ef8cd4658a16388493b91e130543e6ff2090c58403d`
  (was `c7a0e878…`, 4,082 B)
- `phase4-release-staging/phase14/.github/workflows/games-build.yml`
  (5,587 B) sha256
  `4f207ad8ec99d6b9d38003ae544982c92fac21ff2c17357e1703ce3c72d50878`
  (was `da6c779a…`, 4,639 B)

Verbose local sources updated identically and kept in sync
(`phase4-security/workflows/` =
`phase4-release-staging/workflows/.github/workflows/`, byte-identical):

- `code-run.yml` sha256
  `3772cf1484826b3a11a01dacfdd2eb079652739043ba4cf0ee64da27fb902860`
  (was `4c2d827f…`)
- `games-build.yml` sha256
  `12f503192bd49140cb361e7d93b175dd096b8bf02195176d0496129023849fd8`
  (was `4b5eb580…`)

Appbuild untouched: verbose `43feef48…`, compact `0ab728d7…`
(same hashes as before this phase).

New test: `tests-phase14/workflow-hardening.test.py` (4,911 B)
sha256 `8f12836b3f5b40efe58a810cb90a0d5360e269d3610c45941aab6fdcdb3d4b41`.

Note caught during this phase: a `# v4` comment inside a YAML flow
mapping (`- {uses: …, # v4, with: …}`) comments out the rest of the
line and breaks parsing. Compact games pins therefore carry no
inline version comments; versions are recorded in a header comment
and in §1 above. The Phase 14 test parses both files, so this class
of error now fails locally.

## 3. Verification (local, 2026-12-08)

```text
python3 tests-phase14/workflow-hardening.test.py \
  phase4-release-staging/phase14/.github/workflows
  ALL TESTS PASSED (70 PASS, 0 FAIL)   # exact repo files
python3 tests-phase14/workflow-hardening.test.py \
  phase4-security/workflows
  ALL TESTS PASSED (80 PASS, 0 FAIL)   # verbose sources
python3 phase4-security/test-workflows.py
  ALL TESTS PASSED                     # S-1 suite, incl. appbuild
```

Assertions cover: YAML parses, permissions split, per-id concurrency
with `cancel-in-progress: false`, exact timeouts, every `uses:`
SHA-pinned to the §1 values, execution checkout
`persist-credentials: false`, execution job token-free, no
`inputs.*` in `run:`, every run script `bash -n` clean, release
create guarded by release view, games download `continue-on-error`
+ diagnostics placeholder. No dispatch was made; live behaviour
(incl. checkout under `permissions: {}`, Phase 13 §5.1) remains
unproven until the benign dispatch plan runs.

## 4. Accumulated Phase 12–14 one-batch push manifest

Prepared, **not pushed**: `phase4-release-staging/phase12-14-combined/`
+ `phase12-14-combined-paths.bin` (8 files, hash-verified copies,
one connector batch — workflow files cannot ride publishsourcefiles,
which blocks `.github/` paths):

| Repo path | Source |
|---|---|
| `beyond-x/docs/phase12-dns-rebinding.md` | Phase 12 |
| `beyond-x/tests-phase12/gateway-dns-rebinding.test.mjs` | Phase 12 |
| `beyond-x/tests-phase12/gateway-atomic-caps-phase12.test.mjs` | Phase 12 |
| `beyond-x/docs/phase13-workflow-readiness.md` | Phase 13 |
| `beyond-x/docs/phase14-workflow-hardening.md` | this report |
| `.github/workflows/code-run.yml` | Phase 14 exact repo file |
| `.github/workflows/games-build.yml` | Phase 14 exact repo file |
| `beyond-x/tests-phase14/workflow-hardening.test.py` | Phase 14 |

Pushing the workflow files does not enable them; enable/dispatch
stays with the Phase 13 §6 benign plan, one workflow at a time.
Never bypass a denied/stopped approval.

## 5. Remaining risks

- Total parallel guest runs across ids are still unbounded by the
  workflows; per-IP caps exist, the code-run global cap decision
  (Phase 13 §5.3) is still open.
- A third duplicate dispatch of the same id cancels the *pending*
  duplicate (GitHub one-pending-per-group); the running publish is
  unaffected and the first result stands.
- Idempotent publish trusts an existing release tag: if a first
  publish somehow created a release without its asset, a re-run
  keeps it. Check the asset in the benign dispatch test.
- Games build timeout 30 min may cut a slow first sdkmanager/Godot
  run; publish still emits diagnostics. Raise only on evidence.
- SHA pins need deliberate, verified bumps; appbuild and other
  workflows still use major tags (out of this phase's scope).
