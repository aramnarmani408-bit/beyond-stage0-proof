# Phase 18 — Release-Gate Audit (Phases 4–17, local/read-only)

Date: 2026-12-08 (Asia/Kabul). Status: **audit only. Nothing deployed,
pushed, enabled/dispatched, or built/distributed as APK. No approval
card, spend, contact, deletion, or keystore action.**
Verdict: **NOT RELEASE READY.** Core app/backend/gateway work is
verified, but signing identity (S-2), user-APK isolation (S-3),
A10 proof, workflow re-enable proof, and account/privacy residuals
remain open. Evidence below; missing evidence is marked BLOCKED,
never assumed.

## 1. Gate table

| Gate | Verdict | Evidence |
|---|---|---|
| App tests | PASS | Re-run this audit: `npm test` in `beyond-x/app` — 13/13 suites passed (incl. Phase 10 hint suite). Build exit 0 last recorded Phase 10 (425.74 kB/gzip 128.34); not re-run here (read-only audit). |
| Backend tests | PASS | Re-run: R-6 projects 76/76, B-2/B-4/rate-limit 32/32, Phase 17 privacy-residuals ALL PASS (14). |
| Gateway tests | PASS (local) | Re-run: Phase 16 games/appbuild caps ALL PASS, Phase 17 suite ALL PASS. Recorded: Phase 6 hardening 25/25, gate/SSRF 18/18, intent 11/11; Phase 8 14; Phase 9 race 18; Phase 10 intent 15; Phase 11 images 10; Phase 12 DNS-rebinding 22 + atomic caps; Phase 15 code-run cap 16. |
| Workflow static tests | PASS (local) | Re-run: `phase4-security/test-workflows.py` ALL TESTS PASSED; Phase 14 hardening suite on staged exact files ALL TESTS PASSED (70 PASS). |
| Live health | PASS | This audit, read-only: backend `/health` ok (`has_admin:true`); gateway `/health` ok. |
| Live intent | PARTIAL / BLOCKED fresh proof | This audit: unauthenticated `POST /api/v1/x/intent` → 401 (route present, auth enforced). Authenticated Pashto intent last live-verified at Phase 10 deploy (`edit_existing:true`); a fresh authenticated probe mints a guest session (a write), outside this read-only audit — not re-proven here. |
| Repo head / pushed files | PASS with one held set | `git ls-remote` main = `63d72230a4f96de96746d489bee87526201d994f`. Tree (876 entries, not truncated) contains Phase 6/8/9/10/11/12/13/14/15/16/17 docs and Phase 6–17 test files; Phase 6–11 push recorded at `e2f212e4…` (27 files, sync record). Held: Phase 14 workflow files are NOT in repo (see workflow permission blocker). |
| Deployed gateway = latest candidate | BLOCKED / unproven | Live worker-get length 1,281,257 vs Phase 16 candidate 1,281,781 B (multipart overhead is positive, so live script is smaller than Phase 16 candidate) and Phase 15 candidate 1,279,749 B. Length alone cannot prove which candidate is live; Phase 16 deploy is therefore NOT claimed. Backend live length 88,475 vs Phase 17 worker 88,668 B and pre-Phase-17 88,211 B — consistent with pre-Phase-17 backend + multipart overhead; Phase 17 backend deploy NOT claimed. Parent must confirm deploy state from deployment records, not lengths. |
| Disabled dangerous workflows | PASS (containment) | GitHub API this audit: `code-run.yml`, `games-build.yml`, `beyond-x-appbuild.yml` all `disabled_manually`. Other workflows active. |
| Workflow re-enable readiness | BLOCKED | Phase 13: checkout under `permissions:{}` unproven until one benign dispatch per workflow (not done). Phase 14 hardening (timeouts/concurrency/SHA pins) verified locally only; its workflow files are not pushed (permission blocker) — remote code-run/games hashes are still the Phase 4 compact fixed copies (`c7a0e878…` / `da6c779a…`), not Phase 14 (`2c8d3327…` / `4f207ad8…`). |
| Workflow permission blocker | BLOCKED | Phase 15/16 reports: workflow-file push blocked by GitHub App workflows permission; not retried. Until that permission exists, Phase 14 workflow hardening cannot land. |
| S-1 guest code + write token | PASS (contained) | Split-job workflows pushed Phase 4, execution jobs token-free, all three workflows disabled; Phase 13 re-verified repo copies; Phase 15/16 added global caps + generic commit subjects (local; deploy unproven per above). |
| S-2 exposed signing keystore | FAIL / BLOCKED on arman | `beyond-x/android/debug.keystore.b64` still present in public repo tree at head `63d72230…` (name only; content not fetched). No rotation done; option A/B decision reserved for arman. Deletion alone would not remediate. |
| S-3 user-APK identity | FAIL / BLOCKED on arman | Appbuild workflow disabled (containment PASS), isolated template prototype local + pushed (Phase 7, static tests 21/21), draft workflow not installed, no dedicated user-apps key, no Gradle/APK proof. Signing/delivery decisions reserved. |
| A10 proof | BLOCKED | No A10 visual/tap proof on record for Dashboard/Workspace/preview/React timing/account sync (Phase 4 closure + workspace-prototype: outstanding). Headless shots are explicitly not A10 proof. |
| Account/privacy residuals | FAIL / BLOCKED on arman | Phase 17: account deletion orphans projects/files/messages (truthfully declared), old audit rows may contain emails, legacy broadcasts read-for-all, no retention purge beyond rate_limits 90d. Cascade/backfill plans written; destructive decisions reserved. Phase 17 audit-email redaction guard is local; deploy unproven. |
| Images cap | PARTIAL | Phase 11 observability counter local/pushed; `/v1/images` still has no admission cap by design pending measured use. |
| DNS rebinding | PARTIAL | Phase 12 DoH fail-closed mitigation local/pushed; residual TOCTOU between check and fetch remains (documented). Deploy unproven per length check. |
| HMAC v1 retirement | BLOCKED | v2 accepted, v1 still accepted; artifact signer transition not done. Replay store + `.github` publish block contain impact. |
| APK / distribution | BLOCKED by rule | No complete-release APK; arman's rule: APK only when everything complete, personal, not shared. Debug APK from `63180e96` is not a release. |

