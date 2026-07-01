import 'package:flutter/foundation.dart';

import '../config/storage_keys.dart';
import '../models/trackit_role.dart';
import 'api_service.dart';
import 'attendance_flow_service.dart';
import 'attendance_service.dart';
import 'auth_service.dart';
import 'chat_service.dart';
import 'dashboard_service.dart';
import 'events_service.dart';
import 'officer_auth_service.dart';
import 'organizations_service.dart';
import 'permission_service.dart';
import 'reports_service.dart';
import 'role_service.dart';
import 'storage_service.dart';
import 'student_auth_service.dart';

/// Root app state — initializes services mirroring the Ionic Angular providers.
class AppState extends ChangeNotifier {
  AppState._({
    required this.storage,
    required this.api,
    required this.studentAuth,
    required this.officerAuth,
    required this.auth,
    required this.roles,
    required this.permissions,
    required this.events,
    required this.organizations,
    required this.reports,
    required this.chat,
    required this.attendance,
    required this.attendanceFlow,
    required this.dashboard,
  });

  final StorageService storage;
  final ApiService api;
  final StudentAuthService studentAuth;
  final OfficerAuthService officerAuth;
  final AuthService auth;
  final RoleService roles;
  final PermissionService permissions;
  final EventsService events;
  final OrganizationsService organizations;
  final ReportsService reports;
  final ChatService chat;
  final AttendanceService attendance;
  final AttendanceFlowService attendanceFlow;
  final DashboardService dashboard;

  bool _ready = false;
  bool get isReady => _ready;

  bool _darkMode = false;
  bool get isDarkMode => _darkMode;

  static Future<AppState> create() async {
    final storage = await StorageService.create();
    final api = ApiService(storage);
    final studentAuth = StudentAuthService(storage, api);
    final officerAuth = OfficerAuthService(storage, api);
    final auth = AuthService(storage, studentAuth, officerAuth);
    final roles = RoleService(auth);
    final permissions = PermissionService(roles);
    final events = EventsService(storage, api);
    final organizations = OrganizationsService(storage, api);
    final reports = ReportsService(storage, api);
    final chat = ChatService(storage);
    final attendance = AttendanceService(events);
    final attendanceFlow = AttendanceFlowService();
    final dashboard = DashboardService(
      auth,
      events,
      organizations,
      officerAuth,
      reports,
      chat,
      attendance,
    );

    final state = AppState._(
      storage: storage,
      api: api,
      studentAuth: studentAuth,
      officerAuth: officerAuth,
      auth: auth,
      roles: roles,
      permissions: permissions,
      events: events,
      organizations: organizations,
      reports: reports,
      chat: chat,
      attendance: attendance,
      attendanceFlow: attendanceFlow,
      dashboard: dashboard,
    );

    await state.initialize();
    return state;
  }

  Future<void> initialize() async {
    await auth.initialize();
    await events.initialize();
    await organizations.initialize();
    await reports.initialize();
    await chat.initialize();
    attendance.initialize();
    _darkMode = storage.readString(StorageKeys.mobileTheme) != 'light';
    _ready = true;
    notifyListeners();
  }

  Future<void> setDarkMode(bool enabled) async {
    if (_darkMode == enabled) return;
    _darkMode = enabled;
    await storage.writeString(StorageKeys.mobileTheme, enabled ? 'dark' : 'light');
    notifyListeners();
  }

  Future<void> toggleDarkMode() => setDarkMode(!_darkMode);

  Future<void> refreshDashboards() async {
    notifyListeners();
  }

  void notifyAuthChanged() {
    notifyListeners();
  }

  String? redirectForAuth(String location) {
    if (!_ready) return null;

    final loggedIn = roles.isAuthenticated;
    final onLogin = location == '/login';

    if (!loggedIn && !onLogin) return '/login';
    if (loggedIn && onLogin) {
      return roles.currentRole == TrackitRole.officer
          ? '/officer/dashboard'
          : '/student/dashboard';
    }

    if (loggedIn && location.startsWith('/student') && !roles.isStudent) {
      return '/officer/dashboard';
    }
    if (loggedIn && location.startsWith('/officer') && !roles.isOfficer) {
      return '/student/dashboard';
    }

    return null;
  }
}
