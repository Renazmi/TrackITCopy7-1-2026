import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:provider/provider.dart';

import '../../config/app_theme.dart';
import '../../models/event_item.dart';
import '../../services/app_state.dart';
import '../../services/attendance_service.dart';
import '../../services/qr_camera_registry.dart';
import '../../utils/trackit_responsive.dart';
import '../../widgets/common/trackit_decorations.dart';
import '../../widgets/common/trackit_page_layout.dart';

/// QR scanner for event attendance — parses `TRACKIT-EVENT-{id}` like the web app.
class QrScannerScreen extends StatefulWidget {
  const QrScannerScreen({super.key});

  @override
  State<QrScannerScreen> createState() => _QrScannerScreenState();
}

class _QrScannerScreenState extends State<QrScannerScreen> {
  final _controller = MobileScannerController(
    detectionSpeed: DetectionSpeed.normal,
    facing: CameraFacing.back,
  );

  String? _lastResult;
  String? _message;
  bool _isError = false;

  @override
  void initState() {
    super.initState();
    QrCameraRegistry.instance.attach(
      _controller,
      onVisibilityChanged: _handleScanVisibility,
    );
  }

  @override
  void dispose() {
    QrCameraRegistry.instance.detach(_controller);
    _controller.dispose();
    super.dispose();
  }

  void _handleScanVisibility(bool visible) {
    if (!mounted) return;
    if (visible) {
      _startCamera();
    } else {
      _stopCamera();
    }
  }

  Future<void> _startCamera() async {
    try {
      await _controller.start();
    } catch (_) {}
  }

  Future<void> _stopCamera() async {
    try {
      await _controller.stop();
    } catch (_) {}
  }

  int? _parseEventQr(String raw) {
    final match = RegExp(r'^TRACKIT-EVENT-(\d+)$').firstMatch(raw.trim());
    if (match == null) return null;
    return int.tryParse(match.group(1)!);
  }

  void _onDetect(BarcodeCapture capture) {
    final value = capture.barcodes.firstOrNull?.rawValue;
    if (value == null || value == _lastResult) return;

    final eventId = _parseEventQr(value);
    if (eventId == null) {
      setState(() {
        _lastResult = value;
        _isError = true;
        _message = 'Invalid event QR. Scan an official TrackIT event code.';
      });
      return;
    }

    final app = context.read<AppState>();
    final event = app.events.getById(eventId);
    if (event == null) {
      setState(() {
        _lastResult = value;
        _isError = true;
        _message = 'Event #$eventId was not found in the catalog.';
      });
      return;
    }

    if (event.cancelled) {
      setState(() {
        _lastResult = value;
        _isError = true;
        _message = 'This event was cancelled.';
      });
      return;
    }

    if (app.events.effectiveStatus(event) == EventStatus.previous &&
        event.expireQrWhenEventDone) {
      setState(() {
        _lastResult = value;
        _isError = true;
        _message = 'This event has ended. The QR code is no longer valid.';
      });
      return;
    }

    final pendingId = app.attendanceFlow.takePendingTimeInEventId();
    if (pendingId != null && pendingId != eventId) {
      setState(() {
        _lastResult = value;
        _isError = true;
        _message = 'Wrong event QR. Scan the QR for the event you selected.';
      });
      return;
    }

    final recordResult = _recordTimeIn(app, event);
    if (!recordResult.ok) {
      setState(() {
        _lastResult = value;
        _isError = true;
        _message = recordResult.message ?? 'Could not record time in.';
      });
      return;
    }

    app.refreshDashboards();
    setState(() {
      _lastResult = value;
      _isError = false;
      _message = 'Timed in successfully for ${event.title}.';
    });
  }

  AttendanceResult _recordTimeIn(AppState app, EventItem event) {
    if (app.roles.isOfficer) {
      final officer = app.auth.currentOfficer;
      if (officer == null) {
        return const AttendanceResult.fail('Officer session not found.');
      }
      return app.attendance.recordOfficerTimeIn(event, officer);
    }
    if (app.roles.isStudent) {
      final student = app.auth.currentStudent;
      if (student == null) {
        return const AttendanceResult.fail('Student session not found.');
      }
      return app.attendance.recordStudentTimeIn(event, student);
    }
    return const AttendanceResult.fail('Sign in to record attendance.');
  }

  @override
  Widget build(BuildContext context) {
    final layout = context.layout;
    final pendingEventId = context.watch<AppState>().attendanceFlow.pendingTimeInEventId;
    final pendingEvent = pendingEventId != null
        ? context.watch<AppState>().events.getById(pendingEventId)
        : null;

    return TrackitPageLayout(
      title: '',
      subtitle: '',
      showHero: false,
      topPadding: 0,
      body: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (pendingEvent != null)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Text(
                'Scan QR to time in: ${pendingEvent.title}',
                style: Theme.of(context).textTheme.titleMedium,
              ),
            ),
          ClipRRect(
            borderRadius: BorderRadius.circular(22),
            child: SizedBox(
              height: layout.scannerViewportHeight,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  MobileScanner(
                    controller: _controller,
                    onDetect: _onDetect,
                  ),
                  Center(
                    child: SizedBox(
                      width: layout.scannerFrameSize,
                      height: layout.scannerFrameSize,
                      child: Stack(
                        children: [
                          Positioned(top: 0, left: 0, child: _corner(true, true)),
                          Positioned(top: 0, right: 0, child: _corner(true, false)),
                          Positioned(bottom: 0, left: 0, child: _corner(false, true)),
                          Positioned(bottom: 0, right: 0, child: _corner(false, false)),
                        ],
                      ),
                    ),
                  ),
                  Positioned(
                    bottom: 16,
                    left: 16,
                    right: 16,
                    child: Text(
                      'Align the QR code within the frame',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.92),
                        fontWeight: FontWeight.w600,
                        fontSize: 13,
                        shadows: const [
                          Shadow(color: Colors.black54, blurRadius: 8),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          if (_message != null) ...[
            const SizedBox(height: 16),
            TrackitSurfaceCard(
              accentColor: _isError ? AppTheme.red : AppTheme.green,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    _isError ? Icons.error_outline_rounded : Icons.check_circle_outline_rounded,
                    color: _isError ? AppTheme.red : AppTheme.green,
                    size: 22,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      _message!,
                      style: TextStyle(
                        color: _isError ? AppTheme.redDark : AppTheme.green,
                        fontWeight: FontWeight.w600,
                        height: 1.4,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _corner(bool top, bool left) {
    return Container(
      width: 32,
      height: 32,
      decoration: BoxDecoration(
        border: Border(
          top: top ? const BorderSide(color: Colors.white, width: 4) : BorderSide.none,
          bottom: !top ? const BorderSide(color: Colors.white, width: 4) : BorderSide.none,
          left: left ? const BorderSide(color: Colors.white, width: 4) : BorderSide.none,
          right: !left ? const BorderSide(color: Colors.white, width: 4) : BorderSide.none,
        ),
      ),
    );
  }
}

extension _FirstOrNull<E> on Iterable<E> {
  E? get firstOrNull {
    final it = iterator;
    if (!it.moveNext()) return null;
    return it.current;
  }
}
