import 'package:mobile_scanner/mobile_scanner.dart';

/// Coordinates QR camera start/stop when the scan tab is shown or hidden.
class QrCameraRegistry {
  QrCameraRegistry._();

  static final QrCameraRegistry instance = QrCameraRegistry._();

  MobileScannerController? _controller;
  void Function(bool visible)? _onVisibilityChanged;
  bool _scanTabActive = false;

  bool get scanTabActive => _scanTabActive;

  void attach(
    MobileScannerController controller, {
    void Function(bool visible)? onVisibilityChanged,
  }) {
    _controller = controller;
    _onVisibilityChanged = onVisibilityChanged;
    if (_scanTabActive) {
      startActive();
    }
  }

  void detach(MobileScannerController controller) {
    if (!identical(_controller, controller)) return;
    _controller = null;
    _onVisibilityChanged = null;
  }

  Future<void> setScanTabActive(bool active) async {
    if (_scanTabActive == active) return;
    _scanTabActive = active;
    _onVisibilityChanged?.call(active);
    if (active) {
      await startActive();
    } else {
      await stopActive();
    }
  }

  Future<void> startActive() async {
    final controller = _controller;
    if (controller == null) return;
    try {
      await controller.stop();
    } catch (_) {}
    try {
      await controller.start();
    } catch (_) {}
  }

  Future<void> stopActive() async {
    final controller = _controller;
    if (controller == null) return;
    try {
      await controller.stop();
    } catch (_) {}
  }
}
