import '../models/event_item.dart';
import '../models/officer.dart';
import '../models/organization.dart';
import '../models/student_account.dart';

/// Default catalog version — mirrors `EVENTS_CATALOG_VERSION` in events.service.ts.
const eventsCatalogVersion = 2;

/// Pre-seeded students — mirrors `DEFAULT_SEEDED_STUDENTS` in student-auth.service.ts.
const defaultSeededStudents = [
  StudentAccount(
    studentId: '201172223',
    fullName: 'Lance Enri B Diamzon',
    phone: '09163827405',
    gmail: 'lanceenrid29@gmail.com',
    password: 'Lanceenri29',
  ),
  StudentAccount(
    studentId: '201172224',
    fullName: 'Renaz Mi',
    phone: '09163827406',
    gmail: 'renazmi30@gmail.com',
    password: 'Lanceenri29',
  ),
  StudentAccount(
    studentId: '2021-00341',
    fullName: 'Althea Reyes',
    phone: '09171234567',
    gmail: 'altheareyes01@gmail.com',
    password: 'Altheareyes01',
  ),
  StudentAccount(
    studentId: '2022-00201',
    fullName: 'Maria Alvarez',
    phone: '09181234567',
    gmail: 'mariaalvarez01@gmail.com',
    password: 'Mariaalvarez01',
  ),
  StudentAccount(
    studentId: '2025-01001',
    fullName: 'Andrea Cruz',
    phone: '09191234567',
    gmail: 'andreacruz01@gmail.com',
    password: 'Andreacruz01',
  ),
  StudentAccount(
    studentId: '2025-02001',
    fullName: 'Isabella Ramos',
    phone: '09201234567',
    gmail: 'isabellaramos01@gmail.com',
    password: 'Isabellaramos01',
  ),
  StudentAccount(
    studentId: 'DEMO202601',
    fullName: 'Demo Attendee',
    phone: '09170000002',
    gmail: 'demo.attendee@gmail.com',
    password: 'DemoAttendee1',
  ),
];

/// Officer login passwords — mirrors `DEFAULT_SEEDED_OFFICER_PASSWORDS`.
const defaultOfficerPasswords = <int, String>{
  1: 'Faithturtogo01',
  2: 'Lanceenri29',
  3: 'Gicellesantos01',
  4: 'Jhunepatrick01',
  5: 'Bongarfaith01',
  6: 'Bangatediamzon01',
  12: 'Michaeltorres01',
  13: 'Sarahlopez01',
  15: 'DemoOfficer1',
};

/// Primary mobile login accounts — email/password always kept in sync.
const primaryOfficerLogins = <({int officerId, String email, String password})>[
  (officerId: 2, email: 'renazmi29@gmail.com', password: 'Lanceenri29'),
];

/// Alternate login emails that map to an existing officer record.
const defaultOfficerEmailAliases = <String, int>{
  'renazmi29@gmail.com': 2,
};

int _seedScore(int officerId, int salt, int min, int max) {
  var n = officerId * 9301 + salt * 49297;
  n = (n ^ (n >> 16)) * 2246822519;
  n = (n ^ (n >> 13)) * 3266489917;
  n = (n ^ (n >> 16)) >>> 0;
  return min + (n % (max - min + 1));
}

Officer _officer(
  int id,
  String name,
  String position,
  String email,
  String yearLevel,
  String section,
  int organizationId, {
  String? studentId,
  String? phone,
  String? bio,
  String? hobby,
  List<String>? achievements,
}) {
  return Officer(
    id: id,
    name: name,
    position: position,
    email: email,
    yearLevel: yearLevel,
    section: section,
    attendanceCount: _seedScore(id, 11, 12, 48),
    dailyAttendanceCount: _seedScore(id, 29, 10, 45),
    organizationId: organizationId,
    studentId: studentId,
    phone: phone,
    bio: bio,
    hobby: hobby,
    achievements: achievements,
  );
}

