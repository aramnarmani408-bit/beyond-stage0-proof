# Phase 17 — Privacy Residuals (local/read-only design)

Date: 2026-12-08 (Asia/Kabul). Status: **audited locally; one
non-destructive code guard implemented; destructive cascade/backfill
NOT implemented.** No deploy, push, approval, workflow, APK, spend,
contact, keystore change, or production-data deletion. Existing
organized plan only; no Lovable/intent/system redesign.

## 1. Audit findings (code/schema/privacy text)

Sources read: `backend/worker.js`, `backend/migrations/0001-projects.sql`,
`backend/migrations/0002-notification-reads.sql`,
`phase5-security-quality.md`.

Schema has 12 tables and no foreign keys: `users`, `sessions`,
`admin_actions`, `guest_sessions`, `password_resets`, `notifications`,
`notification_reads`, `rate_limits`, `meta`, `projects`,
`project_files`, `messages`. Ownership is enforced in queries:
project/file/message access joins or `EXISTS`-checks
`projects.owner_user_id = authenticated user id`; browser-sent owner
ids are ignored.

Current self-delete (`hDeleteMe`) and admin-delete
(`hAdminUserDelete`) sequentially delete only:

1. `sessions`, 2. `guest_sessions`, 3. own `notifications`,
4. `notification_reads`, 5. `password_resets`, 6. `users`.

They do **not** delete `projects` (active or soft-deleted),
`project_files`, or `messages`; the deleted owner id remains on
project/message rows. Broadcasts (`notifications.user_id IS NULL`),
`admin_actions`, IP-keyed `rate_limits`, and `meta` also remain.
`PRIVACY_DECLARATION.deletion` states this truthfully.

Additional transaction risk: current deletes are separate awaited
statements, not one batch. A mid-sequence failure can leave a
half-deleted account; retry may be impossible if sessions/user are
already gone. The only-admin check is also outside any transaction.

Audit residual: `admin_actions` is append-only/signed and never
updated/deleted by code. Phase 5 removed email from known new detail
strings, and privacy text admits pre-correction rows may contain an
email. One remaining free-text path existed: broadcast title is copied
into audit detail, so an admin could put an email in a title and it
would be retained in `admin_actions.detail` even though the broadcast
itself is shared content.

Broadcast residual: `hNotifList` treats a broadcast as read when
`notifications.read = 1 OR` a per-user marker exists. Legacy
broadcasts flipped by the old global flag therefore stay read for
everyone, including accounts created later. New broadcasts start
`read = 0` and gain only per-user markers. Who read a legacy
broadcast is unrecoverable from current schema.

Retention today: no automatic purge for notifications/broadcasts/
markers, guest links, audit rows, expired/revoked sessions, reset
rows, or soft-deleted projects/files/messages. Only `rate_limits`
older than 90 days has bounded cleanup. Privacy text says so.

## 2. Implemented now (non-destructive, local only)

`backend/worker.js`: `xAuditDetail()` redacts email-shaped substrings
to `[email redacted]` inside `xAuditAction()` **before signing**, so
the signature covers exactly the stored detail. This affects only new
audit rows (including broadcast-title free text); old signed rows are
not read, rewritten, or deleted. No schema, route, response, or
privacy-text change was needed: the declaration already says new rows
do not put email in detail, and now code enforces it for free text too.

- `backend/worker.js`
  `dbd6e10aa79e0e76afe2d82c1295c341ae38964bcb128e6bbd8c5fc6c77e8510`
- Backup (do not push/deploy):
  `backend/worker.js.bak-pre-phase17-20261208`
  `f02f640574cb7bb614997009709cfbf433b92624318aae027f262bb2a8f4600e`
- `tests-phase17/privacy-residuals.test.mjs`
  `6bac3f3b10cd98adbdfaf88e8195b0fee40b072ace61cd731e3d12a34ae3d248`

## 3. Exact safe implementation plan — account-deletion cascade

**Pending arman's destructive decision. Do not implement/deploy
until he approves cascade deletion and the choices in §7.**

### 3.1 Preconditions and ownership

- Keep existing authorization: self-delete requires authenticated
  user + correct password; admin-delete requires admin role, target
  exists, admin cannot delete self, only-admin cannot be deleted.
- Target id comes only from authenticated identity (self) or admin
  route id after target lookup; never from a body owner field.
