/// Mirrors localStorage / sessionStorage keys from the Ionic TrackIT web app.
abstract final class StorageKeys {
  // Students
  static const students = 'trackit_students';
  static const currentStudent = 'trackit_current_student';
  static const pendingProfileStudentId = 'trackit_pending_profile_student_id';

  // Officers
  static const officers = 'trackit_officers';
  static const officerPasswords = 'trackit_officer_passwords';
  static const currentOfficer = 'trackit_current_officer';

  // Organizations & events
  static const organizations = 'trackit_organizations';
  static const events = 'trackit_events';
  static const eventsCatalogVersion = 'trackit_events_catalog_version';

  // Reports & chat
  static const reports = 'trackit_reports';
  static const chatMessages = 'trackit_chat_messages';

  // Mobile session (role + id bundle)
  static const mobileSession = 'trackit_mobile_session';

  // Appearance
  static const mobileTheme = 'trackit_mobile_theme';
}
