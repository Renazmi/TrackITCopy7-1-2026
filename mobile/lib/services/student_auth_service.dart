import '../config/storage_keys.dart';
import '../data/seed_data.dart';
import '../models/student_account.dart';
import 'api_service.dart';
import 'storage_service.dart';

/// Mirrors `StudentAuthService` from the Ionic web app.
class StudentAuthService {
  StudentAuthService(this._storage, this._api);

  final StorageService _storage;
  final ApiService _api;

  Future<void> initialize() async {
    await _ensureSeededStudents();
  }

  String normalizeStudentId(String studentId) => studentId.trim();

  List<StudentAccount> _readStudents() {
    final rows = _storage.readJsonList(StorageKeys.students);
    return rows.map(StudentAccount.fromJson).toList();
  }

  Future<void> _writeStudents(List<StudentAccount> list) async {
    await _api.saveCollection(
      StorageKeys.students,
      list.map((s) => s.toJson()).toList(),
    );
  }

  Future<void> _ensureSeededStudents() async {
    final list = _readStudents();
    var changed = false;

    for (final seed in defaultSeededStudents) {
      final exists = list.any((s) => s.studentId == seed.studentId);
      if (!exists) {
        list.add(
          StudentAccount(
            studentId: seed.studentId,
            fullName: seed.fullName,
            phone: seed.phone,
            gmail: seed.gmail,
            password: seed.password,
            verified: true,
            profileCompleted: true,
            createdAt: DateTime.now().toIso8601String(),
          ),
        );
        changed = true;
      }
    }

    if (changed) {
      await _writeStudents(list);
    }
  }

  StudentAccount? getStudentById(String studentId) {
    final id = normalizeStudentId(studentId);
    if (id.isEmpty) return null;
    return _readStudents().where((s) => s.studentId == id).firstOrNull;
  }

  StudentAccount? verifyStudentLogin(String login, String password) {
    final id = normalizeStudentId(login);
    if (id.isEmpty || password.isEmpty) return null;
    final student = getStudentById(id);
    if (student == null || !student.verified || student.password != password) {
      return null;
    }
    return student;
  }

  StudentAccount? getCurrentStudentAccount() {
    final session = _storage.readJsonObject(StorageKeys.currentStudent);
    if (session == null) return null;
    final id = normalizeStudentId('${session['studentId'] ?? ''}');
    return getStudentById(id);
  }

  Future<void> setCurrentStudent(StudentAccount student) async {
    if (student.needsProfileCompletion) {
      await _storage.writeString(
        StorageKeys.pendingProfileStudentId,
        normalizeStudentId(student.studentId),
      );
      return;
    }
    await _storage.remove(StorageKeys.pendingProfileStudentId);
    await _storage.writeJsonObject(StorageKeys.currentStudent, {
      'studentId': normalizeStudentId(student.studentId),
      'fullName': student.fullName,
    });
  }

  Future<void> clearCurrentStudent() async {
    await _storage.remove(StorageKeys.currentStudent);
  }
}

extension _FirstOrNull<E> on Iterable<E> {
  E? get firstOrNull {
    final iterator = this.iterator;
    if (!iterator.moveNext()) return null;
    return iterator.current;
  }
}
