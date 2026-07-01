import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import { AuditTrailService } from './audit-trail.service';

export interface Officer {
  id: number;
  name: string;
  position: string;
  email: string;
  yearLevel: string;
  section: string;
  attendanceCount: number;
  dailyAttendanceCount: number;
  organizationId: number;
  /** Optional profile fields */
  studentId?: string;
  phone?: string;
  profilePictureUrl?: string;
  bio?: string;
  achievements?: string[];
  hobby?: string;
  /** ISO date when officer term started (set on add). */
  startedAt?: string;
}

export interface PreviousOfficerRecord {
  id: string;
  officerId: number;
  name: string;
  position: string;
  organizationId: number;
  organizationName: string;
  academicYear: string;
  startDate?: string;
  endDate: string;
  yearLevel?: string;
  section?: string;
  studentId?: string;
}

export interface PreviousOfficerRecordView extends PreviousOfficerRecord {
  startDateLabel: string;
  endDateLabel: string;
}

export interface PreviousOfficerOrgGroup {
  orgId: number;
  orgName: string;
  officers: PreviousOfficerRecordView[];
}

export interface PreviousOfficerYearGroup {
  academicYear: string;
  organizations: PreviousOfficerOrgGroup[];
  officerCount: number;
}

export type RankTrend = 'up' | 'same' | 'down';

export interface OfficerRankedRow {
  officer: Officer;
  rank: number;
  trend: RankTrend;
  previousRank: number | null;
  rankChange: number;
}

export interface OutstandingOrgRanking {
  orgId: number;
  orgName: string;
  officerCount: number;
  totalEvents: number;
  totalDays: number;
  ranked: OfficerRankedRow[];
}

interface OfficerRankSnapshotStore {
  period: string;
  ranks: {
    combined: Record<string, number>;
    events: Record<string, number>;
    daily: Record<string, number>;
  };
}

export type RankingMetricKey = 'combined' | 'events' | 'daily';

const STORAGE_KEY = 'trackit_officers';
const PREVIOUS_OFFICERS_STORAGE_KEY = 'trackit_previous_officers';
const PASSWORDS_STORAGE_KEY = 'trackit_officer_passwords';
const CURRENT_OFFICER_SESSION_KEY = 'trackit_current_officer';
const OFFICER_RANK_SNAPSHOT_KEY = 'trackit_officer_rank_snapshot_v3';
const OFFICER_SCORES_VERSION_KEY = 'trackit_officer_scores_version';
const OFFICER_SCORES_VERSION = '2';
const MIN_OFFICER_PASSWORD_LENGTH = 8;
/** Fallback avatar when an officer has no uploaded or seeded photo. */
export const OFFICER_DEFAULT_PROFILE_PICTURE = 'assets/images/trackit-logo.png';

/** Pre-seeded officer login passwords (merged into storage on first load). */
const DEFAULT_SEEDED_OFFICER_PASSWORDS: ReadonlyArray<{
  officerId: number;
  password: string;
}> = [
  { officerId: 1, password: 'Faithturtogo01' },
  { officerId: 2, password: 'Lanceenri29' },
  { officerId: 3, password: 'Gicellesantos01' },
  { officerId: 4, password: 'Jhunepatrick01' },
  { officerId: 5, password: 'Bongarfaith01' },
  { officerId: 6, password: 'Bangatediamzon01' },
  { officerId: 12, password: 'Michaeltorres01' },
  { officerId: 13, password: 'Sarahlopez01' },
  { officerId: 15, password: 'DemoOfficer1' },
];

/** Seeded score so each officer gets stable but varied event/daily totals for ranking tests. */
function seededAttendanceScore(officerId: number, salt: number, min: number, max: number): number {
  let n = officerId * 9301 + salt * 49297;
  n = (n ^ (n >>> 16)) * 2246822519;
  n = (n ^ (n >>> 13)) * 3266489917;
  n = (n ^ (n >>> 16)) >>> 0;
  return min + (n % (max - min + 1));
}

function withRandomScores(officer: Officer): Officer {
  return {
    ...officer,
    attendanceCount: seededAttendanceScore(officer.id, 11, 12, 48),
    dailyAttendanceCount: seededAttendanceScore(officer.id, 29, 10, 45),
  };
}

