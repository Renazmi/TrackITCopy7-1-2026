import '../config/storage_keys.dart';
import '../data/seed_data.dart';
import '../models/officer.dart';
import 'api_service.dart';
import 'storage_service.dart';

/// Mirrors `OfficersService` auth/password logic from the Ionic web app.
class OfficerAuthService {
  OfficerAuthService(this._storage, this._api);

  final StorageService _storage;
  final ApiService _api;

  List<Officer> _officers = [];
  Map<int, String> _passwords = {};

  List<Officer> get officers => List.unmodifiable(_officers);

  Future<void> initialize() async {
    await _loadOfficers();
    await _ensureSeededOfficers();
    await _loadPasswords();
    await _ensureSeededPasswords();
    await _ensurePrimaryLoginAccounts();
  }

  Future<void> _loadOfficers() async {
    final rows = _storage.readJsonList(StorageKeys.officers);
    if (rows.isEmpty) {
      _officers = buildDefaultOfficers();
      await _saveOfficers();
      return;
    }
    try {
      _officers = rows.map(Officer.fromJson).toList();
    } catch (_) {
      _officers = buildDefaultOfficers();
      await _saveOfficers();
    }
  }

  Future<void> _saveOfficers() async {
    await _api.saveCollection(
      StorageKeys.officers,
      _officers.map((o) => o.toJson()).toList(),
    );
  }

  Future<void> _loadPasswords() async {
    final raw = _storage.readJsonObject(StorageKeys.officerPasswords);
    if (raw == null) {
      _passwords = {};
      return;
    }
    _passwords = raw.map(
      (key, value) => MapEntry(int.parse(key), '$value'),
    );
  }

  Future<void> _savePasswords() async {
    await _storage.writeJsonObject(
      StorageKeys.officerPasswords,
      _passwords.map((key, value) => MapEntry('$key', value)),
    );
  }

  Future<void> _ensureSeededOfficers() async {
    var changed = false;
    final ids = _officers.map((o) => o.id).toSet();
    for (final seed in buildDefaultOfficers()) {
      if (!ids.contains(seed.id)) {
        _officers.add(seed);
        changed = true;
      }
    }
    if (changed) {
      await _saveOfficers();
    }
  }

  Future<void> _ensureSeededPasswords() async {
    var changed = false;
    for (final entry in defaultOfficerPasswords.entries) {
      if (!_passwords.containsKey(entry.key)) {
        _passwords[entry.key] = entry.value;
        changed = true;
      }
    }
    if (changed) {
      await _savePasswords();
    }
  }

  /// Keeps known login emails/passwords working even after older app data was saved.
  Future<void> _ensurePrimaryLoginAccounts() async {
    var officersChanged = false;
    var passwordsChanged = false;

    for (final login in primaryOfficerLogins) {
      final officer = getOfficerById(login.officerId);
      if (officer != null &&
          officer.email.trim().toLowerCase() != login.email.trim().toLowerCase()) {
        final index = _officers.indexWhere((o) => o.id == login.officerId);
        if (index >= 0) {
          _officers[index] = officer.copyWith(email: login.email);
          officersChanged = true;
        }
      }
      if (_passwords[login.officerId] != login.password) {
        _passwords[login.officerId] = login.password;
        passwordsChanged = true;
      }
    }

    if (officersChanged) await _saveOfficers();
    if (passwordsChanged) await _savePasswords();
  }

  Officer? getOfficerById(int id) {
    try {
      return _officers.firstWhere((o) => o.id == id);
    } catch (_) {
      return null;
    }
  }

  Officer? verifyOfficerLogin(String email, String password) {
    final normalized = email.trim().toLowerCase();
    Officer? officer;
    for (final item in _officers) {
      if (item.email.toLowerCase() == normalized) {
        officer = item;
        break;
      }
    }
    if (officer == null) {
      final aliasId = defaultOfficerEmailAliases[normalized];
      if (aliasId != null) {
        officer = getOfficerById(aliasId);
      }
    }
    if (officer == null) return null;
    final stored = _passwords[officer.id];
    if (stored == null || stored != password) return null;
    return officer;
  }

  Officer? getCurrentOfficer() {
    final raw = _storage.readString(StorageKeys.currentOfficer);
    if (raw == null || raw.isEmpty) return null;
    final id = int.tryParse(raw);
    if (id == null) return null;
    return getOfficerById(id);
  }

  Future<void> setCurrentOfficer(int officerId) async {
    await _storage.writeString(StorageKeys.currentOfficer, '$officerId');
  }

  Future<void> clearCurrentOfficer() async {
    await _storage.remove(StorageKeys.currentOfficer);
  }
}
