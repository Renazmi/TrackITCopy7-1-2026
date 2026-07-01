import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../../config/app_theme.dart';
import '../../config/trackit_colors.dart';
import '../../utils/trackit_responsive.dart';
import '../../models/event_item.dart';
import '../../models/trackit_role.dart';
import '../../services/app_state.dart';
import '../../services/attendance_service.dart';
import '../../widgets/common/trackit_event_tile.dart';
import '../../widgets/common/trackit_page_layout.dart';
import '../../widgets/common/trackit_scaffold.dart';

class EventsListScreen extends StatefulWidget {
  const EventsListScreen({super.key});

  @override
  State<EventsListScreen> createState() => _EventsListScreenState();
}

class _EventsListScreenState extends State<EventsListScreen> {
  EventStatus _filter = EventStatus.upcoming;
  int? _busyEventId;

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();

    final events = app.events.events
        .where((e) => !e.cancelled && app.events.effectiveStatus(e) == _filter)
        .toList();
    if (_filter == EventStatus.previous) {
      events.sort((a, b) {
        final dateCmp = b.whenDate.compareTo(a.whenDate);
        if (dateCmp != 0) return dateCmp;
        return b.whenTime.compareTo(a.whenTime);
      });
    } else {
      events.sort((a, b) {
        final dateCmp = a.whenDate.compareTo(b.whenDate);
        if (dateCmp != 0) return dateCmp;
        return a.whenTime.compareTo(b.whenTime);
      });
    }

    return TrackitPageLayout(
      title: 'Events',
      subtitle: '',
      showHero: false,
      topPadding: 8,
      onRefresh: () => app.refreshDashboards(),
      body: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const TrackitSectionHeader(title: 'Event list'),
          _StatusTabs(
            selected: _filter,
            onChanged: (status) => setState(() => _filter = status),
          ),
          const SizedBox(height: 12),
          if (events.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 24),
              child: Text(
                'No ${_filterLabel(_filter).toLowerCase()} events.',
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodyMedium,
              ),
            )
          else
            ...events.map(
              (event) => TrackitEventTile(
                event: event,
                badgeLabel: _badgeFor(app.events.effectiveStatus(event)),
                badgeColor: _badgeColor(app.events.effectiveStatus(event)),
                useRawDateTime: true,
                attendanceLines: _attendanceLines(app, event),
                showAttendanceActions: _canRecordAttendance(app),
                canTimeIn: _canTimeIn(app, event),
                canTimeOut: _canTimeOut(app, event),
                attendanceBusy: _busyEventId == event.id,
                onTimeIn: () => _handleTimeIn(app, event),
                onTimeOut: () => _handleTimeOut(app, event),
              ),
            ),
        ],
      ),
    );
  }

  bool _canRecordAttendance(AppState app) =>
      app.roles.isStudent || app.roles.isOfficer;

  bool _hasTimedIn(AppState app, EventItem event) => _myRecord(app, event) != null;

  bool _hasTimedOut(AppState app, EventItem event) {
    final record = _myRecord(app, event);
    return record?.timedOutAt != null;
  }

  bool _canTimeIn(AppState app, EventItem event) {
    if (event.cancelled) return false;
    if (app.events.effectiveStatus(event) == EventStatus.previous) return false;
    return !_hasTimedIn(app, event);
  }

  bool _canTimeOut(AppState app, EventItem event) {
    if (event.cancelled) return false;
    if (app.events.effectiveStatus(event) == EventStatus.previous) return false;
    return _hasTimedIn(app, event) && !_hasTimedOut(app, event);
  }

  Future<void> _handleTimeIn(AppState app, EventItem event) async {
    if (!_canTimeIn(app, event)) return;
    app.attendanceFlow.beginTimeIn(event.id);
    final prefix =
        app.roles.currentRole == TrackitRole.officer ? '/officer' : '/student';
    if (mounted) context.go('$prefix/scan');
  }

  Future<void> _handleTimeOut(AppState app, EventItem event) async {
    if (!_canTimeOut(app, event)) return;
    setState(() => _busyEventId = event.id);

    final AttendanceResult result;
    if (app.roles.isOfficer) {
      final officerId = app.auth.currentOfficer?.id;
      if (officerId == null) {
        setState(() => _busyEventId = null);
        return;
      }
      result = app.attendance.recordOfficerTimeOut(event, officerId);
    } else {
      final studentId = app.auth.currentStudent?.studentId;
      if (studentId == null) {
        setState(() => _busyEventId = null);
        return;
      }
      result = app.attendance.recordStudentTimeOut(event, studentId);
    }

    if (!mounted) return;
    setState(() => _busyEventId = null);
    _showFeedback(
      result.ok ? 'Timed out successfully.' : (result.message ?? 'Could not time out.'),
      isError: !result.ok,
    );
    if (result.ok) app.refreshDashboards();
  }

  void _showFeedback(String message, {required bool isError}) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: isError ? AppTheme.redDark : AppTheme.green,
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  List<String> _attendanceLines(AppState app, EventItem event) {
    if (!_canRecordAttendance(app)) return const [];
    final lines = <String>[];
    final timedIn = _myTimedInLabel(app, event);
    if (timedIn != null) {
      lines.add('Timed in: $timedIn');
    } else {
      lines.add('Not timed in yet');
    }
    final timedOut = _myTimedOutLabel(app, event);
    if (timedOut != null) {
      lines.add('Timed out: $timedOut');
    }
    return lines;
  }

  String? _myTimedInLabel(AppState app, EventItem event) {
    final record = _myRecord(app, event);
    if (record == null) return null;
    return _formatAttendanceTime(record.timedInAt);
  }

  String? _myTimedOutLabel(AppState app, EventItem event) {
    final record = _myRecord(app, event);
    if (record?.timedOutAt == null) return null;
    return _formatAttendanceTime(record!.timedOutAt!);
  }

  ({int timedInAt, int? timedOutAt})? _myRecord(AppState app, EventItem event) {
    if (app.roles.isStudent) {
      final studentId = app.auth.currentStudent?.studentId;
      if (studentId == null) return null;
      final record = app.attendance.getStudentRecord(event.id, studentId);
      if (record == null) return null;
      return (timedInAt: record.timedInAt, timedOutAt: record.timedOutAt);
    }
    if (app.roles.isOfficer) {
      final officerId = app.auth.currentOfficer?.id;
      if (officerId == null) return null;
      final record = app.attendance.getOfficerRecord(event.id, officerId);
      if (record == null) return null;
      return (timedInAt: record.timedInAt, timedOutAt: record.timedOutAt);
    }
    return null;
  }

  String _formatAttendanceTime(int ms) {
    return DateFormat.jm().format(DateTime.fromMillisecondsSinceEpoch(ms));
  }

  String _filterLabel(EventStatus status) => switch (status) {
        EventStatus.upcoming => 'Upcoming',
        EventStatus.current => 'Current',
        EventStatus.previous => 'Previous',
      };

  String _badgeFor(EventStatus status) => switch (status) {
        EventStatus.current => 'Ongoing',
        EventStatus.upcoming => 'Upcoming',
        EventStatus.previous => 'Done',
      };

  Color _badgeColor(EventStatus status) => switch (status) {
        EventStatus.current => AppTheme.green,
        EventStatus.upcoming => AppTheme.blue,
        EventStatus.previous => AppTheme.textMuted,
      };
}

