# Grab Go

**English** · [Português (Brasil)](README.pt-BR.md)

An offline prototype for collecting and reviewing pedestrian observations. The fictional public route runs from Praça de Desembarque do Aeroporto Municipal de Vila Ipê to Escola Municipal Horizonte. It covers a public crossing, an avenue sidewalk and the crossing in front of the school. It is not a safety certification or a report about a real location.

## Try it

Extract the bundle and open `index.html`. On the sender, open the observation form. On the receiver, open the coordinator view. Prepare the files on both devices before disconnecting. For the optical demo, turn off mobile data, Wi-Fi and Bluetooth. The QR frames contain the batch, not a URL. A compatible browser and camera permission are needed for live scanning. If the laptop blocks the camera for `file://`, run `python3 -m http.server 8765 --bind 127.0.0.1` from this folder and open `http://127.0.0.1:8765` on that laptop only.

On the phone, use **Synthetic test batch → Load sample on sender → Start QR sequence**. On the laptop, use **Coordinator laptop → Start camera**. The coordinator’s **Load synthetic demo** reproduces the sequence without a physical camera. The manual fallback uses the individual batch JSON files in `fixtures/`.

1. Send sample batches **A, B, A again, then C**. Stop one reading before it finishes, confirm no partial import, then resume reading.
2. A replay of A must create no records. The final report should show **3 batches, 12 observations and 1 conflict**.
3. The conflict in the morning at P1 is two independent crossing observations, one `good` and one `issue`. Keep both, flag them for human review and export the CSV.
4. A missing observation and `not_observed` do not mean the route was fine. Evidence codes are fictional; no names, photos, personal addresses or GPS locations are collected.

The same-machine demo and image/file import are useful test paths. Neither proves a live transfer between physical devices. The optical channel is not confidential by itself. A successful read does not authenticate the sender.

## Next test

[Decimen](https://github.com/bashalarmistalt/decimen-optical-transfer) already transfers arbitrary files optically, while [KoboToolbox](https://support.kobotoolbox.org/data-collection-tools.html) already collects forms offline. This demo targets the handoff: merge structured reports locally and make conflicts visible. Before treating it as a [Codex for Open Source](https://developers.openai.com/community/codex-for-oss) candidate, run a real pilot and collect evidence of use and active maintenance. A functioning prototype is not proof of eligibility or selection.

## Local storage and licensing

The browser profile may retain draft records, accepted batches, and decoded parts of unfinished batches in local storage. Use a separate profile or clear this app's site data after a demo. Camera images are not uploaded or saved by the app.

The original project code does not yet have a stated reuse license. The bundled libraries retain their own licenses and notices; see [Third-party notices](vendor/THIRD_PARTY_NOTICES.md).
