# Phase 23 — NF37 Recount: Release Parts + Release Gate (local/read-only)

Date: 2026-12-08 (Asia/Kabul). Status: **recount only. Nothing deployed,
pushed, enabled/dispatched, or built/distributed as APK. No approval
card, spend, contact, deletion, or keystore action.**
Verdict: **NOT RELEASE READY. Release Gate NOT PASSED.**
Repo head verified this phase by `git ls-remote`:
`63d72230a4f96de96746d489bee87526201d994f` (main) — matches the head
Phase 18 audited. Phase 18–22 reports are local/staged, not in repo.

## 1. Exact counts (230 release parts)

Two conventions exist in the records; both are stated, neither is
hidden. Phase 4–22 evidence contains **no part-number reclassification
record** (searched: no phase report maps work to parts-list numbers),
so no part moves in this recount. Strengthened evidence is recorded
in §3; it does not silently change counts.

| Convention | BUILT/complete | PARTIAL | NOT BUILT | Total |
|---|---|---|---|---|
| A — "exists and works" | **220** | **10** | **0** | 230 |
| B — "fully complete" | **215** | **15** | **0** | 230 |

Derivation (every step sourced in
`first-update-remaining-parts-20261128.md`, sha256 `0a8fb6af…`):
219/9/2 (Nov 28) → #47 streaming BUILT + #65 PARTIAL (Dec 2, NF19)
→ A 220/10/0. Convention B: 213/15/2 (correction 3, parent-verified
Nov 29) → #208 complete (correction 5) → 214/14/2 → #47/#65 moves
→ **215/15/0**. The file's correction-5 line states the combined
result directly; the intermediate step above reconciles it.

Remaining parts:
- Convention A (10): #65 streaming-failure (timeout unproven),
  #172 Games Workspace, #189 Voice/ASR (E2 ≤0.20 not met),
  #190 Stage 7 Games, #193 Mobile Control, #194 NEON,
  #195 Living Universe, #216 Google login, #225 Scroll/UI tests,
  #227 Performance tests.
- Convention B adds (5): #15, #178, #217, #229, #230 — built in
  main function, named sub-gaps remain (e.g. #230 APK key scan on
  the actual release APK; #229 reinstall behaviour untested).

## 2. Release Gate (15 points) — recount

**3 MET / 9 PARTIAL / 3 NOT MET — unchanged** from the Gate record
(`beyond-x/test-programs-release-gate-record.md`, sha256 `92ef2018…`,
Nov 24, parent-verified) and the Nov 28 inventory §5. No point fully
closes on Phase 4–22 evidence; several PARTIAL points gained
evidence (§3) but each retains a named closing condition.

| # | Point | Verdict | Closing condition still open |
|---|---|---|---|
| 1 | Main UI parts work | PARTIAL | Files sub-items; React Workspace A10 proof (Phase 19 checklist not run) |
| 2 | Main Chat operations | PARTIAL | #65 timeout proof; #62 Continue / #57 menu items unproven in records |
| 3 | History in SQLite restored | PARTIAL | Real SQLite on A10 unproven |
| 4 | Zero message confusion | PARTIAL | Chat-switch-during-generation (#226) untested |
| 5 | Scroll on real phone | NOT MET | A10 proof owed |
| 6 | Offline behavior | PARTIAL | Real-network loss on-device unproven |
| 7 | Gateway + network errors | MET | — (Phase 6/8/9 hardening deployed; Phase 19 reconciled) |
| 8 | Workspaces per real scope | PARTIAL | #168 math panel, #179 minimize; Games ordinary (#172/#190) |
| 9 | Permissions with consent | MET | — |
| 10 | Data deletion + storage | PARTIAL | Account-deletion cascade undecided (Phase 21); PDF export unproven |
| 11 | Security tests pass | PARTIAL | APK key scan passed on v11 debug APK (Dec 1, Gate record), but S-2 exposed keystore + S-3 user-APK identity FAIL (Phase 20); release-APK scan owed |
| 12 | Performance on real A10 | NOT MET | A10 measurement owed |
| 13 | APK size under size law | MET | — |
| 14 | Crash + ANR zero | PARTIAL | ANR Android-only, on-device measurement owed |
| 15 | User APK test + verdict | NOT MET | Arman's A10 test + verdict owed |

## 3. What changed since the Nov 28 inventory (evidence, not counts)

- Phase 4–5: R-1…R-6 fixed/deployed/pushed; Workspace, multi-file +
  React preview, app↔backend sync; W-4, B-2, B-4, atomic rate
  limits, SSRF validator.
- Phase 6–12: HMAC replay store + v2, schema batching, fair-use
  quota, FLUX + all-route atomic caps, active-project intent,
  images observability, DNS-rebinding mitigation — deployed through
  Phase 16 gateway / Phase 17 backend (Phase 19 deployment records:
  gateway `990019d6…`, backend `c11afe66…`; live health verified).
- Phase 13–16: workflow readiness/hardening local; code/games/
  appbuild caps; three dangerous workflows remain
  `disabled_manually` (containment PASS, Phase 18).
- Phase 17–22: privacy residuals + decision packets (S-2/S-3,
  privacy, benign dispatch) — decisions reserved for arman,
  nothing destructive implemented.
- Repo head moved to `63d72230…` with Phase 6–17 docs/tests pushed;
  Phase 14 workflow files held (workflows permission), Phase 18–22
  reports staged only.

None of this reclassifies a numbered part or closes a Gate point
under the records' own closing conditions. Claiming otherwise would
be exactly the count inflation NF37 exists to prevent.

## 4. What remains unproven / blocked

1. A10 visual/tap/performance/ANR/SQLite/offline proof + arman's
   verdict (Gate #5/#12/#15, parts #193–195/#225/#227) — Phase 19
   checklist ready, not run.
2. S-2 signing rotation + S-3 user-apps signing/isolation proof
   (Phase 20 D1–D6) — arman's decisions; appbuild stays disabled.
3. Privacy cascade/orphan/audit/retention decisions (Phase 21) —
   destructive, arman's recorded codes required.
4. Workflow-file push permission, then benign dispatch proof one
   workflow at a time (Phase 22) — separate explicit yeses.
5. #65 streaming timeout live proof; #189 ASR E2 ≤0.20 (separate
   track, blocked on HF/Kaggle secret setup); #216 Google login
   (arman's hands); Games design JD (#172/#190).
6. HMAC v1 retirement (artifact signer transition), `/v1/images`
   admission cap decision, DNS-rebinding TOCTOU residual.

Separate tracks not conflated: OMNIFORGE Phase F (Manus credits),
Pashto ASR v5, BEYOND BRAIN Phase 0 — none proves or blocks this
Gate verdict, except #189 ASR as a numbered part above.

## 5. Manifest (prepared, NOT pushed)

| Local file | Repo path |
|---|---|
| `phase23-nf37-recount.md` | `beyond-x/docs/phase23-nf37-recount.md` |

Staged hash-verified at `phase4-release-staging/phase23/` with
`phase4-release-staging/phase23-paths.bin`, joining the accumulated
Phase 18–22 batch for one connector push later. Do not push now;
never bypass a denied/stopped approval.
