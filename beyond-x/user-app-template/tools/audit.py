#!/usr/bin/env python3
"""S-3 fail-closed audit for isolated user-app builds.

Usage:
  audit.py manifest <AndroidManifest.xml> <expected_application_id>
  audit.py cert <expected_userapp_cert_sha256> <actual_cert_sha256>
  audit.py identity <application_id>

Exit 0 = pass. Any mismatch exits 2 and prints the reason. The workflow
must run this on the MERGED manifest (aapt2/apkanalyzer dump converted to
XML, or the template manifest pre-build) and on apksigner output, and
must publish nothing when it fails.
"""
import re
import sys
import xml.etree.ElementTree as ET

NS = "{http://schemas.android.com/apk/res/android}"
APP_ID_RE = re.compile(r"^app\.beyondx\.user\.[0-9a-f]{16}$")
ALLOWED_PERMISSIONS = {"android.permission.INTERNET"}
FORBIDDEN_COMPONENTS = {"service", "receiver", "provider"}
OFFICIAL_PACKAGE = "com.beyondx.app"
# Exposed debug cert (public fingerprint) — a user app must never carry it.
EXPOSED_DEBUG_CERT = (
    "4da19e3dc27c306f08b37bd7f792f74cbb0c9919618c81ee64e67c338ea3a84a"
)


def fail(msg):
    print(f"AUDIT FAIL: {msg}")
    return 2


def check_identity(app_id):
    if app_id == OFFICIAL_PACKAGE:
        return fail("applicationId is the official BEYOND X package")
    if not APP_ID_RE.match(app_id or ""):
        return fail(f"applicationId {app_id!r} is not app.beyondx.user.<16 hex>")
    print(f"AUDIT PASS identity {app_id}")
    return 0


def check_cert(expected, actual):
    norm = lambda s: re.sub(r"[^0-9a-f]", "", (s or "").lower())
    expected, actual = norm(expected), norm(actual)
    if actual == EXPOSED_DEBUG_CERT:
        return fail("APK is signed with the exposed BEYOND X debug cert")
    if not expected or actual != expected:
        return fail("APK cert does not match the dedicated user-apps cert")
    print("AUDIT PASS cert")
    return 0


def check_manifest(path, expected_id):
    rc = check_identity(expected_id)
    if rc:
        return rc
    try:
        root = ET.parse(path).getroot()
    except Exception as e:  # noqa: BLE001 - fail closed on any parse error
        return fail(f"manifest unparseable: {e}")
    pkg = root.get("package")
    if pkg and pkg != expected_id:
        return fail(f"manifest package {pkg!r} != expected {expected_id!r}")
    for perm in root.iter("uses-permission"):
        name = perm.get(NS + "name")
        if name not in ALLOWED_PERMISSIONS:
            return fail(f"permission not allowlisted: {name}")
    app = root.find("application")
    if app is None:
        return fail("no <application> element")
    if app.get(NS + "debuggable") == "true":
        return fail("debuggable=true")
    if app.get(NS + "allowBackup") == "true":
        return fail("allowBackup=true")
    if app.get(NS + "usesCleartextTraffic") == "true":
        return fail("usesCleartextTraffic=true")
    for child in app:
        tag = child.tag.rsplit("}", 1)[-1]
        if tag in FORBIDDEN_COMPONENTS:
            return fail(f"forbidden component in user template: {tag}")
        name = child.get(NS + "name") or ""
        if "beyondx" in name.lower() and "app.beyondx.user" not in name:
            return fail(f"BEYOND X component present: {name}")
    print("AUDIT PASS manifest")
    return 0


def main(argv):
    if len(argv) >= 3 and argv[1] == "identity":
        return check_identity(argv[2])
    if len(argv) >= 4 and argv[1] == "cert":
        return check_cert(argv[2], argv[3])
    if len(argv) >= 4 and argv[1] == "manifest":
        return check_manifest(argv[2], argv[3])
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv))
