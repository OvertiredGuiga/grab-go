import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:wakelock_plus/wakelock_plus.dart';
import 'native_capture.dart';
import 'optical_packet.dart';
import 'src/rust/api/simple.dart';
import 'src/rust/frb_generated.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const GrabbyApp());
}

typedef Words = String Function(String en, String pt);
const documents = MethodChannel('dev.grabbygo.optical/documents');
Future<void> _decoderTail = Future<void>.value();

Future<T> _decodeSerial<T>(Future<T> Function() action) {
  final job = _decoderTail.then((_) => action());
  _decoderTail = job.then<void>((_) {}, onError: (Object _, StackTrace __) {});
  return job;
}

void _discardDecoder() {
  unawaited(
    _decodeSerial(
      resetDecoder,
    ).then<void>((_) {}, onError: (Object _, StackTrace __) {}),
  );
}

class GrabbyApp extends StatefulWidget {
  const GrabbyApp({super.key});
  @override
  State<GrabbyApp> createState() => _GrabbyAppState();
}

class _GrabbyAppState extends State<GrabbyApp> {
  bool pt = false;
  int mode = 0;
  late Future<void> ready = RustLib.init();
  String tr(String en, String br) => pt ? br : en;
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'Grabby Go',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      useMaterial3: true,
      colorSchemeSeed: const Color(0xFF17675B),
    ),
    home: Scaffold(
      appBar: AppBar(
        title: const Text('Grabby Go'),
        actions: [
          TextButton(
            onPressed: () => setState(() => pt = !pt),
            child: Text(pt ? 'English' : 'Português'),
          ),
        ],
      ),
      body: SafeArea(
        child: FutureBuilder<void>(
          future: ready,
          builder: (context, state) {
            if (state.hasError)
              return Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      tr(
                        'The optical engine did not start.',
                        'O motor óptico não iniciou.',
                      ),
                    ),
                    FilledButton(
                      onPressed: () => setState(() => ready = RustLib.init()),
                      child: Text(tr('Retry', 'Tentar de novo')),
                    ),
                  ],
                ),
              );
            if (state.connectionState != ConnectionState.done)
              return const Center(child: CircularProgressIndicator());
            return mode == 0
                ? Sender(words: tr)
                : Receiver(words: tr, portuguese: pt);
          },
        ),
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: mode,
        onDestinationSelected: (index) => setState(() => mode = index),
        destinations: [
          NavigationDestination(
            icon: const Icon(Icons.qr_code_2),
            label: tr('Send', 'Enviar'),
          ),
          NavigationDestination(
            icon: const Icon(Icons.qr_code_scanner),
            label: tr('Receive', 'Receber'),
          ),
        ],
      ),
    ),
  );
}

class Sender extends StatefulWidget {
  final Words words;
  const Sender({required this.words, super.key});
  @override
  State<Sender> createState() => _SenderState();
}

class _SenderState extends State<Sender> {
  Uint8List? gif;
  String? name;
  int count = 0;
  bool busy = false;
  String? error;
  String t(String en, String pt) => widget.words(en, pt);