## 2. Separate tracks — not conflated, not release gates here

- **OMNIFORGE:** separate private system; Phase F blocked on Manus
  credits (check scheduled ~17:30 Kabul 2026-12-08). Its state does
  not block or prove BEYOND X release.
- **Pashto ASR v5:** separate track; blocked on arman's HF token /
  Kaggle secret setup; E2 gate ≤0.20 not met (v4 0.495). Not a
  BEYOND X release gate and must not be merged into this verdict.
- **BEYOND BRAIN:** Phase 0 design/research only; not started.

## 3. What must happen before any release claim

1. Arman decisions: S-2 signing option + key custody; S-3 user-apps
   signing/delivery; account-deletion cascade + orphan/audit/
   broadcast/retention choices (Phase 17 §7).
2. Confirm actual deployed gateway/backend candidate from deployment
   records; deploy Phase 16 gateway + Phase 17 backend if not live,
   with benign probes (health, authenticated intent, one gated call).
3. GitHub App workflows permission, then one batched push of Phase 14
   workflow files; benign dispatch proof one workflow at a time
   (Phase 13 §6) before any re-enable; appbuild stays disabled until
   S-3 signing/isolation exist.
4. A10 visual/tap proof on arman's phone.
5. Only then: complete-release APK decision by arman.

## 4. Manifest (prepared, NOT pushed)

| Local file | Repo path |
|---|---|
| `phase18-release-gate-audit.md` | `beyond-x/docs/phase18-release-gate-audit.md` |

Staged hash-verified at `phase4-release-staging/phase18/` with
`phase4-release-staging/phase18-paths.bin`. One batched connector
push later with any accumulated files; do not push now. Never bypass
a denied/stopped approval.
