import '../config/storage_keys.dart';
import '../data/seed_data.dart';
import '../models/event_item.dart';
import 'api_service.dart';
import 'storage_service.dart';

/// Mirrors `EventsService` from the Ionic web app.
class EventsService {
  EventsService(this._storage, this._api);

  final StorageService _storage;
  final ApiService _api;

  List<EventItem> _events = [];

  List<EventItem> get events => List.unmodifiable(_events);

  Future<void> initialize() async {
    final version = _storage.readInt(StorageKeys.eventsCatalogVersion);
    final useDefaults = version != eventsCatalogVersion;

    if (!useDefaults) {
      final rows = _storage.readJsonList(StorageKeys.events);
      if (rows.isNotEmpty) {
        _events = rows.map(EventItem.fromJson).toList();
        if (_events.isNotEmpty) return;
      }
    }

    _events = buildDefaultEvents();
    await _save();
    await _storage.writeInt(StorageKeys.eventsCatalogVersion, eventsCatalogVersion);
  }

  Future<void> _save() async {
    await _api.saveCollection(
      StorageKeys.events,
      _events.map((e) => e.toJson()).toList(),
    );
  }

  List<EventItem> eventsByStatus(EventStatus status) {
    final list = _events.where((e) => !e.cancelled && effectiveStatus(e) == status).toList();
    if (status == EventStatus.previous) {
      list.sort((a, b) {
        final dateCmp = b.whenDate.compareTo(a.whenDate);
        if (dateCmp != 0) return dateCmp;
        return b.whenTime.compareTo(a.whenTime);
      });
    } else {
      list.sort((a, b) {
        final dateCmp = a.whenDate.compareTo(b.whenDate);
        if (dateCmp != 0) return dateCmp;
        return a.whenTime.compareTo(b.whenTime);
      });
    }
    return list;
  }

  EventItem? getById(int id) {
    for (final event in _events) {
      if (event.id == id) return event;
    }
    return null;
  }

  List<EventItem> eventsToday() {
    final today = _todayStr();
    return _events.where((e) => !e.cancelled && e.whenDate == today).toList()
      ..sort((a, b) => a.whenTime.compareTo(b.whenTime));
  }

  List<EventItem> campusEventsPreview({int limit = 8}) {
    final events = _events.where((e) => !e.cancelled).toList();
    events.sort((a, b) {
      int order(EventStatus s) =>
          s == EventStatus.current ? 0 : (s == EventStatus.upcoming ? 1 : 2);
      final o = order(a.status) - order(b.status);
      if (o != 0) return o;
      if (a.status == EventStatus.previous && b.status == EventStatus.previous) {
        final dateCmp = b.whenDate.compareTo(a.whenDate);
        if (dateCmp != 0) return dateCmp;
        return b.whenTime.compareTo(a.whenTime);
      }
      final dateCmp = a.whenDate.compareTo(b.whenDate);
      if (dateCmp != 0) return dateCmp;
      return a.whenTime.compareTo(b.whenTime);
    });
    return events.take(limit).toList();
  }

  int countEventsToday() {
    final today = _todayStr();
    return _events.where((e) => !e.cancelled && e.whenDate == today).length;
  }

  int countCurrentEvents() {
    return _events.where((e) => !e.cancelled && effectiveStatus(e) == EventStatus.current).length;
  }

  /// Resolves tab status from the event date relative to today.
  EventStatus effectiveStatus(EventItem event) {
    final today = _todayStr();
    final dateCmp = event.whenDate.compareTo(today);
    if (dateCmp > 0) return EventStatus.upcoming;
    if (dateCmp < 0) return EventStatus.previous;
    return EventStatus.current;
  }

  String _todayStr() {
    final now = DateTime.now();
    final m = now.month.toString().padLeft(2, '0');
    final d = now.day.toString().padLeft(2, '0');
    return '${now.year}-$m-$d';
  }
}
