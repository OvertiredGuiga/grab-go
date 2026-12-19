#!/usr/bin/env bash
# Only use on an ephemeral GitHub-hosted Linux runner; never attach a real phone.
set -Eeuo pipefail
[[ $# == 3 && ( $3 == static || $3 == animated ) ]] || { echo "usage: $0 APK FIXTURE_DIRECTORY static|animated"; exit 2; }
apk=$(realpath "$1"); fixtures=$(realpath "$2"); mode=$3
root=$(pwd -P); out="$root/camera-smoke-results/$mode"; mkdir -p "$out"
ui="$(dirname "$(realpath "$0")")/native-camera-ui.py"
[[ -f "$apk" && -f "$ui" && -f "$fixtures/expected.json" ]] || exit 2
: "${GITHUB_SHA:?Exact CI commit required}"
grep -Fqx "Commit: $GITHUB_SHA" "$(dirname "$apk")/BUILD.txt"
[[ "${apk##*/}" == Grabby-Go-test.apk ]]
apk_hash=$(sha256sum "$apk" | cut -d ' ' -f1)
grep -Fxq "$apk_hash  ${apk##*/}" "$(dirname "$apk")/SHA256SUMS.txt"
: "${ANDROID_HOME:?Android SDK required}"
sdk="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
avd="$ANDROID_HOME/cmdline-tools/latest/bin/avdmanager"
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools:$PATH"
work=$(mktemp -d); export ANDROID_AVD_HOME="$work/avds"; mkdir -p "$ANDROID_AVD_HOME"
export ANDROID_SERIAL=emulator-5556
AVD="grabby-camera-$mode"
pid=
finish() {
  local code=$?
  if [[ -n "$pid" ]]; then
    timeout 8 adb -s "$ANDROID_SERIAL" exec-out screencap -p > "$out/final.png" 2>/dev/null || :
    timeout 10 adb -s "$ANDROID_SERIAL" logcat -d -t 6000 > "$out/device-log.txt" 2>/dev/null || :
    timeout 5 adb -s "$ANDROID_SERIAL" emu kill >/dev/null 2>&1 || :
    kill "$pid" >/dev/null 2>&1 || :
  fi
  echo "exit=$code" >> "$out/stages.txt"
}
trap finish EXIT
phase() { echo "$*" | tee -a "$out/stages.txt"; }
phase "setup: synthetic $mode camera, dedicated AVD"
for binary in ffmpeg ffprobe; do
  command -v "$binary" >/dev/null || { phase "INFRA: $binary is missing"; exit 3; }
done
if [[ ! -c /dev/kvm ]]; then phase "INFRA: /dev/kvm missing"; exit 3; fi
if [[ ! -r /dev/kvm || ! -w /dev/kvm ]]; then sudo setfacl -m "u:$(id -un):rw" /dev/kvm; fi
"$sdk" --install 'emulator' 'platform-tools' 'system-images;android-35;default;x86_64'
emulator -accel-check | tee "$out/accel.txt"
if ! grep -Eiq 'usable|is installed and usable' "$out/accel.txt" || grep -Eiq 'not usable' "$out/accel.txt"; then phase "INFRA: no usable acceleration"; exit 3; fi
emulator -version | head -n 8 > "$out/emulator-version.txt" || :
printf 'no\n' | "$avd" create avd -n "$AVD" -k 'system-images;android-35;default;x86_64' --force
# The API-35 portrait preview in run 50489048273 used the left ~360 columns
# of the 640×480 source. Keep the whole QR+quiet zone safely inside that view,
# with 2× nearest-neighbor scaling so every QR module has an integer width.
if [[ "$mode" == static ]]; then
  expected=grabby-test.txt
else
  expected=grabby-test.pdf
fi
gif="$fixtures/optical/$expected.airqr.gif"
[[ "$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$gif")" == 146x146 ]] ||
  { phase 'INFRA: unexpected source fixture size'; exit 3; }
frame='format=rgb24,scale=292:292:flags=neighbor,pad=640:480:34:94:white'
phase "preparing a full QR+white margin inside observed portrait viewport ($mode)"
if [[ "$mode" == static ]]; then
  ffmpeg -hide_banner -loglevel error -i "$gif" -vf "$frame" -frames:v 1 -update 1 "$work/camera.png"
  camera="imagefile:$work/camera.png"
else
  ffmpeg -hide_banner -loglevel error -stream_loop -1 -i "$gif" -vf "$frame,fps=30,format=yuv420p" \
    -t 30 -an -c:v libx264 -preset fast -movflags +faststart "$work/short.mp4"
  # Playback may start before the app. Repeat the exact same 30-second clip for up to 10 min.
  ffmpeg -hide_banner -loglevel error -stream_loop 19 -i "$work/short.mp4" -t 600 -an -c:v copy "$work/camera.mp4"
  camera="videofile:$work/camera.mp4"
fi
phase "booting cold API 35 x86_64 with -camera-back $mode"
emulator @"$AVD" -port 5556 -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect \
  -accel on -camera-back "$camera" -camera-front none > "$out/emulator.log" 2>&1 &
pid=$!
for _ in $(seq 1 110); do
  if [[ "$(timeout 4 adb -s "$ANDROID_SERIAL" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || :)" == 1 ]]; then break; fi
  if ! kill -0 "$pid" 2>/dev/null; then phase "INFRA: emulator terminated; see emulator.log"; exit 3; fi
  sleep 3
done
[[ "$(timeout 6 adb -s "$ANDROID_SERIAL" shell getprop sys.boot_completed | tr -d '\r')" == 1 ]] || { phase "INFRA: emulator boot timed out"; exit 3; }
phase 'booted; network disabled before app is launched'
adb shell cmd connectivity airplane-mode enable
adb shell svc wifi disable; adb shell svc data disable
adb shell svc bluetooth disable || phase 'Bluetooth disable command unavailable; checking resulting state'
setting() { adb shell settings get global "$1" | tr -d '\r'; }
is_offline() {
  [[ "$(setting airplane_mode_on)" == 1 && "$(setting wifi_on)" == 0 ]] || return 1
  case "$(setting bluetooth_on)" in 0|null) ;; *) return 1 ;; esac
  adb shell dumpsys connectivity | tr -d '\r' | grep -Ex '[[:space:]]*Active default network: none[[:space:]]*' >/dev/null
}
for _ in $(seq 1 12); do is_offline && break; sleep 1; done
is_offline || { phase 'INFRA: could not prove airplane mode and no default network'; exit 3; }
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
adb shell input keyevent KEYCODE_WAKEUP; adb shell wm dismiss-keyguard
adb shell wm size 720x1600; adb shell wm density 220
adb install "$apk"
adb shell pm grant dev.grabbygo.optical android.permission.CAMERA
adb shell am start -W -n dev.grabbygo.optical/com.airqr.mobile.MainActivity | tee "$out/launch.txt"
phase 'exercising the installed app, not an image decoder'
python3 "$ui" "$fixtures" "$expected" "$out" "$apk"
phase "PASS: file saved from app matches original bytes and SHA-256 ($expected). Synthetic only."