const DEFAULT_OFFICER_RECORDS: Officer[] = [
  // ELITE (organizationId: 1)
  { id: 1, name: 'Faith Turtogo', position: 'President', email: 'john.delacruz@trackit.local', yearLevel: '3', section: 'D', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 1, studentId: '2021-001234', phone: '+63 912 345 6789', bio: 'Dedicated leader passionate about community service and student empowerment.', hobby: 'Reading, Public speaking, Chess', achievements: ['Outstanding Officer 2023', 'Best Thesis Award', 'Leadership Excellence Award'], profilePictureUrl: 'assets/images/faith.jpg' },
  { id: 2, name: 'Lance Enri Diamzon', position: 'Vice President', email: 'maria.santos@trackit.local', yearLevel: '3', section: 'B', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 1, studentId: '2021-001235', phone: '+63 923 456 7890', bio: 'Tech enthusiast and event organizer with a focus on innovation.', hobby: 'Programming, Photography, Gaming', achievements: ['Hackathon 2nd Place', 'Event Organizer of the Year', 'Dean\'s Lister'], profilePictureUrl: 'assets/images/Lance.jpg' },
  { id: 3, name: 'Santos Gicelle', position: 'Secretary', email: 'carlos.reyes@trackit.local', yearLevel: '3', section: 'C', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 1, studentId: '2021-001236', phone: '+63 934 567 8901', bio: 'Organized and detail-oriented. Loves documenting moments and keeping things in order.', hobby: 'Journaling, Calligraphy, Music', achievements: ['Best Secretary Award', 'Academic Excellence', 'Most Punctual Officer'], profilePictureUrl: 'assets/images/gicelle.jpg' },
  { id: 4, name: 'Jhun Patrick Ramos', position: 'Treasurer', email: 'anna.garcia@trackit.local', yearLevel: '2', section: 'A', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 1, studentId: '2022-001237', phone: '+63 945 678 9012', bio: 'Finance-minded with a knack for budgeting and resource management.', hobby: 'Investing, Basketball, Cooking', achievements: ['Financial Literacy Champion', 'Sports MVP', 'Budget Master Award'], profilePictureUrl: 'assets/images/Jhun.jpg' },
  { id: 9, name: 'Maria Elena Cruz', position: 'Auditor', email: 'elena.cruz@trackit.local', yearLevel: '2', section: 'C', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 1, studentId: '2022-001242', phone: '+63 901 234 5678', bio: 'Detail-focused officer who keeps records accurate and transparent.', hobby: 'Accounting, Running, Baking', achievements: ['Audit Excellence Award', 'Dean\'s Lister', 'Integrity Award'], profilePictureUrl: 'assets/images/bangate.jpg' },
  { id: 10, name: 'David Martinez', position: 'P.R.O.', email: 'david.martinez.pro@trackit.local', yearLevel: '2', section: 'D', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 1, studentId: '2022-001243', phone: '+63 902 345 6789', bio: 'Outgoing communicator who handles publicity and member engagement.', hobby: 'Photography, Social media, Volleyball', achievements: ['Best P.R.O. Award', 'Campaign Excellence', 'Team Spirit Award'], profilePictureUrl: 'assets/images/bongar.jpg' },
  { id: 11, name: 'Ana Sofia Lopez', position: 'Member', email: 'ana.lopez@trackit.local', yearLevel: '1', section: 'B', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 1, studentId: '2023-001244', phone: '+63 903 456 7890', bio: 'Eager contributor who supports events and assists senior officers.', hobby: 'Volunteering, Dance, Art', achievements: ['Rising Star Award', 'Volunteer of the Month'], profilePictureUrl: 'assets/images/gicelle.jpg' },
  // Obra (organizationId: 2)
  { id: 5, name: 'Bongar Faith', position: 'Literary Editor', email: 'michael.torres@trackit.local', yearLevel: '2', section: 'B', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 2, studentId: '2022-001238', phone: '+63 956 789 0123', bio: 'Analytical thinker who ensures transparency and accountability.', hobby: 'Data analysis, Swimming, Podcasts', achievements: ['Audit Excellence Award', 'Research Paper Published', 'Integrity Award'], profilePictureUrl: 'assets/images/bongar.jpg' },
  { id: 6, name: 'Bangate Diamzon', position: 'Photo Editor', email: 'sarah.lopez@trackit.local', yearLevel: '1', section: 'D', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 2, studentId: '2023-001239', phone: '+63 967 890 1234', bio: 'Creative communicator and visual storyteller.', hobby: 'Graphic design, Content creation, Travel', achievements: ['Best Photo Editor 2023', 'Social Media Campaign Winner', 'Freshman Excellence'], profilePictureUrl: 'assets/images/bangate.jpg' },
  { id: 7, name: 'Santos Gicelle', position: 'Staff Writer', email: 'david.martinez@trackit.local', yearLevel: '1', section: 'C', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 2, studentId: '2023-001240', phone: '+63 978 901 2345', bio: 'Eager learner and team player. Always ready to contribute.', hobby: 'Volunteering, Dance, Art', achievements: ['Volunteer of the Month', 'Dance Competition 1st Place', 'Rising Star Award'], profilePictureUrl: 'assets/images/gicelle.jpg' },
  { id: 8, name: 'Ramos Jhun Patrick', position: 'Member', email: 'lisa.fernandez@trackit.local', yearLevel: '4', section: 'A', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 2, studentId: '2020-001241', phone: '+63 989 012 3456', bio: 'Senior member with years of experience. Mentors new officers.', hobby: 'Mentoring, Chess, Writing', achievements: ['Lifetime Achievement Award', 'Mentor of the Year', 'Top Graduate Candidate'], profilePictureUrl: 'assets/images/Jhun.jpg' },
  { id: 12, name: 'Michael Torres', position: 'Editor-in-Chief', email: 'michael.torres.chief@trackit.local', yearLevel: '4', section: 'D', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 2, studentId: '2020-001245', phone: '+63 904 567 8901', bio: 'Leads the publication team and sets editorial direction for every issue.', hobby: 'Editing, Journalism, Debate', achievements: ['Editor-in-Chief Excellence', 'Best Publication Award', 'Campus Journalist of the Year'], profilePictureUrl: 'assets/images/faith.jpg' },
  { id: 13, name: 'Sarah Lopez', position: 'Managing Editor', email: 'sarah.lopez.managing@trackit.local', yearLevel: '3', section: 'A', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 2, studentId: '2021-001246', phone: '+63 905 678 9012', bio: 'Coordinates deadlines, layouts, and cross-section collaboration.', hobby: 'Planning, Layout design, Music', achievements: ['Managing Editor Award', 'Production Excellence', 'Dean\'s Lister'], profilePictureUrl: 'assets/images/faith.jpg' },
  { id: 14, name: 'Lisa Fernandez', position: 'News Editor', email: 'lisa.fernandez.news@trackit.local', yearLevel: '3', section: 'B', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 2, studentId: '2021-001247', phone: '+63 906 789 0123', bio: 'Covers campus news and keeps the community informed.', hobby: 'Interviewing, Writing, Photography', achievements: ['Best News Story 2024', 'Campus Reporter Award'], profilePictureUrl: 'assets/images/Lance.jpg' },
  // Demo account for officer role testing (login at admin sign-in)
  { id: 15, name: 'Demo Officer', position: 'Member', email: 'demo.officer@trackit.local', yearLevel: '2', section: 'A', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 1, studentId: 'DEMO-OFF-01', phone: '+63 917 000 0001', bio: 'Demo officer account for testing officer permissions.', hobby: 'Testing, Events', achievements: ['Demo Account'], profilePictureUrl: 'assets/images/Lance.jpg' },
  // ASP (organizationId: 3)
  { id: 16, name: 'Carlos Reyes', position: 'President', email: 'carlos.reyes.asp@trackit.local', yearLevel: '3', section: 'A', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 3, studentId: '2021-001250', phone: '+63 907 890 1234', bio: 'Leads ASP initiatives and mentors junior programmers.', hobby: 'Coding, Robotics, Chess', achievements: ['Programming Olympiad Finalist'], profilePictureUrl: 'assets/images/faith.jpg' },
  { id: 17, name: 'Anna Garcia', position: 'Vice President', email: 'anna.garcia.asp@trackit.local', yearLevel: '3', section: 'C', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 3, studentId: '2021-001251', phone: '+63 908 901 2345', bio: 'Supports workshops, hackathons, and peer learning sessions.', hobby: 'Web development, Music, Hiking', achievements: ['Hackathon Mentor Award'], profilePictureUrl: 'assets/images/gicelle.jpg' },
  { id: 18, name: 'Mark Villanueva', position: 'Secretary', email: 'mark.villanueva.asp@trackit.local', yearLevel: '2', section: 'B', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 3, studentId: '2022-001252', phone: '+63 909 012 3456', bio: 'Keeps ASP records organized and coordinates member updates.', hobby: 'Documentation, Gaming, Coffee', achievements: ['Best Secretary Award'], profilePictureUrl: 'assets/images/Lance.jpg' },
  { id: 19, name: 'Patricia Lim', position: 'Treasurer', email: 'patricia.lim.asp@trackit.local', yearLevel: '2', section: 'D', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 3, studentId: '2022-001253', phone: '+63 910 123 4567', bio: 'Manages ASP funds and event budgets with transparency.', hobby: 'Finance apps, Baking, Running', achievements: ['Treasurer Excellence Award'], profilePictureUrl: 'assets/images/bongar.jpg' },
  // Additional officers (custom profile photos)
  { id: 20, name: 'Gyomei Santos', position: 'Member', email: 'gyomei.santos@trackit.local', yearLevel: '3', section: 'A', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 1, studentId: '2021-001260', phone: '+63 911 234 5678', bio: 'Dedicated ELITE member focused on service and team support.', hobby: 'Fitness, Meditation, Community work', achievements: ['Team Spirit Award'], profilePictureUrl: 'assets/images/gyomei.jpg' },
  { id: 21, name: 'Kyojuro Reyes', position: 'Member', email: 'kyojuro.reyes@trackit.local', yearLevel: '2', section: 'B', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 3, studentId: '2022-001261', phone: '+63 912 345 6780', bio: 'Enthusiastic ASP member who supports coding workshops and events.', hobby: 'Programming, Running, Music', achievements: ['Workshop Volunteer Award'], profilePictureUrl: 'assets/images/kyojuro.jpg' },
  { id: 22, name: 'Obanai Mendoza', position: 'Photo Editor', email: 'obanai.mendoza@trackit.local', yearLevel: '3', section: 'C', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 2, studentId: '2021-001262', phone: '+63 913 456 7891', bio: 'Obra officer handling visual content and publication photography.', hobby: 'Photography, Design, Reading', achievements: ['Best Visual Story Award'], profilePictureUrl: 'assets/images/obanai.png' },
  { id: 23, name: 'Tengen Rivera', position: 'P.R.O.', email: 'tengen.rivera@trackit.local', yearLevel: '4', section: 'D', attendanceCount: 0, dailyAttendanceCount: 0, organizationId: 3, studentId: '2020-001263', phone: '+63 914 567 8902', bio: 'ASP publicity officer coordinating outreach and member engagement.', hobby: 'Event hosting, Networking, Fitness', achievements: ['Best P.R.O. Award'], profilePictureUrl: 'assets/images/tengen.jpg' },
];

