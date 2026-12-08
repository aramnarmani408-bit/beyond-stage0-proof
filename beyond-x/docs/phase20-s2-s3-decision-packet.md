# Phase 20 — S-2/S-3 Decision Packet for Arman

Date: 2026-12-08 (Asia/Kabul). Status: **decision packet only. Nothing
deployed, pushed, enabled/dispatched, or built/distributed as APK. No
keystore created, opened, rotated, or deleted; no secret value in this
packet.** Sources reconciled: `phase4-security-s2-s3.md`
(sha256 `aa0177d4…`), `phase7-s3-isolated-template.md` (`e348d36e…`),
`phase18-release-gate-audit.md` (`266b3035…`), Phase 13/14/19 notes.
Template static tests re-run for this packet: **21 passed, 0 failed**.

## Pashto summary (د ارمان لپاره لنډیز)

- زوړ debug key په public repo کې دی؛ هر څوک یې اخیستلای شي او د
  BEYOND X جعلي update جوړولای شي. فایل حذف کول یې نه سمولی؛ نوی key
  پکار دی.
- ستا APK شخصي دی او له چا سره یې نه شریکوې، نو خطر اوس کم دی — خو
  کله چې ښوونکي، نندارتون یا نورو خلکو ته ورکړل شي، خطر جدي کېږي.
- تر ټولو خوندي لاره: اوس چې یوازې ستا په A10 کې دی، clean break —
  نوی release key، زوړ key retire، یو ځل uninstall/reinstall.
- User apps باید جلا package او جلا key ولري؛ template چمتو دی، خو
  appbuild به تر ثبوت پورې disabled وي.
- لاندې D1–D6 پرېکړې ستا دي؛ ځواب داسې راکړه: `D1=A D2=A ...`

## 1. Facts (verified, reconciled)

### S-2 — exposed official signing identity
- `beyond-x/android/debug.keystore.b64` is in the **public** repo
  `aramnarmani408-bit/beyond-stage0-proof` (still present at Phase 18
  head `63d72230…`, name only, content never fetched); workflows supply
  its password hardcoded (value never reproduced). Cert SHA-256
  `4da19e3dc27c306f08b37bd7f792f74cbb0c9919618c81ee64e67c338ea3a84a`
  signed the distributed `com.beyondx.app` debug APK (`63180e96`).
- Android update trust = package name + signing cert. Anyone can sign
  a higher-versionCode `com.beyondx.app` APK that Android accepts as
  an in-place update, preserving data/permissions, if arman (or a
  future user) is induced to install it. No revocation exists for
  sideloaded signing keys.
- Deleting the file is **hygiene, not remediation**: public history,
  forks/clones/caches may already hold it; a published private key is
  compromised permanently. Rotation is the only fix.
- Switching keys breaks in-place update: existing installs must
  uninstall (app data lost unless exported) then install the new-key
  build. No sideload migration path; Play App Signing cannot adopt
  this debug key.
- Personal/unshared APK (arman, 2026-12-08) lowers present risk: the
  only known install is arman's A10. It does **not** erase the risk —
  a fake "update" link/file aimed at arman, or any future sharing
  (teacher first, then exhibition, per standing plan), reopens it.
  The teacher/exhibition build must never be debug-signed.

### S-3 — user apps inherit the official identity
- Old pipeline: user HTML dropped into the official shell — same
  `com.beyondx.app`, same exposed cert, BEYOND X native
  plugins/services, 9 permissions, debuggable, source pushed to the
  public repo, APK published as a public pre-release. A user app
  replaces/updates BEYOND X itself; two user apps cannot coexist.
- Containment done: `beyond-x-appbuild.yml` is `disabled_manually`
  (Phase 18 verified). It stays disabled until S-3 signing/isolation
  exist and one benign test build proves them.
- Isolated template prototype exists locally
  (`~/workspace/beyond-ai/user-app-template/`, pushed Phase 7):
  plain WebView, no Capacitor/plugins/JS bridge/BEYOND X classes,
  unique `app.beyondx.user.<16-hex HMAC>` applicationId per
  user+project, INTERNET-only, `debuggable=false`,
  `allowBackup=false`, cleartext off, fail-closed manifest/identity/
  cert audit (rejects official package and exposed debug cert),
  draft workflow (not installed) with dedicated user-apps signing
  from Secrets and private 3-day artifact, no public release.
  Static tests 21/21 (re-run this phase). **No APK proof**: Gradle
  build, merged manifest, A10 rendering, artifact download unproven.

## 2. Recommendation — safest path

**Clean break now (S-2 Option A), dedicated user-apps key (S-3
option 1), appbuild stays disabled until proof.** Rationale: install
base is one phone, so the one-time uninstall/reinstall cost is at its
minimum today and only grows. Option B (debug key internal-only +
new release key) was the Phase 4 recommendation for uninterrupted
A10 testing; it remains acceptable **only** with a hard gate that no
debug-signed APK ever leaves CI/arman's own testing, and it still
ends in the same clean break at first sharing. Doing nothing
(Option C) is not recommended beyond an explicit short delay.

