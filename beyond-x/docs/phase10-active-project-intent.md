# Phase 10 — Active-Project Intent Hint + Stale Test Fix (local only)

Date: 2026-12-08 (Asia/Kabul). Status: **implemented and verified
locally only. Nothing deployed, pushed, enabled/dispatched, or
built/distributed as APK. No approval card triggered.** The existing
Phase 6 Allow card is still up and its command stopped in a runtime
restart — the push was NOT rerun and approval was NOT asked again.
Phase 9 candidate preserved byte-identical as rollback. Backend
unchanged. No secrets in this report; keystore untouched.

## 1. Gateway /intent active-project hint

- App (`beyond-x/app/src/lib/intent.ts`): every `/intent` call now
  sends `active_project` from `activeProjectHint()` — existence,
  title (trimmed, ≤80 chars), and type (`app|website|code`) ONLY.
  Never the project id, file contents, requirements, or secrets.
  No active project (or any local error) sends `{exists:false}`.
- Gateway (`xActiveProjectHint`): strict validation. Malformed,
  non-boolean `exists`, bad type, empty or >80-char title, or a
  non-object hint is ignored (null) and routing is exactly as
  before. Extra fields are dropped and never echoed.
- Classification (`xRoutePlan` + ported W-4 edit/explicit-new
  rules): edit ask + valid existing hint + not explicit-new →
  `doing` from hint type (`app`→`appbuilder`), `spec.edit_existing:
  true`, bounded `spec.active_project`, Pashto edit reply. Explicit
  new project stays creation. No hint / no project / text-edit ask
  («دا جمله سم کړه») never routes to a project edit.
- W-4 local gate preserved: the app plan card still confirms every
  edit/build; the gateway route alone builds nothing.

## 2. Stale b2-b4 assertion fixed

`tests-phase4-p1/b2-b4-ratelimit.test.mjs` asserted the privacy text
must not contain "90 days" — stale since Phase 8 made the 90-day
`rate_limits` cleanup real and declared it truthfully. The check now
asserts the exact truthful sentence, keeps the no-guest-30-day and
no-automatic-purge (other rows) assertions. Suite: **32/32**.

## 3. Candidate and hashes

Generated mirroring `rebuild-canonical.sh` (source as
`worker-src.js`, `@cloudflare/puppeteer@2.0.1`, gateway esbuild
0.28.2).

- `gateway/gateway-phase10-candidate.js`
  `b87936d956e58c4a1fe1398b438a41ea9fe1b3a5d8409676558b104c2cc9b06a`
  (1,272,052 B)
- `gateway-modern-complete-DRAFT.js` (editable source)
  `7a0980cb5e45c8364e1b797b1b67bd839147a8b31100050415b0614b96b3b9ae`
- `gateway/gateway-phase9-candidate.js` (rollback, unchanged)
  `ac93c05a94984dae0d048a7177c910984760c358c50cf2c38943a80426e61f58`
- `beyond-x/app/src/lib/intent.ts`
  `8dbf3993cfba2c42ca1990b7c23d9fb319b37abe39076789962e4e3faf2c831d`
- `beyond-x/app/tests-phase10/hint.test.ts`
  `1589bc17af78b31d56f3edabbcc3e1060029d5dd1a0b098cc7f1a226550dc5a5`
- `tests-phase10/gateway-active-project-intent.test.mjs`
  `2f7970170520994935a8e04a33a77bec1fe69140c6889471b71e8816334921cb`
- `tests-phase4-p1/b2-b4-ratelimit.test.mjs`
  `b0b6bd09a57c37aad67a6e2c0cac2aa2dff6ab3ba43998d227b53a7cbacf3af4`
- `backend/worker.js` (unchanged)
  `f02f640574cb7bb614997009709cfbf433b92624318aae027f262bb2a8f4600e`
- Backup (do not push/deploy):
  `gateway-modern-complete-DRAFT.pre-phase10-2026-12-08.js`

## 4. Verification (local, 2026-12-08)

```text
node tests-phase10/gateway-active-project-intent.test.mjs  ALL PASS (15)
  edit existing -> appbuilder edit_existing; explicit new stays
  creation; no project/no hint unchanged; 6 malformed/oversized
  hints ignored; website edit; extra fields never echoed
  (privacy); text-edit ask not project edit; plain build unchanged
node tests-phase4-p1/b2-b4-ratelimit.test.mjs   32/32
node tests-phase4-p1/r6-projects.test.mjs       76/76
phase9 atomic-caps suite on phase10 candidate   ALL PASS
cd beyond-x/app && npm test                     13/13 suites
  (new tests-phase10 hint suite: keys only, no id/prompt/files)
npm run build                                   exit 0 (425.74 kB/gzip 128.34)
npm run test:smoke                              2/2 read-only health
node --check gateway source + phase10 candidate OK
```

## 5. One combined batched push manifest (prepared, NOT pushed)

Updated combined batch: Phase 6–10, **25 files, one connector
batch, one Allow card** when arman decides — never repeated small
pushes, and not while the existing Phase 6 card is undecided.
Staged hash-verified at `phase4-release-staging/phase6-10-combined/`
+ `phase4-release-staging/phase6-10-combined-paths.bin` (the
phase6-9 staging is left untouched):

- Phase 6 (4), Phase 7 (12), Phase 8 (3), Phase 9 (2): as in
  `phase9-atomic-caps.md` §5.
- Phase 10 (4): `beyond-x/docs/phase10-active-project-intent.md`,
  `beyond-x/app/src/lib/intent.ts`,
  `beyond-x/app/tests-phase10/hint.test.ts`,
  `beyond-x/tests-phase10/gateway-active-project-intent.test.mjs`.

Route choice: one batched connector push (several files exceed the
~4,957-char publishsourcefiles limit). Publishsourcefiles remains
the no-card route for future eligible small text files. Never used
to bypass a denied/stopped approval. Gateway/backend sources stay
deploy artefacts off-repo, as before.

## 6. Deploy / rollback sequence (parent executes after Allow)

1. Gateway only (backend unchanged): deploy
   `gateway/gateway-phase10-candidate.js`. Verify `/health`, guest
   mint, one `/intent` edit ask with a valid hint
   (`edit_existing:true`), one explicit-new ask, one malformed-hint
   ask (ignored, 200).
2. App files ride the combined push; the hint is additive — old app
   (no hint) and new app (hint ignored by old gateway) both work,
   so deploy order is not critical.
3. Rollback: redeploy Phase 9 candidate `ac93c05a…`.
4. One combined batched repo push per §5.
5. No APK, no workflow enable/dispatch.

## 7. Remaining risks

- Hint title is user-chosen project name sent to the gateway on
  every intent call; bounded (≤80) and never stored by this route,
  but it is still a name leaving the device — by design for
  edit-vs-new classification.
- Gateway edit rules are a port of the app W-4 regexes; if one side
  changes, port the other (app plan card remains the final gate).
- `POST /v1/images` remains uncapped (Phase 9 risk, unchanged).
