# Phase 22 — Benign Dispatch Decision Packet (Code run, then Games)

Date: 2026-12-08 (Asia/Kabul). Status: **decision packet only, local.**
Nothing enabled, dispatched, pushed, deployed, or built/distributed as
APK. `beyond-x-appbuild.yml` stays disabled (S-3). Basis: Phase 13
readiness audit, Phase 14 workflow hardening, Phase 15/16 caps.

## 1. Exact permission needed from arman

Two separate, explicit yeses — never bundled, never inferred from
general autonomy (enabling a workflow opens a guest-triggerable
execution surface and writes to the public repo):

1. **Code run:** «code-run فعال کړه او یو benign test dispatch وکړه»
   — enable `code-run.yml` only, run exactly one benign dispatch
   through the real gateway route, verify, then stop and report
   before touching Games. This yes also covers the test's public
   writes: one `beyond-x/code-runs/<jobId>/` commit on main and one
   `code-run-<jobId>` pre-release, plus the Actions minutes.
2. **Games (only after Code run proof is reported):**
   «games-build فعال کړه او یو benign test dispatch وکړه» — enable
   `games-build.yml` only, one benign dispatch via the gateway,
   verify, report. Covers `beyond-x/games/<id>/` commit, web export
   commit, and one release (web zip + game APK signed with the
   ephemeral runner debug key — not the official cert, not
   distributed to arman as an app).

Leaving either workflow enabled after its test is part of the same
yes only if arman says so; default after a failed/unclear test is
disable again (§5). Appbuild is never part of either yes.

## 2. Preconditions (verify before asking / before enabling)

- Phase 14 workflow files pushed to main and byte-verified:
  `code-run.yml` sha256 `2c8d3327…`, `games-build.yml` `4f207ad8…`
  (timeouts, per-id concurrency, SHA-pinned actions, idempotent
  publish). Pushing does not enable; states remain
  `disabled_manually` until §3.
- Live gateway includes Phase 15/16 caps (code 20/IP + 100/global
  per day; games 3/IP + 15/global per day, atomic, fail-closed) —
  confirm deployed candidate before dispatch; if not deployed,
  deploy first under its own sequence, or do not dispatch.
- Gateway dispatch tokens scoped as audited: dispatch
  `{actions: write, contents: read}`, file push `{contents: write}`
  (no `workflows: write`).
- One workflow at a time; the other two stay disabled throughout.

## 3. Sequence — Code run first

1. Enable `code-run.yml` only (Actions → workflow → Enable, or
   parent-approved API `PUT …/actions/workflows/code-run.yml/enable`).
2. One benign dispatch through the real route: guest session →
   `POST /api/v1/x/code/run`, single file `main.py`:
   `print("beyondx-benign-ok")`. No network, no file writes, no
   imports beyond stdlib print. Gateway derives job id/command.
3. Expected proof, all required:
   - `run` job: `permissions: {}`, checkout with
     `persist-credentials: false` succeeds on the public repo
     (closes Phase 13 §5.1 — the one unproven point);
   - output JSON: `exit_code 0`, stdout exactly
     `beyondx-benign-ok`, `syntax_status passed`;
   - `publish` job (`contents: write` only) creates pre-release
     `code-run-<jobId>` with `run-output.json` asset present
     (check the asset, not just the tag — Phase 14 idempotent
     publish trusts an existing tag);
   - gateway status reaches `done` with the same values.
4. Optional single negative check only if arman agrees: syntax-error
   file → status `failed`, never fake `done`. Counts against caps.
5. Report run id, job id, release tag, proof results in Pashto.
   Stop. Games needs its own yes (§1.2).

## 4. Sequence — Games second (separate yes)

1. Enable `games-build.yml` only.
2. One benign dispatch via `POST /api/v1/x/games/request`, simple
   Pashto description, e.g. «یو ساده لوبه چې توپ پکې ټوپ وهي»
   (description ≤500 chars; model picks validated template params
   only, gateway authors the project).
3. Expected proof, all required:
   - `build` job token-free (`permissions: {}`, checkout
     `persist-credentials: false`), Godot import + web export +
     Android export succeed within 30 min timeout;
   - publish commits `beyond-x/games/<id>/web`, release contains
     web zip + game APK; APK cert is the ephemeral runner debug
     key, **not** the official `com.beyondx.app` cert;
   - gateway status `ready` with play/APK URLs; play route serves
     only `index.*` export files.
4. On build failure: publish (`if: always()`) must still emit the
   diagnostics release — that is a partial pass for publish, a
   fail for the build; report plainly, do not retry blindly.
5. Report run id, game id, release tag, cert check in Pashto.

## 5. Stop / disable rollback (exact)

- Any unexpected permission, token in execution job, checkout
  failure, missing asset, or fake success → disable that workflow
  immediately: Actions → workflow → `···` → Disable workflow, or
  `PUT /repos/aramnarmani408-bit/beyond-stage0-proof/actions/workflows/<file>/disable`.
  Disabling stops new dispatches; in-flight runs finish or are
  cancelled from the run page.
- Checkout under `permissions: {}` fails → disable, fallback is
  execution-job `contents: read` + `persist-credentials: false`
  in one batched push, re-test once. **Never restore write** to
  the execution job; never restore pre-fix workflow versions.
- Gateway routes then fail visibly (502 / job `failed`) — no
  silent fake success, no data rollback needed. Benign test dirs
  and pre-releases are inert; delete only on arman's order.
- Appbuild stays disabled regardless of outcome.

## 6. Risks (accepted explicitly by the yes, or do not proceed)

- Guest code/game files land on **public main**, world-readable
  including git history (Phase 15 §3); benign test content is
  harmless, but enabling opens this to all guests within caps.
- Actions minutes burn bounded by caps (code ≤100/day, games
  ≤15/day) and timeouts (10/5 and 30/10 min); rotating IPs cannot
  exceed the global ceilings once Phase 15/16 gateway is live.
- Parallel runs across distinct ids remain unbounded by workflow
  concurrency (per-id groups only) — bounded in practice by the
  daily caps above.
- SHA-pinned actions freeze updates; bump deliberately with
  verified SHAs. Games 30 min timeout may cut a slow first
  sdkmanager/Godot run; diagnostics release still appears.
- Idempotent publish keeps the first release for a tag; a tag
  without its asset would persist — hence the asset check in §3.3.

## 7. Push manifest (prepared, not pushed)

This packet only, one file, rides the next accumulated connector
batch: `phase4-release-staging/phase22/` +
`phase22-paths.bin` → `beyond-x/docs/phase22-benign-dispatch-packet.md`.
No workflow files in this batch. Never bypass a denied/stopped
approval; enable/dispatch never ride a push.
