# Grabby Go

**English** · [Português (Brasil)](README.pt-BR.md)

An offline prototype for collecting and reviewing pedestrian observations. The fictional public route runs from Praça de Desembarque do Aeroporto Municipal de Vila Ipê to Escola Municipal Horizonte. It covers a public crossing, an avenue sidewalk and the crossing in front of the school. It is not a safety certification or a report about a real location.

## Try it

**[Open Grabby Go](https://overtiredguiga.github.io/grab-go/)** · [Downloadable files and sample QR codes](https://github.com/OvertiredGuiga/grab-go/releases)

Open the HTTPS page once with internet on both devices. Wait for **Ready offline on this browser**. Then reopen without internet in the same browser. If you add the app to the home screen, open that shortcut while still online and wait for the same confirmation there. No terminal, Python or app-store installation is required. The phone shows the QR; only the receiving laptop needs camera permission. The camera-less synthetic demo is available in the coordinator view.

After preparing offline use, select **Keep available offline** if you want to ask the browser for protection against automatic cleanup. The browser decides whether to grant it. This is optional and separate from **Ready offline on this browser**.

On the phone, use **Synthetic test batch → Load sample on sender → Start QR sequence**. On the laptop, use **Coordinator laptop → Start camera**. The coordinator’s **Load synthetic demo** reproduces the sequence without a physical camera. The manual fallback uses the individual batch JSON files in `fixtures/`.

1. Send sample batches **A, B, A again, then C**. Stop one reading before it finishes, confirm no partial import, then resume reading.
2. A replay of A must create no records. The final report should show **3 batches, 12 observations and 1 conflict**.
3. The conflict in the morning at P1 is two independent crossing observations, one `good` and one `issue`. Keep both, flag them for human review and export the CSV.
4. A missing observation and `not_observed` do not mean the route was fine. Evidence codes are fictional; no names, photos, personal addresses or GPS locations are collected.

The same-machine demo and image/file import are useful test paths. Neither proves a live transfer between physical devices. The optical channel is not confidential by itself. A successful read does not authenticate the sender.

## Next test

[Decimen](https://github.com/bashalarmistalt/decimen-optical-transfer) already transfers arbitrary files optically, while [KoboToolbox](https://support.kobotoolbox.org/data-collection-tools.html) already collects forms offline. This demo targets the handoff: merge structured reports locally and make conflicts visible. Before treating it as a [Codex for Open Source](https://developers.openai.com/community/codex-for-oss) candidate, run a real pilot and collect evidence of use and active maintenance. A functioning prototype is not proof of eligibility or selection.

## Local storage and licensing

The browser can retain draft records, accepted batches, and decoded parts of unfinished batches. Optional protection does not upload or back up data and does not prevent manual clearing of site data. Save exported JSON batches for recovery; CSV is for reporting. Camera images are not uploaded or saved by the app.

The original project code does not yet have a stated reuse license. The bundled libraries retain their own licenses and notices; see [Third-party notices](vendor/THIRD_PARTY_NOTICES.md).
