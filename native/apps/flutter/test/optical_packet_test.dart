import 'dart:typed_data';
import 'package:airqr_mobile/optical_packet.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('Complete file bytes and empty file verify; corrupted bytes do not', () {
    final bytes = Uint8List.fromList([0, 255, 102, 125, 0, 42]);
    expect(verifyBytes(packBytes(bytes)), bytes);
    expect(verifyBytes(packBytes(Uint8List(0))), isEmpty);
    final wrongName = safeName('../Relatório final.pdf');
    expect(wrongName, 'Relatório final.pdf');
    final encoded = packBytes(bytes);
    encoded[38] ^= 1;
    expect(() => verifyBytes(encoded), throwsFormatException);
    expect(() => packBytes(Uint8List(maxFileBytes + 1)), throwsFormatException);
  });
  test('Only one bounded AirQR mode-1/stride-256 stream enters Rust', () {
    final bytes = Uint8List(287);
    final view = ByteData.sublistView(bytes);
    bytes[0] = 1;
    view.setUint32(1, 123);
    view.setUint32(9, 1);
    view.setUint32(21, 50);
    view.setUint16(25, 256);
    view.setUint32(27, 3);
    expect(inspectOpticalFrame(bytes)?.session, 123);
    expect(inspectOpticalFrame(bytes)?.symbol, 3);
    view.setUint32(9, 2);
    expect(inspectOpticalFrame(bytes), isNull);
    view.setUint32(9, 1);
    view.setUint32(21, maxWireBytes + 1);
    expect(inspectOpticalFrame(bytes), isNull);
    view.setUint32(21, 50);
    bytes[0] = 2;
    expect(inspectOpticalFrame(bytes), isNull);
    expect(inspectOpticalFrame(Uint8List(31)), isNull);
  });
}