const DEFAULT_OFFICERS: Officer[] = DEFAULT_OFFICER_RECORDS.map(withRandomScores);

@Injectable({ providedIn: 'root' })
export class OfficersService {
  private _officers: Officer[] = [];
  private _passwords: Record<number, string> = {};
  private _previousOfficers: PreviousOfficerRecord[] = [];
  private _previousOfficersGroupedCache: PreviousOfficerYearGroup[] | null = null;
  private _rankSnapshot: OfficerRankSnapshotStore | null = null;
  private _rankSnapshotReady = false;
  private readonly officersChanged = new Subject<void>();
  /** Emits whenever officer records (including attendance) are updated. */
  readonly officersChanged$ = this.officersChanged.asObservable();

  constructor(private audit: AuditTrailService) {
    this.loadFromStorage();
    this.loadPasswords();
    this.ensureSeededOfficerPasswords();
    this.loadPreviousOfficers();
    this.listenForStorageSync();
  }

  /** Resolved profile photo for any officer (seeded default, uploaded, or fallback). */
  getProfilePictureUrl(officer: Officer): string {
    const direct = officer.profilePictureUrl?.trim();
    if (direct) return direct;
    const sample = DEFAULT_OFFICER_RECORDS.find((d) => d.id === officer.id);
    return sample?.profilePictureUrl?.trim() || OFFICER_DEFAULT_PROFILE_PICTURE;
  }