- Re-check only-admin inside the same transaction/batch design. If
  D1 batch cannot conditionally abort on that guard, first add a
  deleting/tombstone state transition with a conditional update
  (`UPDATE users SET ... WHERE id=? AND (role<>'admin' OR
  (SELECT COUNT(*) FROM users WHERE role='admin')>1)`) and require
  `meta.changes = 1` before any child delete. Do not delete children
  and then discover the user row must stay.
- Include soft-deleted projects. Project deletion is only a
  visibility state; account deletion must not leave their files or
  messages behind if cascade is approved.
- Delete messages in owned projects and, subject to §7 choice,
  messages authored by the target in another owner's project. Current
  write paths only let an owner post to their own project, so the
  latter should be anomaly/legacy-only; deleting authored content is
  the privacy-complete default proposed here, but it alters another
  project and needs explicit approval.
- Do not delete shared broadcasts, `meta`, or IP-keyed
  `rate_limits` (not account-owned; 90-day cleanup already exists).
- Audit row: precompute timestamp/signature and insert it in the
  same batch, instead of current best-effort post-delete audit. Actor
  and target ids remain in `admin_actions` unless arman chooses a
  different audit-retention rule. Detail must contain no email/content.

### 3.2 Transaction/order (one D1 batch)

Verify D1 `batch()` atomicity/isolation against current Cloudflare
docs and a disposable D1 before production use. The fake-DB test
proves SQL order/ownership/rollback in SQLite; it does not prove live
D1 semantics.

Proposed statement order, all bound to the one target id:

```sql
DELETE FROM project_files
 WHERE project_id IN (SELECT id FROM projects WHERE owner_user_id = ?);
DELETE FROM messages
 WHERE project_id IN (SELECT id FROM projects WHERE owner_user_id = ?);
DELETE FROM messages WHERE user_id = ?;              -- §7 choice
DELETE FROM projects WHERE owner_user_id = ?;
DELETE FROM sessions WHERE user_id = ?;
DELETE FROM guest_sessions WHERE user_id = ?;
DELETE FROM notifications WHERE user_id = ?;
DELETE FROM notification_reads WHERE user_id = ?;
DELETE FROM password_resets WHERE user_id = ?;
DELETE FROM users WHERE id = ?;
INSERT INTO admin_actions (ts, actor_id, action, target, detail, sig)
VALUES (?, ?, ?, ?, ?, ?);                            -- pre-signed
```

Children before parents; `users` last among account rows; audit in
the same atomic unit. If any statement fails, the whole batch must
roll back and the API returns failure with the account intact. Never
fall back to sequential deletes. Concurrent project writes either
commit before the batch (and are deleted by it) or run after it
(project/user gone, ownership check fails); this isolation claim must
be verified on disposable D1, including an in-flight write test.

Response remains `{deleted:true}` only after batch success. Counts
per table may be logged without content/email for verification.

### 3.3 Indexes/migration (additive, before cascade)

Existing indexes cover projects by owner, files by project PK,
messages by project, and notification markers by user. Proposed
additive migration `0003-privacy-indexes.sql` (design only):

```sql
CREATE INDEX IF NOT EXISTS idx_messages_user ON messages(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_guest_sessions_user ON guest_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_actions_target ON admin_actions(target);
```

No table rebuild and no `ON DELETE CASCADE` foreign-key migration
now: explicit batch order is reviewable and avoids D1/SQLite rebuild
risk. Revisit FKs only in a separate schema phase.

### 3.4 Already-orphaned rows

Inventory first with counts only (no file/message content, no email
export), e.g. projects whose `owner_user_id` has no `users` row,
their file/message counts, and authored messages whose `user_id`
has no `users` row. Options:

1. **Recommended if cascade approved:** hard-delete existing orphans
   with the same child-before-parent order, bounded by project-id
   batches, after a recorded count inventory and arman's explicit
   approval. Verify zero orphans after.
2. Anonymize owner/author ids to a tombstone: content remains, so
   this is weaker privacy and not recommended.
3. Soft-delete orphan projects only: hides them, content remains;
   not a privacy fix.
4. Retain: current truthful declaration must stay.

No automatic orphan purge in request path. One deliberate admin
operation, counts before/after, no content in logs.

## 4. Old audit rows that may contain emails

