# Phase 21 — Privacy Decision Packet (from Phase 17)

Date: 2026-12-08 (Asia/Kabul). Status: **decision packet only. Nothing
implemented, deployed, pushed, approved, dispatched, built as APK,
spent, contacted, deleted, or changed in production data. No keystore
change.** Existing organized plan only.

Source: `phase17-privacy-residuals.md`, with Phase 5 truthful privacy
declaration and Phase 8 counter-retention context. This packet turns
Phase 17 §7 into exact choices for arman. Until he decides, current
behaviour and current truthful privacy text stay unchanged.

## 1. Current state in one page

- Account deletion currently deletes sessions, guest links, own
  notifications, notification-read markers, password resets, and the
  user row. It does **not** delete owned projects (active or
  soft-deleted), project files, or messages. Those rows become
  orphans with the deleted owner/author id still present.
- Current deletes are sequential, not one atomic batch. A failure in
  the middle can leave a half-deleted account.
- Messages authored by a deleted user inside another owner's project
  are not deleted. Current write paths should make this anomaly or
  legacy-only, because only a project owner can post to their project.
- Old `admin_actions` rows may contain an email in `detail`. New rows
  are guarded: Phase 17 local code redacts email-shaped substrings
  before signing. Old signed rows were not rewritten.
- Legacy broadcasts flipped to shared `read = 1` remain read for
  everyone, including later accounts. Who actually read them is not
  recoverable. New broadcasts use per-user markers correctly.
- Retention today: only backend `rate_limits` older than 90 days has
  bounded cleanup. No automatic purge exists for audit rows,
  broadcasts/markers, guest links, expired/revoked sessions, reset
  rows, or soft-deleted projects/files/messages. Privacy text says so.

## 2. Safest overall recommendation

If arman wants the privacy-complete path, approve this package:

1. **Cascade:** hard-delete the account's owned active + soft-deleted
   projects, their files, and their messages in one atomic batch with
   the existing account rows. No sequential fallback.
2. **Authored messages elsewhere:** hard-delete messages authored by
   the deleted user in another owner's project too. This is the
   privacy-complete choice, but it changes another project, so it
   needs explicit approval separate from owned-project cascade.
3. **Existing orphans:** counts-only inventory first, then one
   deliberate bounded hard-delete operation with before/after counts.
   No content or email export in logs.
4. **Old audit emails:** redact email substrings in place with
   provenance (redaction time, original signature/detail hash,
   signature version, re-sign, plus a count-only audit event). Do not
   delete the whole audit history silently.
5. **Legacy broadcasts:** retain read-for-all. Do not invent reader
   history and do not resurrect old broadcasts as unread. If a
   correction is wanted later, use an explicit scope column, not a
   reset.
6. **Retention:** approve finite periods in §7, or explicitly choose
   indefinite retention category by category. Do not leave periods
   implied.

This package is safest for privacy, but items 1–4 are destructive or
history-changing and irreversible once executed. They must not start
from this packet alone; they start only after arman's recorded
decision.

## 3. Decision A — account-deletion cascade

### Exact choices

- **A1 — Full owned cascade (recommended):** delete owned projects
  (active + soft-deleted), project files, messages in owned projects,
  sessions, guest links, own notifications, read markers, password
  resets, and user row in one atomic batch. Shared broadcasts,
  `meta`, and IP-keyed `rate_limits` remain.
- **A2 — Soft-delete only:** mark owned projects deleted/hidden but
  retain files/messages server-side. This is not a privacy deletion
  and privacy text must keep saying content remains.
- **A3 — Retain current behaviour:** account row deleted, owned
  projects/files/messages orphaned. Truthful declaration stays.
- **A4 — Export-then-delete:** offer/require an export before A1.
  This adds product and security work: export format, identity proof,
  download expiry, and protection of the exported copy. It does not
  remove the need to choose A1/A2/A3 for server data.

### Risks

- A1 is irreversible. There is no undo after batch commit.
- Atomicity is essential. Sequential deletes can half-delete.
- Only-admin protection must be checked inside the same atomic design;
  deleting children first and then discovering the admin must stay is
  forbidden.
- Concurrent writes must either commit before the batch and be deleted
  by it, or fail after it because ownership/user is gone. This must be
  proven on disposable D1, not assumed from SQLite tests.
- Server deletion does not erase copies already on a user's device,
  screenshots, exports, backups, or logs outside this database.
  Privacy text must not promise more than the implementation does.
- Audit actor/target ids remain unless Decision D changes audit
  retention. Detail must contain no email or content.

## 4. Decision B — authored messages in another project

### Exact choices

- **B1 — Delete authored messages everywhere (recommended with A1):**
  remove messages where `messages.user_id = deleted user`, including
  another owner's project. Privacy-complete; alters that project.
