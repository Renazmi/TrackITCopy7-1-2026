import '../config/storage_keys.dart';
import 'storage_service.dart';

class ChatMessage {
  const ChatMessage({
    required this.id,
    required this.senderName,
    required this.text,
    required this.timestamp,
  });

  final int id;
  final String senderName;
  final String text;
  final int timestamp;

  factory ChatMessage.fromJson(Map<String, dynamic> json) {
    return ChatMessage(
      id: json['id'] as int? ?? 0,
      senderName: '${json['senderName'] ?? 'Admin'}',
      text: '${json['text'] ?? ''}',
      timestamp: json['timestamp'] as int? ?? 0,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'senderName': senderName,
        'text': text,
        'timestamp': timestamp,
      };
}

/// Mirrors officer channel message count from the Ionic web app.
class ChatService {
  ChatService(this._storage);

  final StorageService _storage;
  List<ChatMessage> _messages = [];

  List<ChatMessage> get messages => List.unmodifiable(_messages);

  Future<void> initialize() async {
    final raw = _storage.readJsonObject(StorageKeys.chatMessages);
    if (raw != null) {
      final rows = raw['messages'];
      if (rows is List && rows.isNotEmpty) {
        _messages = rows.map((e) => ChatMessage.fromJson(e as Map<String, dynamic>)).toList();
        return;
      }
    }

    _messages = [
      ChatMessage(
        id: 0,
        senderName: 'Admin',
        text:
            'Welcome to the officer channel. Mention officers with @, and share events or QR codes from the attach menu.',
        timestamp: DateTime.now().millisecondsSinceEpoch - 60000,
      ),
    ];
    await _persist();
  }

  Future<void> _persist() async {
    await _storage.writeJsonObject(StorageKeys.chatMessages, {
      'messages': _messages.map((m) => m.toJson()).toList(),
    });
  }
}
