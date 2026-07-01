import '../models/event_item.dart';
import '../models/officer.dart';
import '../models/student_account.dart';
import 'events_service.dart';

class AttendanceResult {
  const AttendanceResult.ok() : ok = true, message = null;
  const AttendanceResult.fail(this.message) : ok = false;

  final bool ok;
  final String? message;
}

class OfficerAttendanceRecord {
  OfficerAttendanceRecord({
    required this.eventId,
    required this.officerId,
    required this.officerName,
    required this.section,
    required this.timedInAt,
    this.timedOutAt,
  });

  final int eventId;
  final int officerId;
  final String officerName;
  final String section;
  final int timedInAt;
  int? timedOutAt;
}

class AttendeeAttendanceRecord {
  AttendeeAttendanceRecord({
    required this.eventId,
    required this.section,
    required this.name,
    required this.studentId,
    required this.timedInAt,
    this.timedOutAt,
  });

  final int eventId;
  final String section;
  final String name;
  final String studentId;
  final int timedInAt;
  int? timedOutAt;
}

/// In-memory attendance — mirrors `AttendanceService` seed data from the web app.
class AttendanceService {
  AttendanceService(this._events);

  final EventsService _events;

  final List<OfficerAttendanceRecord> _officerRecords = [];
  final List<AttendeeAttendanceRecord> _attendeeRecords = [];

  void initialize() {
    if (_officerRecords.isNotEmpty || _attendeeRecords.isNotEmpty) return;
    _seedMockData();
  }

  int _t(String date, String time) =>
      DateTime.parse('${date}T$time').millisecondsSinceEpoch;

  void _seedMockData() {
    // Event 4 — Buwan ng Wika (matches current events catalog)
    const event4Date = '2026-06-24';
    const event4Start = '09:00:00';

    final officers4 = [
      (1, 'Faith Turtogo', '3D', null),
      (2, 'Lance Enri Diamzon', '3B', null),
      (3, 'Santos Gicelle', '3C', '11:30:00'),
      (4, 'Jhun Patrick Ramos', '2A', '11:45:00'),
      (5, 'Bongar Faith', '2B', null),
      (6, 'Bangate Diamzon', '1D', '12:00:00'),
    ];
    for (var i = 0; i < officers4.length; i++) {
      final o = officers4[i];
      _officerRecords.add(
        OfficerAttendanceRecord(
          eventId: 4,
          officerId: o.$1,
          officerName: o.$2,
          section: o.$3,
          timedInAt: _t(event4Date, '08:45:00') + i * 120000,
          timedOutAt: o.$4 != null ? _t(event4Date, o.$4!) : null,
        ),
      );
    }

    const sections4 = ['3D', '3B', '2A', '2B', '1D', '1C', '4A'];
    for (var i = 0; i < 98; i++) {
      final sec = sections4[i % sections4.length];
      _attendeeRecords.add(
        AttendeeAttendanceRecord(
          eventId: 4,
          section: sec,
          name: 'Student ${i + 1}',
          studentId: '2024-${(4000 + i).toString().padLeft(4, '0')}',
          timedInAt: _t(event4Date, event4Start) + i * 90000,
          timedOutAt: i < 45 ? _t(event4Date, '12:00:00') + i * 60000 : null,
        ),
      );
    }

    // Demo student timed in for Buwan ng Wika
    _attendeeRecords.add(
      AttendeeAttendanceRecord(
        eventId: 4,
        section: '1A',
        name: 'Demo Attendee',
        studentId: 'DEMO202601',
        timedInAt: _t(event4Date, '09:15:00'),
      ),
    );

    // Event 5 — Graduation (previous)
    _seedPreviousEvent(
      eventId: 5,
      date: '2026-04-18',
      officerIds: [1, 2, 3, 4, 5, 6, 7, 8],
      attendeeCount: 80,
    );

    // Event 6 — Acculturation (previous)
    _seedPreviousEvent(
      eventId: 6,
      date: '2026-05-12',
      officerIds: [1, 2, 3, 4, 5],
      attendeeCount: 60,
    );
  }