Safest sequence (each step needs arman's yes where marked):
1. Generate new release keystore offline/trusted environment
   (RSA 4096 or EC P-256, validity ≥25 years, strong unique
   passwords). Never commit it; never paste passwords in chat.
2. Back up **before** first use: two encrypted copies in separate
   places arman controls; verify restore. Loss of this key = loss of
   update ability forever. (Custody options in D3 — arman has no
   computer, only the A10, so this choice is real, not formality.)
3. Store in GitHub Secrets (protected `release` environment if
   possible): keystore base64 + passwords as separate secrets
   (names only in docs). New private debug key in Secrets too, so
   even test builds stop using the exposed cert.
4. Release workflow: `assembleRelease`, debuggable=false, apksigner
   gate asserting the **new** cert + `com.beyondx.app`, artifact
   delivery only (no public release) until distribution is decided.
5. Migration on A10 first: export/backup data if supported →
   uninstall old → install new → sign in/restore. Pashto instructions
   written before anyone else migrates.
6. Hygiene after rotation: remove `debug.keystore.b64` from repo
   HEAD and hardcoded passwords from workflows, `.gitignore` +
   secret scanning; state plainly history still contains the old key
   and it is retired, not "fixed by deletion".
7. S-3: create dedicated user-apps key (Secrets + offline backup,
   cert hash recorded), wire gateway private source transfer +
   owner-only download, install template workflow disabled, one
   benign test build, verify package/cert/permissions/private
   download on A10 — only then consider enabling appbuild.
8. Inventory old public `appbuild-*` releases + `appbuilds/` source;
   delete/privatise only on arman's decision (deletion does not
   recall downloads already made).

## 3. Exact decisions for arman

Reply like `D1=A D2=A D3=A D4=A D5=A D6=A` (any mix is fine).

- **D1 — Official signing (S-2):**
  A = Clean break now: new release key, retire exposed debug key
  entirely, one uninstall/reinstall on A10. *(Recommended)*
  B = New release key for anything distributed; exposed debug key
  internal testing only, never shared; clean break at first sharing.
  C = Delay: keep exposed key for now, decide later (risk accepted).
- **D2 — User-app signing (S-3):**
  A = One dedicated user-apps key in Secrets + offline backup.
  *(Recommended start; unique package ids prevent cross-app updates)*
  B = Per-app keys, encrypted server-side (independent revocation,
  more custody/loss risk).
  C = Ephemeral per-build key (no user-app updates ever).
  D = No user APKs at all for now; web preview only, appbuild stays
  disabled indefinitely.
- **D3 — Key custody/backup** (no computer; A10 only):
  A = GitHub Secrets + two encrypted backup copies arman controls
  (e.g. phone storage + trusted cloud/family safe place), passwords
  kept separately, never in chat. *(Recommended)*
  B = GitHub Secrets only (simpler; if Secrets/account lost, updates
  are lost forever).
  C = Wait until arman has a computer/trusted offline place, then
  generate keys there (delays D1/D2, safest custody).
- **D4 — Old public user-app releases/source:**
  A = Inventory first, then delete/privatise on arman's word.
  *(Recommended)*
  B = Leave them public.
- **D5 — Repo hygiene after rotation:**
  A = Remove keystore file from HEAD + hardcoded workflow passwords,
  add secret scanning. *(Recommended; hygiene only, not a fix)*
  B = Leave repo as-is.
- **D6 — First shared build:**
  A = Teacher/exhibition build is the first release-signed build;
  nobody else ever installs a debug-signed BEYOND X. *(Recommended)*
  B = Share debug builds before release key exists (not recommended).

## 4. Risks that remain under every option

- Old-key forgery against **existing** debug installs remains
  possible until those installs are uninstalled; rotation protects
  new installs, it cannot recall the exposed key.
- New-key loss = permanent loss of update path; backup discipline is
  the price of a real identity.
- Shared user-apps signer is safe only while applicationIds stay
  unique and signature-level permissions/sharedUserId are never used.
- Template user JS still has INTERNET; CSP injection for user HTML
  and label/icon validation are still TODO before enabling.
- Unknowns not guessed: forks/clones of the repo, downloads/installs
  beyond arman's A10, unchecked legacy workflows' keystore
  references (Phase 4 §7).

## 5. Manifest (prepared, NOT pushed)

| Local file | Repo path |
|---|---|
| `phase20-s2-s3-decision-packet.md` | `beyond-x/docs/phase20-s2-s3-decision-packet.md` |

Staged hash-verified at `phase4-release-staging/phase20/` with
`phase4-release-staging/phase20-paths.bin`. One batched connector
push later with any accumulated files; do not push now. Never bypass
a denied/stopped approval.
