import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import 'native_capture_bytes.dart';

/// Native-only camera surface. The host enables [active] from an explicit
/// Start camera action and turns it off when switching page or completing.
class NativeQrCapture extends StatefulWidget {
  const NativeQrCapture({
    super.key,
    required this.onFrame,
    required this.active,
    required this.portuguese,
    this.selfTestPacket,
    this.onSelfTestPassed,
  });

  final bool active;
  final bool portuguese;
  final Future<void> Function(Uint8List) onFrame;

  /// Exact bytes of a known synthetic static QR. Non-null isolates a camera
  /// self-test: no file data is forwarded, assembled, or saved.
  final Uint8List? selfTestPacket;
  final VoidCallback? onSelfTestPassed;

  @override
  State<NativeQrCapture> createState() => _NativeQrCaptureState();
}

/// User-selected *local* image fallback. Bound file size before calling.
Future<List<Uint8List>> readNativeQrImage(String localPath) async {
  // This is the exact delegate called by Controller.analyzeImage. Creating
  // and disposing another controller here could close a live platform camera.
  final capture = await MobileScannerPlatform.instance.analyzeImage(
    localPath,
    formats: const [BarcodeFormat.qrCode],
  );
  return [
    for (final barcode in capture?.barcodes ?? const <Barcode>[])
      if (barcode.format == BarcodeFormat.qrCode &&
          classifyNativeQrBytes(barcode.rawBytes) == NativeQrBytes.streaming)
        Uint8List.fromList(barcode.rawBytes!),
  ];
}