  private listenForStorageSync(): void {
    if (typeof window === 'undefined') return;
    window.addEventListener('storage', (event) => {
      if (event.key === STORAGE_KEY) {
        this.refreshOfficersFromStorage();
      }
    });
  }

  private mergeOfficerWithDefaults(officer: Officer): Officer {
    const sample = DEFAULT_OFFICERS.find((d) => d.id === officer.id);
    if (!sample) {
      return {
        ...officer,
        profilePictureUrl: officer.profilePictureUrl?.trim() || OFFICER_DEFAULT_PROFILE_PICTURE,
      };
    }
    return {
      ...officer,
      studentId: officer.studentId ?? sample.studentId,
      phone: officer.phone ?? sample.phone,
      bio: officer.bio ?? sample.bio,
      hobby: officer.hobby ?? sample.hobby,
      achievements: (officer.achievements?.length ? officer.achievements : sample.achievements) ?? [],
      profilePictureUrl:
        officer.profilePictureUrl?.trim() ||
        sample.profilePictureUrl?.trim() ||
        OFFICER_DEFAULT_PROFILE_PICTURE,
    };
  }

  private normalizeOfficerRoster(parsed: Officer[]): Officer[] {
    const merged = parsed.length === 0 ? [] : parsed.map((o) => this.mergeOfficerWithDefaults(o));
    const storedIds = new Set(merged.map((o) => o.id));
    const missingDefaults = DEFAULT_OFFICERS.filter((d) => !storedIds.has(d.id)).map((o) => ({ ...o }));
    return missingDefaults.length ? [...merged, ...missingDefaults] : merged;
  }

  private ensureSeededOfficerPasswords(): void {
    let changed = false;

    for (const seed of DEFAULT_SEEDED_OFFICER_PASSWORDS) {
      if (!this._passwords[seed.officerId]) {
        this._passwords[seed.officerId] = seed.password;
        changed = true;
      }
    }

    if (changed) {
      this.savePasswords();
    }
  }