  void _seedPreviousEvent({
    required int eventId,
    required String date,
    required List<int> officerIds,
    required int attendeeCount,
  }) {
    for (var i = 0; i < officerIds.length; i++) {
      _officerRecords.add(
        OfficerAttendanceRecord(
          eventId: eventId,
          officerId: officerIds[i],
          officerName: 'Officer ${officerIds[i]}',
          section: '3A',
          timedInAt: _t(date, '08:00:00') + i * 120000,
          timedOutAt: _t(date, '16:00:00'),
        ),
      );
    }
    for (var i = 0; i < attendeeCount; i++) {
      _attendeeRecords.add(
        AttendeeAttendanceRecord(
          eventId: eventId,
          section: '2A',
          name: 'Attendee $i',
          studentId: '2025-${(1000 + i).toString().padLeft(4, '0')}',
          timedInAt: _t(date, '09:00:00') + i * 60000,
          timedOutAt: _t(date, '15:00:00'),
        ),
      );
    }
  }

  List<OfficerAttendanceRecord> getOfficerRecords(int eventId) =>
      _officerRecords.where((r) => r.eventId == eventId).toList();

  List<AttendeeAttendanceRecord> getAttendeeRecords(int eventId) =>
      _attendeeRecords.where((r) => r.eventId == eventId).toList();

  OfficerAttendanceRecord? getOfficerRecord(int eventId, int officerId) {
    for (final r in _officerRecords) {
      if (r.eventId == eventId && r.officerId == officerId) return r;
    }
    return null;
  }

  AttendeeAttendanceRecord? getStudentRecord(int eventId, String studentId) {
    final id = studentId.trim();
    for (final r in _attendeeRecords) {
      if (r.eventId == eventId && r.studentId == id) return r;
    }
    return null;
  }

  int countCheckInsToday() {
    final today = _todayStr();
    final eventIds = <int>{};
    for (final event in _events.events) {
      if (event.cancelled) continue;
      if (event.whenDate == today || event.status == EventStatus.current) {
        eventIds.add(event.id);
      }
    }
    var count = 0;
    for (final id in eventIds) {
      count += getAttendeeRecords(id).length;
    }
    return count;
  }

  String _todayStr() {
    final now = DateTime.now();
    final m = now.month.toString().padLeft(2, '0');
    final d = now.day.toString().padLeft(2, '0');
    return '${now.year}-$m-$d';
  }

  AttendanceResult? _validateEvent(EventItem event) {
    if (event.cancelled) {
      return const AttendanceResult.fail('This event was cancelled.');
    }
    if (_events.effectiveStatus(event) == EventStatus.previous) {
      return const AttendanceResult.fail('This event has ended.');
    }
    return null;
  }

  AttendanceResult recordOfficerTimeIn(EventItem event, Officer officer) {
    final blocked = _validateEvent(event);
    if (blocked != null) return blocked;
    if (getOfficerRecord(event.id, officer.id) != null) {
      return const AttendanceResult.fail('You already timed in for this event.');
    }
    _officerRecords.add(
      OfficerAttendanceRecord(
        eventId: event.id,
        officerId: officer.id,
        officerName: officer.name,
        section: officer.section,
        timedInAt: DateTime.now().millisecondsSinceEpoch,
      ),
    );
    return const AttendanceResult.ok();
  }

  AttendanceResult recordOfficerTimeOut(EventItem event, int officerId) {
    final blocked = _validateEvent(event);
    if (blocked != null) return blocked;
    final record = getOfficerRecord(event.id, officerId);
    if (record == null) {
      return const AttendanceResult.fail('Time in first before timing out.');
    }
    if (record.timedOutAt != null) {
      return const AttendanceResult.fail('You already timed out for this event.');
    }
    record.timedOutAt = DateTime.now().millisecondsSinceEpoch;
    return const AttendanceResult.ok();
  }

  AttendanceResult recordStudentTimeIn(EventItem event, StudentAccount student) {
    final blocked = _validateEvent(event);
    if (blocked != null) return blocked;
    if (getStudentRecord(event.id, student.studentId) != null) {
      return const AttendanceResult.fail('You already timed in for this event.');
    }
    _attendeeRecords.add(
      AttendeeAttendanceRecord(
        eventId: event.id,
        section: '—',
        name: student.fullName,
        studentId: student.studentId,
        timedInAt: DateTime.now().millisecondsSinceEpoch,
      ),
    );
    return const AttendanceResult.ok();
  }

  AttendanceResult recordStudentTimeOut(EventItem event, String studentId) {
    final blocked = _validateEvent(event);
    if (blocked != null) return blocked;
    final record = getStudentRecord(event.id, studentId);
    if (record == null) {
      return const AttendanceResult.fail('Time in first before timing out.');
    }
    if (record.timedOutAt != null) {
      return const AttendanceResult.fail('You already timed out for this event.');
    }
    record.timedOutAt = DateTime.now().millisecondsSinceEpoch;
    return const AttendanceResult.ok();
  }
}
