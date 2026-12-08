#!/usr/bin/env python3
"""Phase 14 static assertions for code-run.yml + games-build.yml.

Usage: workflow-hardening.test.py [workflow-dir]
Default dir: .github/workflows under cwd or any ancestor.
No network, no dispatch: parses YAML and bash -n checks run scripts.
"""
import pathlib, re, subprocess, sys, tempfile
import yaml

PINS = {
    "actions/checkout": "11d5960a326750d5838078e36cf38b85af677262",
    "actions/upload-artifact": "ea165f8d65b6e75b540449e92b4886f43607fa02",
    "actions/download-artifact": "d3f86a106a0bac45b974a628896c90dbdf5c8093",
    "actions/setup-java": "cf277c60eb25467037889841efdb72551f06f6c3",
    "android-actions/setup-android": "9fc6c4e9069bf8d3d10b2204b1fb8f6ef7065407",
    "chickensoft-games/setup-godot": "ac93246ea68518a384c1c280a496e5989341f2f6",
}
EXPECT = {
    "code-run.yml": {"group": "code-run-${{ inputs.job_id }}",
                     "timeouts": {"run": 10, "publish": 5}, "exec": "run"},
    "games-build.yml": {"group": "games-build-${{ inputs.game_id }}",
                        "timeouts": {"build": 30, "publish": 10}, "exec": "build"},
}
fail = 0

def check(cond, msg):
    global fail
    print(("PASS " if cond else "FAIL ") + msg)
    if not cond:
        fail = 1

def find_dir():
    if len(sys.argv) > 1:
        return pathlib.Path(sys.argv[1])
    here = pathlib.Path.cwd()
    for base in [here, *here.parents]:
        cand = base / ".github" / "workflows"
        if (cand / "code-run.yml").exists():
            return cand
    return here / ".github" / "workflows"

WF = find_dir()
for name, exp in EXPECT.items():
    text = (WF / name).read_text()
    doc = yaml.safe_load(text)
    check(doc.get("permissions") == {}, f"{name}: top permissions == {{}}")
    conc = doc.get("concurrency") or {}
    check(conc.get("group") == exp["group"],
          f"{name}: per-id concurrency group")
    check(conc.get("cancel-in-progress") is False,
          f"{name}: cancel-in-progress false (publish never cancelled)")
    for job_name, minutes in exp["timeouts"].items():
        check(doc["jobs"][job_name].get("timeout-minutes") == minutes,
              f"{name}/{job_name}: timeout-minutes == {minutes}")
    check(doc["jobs"][exp["exec"]].get("permissions") == {},
          f"{name}: execution permissions == {{}}")
    check(doc["jobs"]["publish"].get("permissions") == {"contents": "write"},
          f"{name}: publish permissions == contents:write only")
    blob = yaml.safe_dump(doc["jobs"][exp["exec"]])
    check("GH_TOKEN" not in blob and "github.token" not in blob
          and "GITHUB_TOKEN" not in blob,
          f"{name}: execution job token-free")
    for job_name, job in doc["jobs"].items():
        for st in job["steps"]:
            uses = str(st.get("uses", ""))
            if uses:
                m = re.fullmatch(r"([\w.-]+/[\w.-]+)@([0-9a-f]{40})", uses)
                check(bool(m) and PINS.get(m.group(1)) == m.group(2),
                      f"{name}/{job_name}: SHA-pinned {uses[:60]}")
                if "checkout" in uses and job_name != "publish":
                    check((st.get("with") or {}).get("persist-credentials") is False,
                          f"{name}/{job_name}: checkout persist-credentials=false")
            run = st.get("run", "") or ""
            check("inputs." not in run,
                  f"{name}/{job_name}: no inputs.* in run:")
            if run:
                with tempfile.NamedTemporaryFile("w", suffix=".sh") as f:
                    f.write(run); f.flush()
                    r = subprocess.run(["bash", "-n", f.name],
                                       capture_output=True)
                check(r.returncode == 0,
                      f"{name}/{job_name}: run script bash -n clean")
    # Idempotent publish: every gh release create is preceded in the
    # same file by a gh release view guard for a tag.
    creates = [m.start() for m in re.finditer(r"gh release create", text)]
    views = [m.start() for m in re.finditer(r"gh release view", text)]
    check(len(creates) >= 1 and len(views) >= len(creates)
          and all(any(v < c for v in views) for c in creates),
          f"{name}: release create guarded by release view (idempotent)")

# Games diagnostics edge: publish download must not hard-fail when the
# build produced no artifact; failure branch creates the diag file.
g = yaml.safe_load((WF / "games-build.yml").read_text())
dl = [st for st in g["jobs"]["publish"]["steps"]
      if "download-artifact" in str(st.get("uses", ""))]
check(len(dl) == 1 and dl[0].get("continue-on-error") is True,
      "games-build/publish: download-artifact continue-on-error")
gtext = (WF / "games-build.yml").read_text()
check("mkdir -p artifact" in gtext and "no diagnostics captured" in gtext,
      "games-build/publish: diagnostics placeholder when artifact missing")

print("ALL TESTS PASSED" if not fail else "TESTS FAILED")
sys.exit(fail)
