# Grabby Go

**English** · [Português (Brasil)](README.pt-BR.md)

Send a file from one device's screen to another device's camera using animated QR codes. Grabby Go transports the **file bytes**, not a link, and does not need to understand the file format. A PDF, image, ZIP, text or another type works within the **2 MiB** limit. Start with the built-in **camera test QR** and then a small file: a large file can take a long time because every missing frame has to be read.

**[Open Grabby Go](https://overtiredguiga.github.io/grab-go/)** · [Releases and standalone HTML](https://github.com/OvertiredGuiga/grab-go/releases)

## Send and receive

1. Open the app once while online on both devices and wait for **Ready offline on this browser**. Reopen in that same browser or shortcut after going offline. If you install a shortcut, prepare that shortcut once while online too.
2. On the sending device choose the file, then start the QR sequence. On the receiving device open Grabby Go, allow access to a compatible camera and point it at the screen. Grabby Go reads the QR codes; no separate reader is needed.
3. Follow the receiver's progress. Repeat missing frames when needed. After the integrity check passes, click **Save file**. The bytes are saved unchanged. Unsafe filename characters may be cleaned; Grabby Go does not open the received file.

### If the camera opens but reads nothing

On the sender, click **Show camera test QR**. In Grabby Go on the receiver, click **Start camera**, center the whole code and its white border, and vary the distance a little until it is sharp. The test should offer a tiny text file to save. For real files, the default **Steady** mode displays fewer bytes per QR and leaves each one on-screen longer. **Manual** holds each QR until you tap **Next QR**; **Fast** trades readability for speed.

### Google Lens or another external reader

Use **Manual** for a small file. If the reader offers **Copy text** for the QR itself, copy the entire text beginning with `GGF1|`; don't select **Search** or copy from an OCR result. Back in Grabby Go, open **Paste from Google Lens or another QR reader**, paste and tap **Add copied QR**. Repeat for each QR. Grabby Go checks and assembles the text locally; Lens integration, offline availability and camera behavior vary by device. Use the built-in reader instead for private files and animated sequences.

If a device has no camera, the receiver can import existing QR frame images, but you still need a separate way to get those images onto that device. The **Civic demo** remains available in its own mode. Its JSON is specific to the fictional pedestrian-observation demo, not a requirement for transferring files.

## Offline storage and privacy

**Keep available offline** optionally asks the browser to protect local site storage against automatic cleanup. The web app never requests it automatically. It does not prevent the user from clearing site data. Generic file sessions stay in memory rather than in saved civic records. The camera frames and transferred bytes are not sent to the internet. A third party who can see the screen can also capture the codes. The integrity check detects altered bytes; it does not authenticate the sender.

Automated tests verified PDF, image, ZIP, JSON, text and binary copies byte for byte and generated/read QR images. Physical camera speed and compatibility have not been verified. [Vendor notices](vendor/THIRD_PARTY_NOTICES.md) apply to the included libraries; the project code does not yet declare a separate reuse license.

## Development

The [file-transfer sources](src/file-transfer/) add this mode to the PWA and standalone builds. For a reproducible input, use the previous Pages docs at commit `49d44ac1e6a988c6c1b8b6e7c76b32b01c64de92` and the standalone `Grabby-Go.html` from [v0.1.1](https://github.com/OvertiredGuiga/grab-go/releases/tag/v0.1.1). See `src/file-transfer/build_file_transfer.py --help`. In a checkout with Node.js: `GRABBY_VENDOR_DIR=../../vendor node --test src/file-transfer/test-codec.cjs`.
