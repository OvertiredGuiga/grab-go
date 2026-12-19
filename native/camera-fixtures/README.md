# Grabby Go native: physical acceptance kit

**English** · [Português (Brasil)](#português-brasil)

Synthetic files only. Use these to compare the official AirQR control with the Grabby Go native build; install each from its verified distribution and use the **same app on both devices** for each run. The old Grabby Go web release used a different wire format.

### Device matrix

| First pass | Extra coverage |
| --- | --- |
| Android → Android, lower-end fixed-focus if available → typical autofocus | Reverse direction; older/recent Android; both sides after force-close |
| iPhone → iPhone, older main-lens → recent multi-lens model | 1× default, select alternate camera only if default is worse; fresh offline launch |
| Android ↔ iPhone, in both directions | Rear main camera first; front or fixed-focus only as an explicit compatibility result |
| Control: use the same static QR locally via image import, where offered | Distinguishes capture, decoder, protocol acceptance, and save |

### Test sequence

1. Install before disconnecting. Before first launch, switch airplane mode on and confirm Wi‑Fi and Bluetooth are off. Do not use private files. Record OS, camera, lens, build and direction.
2. Show one large, static synthetic QR. Keep its entire white border visible. Start with the rear 1× camera; adjust distance until sharp. Start with a screen brightness that avoids reflections or clipping. Record camera preview, first QR detected, first frame accepted, and verified result separately.
3. Send the sample PDF, PNG and BIN. Briefly cover the receiver camera mid-transfer, then resume viewing. Confirm the display does not require touching each individual frame. Reject unrelated QR and ignore duplicate frames.
4. Save the result explicitly; do not auto-open. Check original name where safe and compare file length and SHA-256 with `expected.json`. An omitted or altered frame must never produce a false verified result.
5. Close the app fully and reopen still offline. Repeat a transfer. No account, browser, network permission, model download, or first-run network setup should be necessary for the optical workflow.

Report **passes only for the named hardware/build pairs**. A sharp QR large enough in the capture is more relevant than the sensor's megapixel rating. Google recommends at least two pixels per smallest barcode element as scanning guidance, not a guarantee. [Google ML Kit](https://developers.google.com/ml-kit/vision/barcode-scanning/android#input_image_guidelines).

## Português (Brasil)

Arquivos fictícios. Para comparar, rode o AirQR oficial nos dois aparelhos e depois o Grabby Go nativo nos dois. A versão web antiga usa outro protocolo.

- **Aparelhos:** teste Android ↔ Android, iPhone ↔ iPhone e Android ↔ iPhone, alternando quem envia. Comece pela câmera traseira principal (1×); teste câmeras fixas ou frontais separadamente, sem prometer o mesmo resultado.
- **Primeira abertura:** após instalar, ligue o modo avião, confirme Wi-Fi e Bluetooth desligados e só então abra. Mostre um QR único, inteiro, com a borda branca. Anote separadamente se abriu o vídeo, detectou um QR, aceitou um quadro e liberou arquivo verificado. Se houver importação de imagem, use uma foto local do mesmo QR para isolar o problema.
- **Arquivo:** transfira o PDF, PNG e BIN. Cubra a câmera por alguns instantes, volte a apontar e confira que a cópia chegou. Salve manualmente e compare tamanho e SHA-256 com o arquivo de referência. Feche e reabra o app ainda em modo avião e repita.
- **Registro:** anote aparelho, versão do sistema, lente, build e sentido da transferência. A câmera precisa entregar imagem nítida; não existe número de megapixels que garanta a leitura em todo aparelho.