  private loadPasswords(): void {
    try {
      const raw = localStorage.getItem(PASSWORDS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, string>;
      if (!parsed || typeof parsed !== 'object') return;
      const result: Record<number, string> = {};
      for (const [key, value] of Object.entries(parsed)) {
        const id = Number(key);
        if (Number.isFinite(id) && typeof value === 'string' && value) {
          result[id] = value;
        }
      }
      this._passwords = result;
    } catch {}
  }

  private savePasswords(): void {
    try {
      const data: Record<string, string> = {};
      for (const [id, password] of Object.entries(this._passwords)) {
        if (password) data[String(id)] = password;
      }
      localStorage.setItem(PASSWORDS_STORAGE_KEY, JSON.stringify(data));
    } catch {}
  }

  setOfficerPassword(officerId: number, password: string): void {
    if (!password.trim()) return;
    this._passwords = { ...this._passwords, [officerId]: password };
    this.savePasswords();
  }

  hasOfficerPassword(officerId: number): boolean {
    return !!this._passwords[officerId];
  }

  isRegisteredOfficerEmail(email: string): boolean {
    const normalized = email.trim().toLowerCase();
    if (!normalized) return false;
    return this._officers.some(
      (officer) => officer.email.toLowerCase() === normalized && this.hasOfficerPassword(officer.id)
    );
  }

  verifyOfficerLogin(email: string, password: string): Officer | null {
    const normalized = email.trim().toLowerCase();
    const officer = this._officers.find((item) => item.email.toLowerCase() === normalized);
    if (!officer) return null;
    const stored = this._passwords[officer.id];
    if (!stored || stored !== password) return null;
    return officer;
  }

  getCurrentOfficer(): Officer | null {
    const id = this.getCurrentOfficerId();
    if (id == null) return null;
    return this.getOfficerById(id) ?? null;
  }

  setCurrentOfficer(officerId: number): void {
    try {
      sessionStorage.setItem(CURRENT_OFFICER_SESSION_KEY, String(officerId));
    } catch {}
  }

  clearCurrentOfficer(): void {
    try {
      sessionStorage.removeItem(CURRENT_OFFICER_SESSION_KEY);
    } catch {}
  }

  private getCurrentOfficerId(): number | null {
    try {
      const raw = sessionStorage.getItem(CURRENT_OFFICER_SESSION_KEY);
      if (!raw) return null;
      const id = Number(raw);
      return Number.isFinite(id) ? id : null;
    } catch {
      return null;
    }
  }

  private loadFromStorage(): void {
    const raw = this.getStored();
    if (raw !== null && raw !== '') {
      this.applyStored(raw);
      return;
    }
    this._officers = []; // temporary until retry or defaults
    // Storage empty: retry once after a short delay (Ionic/localStorage may not be ready yet)
    setTimeout(() => {
      const retryRaw = this.getStored();
      if (retryRaw !== null && retryRaw !== '') {
        this.applyStored(retryRaw);
        return;
      }
      // Truly first run: use defaults and persist
      this._officers = DEFAULT_OFFICERS.map((o) => ({ ...o }));
      this.applyScoreRandomizationIfNeeded();
      this._rankSnapshotReady = false;
      this.ensureRankSnapshot();
      this.save();
    }, 50);
  }

  private applyStored(raw: string): void {
    try {
      const parsed = JSON.parse(raw) as Officer[];
      if (Array.isArray(parsed)) {
        this._officers = this.normalizeOfficerRoster(parsed);
        this.applyScoreRandomizationIfNeeded();
        this._rankSnapshotReady = false;
        this.ensureRankSnapshot();
        this.save();
      }
    } catch {
      // Corrupt data: do not overwrite storage with defaults (would bring back removed officers)
      this._officers = [];
    }
  }

  private getStored(): string | null {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  }

  /** One-time migration: varied event/daily scores for Outstanding ranking tests. */
  private applyScoreRandomizationIfNeeded(): void {
    try {
      if (localStorage.getItem(OFFICER_SCORES_VERSION_KEY) === OFFICER_SCORES_VERSION) return;
      if (this._officers.length === 0) return;
      this._officers = this._officers.map((o) => withRandomScores(o));
      localStorage.setItem(OFFICER_SCORES_VERSION_KEY, OFFICER_SCORES_VERSION);
    } catch {}
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._officers));
      this.officersChanged.next();
    } catch {}
  }

  getOfficerOverallTotal(officer: Officer): number {
    return officer.attendanceCount + officer.dailyAttendanceCount;
  }

  sortOfficersByMetric(officers: Officer[], metric: RankingMetricKey = 'combined'): Officer[] {
    return [...officers].sort((a, b) => this.compareOfficersByMetric(a, b, metric));
  }

  buildOutstandingOrgRanking(orgId: number, orgName: string, metric: RankingMetricKey): OutstandingOrgRanking {
    const officers = this.getOfficersByOrgId(orgId);
    const sorted = this.sortOfficersByMetric(officers, metric);

    return {
      orgId,
      orgName,
      officerCount: officers.length,
      totalEvents: officers.reduce((sum, o) => sum + o.attendanceCount, 0),
      totalDays: officers.reduce((sum, o) => sum + o.dailyAttendanceCount, 0),
      ranked: sorted.map((officer, index) => {
        const rank = index + 1;
        const { trend, previousRank, rankChange } = this.getOfficerRankTrend(orgId, officer.id, rank, metric);
        return {
          officer,
          rank,
          trend,
          previousRank,
          rankChange,
        };
      }),
    };
  }

  get officers(): Officer[] {
    return this._officers;
  }

  /** Re-read persisted officer records and merge any admin roster changes. */
  refreshOfficersFromStorage(): void {
    const raw = this.getStored();
    if (raw === null || raw === '') return;

    try {
      const parsed = JSON.parse(raw) as Officer[];
      if (!Array.isArray(parsed)) return;

      const refreshed = this.normalizeOfficerRoster(parsed);
      const unchanged = JSON.stringify(refreshed) === JSON.stringify(this._officers);
      this._officers = refreshed;
      if (unchanged) return;

      this._rankSnapshotReady = false;
      this.ensureRankSnapshot();
      this.save();
    } catch {}
  }

  /** Restore the original default officers (e.g. to bring back someone you removed). */
  restoreDefaultOfficers(): void {
    this._officers = DEFAULT_OFFICERS.map((o) => ({ ...o }));
    this.save();
    this.audit.addEntry('Restored default officers', `${DEFAULT_OFFICERS.length} officers`);
  }

  getOfficerById(id: number): Officer | undefined {
    return this._officers.find((o) => o.id === id);
  }

  addOfficer(officer: Officer): void {
    const record: Officer = {
      ...officer,
      profilePictureUrl: officer.profilePictureUrl?.trim() || OFFICER_DEFAULT_PROFILE_PICTURE,
      startedAt: officer.startedAt ?? new Date().toISOString(),
    };
    this._officers = [...this._officers, record];
    this.save();
    if (this._rankSnapshot) {
      this.mergeMissingOfficersIntoSnapshot();
    }
    this.audit.addEntry('Added officer', officer.name);
  }

  removeOfficer(id: number, organizationName = 'Unknown'): void {
    const o = this._officers.find((x) => x.id === id);
    if (o) {
      this.archiveOfficer(o, organizationName);
    }
    const name = o?.name ?? '#' + id;
    this._officers = this._officers.filter((x) => x.id !== id);
    const { [id]: _removed, ...rest } = this._passwords;
    this._passwords = rest;
    this.save();
    this.savePasswords();
    this.audit.addEntry('Removed officer', name);
  }

  updateOfficerAccount(
    id: number,
    updates: { name?: string; email?: string; phone?: string; password?: string }
  ): { success: boolean; error?: string } {
    const officer = this.getOfficerById(id);
    if (!officer) return { success: false, error: 'Officer not found.' };

    const name = updates.name?.trim();
    const email = updates.email?.trim().toLowerCase();
    const phone = updates.phone?.trim();
    const password = updates.password?.trim();

    if (name !== undefined && name.length < 2) {
      return { success: false, error: 'Name must be at least 2 characters.' };
    }
    if (email !== undefined) {
      if (!email) return { success: false, error: 'Username is required.' };
      const duplicate = this._officers.some((o) => o.id !== id && o.email.toLowerCase() === email);
      if (duplicate) return { success: false, error: 'That username is already in use.' };
    }
    if (password !== undefined && password.length > 0 && password.length < MIN_OFFICER_PASSWORD_LENGTH) {
      return { success: false, error: `Password must be at least ${MIN_OFFICER_PASSWORD_LENGTH} characters.` };
    }

    const profileUpdates: Partial<Pick<Officer, 'name' | 'email' | 'phone'>> = {};
    if (name !== undefined) profileUpdates.name = name;
    if (email !== undefined) profileUpdates.email = email;
    if (phone !== undefined) profileUpdates.phone = phone || undefined;
    if (Object.keys(profileUpdates).length) {
      this.updateOfficer(id, profileUpdates);
    }
    if (password) {
      this.setOfficerPassword(id, password);
      this.audit.addEntry('Reset officer password', officer.name);
    }
    return { success: true };
  }

  addAttendance(id: number, type: 'event' | 'day'): void {
    const idx = this._officers.findIndex((o) => o.id === id);
    if (idx === -1) return;
    const name = this._officers[idx].name;
    this._officers = [...this._officers];
    const o = this._officers[idx];
    if (type === 'event') o.attendanceCount += 1;
    else o.dailyAttendanceCount += 1;
    this.save();
    this.audit.addEntry('Added attendance', `${name} (+1 ${type})`);
  }

  reduceAttendance(id: number, type: 'event' | 'day'): void {
    const idx = this._officers.findIndex((o) => o.id === id);
    if (idx === -1) return;
    const name = this._officers[idx].name;
    this._officers = [...this._officers];
    const o = this._officers[idx];
    if (type === 'event' && o.attendanceCount > 0) o.attendanceCount -= 1;
    else if (type === 'day' && o.dailyAttendanceCount > 0) o.dailyAttendanceCount -= 1;
    this.save();
    this.audit.addEntry('Reduced attendance', `${name} (-1 ${type})`);
  }

  updateOfficer(id: number, updates: Partial<Pick<Officer, 'name' | 'position' | 'email' | 'yearLevel' | 'section' | 'studentId' | 'phone' | 'profilePictureUrl' | 'bio' | 'achievements' | 'hobby'>>): void {
    const idx = this._officers.findIndex((o) => o.id === id);
    if (idx === -1) return;
    const name = this._officers[idx].name;
    this._officers = [...this._officers];
    this._officers[idx] = { ...this._officers[idx], ...updates };
    this.save();
    this.audit.addEntry('Updated officer record', name);
  }

  renameOrganizationDisplayName(orgId: number, newName: string): void {
    const trimmed = newName.trim();
    if (!trimmed) return;
    let changed = false;
    this._previousOfficers = this._previousOfficers.map((record) => {
      if (record.organizationId !== orgId || record.organizationName === trimmed) return record;
      changed = true;
      return { ...record, organizationName: trimmed };
    });
    if (changed) {
      this.invalidatePreviousOfficersCache();
      this.savePreviousOfficers();
      this.audit.addEntry('Updated archived org name', trimmed);
    }
  }

  renamePositionInOrg(orgId: number, oldPosition: string, newPosition: string): void {
    let changed = false;
    this._officers = this._officers.map((o) => {
      if (o.organizationId === orgId && o.position === oldPosition) {
        changed = true;
        return { ...o, position: newPosition };
      }
      return o;
    });
    if (changed) {
      this.save();
      this.audit.addEntry('Updated officer positions', `${oldPosition} → ${newPosition}`);
    }
  }

  reassignPositionInOrg(orgId: number, fromPosition: string, toPosition: string): void {
    let changed = false;
    this._officers = this._officers.map((o) => {
      if (o.organizationId === orgId && o.position === fromPosition) {
        changed = true;
        return { ...o, position: toPosition };
      }
      return o;
    });
    if (changed) {
      this.save();
      this.audit.addEntry('Reassigned officer positions', `${fromPosition} → ${toPosition}`);
    }
  }

  getOfficersByOrgId(orgId: number): Officer[] {
    return this._officers.filter((o) => o.organizationId === orgId);
  }

  getRankedOfficersForOrg(orgId: number): OfficerRankedRow[] {
    return this.buildOutstandingOrgRanking(orgId, '', 'combined').ranked;
  }

  getOfficerRankTrend(
    orgId: number,
    officerId: number,
    currentRank: number,
    metric: RankingMetricKey
  ): { trend: RankTrend; previousRank: number | null; rankChange: number } {
    this.ensureRankSnapshot();
    const previousRank = this.getPreviousRank(orgId, officerId, metric);
    const rankChange = this.computeRankPositionChange(previousRank, currentRank);
    return {
      trend: this.getRankTrend(currentRank, previousRank),
      previousRank,
      rankChange,
    };
  }

  /** Ranking position change only: previous rank minus current rank (not points/activities). */
  computeRankPositionChange(previousRank: number | null, currentRank: number): number {
    if (previousRank == null) return 0;
    return previousRank - currentRank;
  }

  getRankChangeLabel(rankChange: number, previousRank: number | null, currentRank?: number): string {
    if (previousRank == null) return 'No previous ranking period on record';
    const currentLabel = currentRank != null ? `now #${currentRank}` : 'current rank';
    if (rankChange > 0) {
      const word = rankChange === 1 ? 'position' : 'positions';
      return `Climbed ${rankChange} ranking ${word} (was #${previousRank}, ${currentLabel})`;
    }
    if (rankChange < 0) {
      const moved = Math.abs(rankChange);
      const word = moved === 1 ? 'position' : 'positions';
      return `Dropped ${moved} ranking ${word} (was #${previousRank}, ${currentLabel})`;
    }
    return `Ranking position unchanged at #${currentRank ?? previousRank} since the last ranking period`;
  }

  getRankTrendLabel(trend: RankTrend): string {
    if (trend === 'up') return 'Rank improved since previous evaluation period';
    if (trend === 'down') return 'Rank dropped since previous evaluation period';
    return 'Rank unchanged since previous evaluation period';
  }

  private compareOfficersByMetric(a: Officer, b: Officer, metric: RankingMetricKey): number {
    if (metric === 'events') {
      if (b.attendanceCount !== a.attendanceCount) return b.attendanceCount - a.attendanceCount;
      return b.dailyAttendanceCount - a.dailyAttendanceCount;
    }
    if (metric === 'daily') {
      if (b.dailyAttendanceCount !== a.dailyAttendanceCount) return b.dailyAttendanceCount - a.dailyAttendanceCount;
      return b.attendanceCount - a.attendanceCount;
    }
    const totalA = a.attendanceCount + a.dailyAttendanceCount;
    const totalB = b.attendanceCount + b.dailyAttendanceCount;
    if (totalB !== totalA) return totalB - totalA;
    if (b.attendanceCount !== a.attendanceCount) return b.attendanceCount - a.attendanceCount;
    return b.dailyAttendanceCount - a.dailyAttendanceCount;
  }

  private getRankTrend(currentRank: number, previousRank: number | null): RankTrend {
    if (previousRank == null) return 'same';
    if (currentRank < previousRank) return 'up';
    if (currentRank > previousRank) return 'down';
    return 'same';
  }

  private rankKey(orgId: number, officerId: number): string {
    return `${orgId}:${officerId}`;
  }

  private getPreviousRank(orgId: number, officerId: number, metric: RankingMetricKey): number | null {
    const rank = this._rankSnapshot?.ranks[metric][this.rankKey(orgId, officerId)];
    return typeof rank === 'number' ? rank : null;
  }

  private ensureRankSnapshot(): void {
    if (this._officers.length === 0) return;
    if (this._rankSnapshotReady && this._rankSnapshot) return;
    this._rankSnapshotReady = true;

    const previousPeriod = this.getPreviousAcademicYear(this.getAcademicYearForDate(new Date()));

    try {
      const raw = localStorage.getItem(OFFICER_RANK_SNAPSHOT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as OfficerRankSnapshotStore;
        if (parsed?.period === previousPeriod && parsed.ranks?.combined && typeof parsed.ranks.combined === 'object') {
          this._rankSnapshot = parsed;
          this.mergeMissingOfficersIntoSnapshot();
          return;
        }
      }
    } catch {}

    this._rankSnapshot = {
      period: previousPeriod,
      ranks: this.buildPreviousRanksFromRecords(),
    };
    this.saveRankSnapshot();
  }

  private mergeMissingOfficersIntoSnapshot(): void {
    if (!this._rankSnapshot) return;

    let changed = false;
    const orgIds = [...new Set(this._officers.map((o) => o.organizationId))];
    for (const orgId of orgIds) {
      const officers = this.getOfficersByOrgId(orgId);
      for (const officer of officers) {
        const key = this.rankKey(orgId, officer.id);
        for (const metric of ['combined', 'events', 'daily'] as const) {
          if (!(key in this._rankSnapshot.ranks[metric])) {
            this._rankSnapshot.ranks[metric][key] = officers.length;
            changed = true;
          }
        }
      }
    }

    if (changed) this.saveRankSnapshot();
  }

  /** Freeze ranking positions (1, 2, 3…) from officer attendance records for the previous period. */
  private buildPreviousRanksFromRecords(): OfficerRankSnapshotStore['ranks'] {
    return {
      combined: this.buildRankPositionsFromRecords('combined'),
      events: this.buildRankPositionsFromRecords('events'),
      daily: this.buildRankPositionsFromRecords('daily'),
    };
  }

  private buildRankPositionsFromRecords(metric: RankingMetricKey): Record<string, number> {
    const ranks: Record<string, number> = {};
    const orgIds = [...new Set(this._officers.map((o) => o.organizationId))];

    for (const orgId of orgIds) {
      const sorted = this.sortOfficersByMetric(this.getOfficersByOrgId(orgId), metric);
      sorted.forEach((officer, index) => {
        ranks[this.rankKey(orgId, officer.id)] = index + 1;
      });
    }

    return ranks;
  }

  private saveRankSnapshot(): void {
    if (!this._rankSnapshot) return;
    try {
      localStorage.setItem(OFFICER_RANK_SNAPSHOT_KEY, JSON.stringify(this._rankSnapshot));
    } catch {}
  }

  private getPreviousAcademicYear(current: string): string {
    const startYear = Number.parseInt(current.split('-')[0] ?? '', 10);
    if (!Number.isFinite(startYear)) return current;
    return `${startYear - 1}-${startYear}`;
  }

  reassignOrg(fromOrgId: number, toOrgId: number): void {
    this._officers = this._officers.map((o) =>
      o.organizationId === fromOrgId ? { ...o, organizationId: toOrgId } : o
    );
    this.save();
    this.audit.addEntry('Reassigned officers to another org', 'From org #' + fromOrgId + ' to #' + toOrgId);
  }

  removeOfficersInOrg(orgId: number, organizationName = 'Unknown'): void {
    const toArchive = this._officers.filter((o) => o.organizationId === orgId);
    for (const officer of toArchive) {
      this.archiveOfficer(officer, organizationName);
    }
    const removedIds = toArchive.map((o) => o.id);
    this._officers = this._officers.filter((o) => o.organizationId !== orgId);
    const nextPasswords = { ...this._passwords };
    for (const id of removedIds) delete nextPasswords[id];
    this._passwords = nextPasswords;
    this.purgeRankSnapshotForOrg(orgId, removedIds);
    this.save();
    this.savePasswords();
    this.audit.addEntry('Removed officers in org', `${organizationName} (${removedIds.length} officer(s))`);
  }

  private purgeRankSnapshotForOrg(orgId: number, officerIds: number[]): void {
    if (!this._rankSnapshot || officerIds.length === 0) return;

    for (const metric of ['combined', 'events', 'daily'] as const) {
      for (const officerId of officerIds) {
        delete this._rankSnapshot.ranks[metric][this.rankKey(orgId, officerId)];
      }
    }
    this.saveRankSnapshot();
  }

  resetOrgAttendance(orgId: number): void {
    this._officers = this._officers.map((o) =>
      o.organizationId === orgId ? { ...o, attendanceCount: 0, dailyAttendanceCount: 0 } : o
    );
    this.save();
    this.audit.addEntry('Reset attendance', 'Organization #' + orgId);
  }

  getPreviousOfficersGroupedByYear(): PreviousOfficerYearGroup[] {
    if (this._previousOfficersGroupedCache) {
      return this._previousOfficersGroupedCache;
    }

    const yearMap = new Map<string, Map<number, PreviousOfficerRecord[]>>();

    for (const record of this._previousOfficers) {
      let orgMap = yearMap.get(record.academicYear);
      if (!orgMap) {
        orgMap = new Map();
        yearMap.set(record.academicYear, orgMap);
      }
      const list = orgMap.get(record.organizationId) ?? [];
      list.push(record);
      orgMap.set(record.organizationId, list);
    }

    this._previousOfficersGroupedCache = Array.from(yearMap.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([academicYear, orgMap]) => {
        const organizations = Array.from(orgMap.entries())
          .map(([orgId, officers]) => ({
            orgId,
            orgName: officers[0]?.organizationName ?? `Org #${orgId}`,
            officers: officers
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((record) => this.toPreviousOfficerRecordView(record)),
          }))
          .sort((a, b) => a.orgName.localeCompare(b.orgName));
        const officerCount = organizations.reduce((sum, org) => sum + org.officers.length, 0);
        return { academicYear, organizations, officerCount };
      });

    return this._previousOfficersGroupedCache;
  }

  private toPreviousOfficerRecordView(record: PreviousOfficerRecord): PreviousOfficerRecordView {
    return {
      ...record,
      startDateLabel: this.formatHistoryDate(record.startDate),
      endDateLabel: this.formatHistoryDate(record.endDate),
    };
  }

  private formatHistoryDate(iso?: string): string {
    if (!iso) return '—';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  private invalidatePreviousOfficersCache(): void {
    this._previousOfficersGroupedCache = null;
  }

  getPreviousOfficerTotalCount(): number {
    return this._previousOfficers.length;
  }

  private archiveOfficer(officer: Officer, organizationName: string): void {
    const endDate = new Date().toISOString().slice(0, 10);
    const academicYear = this.getAcademicYearForDate(new Date());
    const record: PreviousOfficerRecord = {
      id: `prev-${officer.id}-${Date.now()}`,
      officerId: officer.id,
      name: officer.name,
      position: officer.position,
      organizationId: officer.organizationId,
      organizationName,
      academicYear,
      startDate: officer.startedAt?.slice(0, 10) ?? this.getAcademicYearStartIso(academicYear),
      endDate,
      yearLevel: officer.yearLevel,
      section: officer.section,
      studentId: officer.studentId,
    };
    this._previousOfficers = [record, ...this._previousOfficers];
    this.invalidatePreviousOfficersCache();
    this.savePreviousOfficers();
    this.audit.addEntry('Archived previous officer', `${officer.name} (${organizationName})`);
  }

  private getAcademicYearForDate(date: Date): string {
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const startYear = month >= 6 ? year : year - 1;
    return `${startYear}-${startYear + 1}`;
  }

  private getAcademicYearStartIso(academicYear: string): string {
    const startYear = Number.parseInt(academicYear.split('-')[0] ?? '', 10);
    if (!Number.isFinite(startYear)) return '';
    return `${startYear}-06-01`;
  }

  private loadPreviousOfficers(): void {
    try {
      const raw = localStorage.getItem(PREVIOUS_OFFICERS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PreviousOfficerRecord[];
        if (Array.isArray(parsed)) {
          this._previousOfficers = parsed;
          this.invalidatePreviousOfficersCache();
          return;
        }
      }
    } catch {}
    this._previousOfficers = this.defaultPreviousOfficers();
    this.invalidatePreviousOfficersCache();
    this.savePreviousOfficers();
  }

  private savePreviousOfficers(): void {
    try {
      localStorage.setItem(PREVIOUS_OFFICERS_STORAGE_KEY, JSON.stringify(this._previousOfficers));
    } catch {}
  }

  private defaultPreviousOfficers(): PreviousOfficerRecord[] {
    return [
      {
        id: 'seed-prev-1',
        officerId: 0,
        name: 'Maria Santos',
        position: 'President',
        organizationId: 1,
        organizationName: 'ELITE',
        academicYear: '2024-2025',
        startDate: '2024-06-01',
        endDate: '2025-05-15',
        yearLevel: '4',
        section: 'A',
        studentId: '2020-00412',
      },
      {
        id: 'seed-prev-2',
        officerId: 0,
        name: 'Carlos Reyes',
        position: 'Secretary',
        organizationId: 1,
        organizationName: 'ELITE',
        academicYear: '2024-2025',
        startDate: '2024-06-01',
        endDate: '2025-05-15',
        yearLevel: '3',
        section: 'B',
      },
      {
        id: 'seed-prev-3',
        officerId: 0,
        name: 'Anna Garcia',
        position: 'President',
        organizationId: 1,
        organizationName: 'ELITE',
        academicYear: '2023-2024',
        startDate: '2023-06-01',
        endDate: '2024-05-20',
        yearLevel: '4',
        section: 'C',
      },
      {
        id: 'seed-prev-4',
        officerId: 0,
        name: 'Michael Torres',
        position: 'Editor-in-Chief',
        organizationId: 2,
        organizationName: 'Obra',
        academicYear: '2024-2025',
        startDate: '2024-06-01',
        endDate: '2025-05-10',
        yearLevel: '3',
        section: 'D',
      },
      {
        id: 'seed-prev-5',
        officerId: 0,
        name: 'Sarah Lopez',
        position: 'Literary Editor',
        organizationId: 2,
        organizationName: 'Obra',
        academicYear: '2023-2024',
        startDate: '2023-06-01',
        endDate: '2024-05-18',
        yearLevel: '4',
        section: 'A',
      },
    ];
  }
}
