/// Remembers which event the user chose to time in before opening the scanner.
class AttendanceFlowService {
  int? pendingTimeInEventId;

  void beginTimeIn(int eventId) {
    pendingTimeInEventId = eventId;
  }

  int? takePendingTimeInEventId() {
    final id = pendingTimeInEventId;
    pendingTimeInEventId = null;
    return id;
  }

  void clear() {
    pendingTimeInEventId = null;
  }
}