/// Default officers — mirrors `DEFAULT_OFFICER_RECORDS` in officers.service.ts.
List<Officer> buildDefaultOfficers() {
  return [
    _officer(1, 'Faith Turtogo', 'President', 'john.delacruz@trackit.local', '3', 'D', 1,
        studentId: '2021-001234', phone: '+63 912 345 6789',
        bio: 'Dedicated leader passionate about community service and student empowerment.',
        hobby: 'Reading, Public speaking, Chess',
        achievements: ['Outstanding Officer 2023', 'Best Thesis Award', 'Leadership Excellence Award']),
    _officer(2, 'Lance Enri Diamzon', 'Vice President', 'renazmi29@gmail.com', '3', 'B', 1,
        studentId: '2021-001235', phone: '+63 923 456 7890'),
    _officer(3, 'Santos Gicelle', 'Secretary', 'carlos.reyes@trackit.local', '3', 'C', 1,
        studentId: '2021-001236', phone: '+63 934 567 8901'),
    _officer(4, 'Jhun Patrick Ramos', 'Treasurer', 'anna.garcia@trackit.local', '2', 'A', 1,
        studentId: '2022-001237', phone: '+63 945 678 9012'),
    _officer(9, 'Maria Elena Cruz', 'Auditor', 'elena.cruz@trackit.local', '2', 'C', 1,
        studentId: '2022-001242', phone: '+63 901 234 5678'),
    _officer(10, 'David Martinez', 'P.R.O.', 'david.martinez.pro@trackit.local', '2', 'D', 1,
        studentId: '2022-001243', phone: '+63 902 345 6789'),
    _officer(11, 'Ana Sofia Lopez', 'Member', 'ana.lopez@trackit.local', '1', 'B', 1,
        studentId: '2023-001244', phone: '+63 903 456 7890'),
    _officer(5, 'Bongar Faith', 'Literary Editor', 'michael.torres@trackit.local', '2', 'B', 2,
        studentId: '2022-001238', phone: '+63 956 789 0123'),
    _officer(6, 'Bangate Diamzon', 'Photo Editor', 'sarah.lopez@trackit.local', '1', 'D', 2,
        studentId: '2023-001239', phone: '+63 967 890 1234'),
    _officer(7, 'Santos Gicelle', 'Staff Writer', 'david.martinez@trackit.local', '1', 'C', 2,
        studentId: '2023-001240', phone: '+63 978 901 2345'),
    _officer(8, 'Ramos Jhun Patrick', 'Member', 'lisa.fernandez@trackit.local', '4', 'A', 2,
        studentId: '2020-001241', phone: '+63 989 012 3456'),
    _officer(12, 'Michael Torres', 'Editor-in-Chief', 'michael.torres.chief@trackit.local', '4', 'D', 2,
        studentId: '2020-001245', phone: '+63 904 567 8901'),
    _officer(13, 'Sarah Lopez', 'Managing Editor', 'sarah.lopez.managing@trackit.local', '3', 'A', 2,
        studentId: '2021-001246', phone: '+63 905 678 9012'),
    _officer(14, 'Lisa Fernandez', 'News Editor', 'lisa.fernandez.news@trackit.local', '3', 'B', 2,
        studentId: '2021-001247', phone: '+63 906 789 0123'),
    _officer(15, 'Demo Officer', 'Member', 'demo.officer@trackit.local', '2', 'A', 1,
        studentId: 'DEMO-OFF-01', phone: '+63 917 000 0001',
        bio: 'Demo officer account for testing officer permissions.'),
    _officer(16, 'Carlos Reyes', 'President', 'carlos.reyes.asp@trackit.local', '3', 'A', 3,
        studentId: '2021-001250', phone: '+63 907 890 1234'),
    _officer(17, 'Anna Garcia', 'Vice President', 'anna.garcia.asp@trackit.local', '3', 'C', 3,
        studentId: '2021-001251', phone: '+63 908 901 2345'),
    _officer(18, 'Mark Villanueva', 'Secretary', 'mark.villanueva.asp@trackit.local', '2', 'B', 3,
        studentId: '2022-001252', phone: '+63 909 012 3456'),
    _officer(19, 'Patricia Lim', 'Treasurer', 'patricia.lim.asp@trackit.local', '2', 'D', 3,
        studentId: '2022-001253', phone: '+63 910 123 4567'),
    _officer(20, 'Gyomei Santos', 'Member', 'gyomei.santos@trackit.local', '3', 'A', 1,
        studentId: '2021-001260', phone: '+63 911 234 5678'),
    _officer(21, 'Kyojuro Reyes', 'Member', 'kyojuro.reyes@trackit.local', '2', 'B', 3,
        studentId: '2022-001261', phone: '+63 912 345 6780'),
    _officer(22, 'Obanai Mendoza', 'Photo Editor', 'obanai.mendoza@trackit.local', '3', 'C', 2,
        studentId: '2021-001262', phone: '+63 913 456 7891'),
    _officer(23, 'Tengen Rivera', 'P.R.O.', 'tengen.rivera@trackit.local', '4', 'D', 3,
        studentId: '2020-001263', phone: '+63 914 567 8902'),
  ];
}