  Future<void> choose({bool sample = false}) async {
    if (busy) return;
    setState(() {
      busy = true;
      error = null;
      gif = null;
      count = 0;
      name = null;
    });
    try {
      Uint8List bytes;
      String label;
      if (sample) {
        bytes = Uint8List.fromList(
          'Grabby Go: optical camera test.\n'.codeUnits,
        );
        label = 'grabby-camera-test.txt';
      } else {
        final selected = await documents.invokeMapMethod<String, Object?>(
          'open',
        );
        if (selected == null) return;
        final data = selected['bytes'];
        if (data is! Uint8List || data.length > maxFileBytes)
          throw const FormatException();
        bytes = data;
        label = safeName(
          selected['name'] is String
              ? selected['name'] as String
              : 'download.bin',
        );
      }
      if (!mounted) return;
      final result = await encodeChunkedToZip(
        filename: label,
        data: packBytes(bytes),
        chunkSizeKb: 2050,
        fps: 4,
        eccLevel: 'MEDIUM',
        packetSize: 256,
        raptorqOverhead: 1.65,
        compress: false,
      );
      if (!mounted) return;
      if (!result.success || result.chunkGifs.length != 1)
        throw const FormatException();
      setState(() {
        gif = result.chunkGifs.single;
        count = result.totalFrames;
        name = label;
      });
    } catch (_) {
      if (mounted)
        setState(
          () => error = t(
            'Choose an accessible local file up to 2 MiB.',
            'Escolha um arquivo local acessível de até 2 MiB.',
          ),
        );
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> present() async {
    final qr = gif;
    if (qr == null) return;
    try {
      await WakelockPlus.enable();
    } catch (_) {}
    if (!mounted) {
      try {
        await WakelockPlus.disable();
      } catch (_) {}
      return;
    }
    try {
      await Navigator.of(context).push(
        MaterialPageRoute<void>(
          fullscreenDialog: true,
          builder: (_) => Scaffold(
            backgroundColor: Colors.black,
            appBar: AppBar(title: Text(name ?? 'QR')),
            body: SafeArea(
              child: Center(
                child: Image.memory(
                  qr,
                  fit: BoxFit.contain,
                  filterQuality: FilterQuality.none,
                  semanticLabel: t('Animated file QR', 'QR animado do arquivo'),
                ),
              ),
            ),
          ),
        ),
      );
    } finally {
      try {
        await WakelockPlus.disable();
      } catch (_) {}
    }
  }

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.all(20),
    children: [
      Text(
        t('Send a file', 'Enviar arquivo'),
        style: Theme.of(context).textTheme.headlineMedium,
      ),
      const SizedBox(height: 8),
      Text(
        t(
          'Use two Android devices with this same build. QR carries the file, not a link. Try 10–20 KiB first; the 2 MiB limit is not a speed target. Another camera can read the screen.',
          'Use dois aparelhos Android com esta mesma versão. O QR carrega o arquivo, não um link. Teste primeiro com 10 a 20 KiB. O limite de 2 MiB não é uma promessa de velocidade. Outra câmera pode ler a tela.',
        ),
      ),
      const SizedBox(height: 14),
      FilledButton(
        onPressed: busy ? null : () => choose(),
        child: Text(t('Choose local file', 'Escolher arquivo local')),
      ),
      OutlinedButton(
        onPressed: busy ? null : () => choose(sample: true),
        child: Text(t('Prepare camera test', 'Preparar teste da câmera')),
      ),
      if (busy) const LinearProgressIndicator(),
      if (error != null) Text(error!),
      if (gif != null) ...[
        ListTile(
          title: Text(name ?? ''),
          subtitle: Text(
            t(
              '$count QR frames · repeats',
              '$count quadros QR · ficam em repetição',
            ),
          ),
        ),
        FilledButton(
          onPressed: present,
          child: Text(t('Show QR fullscreen', 'Mostrar QR em tela cheia')),
        ),
      ],
      const SizedBox(height: 16),
      Text(
        t(
          'Native optical prototype based on AirQR (MIT).',
          'Protótipo óptico nativo baseado no AirQR (MIT).',
        ),
      ),
    ],
  );
}

class Receiver extends StatefulWidget {
  final Words words;
  final bool portuguese;
  const Receiver({required this.words, required this.portuguese, super.key});
  @override
  State<Receiver> createState() => _ReceiverState();
}

class _ReceiverState extends State<Receiver> {
  static const maxUniqueSymbols = 16000;
  bool active = false, processing = false, saving = false, failed = false;
  String? feedback;
  Uint8List? result;
  String? filename;
  OpticalFrame? session;
  final seen = <int>{};
  int epoch = 0, received = 0, expected = 0;
  String t(String en, String pt) => widget.words(en, pt);
  @override
  void dispose() {
    epoch++;
    _discardDecoder();
    super.dispose();
  }

  Future<void> clear() async {
    if (processing || saving) return;
    final current = ++epoch;
    setState(() {
      active = false;
      processing = true;
    });
    try {
      await _decodeSerial(resetDecoder);
    } finally {
      if (mounted && current == epoch)
        setState(() {
          session = null;
          seen.clear();
          result = null;
          filename = null;
          failed = false;
          received = 0;
          expected = 0;
          processing = false;
          feedback = null;
        });
    }
  }

