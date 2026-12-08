# Phase 19 — Deployment-Record Reconciliation + A10 Proof Checklist (local/read-only)

Date: 2026-12-08 (Asia/Kabul). Status: **reconciliation and checklist
only. Nothing deployed, pushed, enabled/dispatched, or
built/distributed as APK. No approval card triggered** (Phase 18 push
still pending Allow — not retriggered). No release claim. A10 proof
is **not** claimed; §3 is the exact checklist arman runs on his
Galaxy A10.

## 1. Deployment records reconciled

Evidence sources: Phase 16/17 local reports + on-disk hashes
(recomputed this phase), parent upload outputs (deployment ids +
modified times), and read-only live probes this phase. Live
`worker-get` lengths are **not** used as evidence (see §1.3).

### 1.1 Gateway Phase 16 — DEPLOYED (record reconciled)

| Field | Value |
|---|---|
| Candidate | `gateway/gateway-phase16-candidate.js` |
| SHA-256 (report, parent, recomputed on disk — all match) | `33754dce8d61529ecaadbf931f3828d53fa3580f04d75df8ffe804d38eca5522` |
| Size | 1,281,781 B |
| deployment_id (parent upload output) | `990019d6c89e4cce8dcb2f8aa300e975` |
| Modified | 2026-12-08T10:19:18Z (14:49 Kabul) |
| Rollback | Phase 15 candidate `8d03a857…` (unchanged on disk) |
| Live probe this phase | `GET /health` 200 `{"ok":true,"service":"beyond-build-gateway"}` at 2026-12-08T10:59:34Z; unauthenticated `POST /api/v1/x/intent` → 401 (route present, auth enforced) |

The Phase 16 report itself says "local only" because it was written
before the parent deploy; the deployment record above supersedes
that status line. Authenticated Pashto intent was last live-verified
at the Phase 10 deploy (`edit_existing:true`); a fresh authenticated
probe mints a guest session (a write) and is outside this read-only
phase — not re-proven here, and not needed to reconcile the record.

### 1.2 Backend Phase 17 — DEPLOYED (record reconciled)

| Field | Value |
|---|---|
| Worker | `backend/worker.js` |
| SHA-256 (report, parent, recomputed on disk — all match) | `dbd6e10aa79e0e76afe2d82c1295c341ae38964bcb128e6bbd8c5fc6c77e8510` |
| Size | 88,668 B |
| deployment_id (parent upload output) | `c11afe6679554cfc813d91178f73baf2` |
| Modified | 2026-12-08T10:27:04Z (14:57 Kabul) |
| Rollback | `backend/worker.js.bak-pre-phase17-20261208` `f02f6405…` |
| Live probe this phase | `GET /health` 200 `{"status":"ok","service":"beyondx-backend","version":"1.0.0","has_admin":true}` |

Scope reminder: Phase 17 deployed only the non-destructive
audit-email redaction guard. The account-deletion cascade, orphan
purge, audit backfill, legacy-broadcast correction, and retention
periods remain **unimplemented, pending arman's decisions**
(Phase 17 §7). Deploying Phase 17 does not close those residuals.

### 1.3 Correction to Phase 18 length inference

Phase 18 marked both deploys "BLOCKED / unproven" partly because
live `worker-get` lengths (gateway 1,281,257; backend 88,475) were
smaller than the candidate byte sizes. That inference is invalid:
`cf.py worker-get` prints `len(text)` where `text` is the multipart
response **decoded as UTF-8** (`resp.read().decode("utf-8",
"replace")`), i.e. a character count, not a byte count. Pashto/
Arabic multibyte characters make the character count smaller than
the byte size, and the multipart framing/metadata adds characters
on top. The two numbers are not comparable to file byte sizes in
either direction. Correct evidence is the upload deployment record
+ matching candidate hash + live health, as in §1.1–1.2. Phase 18's
other verdicts (S-2, S-3, A10, workflow re-enable, privacy
residuals, NOT RELEASE READY) are unchanged by this correction.

## 2. What remains open after reconciliation

- Phase 18 push pending Allow (one batched connector push; do not
  retrigger). This phase's report joins that batch (§4).
- S-2 exposed signing keystore — arman's option/custody decision.
- S-3 user-APK isolation/signing — arman's decision; appbuild stays
  disabled.
- Workflow-file push permission + benign dispatch proof before any
  re-enable (code-run/games); appbuild stays disabled until S-3.
- Phase 17 §7 destructive/retention decisions.
- A10 visual/tap proof — checklist in §3, not yet run.
- No complete-release APK until everything is complete (arman's
  rule); no release claim.

## 3. A10 visual/tap proof checklist (arman runs on Galaxy A10)

