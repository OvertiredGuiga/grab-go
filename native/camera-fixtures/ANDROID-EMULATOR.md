# Android virtual camera acceptance

For maintainers, not required to use the app on a phone.

Use an AOSP x86_64 Android 35 AVD and an x86_64 or universal Grabby Go APK. Run on a machine with hardware virtualization (KVM on Linux) for predictable boot. The virtual input does not use a physical webcam.

1. Boot with `-camera-back imagefile:/absolute/path/optical/static/qr-static.png -camera-front none`. Wait for `adb shell getprop sys.boot_completed` to return `1`. An ADB serial by itself does not indicate a complete boot.
2. Install the APK. Confirm its merged manifest requests CAMERA but not INTERNET. Launch, open Receive and start the rear camera, without network. Expect one accepted frame and a verified 28-byte TXT. Explicitly save; compare with `expected.json`.
3. Repeat with `-camera-back videofile:/absolute/path/optical/pdf/qr-stream.mp4`. Expect progress across multiple unique frames and a verified 596-byte PDF. Check its SHA-256. Both inputs are synthetic and carry Grabby Go's current native protocol, not the legacy browser QR.
4. On real phones, repeat with Wi-Fi and Bluetooth off. The virtual camera cannot validate autofocus, reflexes, lens selection, or shutter/display interaction.

The current fixtures have been verified by pixel decoding with two independent software readers. In this cloud environment, the emulator launched without KVM but did not report a complete boot within the initial test window. That is not a CameraX/ML Kit pass.

[Official Emulator camera commands](https://developer.android.com/studio/run/emulator-commandline) · [Virtual scene images](https://developer.android.com/studio/run/emulator-use-camera)