class _StatusTabs extends StatelessWidget {
  const _StatusTabs({required this.selected, required this.onChanged});

  final EventStatus selected;
  final ValueChanged<EventStatus> onChanged;

  @override
  Widget build(BuildContext context) {
    final layout = context.layout;
    final tabFontSize = layout.isCompactWidth ? 11.0 : 13.0;
    final tabPadding = layout.isCompactWidth ? 10.0 : 12.0;
    return Row(
      children: [
        _tab(context, 'Upcoming', EventStatus.upcoming, tabFontSize, tabPadding),
        const SizedBox(width: 8),
        _tab(context, 'Current', EventStatus.current, tabFontSize, tabPadding),
        const SizedBox(width: 8),
        _tab(context, 'Previous', EventStatus.previous, tabFontSize, tabPadding),
      ],
    );
  }

  Widget _tab(
    BuildContext context,
    String label,
    EventStatus status,
    double fontSize,
    double verticalPadding,
  ) {
    final colors = context.trackit;
    final active = selected == status;
    return Expanded(
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: () => onChanged(status),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: EdgeInsets.symmetric(vertical: verticalPadding, horizontal: 4),
          decoration: BoxDecoration(
            color: active ? AppTheme.red : colors.surface,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: active ? AppTheme.red : colors.border,
            ),
          ),
          child: Text(
            label,
            textAlign: TextAlign.center,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontWeight: FontWeight.w700,
              fontSize: fontSize,
              color: active ? Colors.white : colors.textSecondary,
            ),
          ),
        ),
      ),
    );
  }
}