How to use: run on the A10 itself (not desktop, not headless
screenshots — those are explicitly not A10 proof). For each item
record PASS/FAIL + one line of what was seen; a phone screenshot
per section is enough evidence. Note connection type (Wi-Fi/mobile
data) and approximate wait for each timed item. Do not sign in with
any password arman does not know; account items use his own
account only.

### 3.1 Dashboard (HomeView)

- [ ] App opens to Dashboard without blank screen; header/avatar
  visible at top and stays fixed while scrolling.
- [ ] Central input visible with Pashto placeholder
  «یو اپ یا ویب پاڼه جوړه کړه…»; tapping it opens keyboard, text
  entry works RTL, no layout jump hiding the input.
- [ ] New Project button visible and tappable; recent projects list
  (up to 5) shows name, version, file count, and `sync`/`ځايي`
  label; tapping a project opens it in Workspace.
- [ ] Page scrolls smoothly to bottom and back; nothing cut off at
  screen edges; tap targets not overlapping.

### 3.2 Workspace Chat / Preview / Code (WorkspaceView)

- [ ] Workspace opens from Dashboard input and from a recent
  project; back action returns to Dashboard.
- [ ] Mobile shows exactly one tab at a time: Chat (خبرې), Preview
  (مخکتنه), Code (کوډ); tab bar tappable, active tab clearly marked.
- [ ] Chat tab: message list scrolls, newest message visible,
  composer pinned above keyboard.
- [ ] Preview tab: generated HTML/CSS/JS project renders inside the
  preview (not blank, not raw code); tapping interactive elements
  in the preview works.
- [ ] Code tab: file tree lists project files; tapping a file shows
  its code; long lines scroll/wrap without breaking layout.

### 3.3 Build / Chat / Plan modes

- [ ] Build mode: a build request shows a plan card first; nothing
  generates before confirming; after confirm, generation progress
  is visible and completion message names files/version.
- [ ] Plan mode: confirming shows plan + stack and **stops**;
  generation starts only on the separate explicit Build action.
- [ ] Chat mode: a plain question gets a plain answer; no project
  is created or modified.
- [ ] Edit existing project (W-4): asking to change the open project
  edits the same project (version increments), never creates a
  duplicate.
- [ ] Mode switch mid-task does not lose the open project or chat.

### 3.4 Account / sync (ProfileView)

- [ ] Profile shows «حساب او د پروژو sync» section; signed-out text
  explains local-only storage truthfully.
- [ ] Sign in with arman's own account succeeds; wrong password
  shows a clear error, no crash.
- [ ] After sign-in, «اوس sync کړه» runs and reports result; a local
  project's Dashboard label changes `ځايي` → `sync`.
- [ ] Sign out works; projects remain on device afterwards.
- [ ] Offline sign-in/sync attempt fails with a clear message and
  local projects are not lost.

### 3.5 React preview

- [ ] A React project preview renders real UI (not blank/error) in
  the Preview tab; note approximate seconds from opening Preview
  to visible UI.
- [ ] Tapping a button/counter in the React preview updates state.
- [ ] A project with an unsupported import shows an honest error
  message, not a silent blank preview.
- [ ] Switching Preview → Code → Preview keeps the app working.

### 3.6 Errors

- [ ] Preview runtime error (broken generated code) shows an error
  state in Preview, app itself does not crash; Chat/Code still work.
- [ ] Generation failure shows a clear Pashto error and the project
  is not half-saved/corrupted; retry is possible.
- [ ] 21st project is refused with a clear message; no existing
  project silently disappears (W-2).
- [ ] Full-storage or corrupt-store message, if triggered, is clear
  and existing projects survive.

### 3.7 Slow connection

- [ ] On mobile data (or throttled Wi-Fi): Dashboard loads and is
  usable; note approximate seconds to first usable screen.
- [ ] Sending a chat/build request shows a waiting state (avatar/
  progress), never a frozen blank screen; result arrives or a
  clear timeout error shows.
- [ ] Turning connection off mid-request: clear error, typed text
  not lost, retry after reconnect works.
- [ ] Preview of an already-generated project opens without
  network (local files), or fails with a clear message.

### 3.8 Record

- [ ] Date/time (Kabul), connection type, and PASS/FAIL per item
  recorded and sent back; failures quoted exactly as seen
  (screenshot preferred). Only then is A10 proof claimed — per
  item, not as a blanket pass.

## 4. Manifest (prepared, NOT pushed)

| Local file | Repo path |
|---|---|
| `phase19-deployment-a10-checklist.md` | `beyond-x/docs/phase19-deployment-a10-checklist.md` |

Staged hash-verified at `phase4-release-staging/phase19/` with
`phase4-release-staging/phase19-paths.bin`. Joins the pending
Phase 18 batched push when arman allows; do not push now, do not
retrigger the Allow card. Never bypass a denied/stopped approval.
