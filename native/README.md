# Grabby Go · Native Android proof of concept

This source-only prototype uses the AirQR v1.1.2 optical engine at commit `a5eb311c3004fd99e667da07e8b6d59d239809b5`, licensed MIT. It uses Flutter native UI and mobile_scanner's bundled native Android reader; there is no WebView, HTML, synchronization service, account, or network permission. The source, licenses and private work remain separate from the existing Grabby Go web branch. The Android package is `dev.grabbygo.optical`; it does not replace stock AirQR or the browser version.

## Use after a verified APK is available

Install the same APK on both Android phones. Open **Send → Prepare camera test → Show QR fullscreen** on one. Open **Receive → Start camera** on the other, grant camera access and point at the QR. The receiver verifies decoded bytes and writes a file only when you choose **Save file** in Android's document picker. For a PDF or photo, choose a small local file first, around 10–20 KiB. The 2 MiB limit is technical, not a speed promise. Try the camera test once with both phones in airplane mode and compare the recovered bytes. Do not let an untrusted person scan a visible file transfer; the optical channel is not encrypted and the digest does not authenticate the sender or filename.

## Uso depois que houver um APK verificado

Instale o mesmo APK nos dois Androids. No emissor: **Enviar → Preparar teste da câmera → Mostrar QR em tela cheia**. No receptor: **Receber → Iniciar câmera**; autorize a câmera e aponte para a tela do emissor. O arquivo só é gravado depois que você selecionar **Salvar arquivo** e escolher o destino no Android. Comece com um teste de 10 a 20 KiB e repita em modo avião. O limite de 2 MiB não promete velocidade. A leitura óptica não criptografa o arquivo, e a verificação dos bytes não comprova quem enviou nem valida o nome.

## Maintainer verification (not required on phones)

- Match the pinned upstream Flutter 3.38.6, Dart 3.10+, native Rust bridge 2.11.1 and mobile_scanner 7.1.3. Android uses build JDK 17, SDK 36 defaults and NDK 28.2.13676358. App ships arm64-v8a/x86_64 through the upstream Cargokit configuration; no 32-bit claim.
- From `apps/flutter/`, run `flutter pub get`, `flutter analyze`, `flutter test`, then `flutter build apk --release`. Provide an appropriate signing key before a public release and preserve the upstream MIT notices. The optional test build uses the same package name only within this native workstream.
- Verify the **merged APK** has camera permission but no INTERNET or broad file/media permissions. Test the camera cold offline (bundled model), one-file happy path and SHA equality on real devices. Do not advertise iOS; an Android APK does not install on iPhone.
- The JNI bridge accepts a single AirQR mode-1 stream with fixed 256-byte symbols, consistent bounds and no compression. Inside AirQR, a Grabby Go envelope carries an SHA-256 digest and the file. This specialized receiver will not directly accept older Grabby Go browser frames or unfinished upstream AirQR streams. No file or GIF import/preview is used in the receive flow.