class _NativeQrCaptureState extends State<NativeQrCapture>
    with WidgetsBindingObserver {
  final _ctl = MobileScannerController(
    autoStart: false,
    facing: CameraFacing.back,
    cameraResolution: const Size(1280, 720), // Android preference, not a gate.
    detectionSpeed: DetectionSpeed.normal,
    detectionTimeoutMs: 180,
    formats: const [BarcodeFormat.qrCode],
    returnImage: false,
    autoZoom: false,
    torchEnabled: false,
  );
  // mobile_scanner 7.1.3 owns a shared platform camera. Serialize disposal of
  // an older widget with starting a new one after rapid navigation.
  static Future<void> _cameraQueue = Future<void>.value();
  CameraFacing _facing = CameraFacing.back;
  bool _foreground = true, _closed = false, _blocked = false;
  bool _switching = false, _processing = false, _testPassed = false;
  bool _focusHint = false, _decoderError = false, _cameraReadError = false;
  int _seen = 0, _missing = 0, _unknown = 0, _forwarded = 0;

  bool get _wanted => widget.active && _foreground && !_closed;
  bool get _denied =>
      _ctl.value.error?.errorCode == MobileScannerErrorCode.permissionDenied;
  String _t(String en, String pt) => widget.portuguese ? pt : en;

  @override
  void initState() {
    super.initState();
    final life = WidgetsBinding.instance.lifecycleState;
    _foreground = life == null || life == AppLifecycleState.resumed;
    WidgetsBinding.instance.addObserver(this);
    // MobileScanner attaches the controller as its widget mounts.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && !_closed) _sync();
    });
  }

  @override
  void didUpdateWidget(covariant NativeQrCapture oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.active != oldWidget.active) {
      if (widget.active) _blocked = false;
      _sync();
    }
    if (!identical(oldWidget.selfTestPacket, widget.selfTestPacket)) {
      _testPassed = false;
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    _foreground = state == AppLifecycleState.resumed;
    _sync();
    if (mounted && !_closed) setState(() {});
  }

  void _queue(Future<void> Function() action) {
    _cameraQueue = _cameraQueue.then((_) async {
      if (_closed || !mounted) return;
      try {
        await action();
      } catch (_) {
        if (mounted && !_closed) setState(() => _blocked = true);
      }
    });
  }

  void _sync() => _queue(() async {
    if (!_wanted) {
      await _ctl.stop();
      return;
    }
    if (_ctl.value.isRunning || _blocked) return;
    await _ctl.start(cameraDirection: _facing);
    if (_closed || !_wanted) {
      await _ctl.stop();
      return;
    }
    // No further permission prompt after denial. Front-only devices may
    // still support receiving when the default rear facing is unavailable.
    if (!_ctl.value.isRunning && !_denied && _facing == CameraFacing.back) {
      await _ctl.start(cameraDirection: CameraFacing.front);
      if (_ctl.value.isRunning) _facing = CameraFacing.front;
    }
    if (!_wanted) await _ctl.stop();
    if (mounted && !_closed && _wanted) {
      setState(() => _blocked = !_ctl.value.isRunning);
    }
  });

  void _focus() => _queue(() async {
    if (!_wanted || !_ctl.value.isRunning) return;
    try {
      await _ctl.setFocusPoint(const Offset(0.5, 0.5));
    } catch (_) {
      // Some fixed-focus cameras do not accept a focus point.
    }
    if (mounted && !_closed) setState(() => _focusHint = true);
  });

  void _switch() {
    if (!_wanted || _switching) return;
    setState(() => _switching = true);
    _queue(() async {
      try {
        if (!_wanted || !_ctl.value.isRunning) return;
        final previous = _ctl.value.cameraDirection;
        final next = previous == CameraFacing.front
            ? CameraFacing.back
            : CameraFacing.front;
        await _ctl.stop();
        if (!_wanted) return;
        await _ctl.start(cameraDirection: next);
        if (!_wanted) {
          await _ctl.stop();
        } else if (_ctl.value.isRunning) {
          _facing = next;
        } else if (!_denied &&
            previous != CameraFacing.unknown &&
            previous != CameraFacing.external) {
          await _ctl.start(cameraDirection: previous);
        }
      } finally {
        if (mounted && !_closed) setState(() => _switching = false);
      }
    });
  }

  void _detect(BarcodeCapture capture) {
    if (!_wanted || !_ctl.value.isRunning || _processing) return;
    int seen = 0, missing = 0, unknown = 0;
    Uint8List? candidate;
    final selfTest = widget.selfTestPacket;
    for (final barcode in capture.barcodes) {
      if (barcode.format != BarcodeFormat.qrCode) continue;
      seen++;
      // Neither rawValue nor a text encoding can recover arbitrary QR bytes.
      final bytes = barcode.rawBytes;
      switch (classifyNativeQrBytes(bytes)) {
        case NativeQrBytes.missing:
          missing++;
        case NativeQrBytes.unrecognized:
          unknown++;
        case NativeQrBytes.streaming:
          if (bytes != null &&
              (selfTest == null || sameNativeQrBytes(selfTest, bytes))) {
            candidate ??= Uint8List.fromList(bytes);
          } else {
            unknown++;
          }
      }
    }
    if (seen == 0) return;
    setState(() {
      _seen += seen;
      _missing += missing;
      _unknown += unknown;
    });
    if (candidate == null) return;
    if (selfTest != null) {
      if (!_testPassed) {
        setState(() => _testPassed = true);
        widget.onSelfTestPassed?.call();
      }
    } else {
      unawaited(_forward(candidate));
    }
  }

  Future<void> _forward(Uint8List bytes) async {
    _processing = true;
    try {
      await widget.onFrame(bytes);
      if (mounted && !_closed) setState(() => _forwarded++);
    } catch (_) {
      if (mounted && !_closed) setState(() => _decoderError = true);
    } finally {
      _processing = false;
    }
  }

  @override
  void dispose() {
    _closed = true;
    WidgetsBinding.instance.removeObserver(this);
    _cameraQueue = _cameraQueue.then((_) async {
      try {
        await _ctl.stop();
      } catch (_) {
        /* Still dispose below. */
      }
      try {
        await _ctl.dispose();
      } catch (_) {
        /* Native camera is gone. */
      }
    });
    super.dispose();
  }

  String _status(MobileScannerState value) {
    if (!widget.active) return _t('Camera off.', 'Câmera desligada.');
    if (!_foreground) return _t('Camera paused.', 'Câmera pausada.');
    if (value.isStarting) return _t('Opening camera…', 'Abrindo a câmera…');
    if (value.isRunning) {
      final lens = value.cameraDirection == CameraFacing.front
          ? _t('Front', 'Frontal')
          : _t('Rear', 'Traseira');
      final w = value.size.width.toInt(), h = value.size.height.toInt();
      return _t('Camera on', 'Câmera ligada') + ' · $lens · $w×$h';
    }
    if (_denied)
      return _t(
        'Allow camera access in device settings or import a QR image.',
        'Libere a câmera nas configurações do aparelho ou importe uma imagem de QR.',
      );
    if (_blocked || value.error != null)
      return _t(
        'Camera unavailable. Try again or import a QR image.',
        'Câmera indisponível. Tente novamente ou importe uma imagem de QR.',
      );
    return _t('Waiting for the camera.', 'Aguardando a câmera.');
  }

  @override
  Widget build(
    BuildContext context,
  ) => ValueListenableBuilder<MobileScannerState>(
    valueListenable: _ctl,
    builder: (context, value, _) {
      final running = _wanted && value.isRunning;
      final cameras = value.availableCameras;
      final canSwitch =
          running &&
          !_switching &&
          (cameras == null || cameras > 1) &&
          (value.cameraDirection == CameraFacing.front ||
              value.cameraDirection == CameraFacing.back);
      return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          AspectRatio(
            aspectRatio: 4 / 3,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: MobileScanner(
                controller: _ctl,
                useAppLifecycleState: false,
                fit: BoxFit.contain,
                onDetect: _detect,
                onDetectError: (_, _) {
                  if (mounted && !_closed && _wanted) {
                    setState(() => _cameraReadError = true);
                  }
                },
                errorBuilder: (_, _) => const ColoredBox(color: Colors.black),
              ),
            ),
          ),
          const SizedBox(height: 8),
          Semantics(liveRegion: true, child: Text(_status(value))),
          if (running && _seen == 0)
            Text(
              _t(
                'No QR detected yet. Keep the full code and white border in view.',
                'Nenhum QR detectado ainda. Enquadre o código inteiro e a margem branca.',
              ),
            ),
          if (running || _seen != 0)
            Text(
              _t('QR seen', 'QR lidos') +
                  ': $_seen · ' +
                  _t('No raw bytes', 'Sem bytes brutos') +
                  ': $_missing · ' +
                  _t('Not recognized', 'Não reconhecidos') +
                  ': $_unknown · ' +
                  _t('Sent to receiver', 'Enviados ao receptor') +
                  ': $_forwarded',
            ),
          if (_cameraReadError)
            Text(
              _t(
                'A camera read failed. Try a paused QR or import its image.',
                'Uma leitura da câmera falhou. Tente um QR pausado ou importe sua imagem.',
              ),
            ),
          if (_decoderError)
            Text(
              _t(
                'Receiver rejected a packet.',
                'O receptor rejeitou um quadro.',
              ),
            ),
          if (widget.selfTestPacket != null)
            Semantics(
              liveRegion: true,
              child: Text(
                _testPassed
                    ? _t(
                        'Camera test passed: exact synthetic bytes detected.',
                        'Teste da câmera aprovado: bytes fictícios lidos sem mudanças.',
                      )
                    : _t(
                        'Show the paused test QR. The app saves nothing.',
                        'Mostre o QR de teste pausado. O app não salva nada.',
                      ),
              ),
            ),
          if (_focusHint)
            Text(
              _t(
                'If the image stays blurry, move back and enlarge the QR. Some lenses have fixed focus.',
                'Se ficar borrado, afaste a câmera e aumente o QR. Algumas lentes têm foco fixo.',
              ),
            ),
          Wrap(
            spacing: 8,
            children: [
              OutlinedButton(
                onPressed: canSwitch ? _switch : null,
                child: Text(_t('Switch front/rear', 'Trocar frontal/traseira')),
              ),
              OutlinedButton(
                onPressed: running && !_switching ? _focus : null,
                child: Text(_t('Focus center', 'Focar no centro')),
              ),
              if (_wanted && _blocked && !_denied)
                OutlinedButton(
                  onPressed: () {
                    setState(() => _blocked = false);
                    _sync();
                  },
                  child: Text(_t('Retry camera', 'Tentar câmera novamente')),
                ),
            ],
          ),
        ],
      );
    },
  );
}