  Future<void> capture(Uint8List raw) async {
    if (!active || processing || result != null || failed) return;
    final frame = inspectOpticalFrame(raw);
    if (frame == null || seen.contains(frame.symbol)) return;
    final currentSession = session;
    if (currentSession != null &&
        (frame.session != currentSession.session ||
            frame.length != currentSession.length ||
            frame.stride != currentSession.stride))
      return;
    if (seen.length >= maxUniqueSymbols) {
      setState(() {
        failed = true;
        active = false;
        feedback = t(
          'Transfer limit reached. Clear the receiver before retrying.',
          'Limite de leitura atingido. Limpe o receptor antes de tentar de novo.',
        );
      });
      return;
    }
    processing = true;
    final current = epoch;
    try {
      final fresh = session == null;
      session ??= frame;
      seen.add(frame.symbol);
      final state = await _decodeSerial(() async {
        if (fresh) await resetDecoder();
        return processChunk(data: raw);
      });
      if (!mounted || current != epoch) return;
      if (state.status == 'Completed') {
        final data = state.fileData;
        if (data == null) throw const FormatException();
        final verified = verifyBytes(data);
        _discardDecoder();
        setState(() {
          result = verified;
          filename = safeName(state.filename ?? 'download.bin');
          active = false;
          feedback = t(
            'File integrity checked. Save it when ready.',
            'Integridade do arquivo conferida. Salve quando quiser.',
          );
        });
      } else if (state.status == 'Progress') {
        setState(() {
          received = state.receivedPackets;
          expected = state.expectedPackets;
          feedback = null;
        });
      } else {
        setState(
          () => feedback = t(
            'Could not read this frame. Keep scanning.',
            'Não foi possível ler este quadro. Continue a leitura.',
          ),
        );
      }
    } catch (_) {
      if (mounted && current == epoch)
        setState(() {
          active = false;
          failed = true;
          _discardDecoder();
          feedback = t(
            'Integrity check failed. Nothing saved. Clear and retry.',
            'Falha de integridade. Nada foi salvo. Limpe e tente novamente.',
          );
        });
    } finally {
      if (current == epoch) {
        processing = false;
        if (mounted) setState(() {});
      }
    }
  }

  Future<void> save() async {
    final data = result;
    final label = filename;
    if (data == null || label == null || saving) return;
    setState(() => saving = true);
    try {
      final saved = await documents.invokeMethod<bool>(
        'save',
        <String, Object?>{'name': label, 'bytes': data},
      );
      if (mounted && saved == true)
        setState(
          () => feedback = t(
            'Saved. The app did not open the file.',
            'Salvo. O app não abriu o arquivo.',
          ),
        );
    } catch (_) {
      if (mounted)
        setState(
          () => feedback = t(
            'Could not save the file.',
            'Não foi possível salvar o arquivo.',
          ),
        );
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  @override
  Widget build(BuildContext context) => ListView(
    padding: const EdgeInsets.all(20),
    children: [
      Text(
        t('Receive a file', 'Receber arquivo'),
        style: Theme.of(context).textTheme.headlineMedium,
      ),
      Text(
        t(
          'Aim at the fullscreen QR from the other phone. Missed frames can be recovered.',
          'Aponte para o QR em tela cheia do outro celular. Quadros perdidos podem ser recuperados.',
        ),
      ),
      const SizedBox(height: 10),
      NativeQrCapture(
        active: active,
        portuguese: widget.portuguese,
        onFrame: capture,
      ),
      Wrap(
        spacing: 8,
        children: [
          FilledButton(
            onPressed: active || processing || result != null || failed
                ? null
                : () => setState(() {
                    active = true;
                    feedback = null;
                  }),
            child: Text(t('Start camera', 'Iniciar câmera')),
          ),
          OutlinedButton(
            onPressed: active ? () => setState(() => active = false) : null,
            child: Text(t('Pause', 'Pausar')),
          ),
          TextButton(
            onPressed: (session != null || failed) && !processing && !saving
                ? clear
                : null,
            child: Text(t('Reset receiver', 'Limpar receptor')),
          ),
        ],
      ),
      if (expected > 0 && result == null)
        LinearProgressIndicator(
          value: (received / expected).clamp(0.0, 1.0).toDouble(),
        ),
      if (expected > 0 && result == null)
        Text(
          t(
            '$received / $expected estimated packets',
            '$received / $expected pacotes estimados',
          ),
        ),
      if (feedback != null) Semantics(liveRegion: true, child: Text(feedback!)),
      if (result != null) ...[
        ListTile(
          title: Text(filename!),
          subtitle: Text(result!.length.toString() + ' bytes'),
        ),
        FilledButton(
          onPressed: saving ? null : save,
          child: Text(t('Save file', 'Salvar arquivo')),
        ),
      ],
    ],
  );
}
