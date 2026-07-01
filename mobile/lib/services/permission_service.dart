import '../config/role_access.dart';
import 'role_service.dart';

/// Permission checks — mirrors `AccessControlService` module guards.
class PermissionService {
  PermissionService(this._roles);

  final RoleService _roles;

  bool canAccessModule(AccessModule module) {
    final role = _roles.currentRole;
    if (role == null) return false;
    return RoleAccess.canAccess(role, module);
  }

  bool canManageEvents() => false; // Admin-only on web app.

  bool canRecordEventAttendance() =>
      _roles.isStudent || _roles.isOfficer;

  bool canViewOutstandingOfficerStats() =>
      _roles.isOfficer; // Admin also on web; mobile phase excludes admin.

  bool canManageOwnReportsOnly() => _roles.isOfficer;

  bool isModuleBlockedForCurrentRole(AccessModule module) {
    return !canAccessModule(module);
  }
}