/// Default organizations — mirrors organizations.service.ts.
const defaultOrganizations = [
  Organization(id: 1, name: 'ELITE'),
  Organization(id: 2, name: 'Obra'),
  Organization(id: 3, name: 'ASP'),
];

EventItem _campusEvent(
  int id,
  String title,
  String description,
  String whenDate,
  String whenTime,
  String where,
  EventStatus status,
  int createdDaysAgo, {
  int officersAttended = 0,
  int attendeesScanned = 0,
  int officersTimedIn = 0,
  int officersTimedOut = 0,
  int attendeesTimedIn = 0,
  int attendeesTimedOut = 0,
}) {
  return EventItem(
    id: id,
    title: title,
    description: description,
    whenDate: whenDate,
    whenTime: whenTime,
    where: where,
    assignAll: true,
    assignedOfficerIds: const [],
    officersAttended: officersAttended,
    attendeesScanned: attendeesScanned,
    officersTimedIn: officersTimedIn,
    officersTimedOut: officersTimedOut,
    attendeesTimedIn: attendeesTimedIn,
    attendeesTimedOut: attendeesTimedOut,
    status: status,
    createdAt: DateTime.now().millisecondsSinceEpoch - (86400000 * createdDaysAgo),
  );
}

/// Default events — mirrors `DEFAULT_EVENTS` in events.service.ts.
List<EventItem> buildDefaultEvents() {
  return [
    _campusEvent(1, 'Colloquium', 'Student research presentations and academic panel discussions.',
        '2026-09-08', '09:00', 'DCT Auditorium', EventStatus.upcoming, 3),
    _campusEvent(2, 'Intramurals', 'Campus-wide sports and games competition among student teams.',
        '2026-10-06', '07:00', 'DCT Gymnasium & Sports Grounds', EventStatus.upcoming, 2),
    _campusEvent(3, 'Foundation Day', 'Annual celebration of the institution’s founding and heritage.',
        '2026-08-15', '08:00', 'DCT Main Grounds', EventStatus.upcoming, 5),
    _campusEvent(4, 'Buwan ng Wika', 'Programs and activities honoring Filipino language and culture.',
        '2026-06-24', '09:00', 'DCT Covered Court', EventStatus.current, 8,
        officersAttended: 6, attendeesScanned: 120, officersTimedIn: 6, officersTimedOut: 2,
        attendeesTimedIn: 98, attendeesTimedOut: 45),
    _campusEvent(5, 'Graduation', 'Commencement ceremony honoring graduating students and their families.',
        '2026-04-18', '14:00', 'DCT Auditorium', EventStatus.previous, 70,
        officersAttended: 8, attendeesScanned: 420, officersTimedIn: 8, officersTimedOut: 8,
        attendeesTimedIn: 380, attendeesTimedOut: 375),
    _campusEvent(6, 'Acculturation', 'Welcome program helping new students adjust to campus life.',
        '2026-05-12', '08:30', 'DCT Student Lounge', EventStatus.previous, 45,
        officersAttended: 5, attendeesScanned: 180, officersTimedIn: 5, officersTimedOut: 5,
        attendeesTimedIn: 165, attendeesTimedOut: 160),
    _campusEvent(7, 'Capstone Orientation', 'Briefing on capstone requirements, timelines, and deliverables.',
        '2026-05-20', '13:00', 'DCT Conference Hall', EventStatus.previous, 38,
        officersAttended: 4, attendeesScanned: 95, officersTimedIn: 4, officersTimedOut: 4,
        attendeesTimedIn: 88, attendeesTimedOut: 85),
    _campusEvent(8, 'OJT Orientation', 'Pre-deployment orientation for on-the-job training requirements.',
        '2026-05-26', '10:00', 'DCT Room 301', EventStatus.previous, 32,
        officersAttended: 4, attendeesScanned: 110, officersTimedIn: 4, officersTimedOut: 3,
        attendeesTimedIn: 102, attendeesTimedOut: 98),
  ];
}
