"""Black-box accessibility driver for a disposable emulator with a synthetic camera."""
import hashlib
import json
import os
import re
import subprocess as sp
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

fixtures, name, out, apk = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3]), Path(sys.argv[4])
package = "dev.grabbygo.optical"
activity = package + "/com.airqr.mobile.MainActivity"
build_commit = os.environ["GITHUB_SHA"]
assert re.fullmatch(r"[0-9a-f]{40}", build_commit), "Expected exact GitHub commit SHA"
with apk.open("rb") as f:
    apk_sha256 = hashlib.file_digest(f, "sha256").hexdigest()
assert name in ("grabby-test.txt", "grabby-test.pdf")
assert os.environ["ANDROID_SERIAL"] == "emulator-5556"
meta = json.loads((fixtures / "expected.json").read_text())[name]
original = (fixtures / name).read_bytes()
assert len(original) == meta["bytes"] and hashlib.sha256(original).hexdigest() == meta["sha256"]
stages = out / "stages.txt"


def adb(*args, raw=False, timeout=12):
    result = sp.check_output(["adb", "-s", os.environ["ANDROID_SERIAL"], *args], timeout=timeout)
    return result if raw else result.decode(errors="replace").strip()


def stage(msg):
    with stages.open("a") as f:
        f.write(msg + "\n")
    print(msg, flush=True)


def tree():
    reply = adb("shell", "uiautomator", "dump", "/sdcard/grabby-ci-ui.xml", timeout=10)
    if "dumped to" not in reply.lower():
        raise ET.ParseError("Accessibility snapshot did not complete")
    data = adb("exec-out", "cat", "/sdcard/grabby-ci-ui.xml", raw=True)
    (out / "last-ui.xml").write_bytes(data)
    return list(ET.fromstring(data).iter("node"))


def words(node):
    return [s.strip().casefold() for k in ("text", "content-desc") for s in node.get(k, "").splitlines()]


def matches(node, expected):
    # Flutter NavigationDestination may expose a tab-count suffix.
    return any(s == expected.casefold() or s.startswith(expected.casefold() + ", tab")
               for s in words(node))


def find(label, *, timeout=70, scroll=False):
    deadline = time.monotonic() + timeout
    last_scroll = time.monotonic()
    reported = set()
    while time.monotonic() < deadline:
        try:
            nodes = tree()
        except (sp.SubprocessError, ET.ParseError):
            time.sleep(0.5)
            continue
        for node in nodes:
            labels = "\n".join(words(node))
            for marker in ("camera on", "qr seen:", "estimated packets", "integrity check failed", "camera unavailable"):
                if marker in labels and marker not in reported:
                    reported.add(marker)
                    stage("observed: " + labels[:160])
            if matches(node, label) and node.get("enabled") != "false" and bounds(node):
                return node
        if scroll and time.monotonic() - last_scroll >= 8:
            adb("shell", "input", "swipe", "360", "1200", "360", "550", "300")
            last_scroll = time.monotonic()
        time.sleep(0.4)
    raise RuntimeError("Timed out waiting for visible UI: " + label)


def bounds(node):
    m = re.fullmatch(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", node.get("bounds", ""))
    if not m:
        return None
    x1, y1, x2, y2 = map(int, m.groups())
    return (x1, y1, x2, y2) if x2 > x1 and y2 > y1 else None


def tap(label, **kw):
    x1, y1, x2, y2 = bounds(find(label, **kw))
    adb("shell", "input", "tap", str((x1+x2)//2), str((y1+y2)//2))
    stage("tapped: " + label)


def verify_offline(when):
    settings = {name: adb("shell", "settings", "get", "global", name)
                for name in ("airplane_mode_on", "wifi_on", "bluetooth_on")}
    network = adb("shell", "dumpsys", "connectivity")
    no_default_network = bool(re.search(r"^\s*Active default network: none\s*$", network, re.M))
    stage(f"{when}: {settings}, no default network={no_default_network}")
    if (settings["airplane_mode_on"] != "1" or settings["wifi_on"] != "0"
            or settings["bluetooth_on"] not in ("0", "null") or not no_default_network):
        raise RuntimeError(f"Offline conditions not proved {when}")
    return {**settings, "no_default_network": no_default_network}


first_offline = verify_offline("initial app launch")
find("Choose local file")  # fails if native Rust engine did not load
tap("Receive")
tap("Start camera", scroll=True)
# A valid filename + enabled Save file can only be reached by native capture + integrity check.
find("Save file", timeout=95, scroll=True)
stage("received: native integrity check unlocked Save file")
tap("Save file")
# ACTION_CREATE_DOCUMENT: Android's picker, English locale on stock AOSP.
tap("Save", timeout=45)
find("Saved. The app did not open the file.", timeout=45, scroll=True)
stage("user-confirmed system document save returned to app")
# Android may forbid enumeration of Android/data even on a clean AVD. Check the
# result itself, not the exit code of an unrelated inaccessible subdirectory.
candidates = adb("shell", f"find /sdcard/ -type f -name '{name}' 2>/dev/null || true").splitlines()
candidates = [p.strip() for p in candidates if p.startswith("/sdcard/") and p.strip().endswith("/" + name)]
if len(candidates) != 1:
    raise RuntimeError(f"Expected exactly one new fixture file, got {len(candidates)}")
data = adb("exec-out", "cat", candidates[0], raw=True)
if data != original or hashlib.sha256(data).hexdigest() != meta["sha256"]:
    raise RuntimeError("Saved file differs from original synthetic fixture")
stage("initial transfer: saved file matches fixture byte for byte")
adb("shell", "am", "force-stop", package)
for _ in range(14):
    stopped = adb("shell", f"pidof {package} || true") == ""
    if stopped:
        break
    time.sleep(0.4)
if not stopped:
    raise RuntimeError("App process still running after force-stop")
verify_offline("process stopped")
launch = adb("shell", "am", "start", "-W", "-n", activity)
(out / "relaunch.txt").write_text(launch + "\n")
if not re.search(r"^Status: ok$", launch, re.M):
    raise RuntimeError("Could not reopen the installed app")
find("Choose local file")
reopen_offline = verify_offline("after reopening")
if adb("exec-out", "cat", candidates[0], raw=True) != original:
    raise RuntimeError("Saved file differs from fixture after reopening")
stage("cold reopen while still offline: native engine opened and saved bytes unchanged")
(out / "verified.json").write_text(json.dumps({"name": name, "bytes": len(data),
    "sha256": hashlib.sha256(data).hexdigest(), "identical": True,
    "build_commit": build_commit, "apk_sha256": apk_sha256,
    "initial_offline": first_offline, "reopened_offline": reopen_offline,
    "native_camera_permission": "pregranted by test harness",
    "scope": "API 35 synthetic camera, not physical hardware"}, indent=2) + "\n")
