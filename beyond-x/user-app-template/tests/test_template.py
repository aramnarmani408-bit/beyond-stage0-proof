#!/usr/bin/env python3
"""Static tests for the S-3 isolated user-app template. No APK is built."""
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import identity  # noqa: E402

AUDIT = os.path.join(ROOT, "tools", "audit.py")
MANIFEST = os.path.join(ROOT, "app/src/main/AndroidManifest.xml")
GOOD_ID = identity.application_id("test-secret", "user-1", "project-1")
passed = failed = 0


def check(name, cond):
    global passed, failed
    if cond:
        passed += 1
        print(f"PASS {name}")
    else:
        failed += 1
        print(f"FAIL {name}")


def audit(*args):
    return subprocess.run(
        [sys.executable, AUDIT, *args], capture_output=True, text=True
    ).returncode


# Identity derivation
check("identity format", bool(identity.APP_ID_RE.match(GOOD_ID)))
check("identity stable", GOOD_ID == identity.application_id("test-secret", "user-1", "project-1"))
check("identity differs per project", GOOD_ID != identity.application_id("test-secret", "user-1", "project-2"))
check("identity differs per user", GOOD_ID != identity.application_id("test-secret", "user-2", "project-1"))
check("identity never official", GOOD_ID != "com.beyondx.app")

# Audit: good template passes
check("manifest audit passes", audit("manifest", MANIFEST, GOOD_ID) == 0)
check("identity audit passes", audit("identity", GOOD_ID) == 0)
check("official package rejected", audit("identity", "com.beyondx.app") != 0)
check("malformed id rejected", audit("identity", "app.beyondx.user.xyz") != 0)
check("cert match passes", audit("cert", "aa" * 32, "AA" * 32) == 0)
check("cert mismatch rejected", audit("cert", "aa" * 32, "bb" * 32) != 0)
check(
    "exposed debug cert rejected",
    audit("cert", "aa" * 32,
          "4da19e3dc27c306f08b37bd7f792f74cbb0c9919618c81ee64e67c338ea3a84a") != 0,
)

# Audit: tampered manifests fail closed
base = open(MANIFEST).read()
tampered = {
    "extra permission": base.replace(
        "android.permission.INTERNET",
        "android.permission.ACCESS_FINE_LOCATION"),
    "debuggable": base.replace(
        'android:allowBackup="false"',
        'android:allowBackup="false" android:debuggable="true"'),
    "service component": base.replace(
        "</application>",
        '<service android:name=".Spy" android:exported="true"/></application>'),
    "cleartext": base.replace(
        'android:usesCleartextTraffic="false"',
        'android:usesCleartextTraffic="true"'),
}
for name, text in tampered.items():
    with tempfile.NamedTemporaryFile("w", suffix=".xml", delete=False) as f:
        f.write(text)
        path = f.name
    check(f"tampered manifest rejected: {name}",
          audit("manifest", path, GOOD_ID) != 0)
    os.unlink(path)

# Template hygiene: no BEYOND X native surface, no keystore/passwords
java = open(os.path.join(
    ROOT, "app/src/main/java/app/beyondx/user/MainActivity.java")).read()
check("no JS bridge", ".addJavascriptInterface(" not in java)
check("no BeyondX classes", "BeyondX" not in java.replace("BEYOND X", ""))
all_text = ""
for dp, _dn, fns in os.walk(ROOT):
    if "tests" in dp or os.path.basename(dp) == "tools":
        continue
    for fn in fns:
        all_text += open(os.path.join(dp, fn), errors="ignore").read()
check("no keystore reference", "debug.keystore" not in all_text)
check("no official package", "com.beyondx.app" not in all_text.replace(
    "never com.beyondx.app", ""))
check("release not debuggable in gradle", "debuggable false" in all_text)

print(f"\n{passed} passed, {failed} failed")
sys.exit(1 if failed else 0)
