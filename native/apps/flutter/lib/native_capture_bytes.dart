// AirQR 1.1.2 streaming-frame shape guard. Full semantic limits and file
// integrity remain the bounded transfer decoder's responsibility.
import 'dart:typed_data';

enum NativeQrBytes { missing, unrecognized, streaming }

NativeQrBytes classifyNativeQrBytes(Uint8List? bytes) {
  if (bytes == null || bytes.isEmpty) return NativeQrBytes.missing;
  if (bytes.length > 2953 || (bytes[0] != 1 && bytes[0] != 2)) {
    return NativeQrBytes.unrecognized;
  }
  final header = bytes[0] == 2 ? 35 : 31;
  if (bytes.length <= header) return NativeQrBytes.unrecognized;
  final v = ByteData.sublistView(bytes);
  final index = v.getUint32(5), count = v.getUint32(9);
  if (count == 0 ||
      index >= count ||
      v.getUint32(21) == 0 ||
      v.getUint16(25) != bytes.length - header ||
      (bytes[0] == 2 && v.getUint32(27) == 0)) {
    return NativeQrBytes.unrecognized;
  }
  return NativeQrBytes.streaming;
}

bool sameNativeQrBytes(Uint8List a, Uint8List b) {
  if (a.length != b.length) return false;
  for (var i = 0; i < a.length; i++) {
    if (a[i] != b[i]) return false;
  }
  return true;
}