- **B2 — Anonymize author only:** keep message content, replace author
  id with a tombstone/null where schema allows. Preserves conversation
  integrity, but content the user wrote remains.
- **B3 — Retain unchanged:** content and deleted author id remain.
  Weakest privacy; declaration must say so.
- **B4 — Delete only if project owner consents:** operationally complex,
  delays deletion, and creates a consent record problem. Not
  recommended.

### Risks

- B1 can remove context from another person's project. Because current
  write paths make this case anomaly/legacy-only, expected volume is
  low, but volume must be counted before implementation.
- B2 is not deletion. If message content itself identifies the user,
  anonymizing the author id does not remove that identification.
- Any choice must be reflected exactly in privacy text.

## 5. Decision C — existing orphaned rows

### Exact choices

- **C1 — Inventory counts, then hard-delete orphans (recommended if
  A1 approved):** count orphan projects/files/messages and authored
  orphan messages without reading/exporting content; then delete in
  bounded child-before-parent batches; verify zero orphans after.
- **C2 — Anonymize orphan owner/author ids:** content remains under a
  tombstone. Weaker privacy; not recommended.
- **C3 — Soft-delete orphan projects only:** hides projects, retains
  files/messages. Not a privacy fix.
- **C4 — Retain orphans:** current declaration remains; orphan content
  stays indefinitely unless retention Decision F later purges it.

### Risks

- C1 is a one-time destructive production operation. It needs explicit
  approval, recorded counts, bounded batches, and a stop rule if
  counts differ from inventory.
- Do not run orphan purge automatically in request path.
- Backup/export before C1 is itself a privacy decision: a backup
  preserves the very content deletion is meant to remove. If a backup
  is taken, its retention period and access rule must be decided in
  the same decision.

## 6. Decision D — old audit rows that may contain emails

### Exact choices

- **D1 — Redact with provenance (recommended):** count matching rows
  only; add provenance fields such as `redacted_at`,
  `original_sig_hash`, `sig_version`; replace email substrings with
  `[email redacted]`; re-sign under a new signature version; append a
  count/time/reason audit event with no emails. Bounded, idempotent
  batches by id.
- **D2 — Retain as written:** preserves signed append-only evidence
  exactly; possible emails remain admin-only and declared.
- **D3 — Delete matching old rows:** removes possible emails and the
  evidence in those rows. Not recommended without a retention rule.
- **D4 — Delete whole audit history:** destroys accountability
  evidence. Not recommended.
- **D5 — Age-based rule:** redact or delete audit rows after a chosen
  age in Decision F. Needs D1/D3 mechanics plus a period.

### Risks

- D1 changes historical signed rows. It must never be silent:
  provenance, counts, signature-version change, and verification
  sample are required.
- A hash of original detail/signature proves something existed without
  storing the email again; it does not prove the original content to
  a third party.
- Pattern-based email detection can miss obfuscated emails and can
  false-positive on email-shaped non-email text. Dry-run counts and a
  bounded sample review rule must be decided before touching rows.
- D2 keeps personal data longer. D3/D4 weaken security accountability.

## 7. Decision E — legacy broadcasts read for all

### Exact choices

- **E1 — Retain read-for-all (recommended):** legacy broadcasts stay
  read for everyone; new broadcasts remain per-user. No fabricated
  history, no resurrection.
- **E2 — Scope column:** add explicit `read_scope`
  (`legacy_all`/`per_user`), classify existing shared-read broadcasts
  as `legacy_all`, and make list logic use scope instead of the old
  flag. Cleanest semantics if correction is wanted; additive
  migration; still does not recover who read what.
- **E3 — Backfill markers for current users, then reset shared flag:**
  current users keep read state; future users see old broadcasts
  unread. Creates many marker rows and changes new-account experience.
- **E4 — Reset legacy broadcasts to unread:** everyone sees them again,
  including people who already read them. Noisy and historically
  false. Not recommended.

### Risks

- No option recovers actual legacy readers.
- E3/E4 can confuse users and make old announcements look new.
- Do not guess a deployment timestamp cutoff. If E2 is chosen,
  classify by row state at migration time and record counts.

## 8. Decision F — retention periods

Choose one option per category. “Indefinite” is a valid explicit
choice, but it must be stated in privacy text. Recommended periods
below are starting points for arman's decision, not implemented rules
and not legal advice.

