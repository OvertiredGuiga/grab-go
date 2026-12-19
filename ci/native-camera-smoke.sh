#!/usr/bin/env bash
# Only use on an ephemeral GitHub-hosted Linux runner; never attach a real phone.
set -Eeuo pipefail
[[ $# == 3 && ( $3 == static || $3 == animated ) ]] || { echo "usage: $0 APK FIXTURE_DIRECTORY static|animated"; exit 2; }
apk=$(realpath "$1"); fixtures=$(realpath "$2"); mode=$3
root=$(pwd -P); out="$root/camera-smoke-results/$mode"; mkdir -p "$out"
ui="$(dirname "$(realpath "$0")")/native-camera-ui.py"
[[ -f "$apk" && -f "$ui" && -f "$fixtures/expected.json" ]] || exit 2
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
    timeout 10 adb -s "$ANDROID_SERIAL" logcat -d -t 1200 > "$out/device-log.txt" 2>/dev/null || :
    timeout 5 adb -s "$ANDROID_SERIAL" emu kill >/dev/null 2>&1 || :
    kill "$pid" >/dev/null 2>&1 || :
  fi
  echo "exit=$code" >> "$out/stages.txt"
}
trap finish EXIT
phase() { echo "$*" | tee -a "$out/stages.txt"; }
phase "setup: synthetic $mode camera, dedicated AVD"
if [[ ! -c /dev/kvm ]]; then phase "INFRA: /dev/kvm missing"; exit 3; fi
if [[ ! -r /dev/kvm || ! -w /dev/kvm ]]; then sudo setfacl -m "u:$(id -un):rw" /dev/kvm; fi
"$sdk" --install 'emulator' 'platform-tools' 'system-images;android-35;default;x86_64'
emulator -accel-check | tee "$out/accel.txt"
if ! grep -Eiq 'usable|is installed and usable' "$out/accel.txt" || grep -Eiq 'not usable' "$out/accel.txt"; then phase "INFRA: no usable acceleration"; exit 3; fi
emulator -version | head -n 8 > "$out/emulator-version.txt" || :
printf 'no\n' | "$avd" create avd -n "$AVD" -k 'system-images;android-35;default;x86_64' --force
if [[ "$mode" == static ]]; then
  expected=grabby-test.txt; camera="imagefile:$fixtures/optical/static/qr-static.png"
else
  expected=grabby-test.pdf
  # Build the prerecorded camera from the protocol fixture (MP4 needn't be committed).
  bash "$fixtures/make-camera-fixture.sh" "$fixtures/optical/grabby-test.pdf.airqr.gif" "$work/pdf"
  # Camera playback may start before our app; repeat the same 30-second stream.
  ffmpeg -hide_banner -loglevel error -stream_loop 19 -i "$work/pdf/qr-stream.mp4" -t 600 -an -c:v copy "$work/camera.mp4"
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
[[ "$(adb shell settings get global airplane_mode_on | tr -d '\r')" == 1 ]]
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
adb shell input keyevent KEYCODE_WAKEUP; adb shell wm dismiss-keyguard
adb shell wm size 720x1600; adb shell wm density 220
adb install "$apk"
adb shell pm grant dev.grabbygo.optical android.permission.CAMERA
adb shell am start -W -n dev.grabbygo.optical/com.airqr.mobile.MainActivity | tee "$out/launch.txt"
phase 'exercising the installed app, not an image decoder'
python3 "$ui" "$fixtures" "$expected" "$out"
phase "PASS: file saved from app matches original bytes and SHA-256 ($expected). Synthetic only."
