import 'dart:convert';
import 'dart:typed_data';
import 'package:crypto/crypto.dart';

const maxFileBytes = 2 * 1024 * 1024;
const maxWireBytes = maxFileBytes + 1024;
final _magic = ascii.encode('GBY1');

String safeName(String value) {
  final parts = value.split(RegExp(r'[/\\]+'));
  var name = (parts.isEmpty ? '' : parts.last)
      .replaceAll(
        RegExp(r'[\x00-\x1f\x7f<>:"|?*\u202a-\u202e\u2066-\u2069]'),
        '_',
      )
      .trim()
      .replaceFirst(RegExp(r'[. ]+$'), '');
  if (name.isEmpty || name == '.' || name == '..') name = 'download.bin';
  if (RegExp(
    r'^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)',
    caseSensitive: false,
  ).hasMatch(name))
    name = '_$name';
  while (utf8.encode(name).length > 160) {
    final units = name.runes.toList()..removeLast();
    name = String.fromCharCodes(units);
  }
  return name;
}

Uint8List packBytes(Uint8List bytes) {
  if (bytes.length > maxFileBytes)
    throw const FormatException('File exceeds limit');
  final out = Uint8List(36 + bytes.length);
  out.setRange(0, 4, _magic);
  out.setRange(4, 36, sha256.convert(bytes).bytes);
  out.setRange(36, out.length, bytes);
  return out;
}

Uint8List verifyBytes(Uint8List packet) {
  const header = 36;
  if (packet.length < header || packet.length > maxFileBytes + header)
    throw const FormatException('Unexpected transfer length');
  for (var i = 0; i < _magic.length; i++) {
    if (packet[i] != _magic[i])
      throw const FormatException('Different file format');
  }
  final bytes = Uint8List.sublistView(packet, header);
  final hash = sha256.convert(bytes).bytes;
  for (var i = 0; i < hash.length; i++) {
    if (packet[i + 4] != hash[i])
      throw const FormatException('Integrity check failed');
  }
  return bytes;
}

class OpticalFrame {
  final int session, symbol, length, stride;
  const OpticalFrame(this.session, this.symbol, this.length, this.stride);
}

OpticalFrame? inspectOpticalFrame(Uint8List bytes) {
  // Only the one-chunk AirQR v1 stream emitted here; bound before Rust allocates.
  if (bytes.length < 31 || bytes[0] != 1) return null;
  final view = ByteData.sublistView(bytes);
  final length = view.getUint32(21);
  final stride = view.getUint16(25);
  if (view.getUint32(5) != 0 ||
      view.getUint32(9) != 1 ||
      view.getUint32(13) != 0 ||
      view.getUint32(17) != 0 ||
      length < 40 ||
      length > maxWireBytes ||
      stride != 256 ||
      bytes.length != 31 + stride)
    return null;
  return OpticalFrame(view.getUint32(1), view.getUint32(27), length, stride);
}