| Category | Recommended choice | Alternatives | Risk if too short / too long |
|---|---|---|---|
| Audit rows after D1 redaction | Retain 2 years, then delete or archive by rule | Indefinite; 1 year; 5 years | Too short weakens accountability; too long retains actor/target ids |
| Broadcasts + read markers | Retain 1 year after creation, then delete broadcast + markers together | Indefinite; 90 days; 2 years | Too short removes announcement history; too long retains read behaviour |
| Own notifications | Retain 1 year after creation | Indefinite; 90 days; until read + 30 days | Too short removes user history; too long retains personal notices |
| Soft-deleted projects/files/messages | 30-day grace, then hard purge | Immediate hard delete on project delete; 90 days; indefinite | Too short removes recovery; too long retains deleted content |
| Expired/revoked sessions | Delete 30 days after expiry/revocation | Immediate on expiry; 90 days; indefinite | Too short reduces security forensics; too long retains device/session metadata |
| Password-reset rows | Delete 30 days after expiry/use | Immediate after expiry/use; 90 days; indefinite | Too short reduces abuse investigation; too long retains reset metadata |
| Guest links (`guest_sessions`) | Delete after 90 days inactive/unlinked | 30 days; 1 year; indefinite | Too short can break guest continuity; too long retains linkage |
| Backend `rate_limits` | Keep existing 90-day bounded cleanup | Change only with abuse-risk review | Already implemented; changing it affects abuse evidence |
| Backups/exports created for deletion work | No backup by default; if created, shortest approved period with named access | Indefinite backup defeats deletion purpose | Backup copies can silently undo privacy deletion |

Retention implementation rules if periods are approved:

- Bounded batches, idempotent predicates, counts-only logs.
- No content/email in cleanup logs.
- Dry-run count mode before first production purge.
- Privacy text updated in the same change as each enforced period.
- A period is not promised until code enforces it and tests prove it.

## 9. Decision form for arman

Arman can answer with codes, for example:
`A1 B1 C1 D1 E1 F=recommended`.

- A: A1 / A2 / A3 / A4-then-A1
- B: B1 / B2 / B3 / B4
- C: C1 / C2 / C3 / C4
- D: D1 / D2 / D3 / D4 / D5
- E: E1 / E2 / E3 / E4
- F: recommended periods / indefinite / custom period per category
- Backup before destructive work: none / yes with period + access rule

No answer means no destructive implementation. Silence is not
approval.

## 10. Implementation order after arman decides

1. **Record decision:** save arman's exact codes and date; update this
   packet or a successor record. Do not infer approval from general
   autonomy for destructive/history-changing work.
2. **Counts-only inventory:** orphan counts, authored-elsewhere counts,
   audit email-pattern counts, legacy broadcast counts. No content or
   email export. Stop and re-confirm if counts are unexpectedly large.
3. **Disposable D1 proof:** verify batch atomicity/rollback, only-admin
   guard, concurrent write behaviour, and bounded-delete predicates on
   disposable data before production design is finalized.
4. **Additive indexes/migrations:** Phase 17 proposed privacy indexes;
   audit provenance columns only if D1/D5; broadcast scope only if E2.
   No foreign-key table rebuild in the same phase.
5. **Code + tests locally:** cascade batch, authored-message choice,
   audit redaction, broadcast scope, retention cleaners as approved.
   Tests must prove other owners remain intact, failure rolls back,
   rejected/unauthorized deletion changes nothing, and privacy text
   matches behaviour.
6. **Privacy text in same change:** update `PRIVACY_DECLARATION` only
   to what code now enforces. Never promise a purge before it exists.
7. **Deploy cascade first:** backend deploy with rollback worker ready;
   verify with synthetic accounts/projects only. Confirm deleted
   account cannot log in, owned content is gone, other account intact,
   audit detail has no email/content.
8. **Existing orphans as separate deliberate operation:** only if C1;
   bounded batches, before/after counts, stop on mismatch. Not in
   request path.
9. **Audit redaction as separate operation:** only if D1/D5; dry-run
   count, bounded idempotent batches, provenance, signature sample
   verification, count-only completion event.
10. **Legacy broadcast correction only if E2/E3/E4:** migration +
    list-logic verification with old/new accounts. E1 needs no work.
11. **Retention cleaners last:** one category at a time, dry-run counts
    first, bounded purge, privacy text already matching. Existing
    90-day `rate_limits` cleanup remains unless separately changed.
12. **Final verification report:** counts before/after, tests, deploy
    ids, rollback state, remaining residuals. No content/email in
    report.

## 11. Manifest (prepared, NOT pushed)

Repo batch, when parent later chooses one combined push:

| Local file | Repo path |
|---|---|
| `phase21-privacy-decision-packet.md` | `beyond-x/docs/phase21-privacy-decision-packet.md` |

Staged hash-verified at `phase4-release-staging/phase21/` with
`phase4-release-staging/phase21-paths.bin`. One batched connector push
later; do not push now.
