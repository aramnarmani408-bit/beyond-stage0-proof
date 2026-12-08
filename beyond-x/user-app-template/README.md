# Isolated user-app template (S-3 prototype)

Local prototype only. The appbuild workflow remains **disabled**; no APK
has been built from this template and none may be distributed until
arman decides signing + private delivery (see
`../phase7-s3-isolated-template.md`).

- Plain WebView shell (`MainActivity.java`): no Capacitor, no plugins,
  no JavaScript bridge, no BEYOND X classes.
- `applicationId = app.beyondx.user.<16 hex HMAC>` per user+project
  (`tools/identity.py` reference implementation).
- INTERNET is the only permission; release build, `debuggable=false`,
  `allowBackup=false`, cleartext off.
- `tools/audit.py`: fail-closed manifest/identity/cert audit.
- `workflow-draft.yml`: draft replacement workflow (private artifact,
  dedicated user-apps signing from Secrets, audit gates). Not installed.
- `tests/test_template.py`: static tests; run `python3 tests/test_template.py`.