Options, all pending arman's decision:

1. **Retain as written (current):** preserves signed append-only
   evidence; privacy text already admits possible emails. Access is
   admin-only via `GET /admin/actions`. Recommended until a retention
   rule is chosen.
2. **Redact in place with provenance:** inventory count only using an
   email pattern; add columns such as `redacted_at`,
   `original_sig_hash`, `sig_version`; replace email substrings in
   `detail`, store hash of original signature/detail, re-sign with a
   new signature version, append a separate audit event recording
   count/time/reason (no emails). This changes historical rows and
   must never be silent.
3. **Delete old rows / whole audit history:** destroys evidence;
   not recommended without explicit retention decision.
4. **Retention expiry:** e.g. delete or redact audit rows after a
   chosen age. No age is approved yet; do not invent one in code.

Backfill safety if option 2/4 is chosen: dry-run count, bounded
batches by `id`, idempotent predicate (only rows still matching),
before/after counts, signature verification sample, rollback plan
from backup/export decision made before touching production.

## 5. Legacy broadcasts already read for all

Options, pending arman's decision:

1. **Retain read-for-all (current, recommended):** no resurrection,
   no fabricated reader history; new broadcasts are correct.
2. Reset legacy `read = 1` broadcasts to `0`: everyone sees them
   unread again, including people who already read them. Simple but
   noisy and historically false.
3. Backfill `notification_reads` for all current users, then reset
   shared flag to `0`: current users keep read state; future users
   see old broadcasts unread. Creates many marker rows and changes
   new-account experience.
4. Add explicit scope/cutoff column (e.g. `read_scope` =
   `legacy_all`/`per_user`), mark existing `read=1` broadcasts
   `legacy_all`, update list logic to check scope instead of flag.
   Cleanest semantics if correction is wanted; additive migration,
   no reader invention.

Do not guess a deployment timestamp cutoff from dates in reports.
If option 4 is chosen, classify by current row state at migration
time and record counts.

## 6. Retention decisions still open

No new retention period is implemented or promised here. Decisions
needed before code: audit retention/redaction age; broadcast/marker
expiry; soft-deleted project grace period before hard purge;
expired session/reset-row purge; guest-link retention. Until then,
privacy text must keep saying no automatic purge where none exists.
After cascade approval, update `PRIVACY_DECLARATION.deletion` in the
same change to state projects/files/messages are deleted, broadcasts/
audit/rate-limit treatment exactly as implemented, and no undo.

## 7. Decisions reserved for arman

1. Approve destructive account-deletion cascade for
   projects/files/messages (active + soft-deleted)?
2. Delete target-authored messages inside another owner's project,
   or only messages in owned projects?
3. Existing orphans: hard-delete, retain, or another option in §3.4?
4. Old audit emails: retain, redact with provenance, delete, or
   age-based retention?
5. Legacy broadcasts: retain read-for-all, reset, backfill markers,
   or scope column?
6. Retention periods for audit/broadcasts/soft-deleted projects/
   sessions/resets/guest links, if any.

## 8. Verification (fake DB only)

```text
node --check backend/worker.js                         OK
node tests-phase17/privacy-residuals.test.mjs          ALL PASS (14)
  current delete orphans active+soft projects/files/messages
  proposed cascade removes target, leaves other owner intact
  forced failure rolls back whole cascade in fake DB
  new audit detail redacts email; sig covers redacted text
  old audit row untouched; legacy broadcast read for all
  new broadcast per-user; privacy text declares residuals
node tests-phase4-p1/b2-b4-ratelimit.test.mjs          32/32
node tests-phase4-p1/r6-projects.test.mjs              76/76
```

No production DB was read or written. No cascade/backfill code was
wired into the worker.

## 9. Manifest (prepared, NOT pushed)

Repo batch, when parent later chooses one combined push:

| Local file | Repo path |
|---|---|
| `phase17-privacy-residuals.md` | `beyond-x/docs/phase17-privacy-residuals.md` |
| `tests-phase17/privacy-residuals.test.mjs` | `beyond-x/tests-phase17/privacy-residuals.test.mjs` |

Staged hash-verified at `phase4-release-staging/phase17/` with
`phase4-release-staging/phase17-paths.bin`. Backend worker remains a
deploy artefact off-repo as before; backup excluded. One batched
connector push later; do not push now.
