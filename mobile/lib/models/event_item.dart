enum EventStatus { upcoming, current, previous }

class EventItem {
  const EventItem({
    required this.id,
    required this.title,
    required this.whenDate,
    required this.whenTime,
    required this.where,
    required this.assignAll,
    required this.assignedOfficerIds,
    required this.officersAttended,
    required this.attendeesScanned,
    required this.officersTimedIn,
    required this.officersTimedOut,
    required this.attendeesTimedIn,
    required this.attendeesTimedOut,
    required this.status,
    required this.createdAt,
    this.description,
    this.imageUrl,
    this.cancelled = false,
    this.expireQrWhenEventDone = true,
  });

  final int id;
  final String title;
  final String? description;
  final String whenDate;
  final String whenTime;
  final String where;
  final bool assignAll;
  final List<int> assignedOfficerIds;
  final int officersAttended;
  final int attendeesScanned;
  final int officersTimedIn;
  final int officersTimedOut;
  final int attendeesTimedIn;
  final int attendeesTimedOut;
  final EventStatus status;
  final int createdAt;
  final String? imageUrl;
  final bool cancelled;
  final bool expireQrWhenEventDone;

  factory EventItem.fromJson(Map<String, dynamic> json) {
    return EventItem(
      id: json['id'] as int,
      title: '${json['title'] ?? ''}',
      description: json['description'] as String?,
      whenDate: '${json['whenDate'] ?? ''}',
      whenTime: '${json['whenTime'] ?? ''}',
      where: '${json['where'] ?? ''}',
      assignAll: json['assignAll'] as bool? ?? true,
      assignedOfficerIds: (json['assignedOfficerIds'] as List<dynamic>?)
              ?.map((e) => e as int)
              .toList() ??
          [],
      officersAttended: json['officersAttended'] as int? ?? 0,
      attendeesScanned: json['attendeesScanned'] as int? ?? 0,
      officersTimedIn: json['officersTimedIn'] as int? ?? 0,
      officersTimedOut: json['officersTimedOut'] as int? ?? 0,
      attendeesTimedIn: json['attendeesTimedIn'] as int? ?? 0,
      attendeesTimedOut: json['attendeesTimedOut'] as int? ?? 0,
      status: _parseStatus('${json['status'] ?? 'upcoming'}'),
      createdAt: json['createdAt'] as int? ?? 0,
      imageUrl: json['imageUrl'] as String?,
      cancelled: json['cancelled'] as bool? ?? false,
      expireQrWhenEventDone: json['expireQrWhenEventDone'] as bool? ?? true,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'title': title,
        if (description != null) 'description': description,
        'whenDate': whenDate,
        'whenTime': whenTime,
        'where': where,
        'assignAll': assignAll,
        'assignedOfficerIds': assignedOfficerIds,
        'officersAttended': officersAttended,
        'attendeesScanned': attendeesScanned,
        'officersTimedIn': officersTimedIn,
        'officersTimedOut': officersTimedOut,
        'attendeesTimedIn': attendeesTimedIn,
        'attendeesTimedOut': attendeesTimedOut,
        'status': status.name,
        'createdAt': createdAt,
        if (imageUrl != null) 'imageUrl': imageUrl,
        'cancelled': cancelled,
        'expireQrWhenEventDone': expireQrWhenEventDone,
      };

  static EventStatus _parseStatus(String raw) {
    switch (raw) {
      case 'current':
        return EventStatus.current;
      case 'previous':
        return EventStatus.previous;
      default:
        return EventStatus.upcoming;
    }
  }
}
