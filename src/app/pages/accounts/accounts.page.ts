import { Component, OnDestroy, OnInit } from '@angular/core';
import { AdminTopNavComponent } from '../../components/admin-top-nav/admin-top-nav.component';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { NavigationEnd, Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  keyOutline,
  searchOutline,
  shieldCheckmarkOutline,
  peopleOutline,
  schoolOutline,
  personOutline,
  chevronDownOutline,
  createOutline,
  closeOutline,
  trashOutline,
  refreshOutline,
  personAddOutline,
} from 'ionicons/icons';
import { AdminAuthService, validateStrongPassword } from '../../services/admin-auth.service';
import { OfficersService } from '../../services/officers.service';
import { OrganizationsService } from '../../services/organizations.service';
import { StudentAuthService } from '../../services/student-auth.service';
import { SectionsService } from '../../services/sections.service';
import { AuditTrailService } from '../../services/audit-trail.service';
import { filter, Subscription } from 'rxjs';

export type AccountType = 'all' | 'administrator' | 'admin' | 'officer' | 'student';

interface AccountRow {
  id: string;
  type: Exclude<AccountType, 'all'>;
  typeLabel: string;
  name: string;
  loginId: string;
  detail: string;
  contact: string;
  registeredAt: string;
  sectionLabel: string;
}

interface StudentAccountRow {
  id: string;
  name: string;
  loginId: string;
  detail: string;
  contact: string;
  registeredAt: string;
  hasAccount: boolean;
}

interface StudentSectionGroup {
  section: string;
  students: StudentAccountRow[];
  enrolledCount: number;
  registeredCount: number;
}

interface StudentYearGroup {
  year: number;
  yearLabel: string;
  sections: StudentSectionGroup[];
  enrolledCount: number;
  registeredCount: number;
}

interface OfficerAccountRow {
  officerId: number;
  name: string;
  studentId: string;
  loginId: string;
  detail: string;
  contact: string;
  hasAccount: boolean;
}

interface OfficerOrgGroup {
  orgId: number;
  orgName: string;
  officers: OfficerAccountRow[];
}

interface AccountFilter {
  id: AccountType;
  label: string;
  icon: string;
}

interface SearchMatch {
  type: 'student' | 'officer';
  score: number;
  name: string;
  section?: string;
  orgId?: number;
  studentId?: string;
  officerId?: number;
}

@Component({
  selector: 'app-accounts',
  templateUrl: './accounts.page.html',
  styleUrls: ['./accounts.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule, AdminTopNavComponent],
})
export class AccountsPage implements OnInit, OnDestroy {
  accountSearch = '';
  activeFilter: AccountType = 'all';
  accountRows: AccountRow[] = [];
  expandedStudentYear: number | 'unassigned' | null = null;
  expandedStudentSection: string | null = null;
  expandedOfficerOrg: number | null = null;
  highlightedStudentId: string | null = null;
  highlightedOfficerId: number | null = null;
  searchLocationHint: string | null = null;

  studentToManage: StudentAccountRow | null = null;
  officerToManage: OfficerAccountRow | null = null;
  manageFullName = '';
  manageGmail = '';
  managePhone = '';
  managePassword = '';
  managePasswordConfirm = '';
  manageAdminPassword = '';
  manageError = '';
  manageSuccess = '';

  studentToRemove: StudentAccountRow | null = null;
  removeAdminPassword = '';
  removeError = '';

  sectionBulkRemove: string | null = null;
  sectionBulkAdminPassword = '';
  sectionBulkError = '';

  officerToRemove: OfficerAccountRow | null = null;
  officerOrgBulkRemove: OfficerOrgGroup | null = null;
  officerBulkAdminPassword = '';
  officerBulkError = '';

  showCreateAdminModal = false;
  createAdminDisplayName = '';
  createAdminEmail = '';
  createAdminPassword = '';
  createAdminPasswordConfirm = '';
  createAdminSuperPassword = '';
  createAdminError = '';

  adminToRemove: AccountRow | null = null;
  removeAdminAccountPassword = '';
  removeAdminAccountError = '';

  adminToManage: AccountRow | null = null;
  editAdminOriginalEmail = '';
  editAdminDisplayName = '';
  editAdminEmail = '';
  editAdminNewPassword = '';
  editAdminNewPasswordConfirm = '';
  editAdminSuperPassword = '';
  editAdminError = '';
  editAdminSuccess = '';

  readonly minPasswordLength = 8;

  readonly filters: AccountFilter[] = [
    { id: 'all', label: 'All', icon: 'people-outline' },
    { id: 'administrator', label: 'Super Admins', icon: 'shield-checkmark-outline' },
    { id: 'admin', label: 'Admins', icon: 'key-outline' },
    { id: 'officer', label: 'Officers', icon: 'person-outline' },
    { id: 'student', label: 'Students', icon: 'school-outline' },
  ];

  private routerSub?: Subscription;
  private accountsSub?: Subscription;
  private searchNavTimer?: ReturnType<typeof setTimeout>;

  constructor(
    private adminAuth: AdminAuthService,
    private officersService: OfficersService,
    private orgService: OrganizationsService,
    private studentAuth: StudentAuthService,
    private sectionsService: SectionsService,
    private auditTrail: AuditTrailService,
    private router: Router
  ) {
    addIcons({
      'key-outline': keyOutline,
      'search-outline': searchOutline,
      'shield-checkmark-outline': shieldCheckmarkOutline,
      'people-outline': peopleOutline,
      'school-outline': schoolOutline,
      'person-outline': personOutline,
      'chevron-down-outline': chevronDownOutline,
      'create-outline': createOutline,
      'close-outline': closeOutline,
      'trash-outline': trashOutline,
      'refresh-outline': refreshOutline,
      'person-add-outline': personAddOutline,
    });
  }

  ngOnInit(): void {
    this.loadAccounts();
    this.accountsSub = this.studentAuth.accountsChanged$.subscribe(() => this.loadAccounts());
    this.routerSub = this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => {
        if (this.router.url.startsWith('/accounts')) {
          this.loadAccounts();
        }
      });
  }

  ngOnDestroy(): void {
    this.accountsSub?.unsubscribe();
    this.routerSub?.unsubscribe();
    if (this.searchNavTimer) clearTimeout(this.searchNavTimer);
  }

  onAccountSearchChange(): void {
    if (this.searchNavTimer) clearTimeout(this.searchNavTimer);
    this.searchNavTimer = setTimeout(() => this.resolveSearchNavigation(), 300);
  }

  clearAccountSearch(): void {
    this.accountSearch = '';
    this.highlightedStudentId = null;
    this.highlightedOfficerId = null;
    this.searchLocationHint = null;
    this.expandedStudentYear = null;
    this.expandedStudentSection = null;
    this.expandedOfficerOrg = null;
  }

  isStudentHighlighted(student: StudentAccountRow): boolean {
    return !!this.highlightedStudentId && student.loginId === this.highlightedStudentId;
  }

  isOfficerHighlighted(officer: OfficerAccountRow): boolean {
    return !!this.highlightedOfficerId && officer.officerId === this.highlightedOfficerId;
  }

  getYearLevelLabel(year: number): string {
    const labels: Record<number, string> = {
      1: 'First Year',
      2: 'Second Year',
      3: 'Third Year',
      4: 'Fourth Year',
    };
    return labels[year] ?? `Year ${year}`;
  }

  getSectionYearLabel(sectionCode: string): string {
    if (sectionCode === 'Unassigned') return '';
    const item = this.sectionsService.sections.find((s) => s.code === sectionCode);
    if (item) return String(item.year);
    const match = sectionCode.match(/^(\d)/);
    return match ? match[1] : sectionCode;
  }

  getSectionLetterLabel(sectionCode: string): string {
    if (sectionCode === 'Unassigned') return 'Unassigned';
    const item = this.sectionsService.sections.find((s) => s.code === sectionCode);
    if (item) return item.section;
    const match = sectionCode.match(/^\d([A-Za-z])/);
    return match ? match[1].toUpperCase() : sectionCode;
  }

  get filteredAccounts(): AccountRow[] {
    const query = this.accountSearch.trim().toLowerCase();
    return this.accountRows.filter((row) => {
      if (this.activeFilter !== 'all' && row.type !== this.activeFilter) {
        return false;
      }
      if (!query) return true;
      return (
        row.name.toLowerCase().includes(query) ||
        row.loginId.toLowerCase().includes(query) ||
        row.typeLabel.toLowerCase().includes(query) ||
        row.detail.toLowerCase().includes(query) ||
        row.contact.toLowerCase().includes(query) ||
        row.sectionLabel.toLowerCase().includes(query)
      );
    });
  }

  get isSuperAdmin(): boolean {
    return this.adminAuth.isSuperAdmin();
  }

  get filteredStaffOnlyAccounts(): AccountRow[] {
    return this.filteredAccounts.filter((row) => row.type !== 'student' && row.type !== 'officer');
  }

  get filteredNonStudentAccounts(): AccountRow[] {
    return this.filteredAccounts.filter((row) => row.type !== 'student');
  }

  get filteredStudentAccounts(): AccountRow[] {
    return this.filteredAccounts.filter((row) => row.type === 'student');
  }

  get studentYearCount(): number {
    return this.getStudentYearGroups().length + (this.getUnassignedSectionGroup() ? 1 : 0);
  }

  get showStudentAccordion(): boolean {
    return this.activeFilter === 'all' || this.activeFilter === 'student';
  }

  get showOfficerAccordion(): boolean {
    return this.activeFilter === 'all' || this.activeFilter === 'officer';
  }

  get showStaffTable(): boolean {
    return this.activeFilter !== 'student' && this.activeFilter !== 'officer';
  }

  get officerOrgCount(): number {
    return this.getOfficerOrgGroups().length;
  }

  getStudentYearGroups(): StudentYearGroup[] {
    const query = this.accountSearch.trim().toLowerCase();
    const yearMap = new Map<number, StudentSectionGroup[]>();

    for (const section of this.sectionsService.sections) {
      const sectionGroup = this.buildStudentSectionGroup(section.code, query);
      if (query && sectionGroup.students.length === 0) continue;

      const list = yearMap.get(section.year) ?? [];
      list.push(sectionGroup);
      yearMap.set(section.year, list);
    }

    return Array.from(yearMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([year, sections]) => {
        const sortedSections = sections.sort((a, b) => a.section.localeCompare(b.section));
        return {
          year,
          yearLabel: this.getYearLevelLabel(year),
          sections: sortedSections,
          enrolledCount: sortedSections.reduce((sum, s) => sum + s.enrolledCount, 0),
          registeredCount: sortedSections.reduce((sum, s) => sum + s.registeredCount, 0),
        };
      })
      .filter((yearGroup) => !query || yearGroup.sections.length > 0);
  }

  getUnassignedSectionGroup(): StudentSectionGroup | null {
    const query = this.accountSearch.trim().toLowerCase();
    const students = this.buildUnassignedStudentRows(query);
    if (students.length === 0) return null;
    return {
      section: 'Unassigned',
      students,
      enrolledCount: students.length,
      registeredCount: students.filter((s) => s.hasAccount).length,
    };
  }

  private buildStudentSectionGroup(sectionCode: string, query: string): StudentSectionGroup {
    const students = this.buildSectionStudentRows(sectionCode, query);
    return {
      section: sectionCode,
      students,
      enrolledCount: this.sectionsService.getStudentCount(sectionCode),
      registeredCount: students.filter((s) => s.hasAccount).length,
    };
  }

  getOfficerOrgGroups(): OfficerOrgGroup[] {
    const query = this.accountSearch.trim().toLowerCase();
    const map = new Map<number, OfficerAccountRow[]>();

    for (const officer of this.officersService.officers) {
      const orgName = this.orgService.getById(officer.organizationId)?.name ?? 'Unassigned';
      const row: OfficerAccountRow = {
        officerId: officer.id,
        name: officer.name,
        studentId: officer.studentId?.trim() || '—',
        loginId: officer.email,
        detail: `${officer.position} · ${officer.yearLevel}${officer.section}`,
        contact: officer.phone || '—',
        hasAccount: this.officersService.hasOfficerPassword(officer.id),
      };
      if (query) {
        const haystack = [row.name, row.studentId, row.loginId, row.detail, row.contact, orgName]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) continue;
      }
      const list = map.get(officer.organizationId) ?? [];
      list.push(row);
      map.set(officer.organizationId, list);
    }

    return Array.from(map.entries())
      .map(([orgId, officers]) => ({
        orgId,
        orgName: this.orgService.getById(orgId)?.name ?? 'Unassigned',
        officers: officers.sort((a, b) => a.name.localeCompare(b.name)),
      }))
      .sort((a, b) => a.orgName.localeCompare(b.orgName));
  }

  isOfficerOrgExpanded(orgId: number): boolean {
    return this.expandedOfficerOrg === orgId;
  }

  toggleOfficerOrg(orgId: number): void {
    if (this.expandedOfficerOrg === orgId) {
      this.expandedOfficerOrg = null;
      return;
    }
    this.expandedOfficerOrg = orgId;
    this.expandedStudentYear = null;
    this.expandedStudentSection = null;
  }

  getRegisteredStudentsInSection(section: string): StudentAccountRow[] {
    if (section === 'Unassigned') {
      return this.buildUnassignedStudentRows('').filter((s) => s.hasAccount);
    }
    return this.buildSectionStudentRows(section, '').filter((s) => s.hasAccount);
  }

  getSectionRegisteredCount(section: string): number {
    return this.getRegisteredStudentsInSection(section).length;
  }

  isStudentYearExpanded(year: number | 'unassigned'): boolean {
    return this.expandedStudentYear === year;
  }

  toggleStudentYear(year: number | 'unassigned'): void {
    if (this.expandedStudentYear === year) {
      this.expandedStudentYear = null;
      this.expandedStudentSection = null;
      return;
    }
    this.expandedStudentYear = year;
    this.expandedStudentSection = null;
    this.expandedOfficerOrg = null;
  }

  isStudentSectionExpanded(section: string): boolean {
    return this.expandedStudentSection === section;
  }

  toggleStudentSection(section: string, year: number | 'unassigned'): void {
    if (this.expandedStudentSection === section) {
      this.expandedStudentSection = null;
      return;
    }
    this.expandedStudentYear = year;
    this.expandedStudentSection = section;
    this.expandedOfficerOrg = null;
  }

  setFilter(filter: AccountType): void {
    this.activeFilter = filter;
    if (!this.accountSearch.trim()) {
      this.expandedStudentYear = null;
      this.expandedStudentSection = null;
      this.expandedOfficerOrg = null;
      this.highlightedStudentId = null;
      this.highlightedOfficerId = null;
      this.searchLocationHint = null;
      return;
    }
    this.resolveSearchNavigation();
  }

  openManageStudent(student: StudentAccountRow): void {
    this.officerToManage = null;
    const account = this.studentAuth.getStudentById(student.loginId);

    this.studentToManage = student;
    this.manageFullName = account?.fullName ?? student.name;
    this.manageGmail = account?.gmail ?? '';
    this.managePhone = account?.phone ?? '';
    this.managePassword = '';
    this.managePasswordConfirm = '';
    this.manageAdminPassword = '';
    this.manageError = '';
    this.manageSuccess = '';
  }

  closeManageStudent(): void {
    this.studentToManage = null;
    this.manageError = '';
    this.manageSuccess = '';
    this.manageAdminPassword = '';
  }

  isStudentContactOptional(): boolean {
    if (!this.studentToManage) return false;
    if (!this.studentToManage.hasAccount) return true;
    const account = this.studentAuth.getStudentById(this.studentToManage.loginId);
    return account ? this.studentAuth.needsProfileCompletion(account) : false;
  }

  openManageOfficer(officer: OfficerAccountRow): void {
    const record = this.officersService.getOfficerById(officer.officerId);
    if (!record) return;

    this.studentToManage = null;
    this.officerToManage = officer;
    this.manageFullName = record.name;
    this.managePhone = record.phone ?? '';
    this.managePassword = '';
    this.managePasswordConfirm = '';
    this.manageAdminPassword = '';
    this.manageError = '';
    this.manageSuccess = '';
  }

  closeManageOfficer(): void {
    this.officerToManage = null;
    this.manageError = '';
    this.manageSuccess = '';
    this.manageAdminPassword = '';
  }

  openCreateAdmin(): void {
    this.createAdminDisplayName = '';
    this.createAdminEmail = '';
    this.createAdminPassword = '';
    this.createAdminPasswordConfirm = '';
    this.createAdminSuperPassword = '';
    this.createAdminError = '';
    this.showCreateAdminModal = true;
  }

  closeCreateAdmin(): void {
    this.showCreateAdminModal = false;
    this.createAdminError = '';
    this.createAdminSuperPassword = '';
  }

  submitCreateAdmin(): void {
    this.createAdminError = '';

    const displayName = this.createAdminDisplayName.trim();
    const email = this.createAdminEmail.trim();
    const password = this.createAdminPassword;
    const confirm = this.createAdminPasswordConfirm;
    const superPassword = this.createAdminSuperPassword.trim();

    if (!displayName) {
      this.createAdminError = 'Display name is required.';
      return;
    }
    if (!email) {
      this.createAdminError = 'Email is required.';
      return;
    }
    if (!password) {
      this.createAdminError = 'Password is required.';
      return;
    }
    if (password !== confirm) {
      this.createAdminError = 'Passwords do not match.';
      return;
    }
    const strengthError = validateStrongPassword(password);
    if (strengthError) {
      this.createAdminError = strengthError;
      return;
    }
    if (!superPassword) {
      this.createAdminError = 'Enter your super admin password to create an admin account.';
      return;
    }
    if (!this.adminAuth.verifySuperAdminPassword(superPassword)) {
      this.createAdminError = 'Incorrect super admin password.';
      return;
    }

    const result = this.adminAuth.createAdminAccount(email, password, displayName);
    if (!result.success) {
      this.createAdminError = result.error ?? 'Could not create admin account.';
      return;
    }

    this.auditTrail.addEntry('Created admin account', `${displayName} (${email.toLowerCase()})`);
    this.closeCreateAdmin();
    this.loadAccounts();
    this.activeFilter = 'admin';
  }

  requestRemoveAdmin(account: AccountRow): void {
    if (!this.isSuperAdmin || account.type !== 'admin') return;
    this.adminToRemove = account;
    this.removeAdminAccountPassword = '';
    this.removeAdminAccountError = '';
  }

  openManageAdmin(account: AccountRow): void {
    if (!this.isSuperAdmin || account.type !== 'admin') return;

    this.adminToManage = account;
    this.editAdminOriginalEmail = account.loginId;
    this.editAdminDisplayName = account.name;
    this.editAdminEmail = account.loginId;
    this.editAdminNewPassword = '';
    this.editAdminNewPasswordConfirm = '';
    this.editAdminSuperPassword = '';
    this.editAdminError = '';
    this.editAdminSuccess = '';
  }

  closeManageAdmin(): void {
    this.adminToManage = null;
    this.editAdminOriginalEmail = '';
    this.editAdminError = '';
    this.editAdminSuccess = '';
    this.editAdminSuperPassword = '';
    this.editAdminNewPassword = '';
    this.editAdminNewPasswordConfirm = '';
  }

  saveAdminAccount(): void {
    if (!this.adminToManage) return;

    this.editAdminError = '';
    this.editAdminSuccess = '';

    const displayName = this.editAdminDisplayName.trim();
    const email = this.editAdminEmail.trim();
    const password = this.editAdminNewPassword;
    const confirm = this.editAdminNewPasswordConfirm;
    const superPassword = this.editAdminSuperPassword.trim();

    if (!displayName) {
      this.editAdminError = 'Display name is required.';
      return;
    }
    if (!email) {
      this.editAdminError = 'Email is required.';
      return;
    }
    if (password && password !== confirm) {
      this.editAdminError = 'New passwords do not match.';
      return;
    }
    if (!superPassword) {
      this.editAdminError = 'Enter your super admin password to save changes.';
      return;
    }
    if (!this.adminAuth.verifySuperAdminPassword(superPassword)) {
      this.editAdminError = 'Incorrect super admin password.';
      return;
    }

    const updates: { displayName: string; email: string; password?: string } = {
      displayName,
      email,
    };
    if (password.trim()) {
      updates.password = password;
    }

    const result = this.adminAuth.updateAdminAccount(this.editAdminOriginalEmail, updates);
    if (!result.success) {
      this.editAdminError = result.error ?? 'Could not update admin account.';
      return;
    }

    const savedEmail = result.updatedEmail ?? email.toLowerCase();
    const changes: string[] = [];
    if (displayName !== this.adminToManage.name) changes.push('name');
    if (savedEmail !== this.editAdminOriginalEmail.toLowerCase()) changes.push('email');
    if (password.trim()) changes.push('password');

    this.auditTrail.addEntry(
      'Updated admin account',
      `${displayName} (${savedEmail})${changes.length ? ` — ${changes.join(', ')}` : ''}`
    );

    this.editAdminSuccess = 'Admin account updated successfully.';
    this.editAdminNewPassword = '';
    this.editAdminNewPasswordConfirm = '';
    this.editAdminSuperPassword = '';
    this.editAdminOriginalEmail = savedEmail;
    this.adminToManage = {
      ...this.adminToManage,
      name: displayName,
      loginId: savedEmail,
      contact: savedEmail,
    };
    this.loadAccounts();
  }

  closeRemoveAdmin(): void {
    this.adminToRemove = null;
    this.removeAdminAccountPassword = '';
    this.removeAdminAccountError = '';
  }

  confirmRemoveAdmin(): void {
    if (!this.adminToRemove) return;

    this.removeAdminAccountError = '';
    const password = this.removeAdminAccountPassword.trim();
    if (!password) {
      this.removeAdminAccountError = 'Enter your super admin password to remove this admin.';
      return;
    }
    if (!this.adminAuth.verifySuperAdminPassword(password)) {
      this.removeAdminAccountError = 'Incorrect super admin password.';
      return;
    }

    const email = this.adminToRemove.loginId;
    this.adminAuth.removeCoAdmin(email);
    this.auditTrail.addEntry('Removed admin account', `${this.adminToRemove.name} (${email})`);
    this.closeRemoveAdmin();
    this.loadAccounts();
  }

  saveOfficerAccount(): void {
    if (!this.officerToManage) return;

    this.manageError = '';
    this.manageSuccess = '';

    if (!this.manageAdminPassword.trim()) {
      this.manageError = 'Enter your admin password to save changes.';
      return;
    }
    if (!this.adminAuth.verifySuperAdminPassword(this.manageAdminPassword)) {
      this.manageError = 'Incorrect admin password.';
      return;
    }
    if (this.managePassword && this.managePassword !== this.managePasswordConfirm) {
      this.manageError = 'New passwords do not match.';
      return;
    }
    if (this.managePassword && this.managePassword.length < this.minPasswordLength) {
      this.manageError = `Password must be at least ${this.minPasswordLength} characters.`;
      return;
    }

    const updates: {
      name: string;
      phone: string;
      password?: string;
    } = {
      name: this.manageFullName,
      phone: this.managePhone,
    };
    if (this.managePassword.trim()) {
      updates.password = this.managePassword;
    }

    const result = this.officersService.updateOfficerAccount(this.officerToManage.officerId, updates);
    if (!result.success) {
      this.manageError = result.error ?? 'Could not update account.';
      return;
    }

    const changes: string[] = [];
    if (updates.password) changes.push('password');
    if (updates.phone) changes.push('phone');
    if (updates.name) changes.push('name');
    this.auditTrail.addEntry(
      'Updated officer account',
      `${this.officerToManage.studentId} (${this.manageFullName}) — ${changes.join(', ')}`
    );

    this.manageSuccess = 'Account updated successfully.';
    if (updates.password && this.officerToManage) {
      this.officerToManage = { ...this.officerToManage, hasAccount: true };
    }
    this.managePassword = '';
    this.managePasswordConfirm = '';
    this.manageAdminPassword = '';
    this.loadAccounts();
  }

  saveStudentAccount(): void {
    if (!this.studentToManage) return;

    this.manageError = '';
    this.manageSuccess = '';

    const isCreate = !this.studentToManage.hasAccount;

    if (isCreate && !this.managePassword.trim()) {
      this.manageError = 'Set a login password to create this student account.';
      return;
    }

    if (!this.manageAdminPassword.trim()) {
      this.manageError = 'Enter your admin password to save changes.';
      return;
    }
    if (!this.adminAuth.verifySuperAdminPassword(this.manageAdminPassword)) {
      this.manageError = 'Incorrect admin password.';
      return;
    }
    if (this.managePassword && this.managePassword !== this.managePasswordConfirm) {
      this.manageError = 'New passwords do not match.';
      return;
    }
    if (this.managePassword && this.managePassword.length < this.minPasswordLength) {
      this.manageError = `Password must be at least ${this.minPasswordLength} characters.`;
      return;
    }

    if (isCreate) {
      const result = this.studentAuth.createStudentAccount(
        {
          studentId: this.studentToManage.loginId,
          fullName: this.manageFullName,
          phone: this.managePhone.trim(),
          gmail: this.manageGmail.trim(),
          password: this.managePassword,
        },
        { allowEmptyContact: true }
      );
      if (!result.success) {
        this.manageError = result.error ?? 'Could not create account.';
        return;
      }

      this.auditTrail.addEntry(
        'Created student account',
        `${this.studentToManage.loginId} (${this.manageFullName})`
      );
      this.manageSuccess = 'Student account created successfully.';
      this.studentToManage = { ...this.studentToManage, hasAccount: true };
      this.managePassword = '';
      this.managePasswordConfirm = '';
      this.manageAdminPassword = '';
      this.loadAccounts();
      return;
    }

    const updates: {
      fullName: string;
      phone: string;
      gmail: string;
      password?: string;
    } = {
      fullName: this.manageFullName,
      phone: this.managePhone,
      gmail: this.manageGmail,
    };
    if (this.managePassword.trim()) {
      updates.password = this.managePassword;
    }

    const result = this.studentAuth.updateStudentAccount(this.studentToManage.loginId, updates);
    if (!result.success) {
      this.manageError = result.error ?? 'Could not update account.';
      return;
    }

    const changes: string[] = [];
    if (updates.password) changes.push('password');
    if (updates.gmail) changes.push('gmail');
    if (updates.phone) changes.push('phone');
    if (updates.fullName) changes.push('name');
    this.auditTrail.addEntry(
      'Updated student account',
      `${this.studentToManage.loginId} (${this.manageFullName}) — ${changes.join(', ')}`
    );

    this.manageSuccess = 'Account updated successfully.';
    if (updates.password && this.studentToManage) {
      this.studentToManage = { ...this.studentToManage, hasAccount: true };
    }
    this.managePassword = '';
    this.managePasswordConfirm = '';
    this.manageAdminPassword = '';
    this.loadAccounts();
  }

  requestRemoveStudent(student?: StudentAccountRow): void {
    const target = student ?? this.studentToManage;
    if (!target?.hasAccount) return;
    this.studentToRemove = target;
    this.removeAdminPassword = '';
    this.removeError = '';
  }

  closeRemoveStudent(): void {
    this.studentToRemove = null;
    this.removeAdminPassword = '';
    this.removeError = '';
  }

  confirmRemoveStudent(): void {
    if (!this.studentToRemove) return;

    this.removeError = '';
    if (!this.removeAdminPassword.trim()) {
      this.removeError = 'Enter your admin password to remove this account.';
      return;
    }
    if (!this.adminAuth.verifySuperAdminPassword(this.removeAdminPassword)) {
      this.removeError = 'Incorrect admin password.';
      return;
    }

    const studentId = this.studentToRemove.loginId;
    const studentName = this.studentToRemove.name;
    const removed = this.studentAuth.deleteStudentAccount(studentId);
    if (!removed) {
      this.removeError = 'Could not remove account.';
      return;
    }

    this.auditTrail.addEntry('Removed student account', `${studentId} (${studentName})`);
    this.closeRemoveStudent();
    if (this.studentToManage?.loginId === studentId) {
      this.closeManageStudent();
    }
    this.loadAccounts();
  }

  requestRemoveSectionAccounts(section: string): void {
    if (this.getRegisteredStudentsInSection(section).length === 0) return;
    this.sectionBulkRemove = section;
    this.sectionBulkAdminPassword = '';
    this.sectionBulkError = '';
  }

  closeRemoveSectionAccounts(): void {
    this.sectionBulkRemove = null;
    this.sectionBulkAdminPassword = '';
    this.sectionBulkError = '';
  }

  confirmRemoveSectionAccounts(): void {
    if (!this.sectionBulkRemove) return;

    this.sectionBulkError = '';
    if (!this.sectionBulkAdminPassword.trim()) {
      this.sectionBulkError = 'Enter your admin password to remove these accounts.';
      return;
    }
    if (!this.adminAuth.verifySuperAdminPassword(this.sectionBulkAdminPassword)) {
      this.sectionBulkError = 'Incorrect admin password.';
      return;
    }

    const section = this.sectionBulkRemove;
    const ids = this.getRegisteredStudentsInSection(section).map((s) => s.loginId);
    const removed = this.studentAuth.deleteStudentAccounts(ids);
    if (removed === 0) {
      this.sectionBulkError = 'No registered accounts to remove in this section.';
      return;
    }

    this.auditTrail.addEntry(
      'Removed student accounts in section',
      `Section ${section}: ${removed} account${removed === 1 ? '' : 's'}`
    );
    this.closeRemoveSectionAccounts();
    this.loadAccounts();
  }

  requestRemoveOfficer(officer: OfficerAccountRow): void {
    this.officerToRemove = officer;
    this.officerBulkAdminPassword = '';
    this.officerBulkError = '';
  }

  closeRemoveOfficer(): void {
    this.officerToRemove = null;
    this.officerBulkAdminPassword = '';
    this.officerBulkError = '';
  }

  confirmRemoveOfficer(): void {
    if (!this.officerToRemove) return;

    this.officerBulkError = '';
    if (!this.officerBulkAdminPassword.trim()) {
      this.officerBulkError = 'Enter your admin password to remove this officer.';
      return;
    }
    if (!this.adminAuth.verifySuperAdminPassword(this.officerBulkAdminPassword)) {
      this.officerBulkError = 'Incorrect admin password.';
      return;
    }

    const officer = this.officersService.getOfficerById(this.officerToRemove.officerId);
    if (!officer) {
      this.officerBulkError = 'Officer not found.';
      return;
    }

    const orgName = this.orgService.getById(officer.organizationId)?.name ?? 'Unknown';
    this.officersService.removeOfficer(officer.id, orgName);
    this.closeRemoveOfficer();
    if (this.officerToManage?.officerId === officer.id) {
      this.closeManageOfficer();
    }
    this.loadAccounts();
  }

  requestRemoveOfficerOrg(group: OfficerOrgGroup): void {
    if (group.officers.length === 0) return;
    this.officerOrgBulkRemove = group;
    this.officerBulkAdminPassword = '';
    this.officerBulkError = '';
  }

  closeRemoveOfficerOrg(): void {
    this.officerOrgBulkRemove = null;
    this.officerBulkAdminPassword = '';
    this.officerBulkError = '';
  }

  confirmRemoveOfficerOrg(): void {
    if (!this.officerOrgBulkRemove) return;

    this.officerBulkError = '';
    if (!this.officerBulkAdminPassword.trim()) {
      this.officerBulkError = 'Enter your admin password to remove these officers.';
      return;
    }
    if (!this.adminAuth.verifySuperAdminPassword(this.officerBulkAdminPassword)) {
      this.officerBulkError = 'Incorrect admin password.';
      return;
    }

    const { orgId, orgName, officers } = this.officerOrgBulkRemove;
    this.officersService.removeOfficersInOrg(orgId, orgName);
    this.closeRemoveOfficerOrg();
    this.loadAccounts();
  }

  get countByType(): Record<Exclude<AccountType, 'all'>, number> {
    return {
      administrator: this.accountRows.filter((r) => r.type === 'administrator').length,
      admin: this.accountRows.filter((r) => r.type === 'admin').length,
      officer: this.accountRows.filter((r) => r.type === 'officer').length,
      student: this.accountRows.filter((r) => r.type === 'student').length,
    };
  }

  get totalAccounts(): number {
    return this.accountRows.length;
  }

  private loadAccounts(): void {
    const rows: AccountRow[] = [];

    const contact = this.adminAuth.getContactInfo();
    rows.push({
      id: 'admin-main',
      type: 'administrator',
      typeLabel: 'Super Admin',
      name: this.adminAuth.getDisplayName(),
      loginId: this.adminAuth.getLoginUsername(),
      detail: 'Super administrator',
      contact: contact.email || contact.phone || '—',
      registeredAt: '—',
      sectionLabel: '',
    });

    for (const co of this.adminAuth.getCoAdmins()) {
      const isSuper = co.role === 'super';
      rows.push({
        id: `admin-${co.email}`,
        type: isSuper ? 'administrator' : 'admin',
        typeLabel: isSuper ? 'Super Admin' : 'Admin',
        name: co.displayName || co.email,
        loginId: co.email,
        detail: isSuper ? 'Super administrator' : 'Administrator',
        contact: co.email,
        registeredAt: co.createdAt ? this.formatRegisteredDate(co.createdAt) : '—',
        sectionLabel: '',
      });
    }

    for (const officer of this.officersService.officers) {
      const orgName = this.orgService.getById(officer.organizationId)?.name ?? '—';
      rows.push({
        id: `officer-${officer.id}`,
        type: 'officer',
        typeLabel: 'Officer',
        name: officer.name,
        loginId: officer.email,
        detail: `${officer.position} · ${orgName} · ${officer.yearLevel}${officer.section}`,
        contact: officer.phone || officer.studentId || '—',
        registeredAt: '—',
        sectionLabel: '',
      });
    }

    for (const student of this.studentAuth.getAllAccounts()) {
      const enrolled = this.sectionsService.findStudentById(student.studentId);
      rows.push({
        id: `student-${student.studentId}`,
        type: 'student',
        typeLabel: 'Student',
        name: student.fullName,
        loginId: student.studentId,
        detail: student.gmail,
        contact: student.phone || '—',
        registeredAt: this.formatRegisteredDate(student.createdAt),
        sectionLabel: enrolled?.section ?? 'Unassigned',
      });
    }

    this.accountRows = rows;
  }

  private formatRegisteredDate(iso: string): string {
    if (!iso) return '—';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  private buildSectionStudentRows(sectionCode: string, query: string): StudentAccountRow[] {
    const roster = this.sectionsService.getStudentsBySection(sectionCode);
    const rows = roster.map((rosterStudent) => {
      const account = this.studentAuth.getStudentById(rosterStudent.studentId);
      return {
        id: `student-${rosterStudent.studentId}`,
        name: account ? account.fullName : rosterStudent.name,
        loginId: rosterStudent.studentId,
        detail: account
          ? account.gmail || (this.studentAuth.needsProfileCompletion(account) ? 'Pending student setup' : '—')
          : '—',
        contact: account
          ? account.phone || (this.studentAuth.needsProfileCompletion(account) ? 'Pending student setup' : '—')
          : '—',
        registeredAt: account ? this.formatRegisteredDate(account.createdAt) : 'Not registered',
        hasAccount: !!account,
      };
    });
    return this.filterStudentRows(rows, query);
  }

  private buildUnassignedStudentRows(query: string): StudentAccountRow[] {
    const rosterIds = new Set(
      this.sectionsService
        .getAllSectionStudents()
        .map((s) => this.studentAuth.normalizeStudentId(s.studentId))
        .filter(Boolean)
    );
    const rows = this.studentAuth
      .getAllAccounts()
      .filter((account) => !rosterIds.has(this.studentAuth.normalizeStudentId(account.studentId)))
      .map((account) => ({
        id: `student-${account.studentId}`,
        name: account.fullName,
        loginId: account.studentId,
        detail: account.gmail,
        contact: account.phone || '—',
        registeredAt: this.formatRegisteredDate(account.createdAt),
        hasAccount: true,
      }));
    return this.filterStudentRows(rows, query);
  }

  private filterStudentRows(rows: StudentAccountRow[], query: string): StudentAccountRow[] {
    if (!query) {
      return rows.sort((a, b) => a.name.localeCompare(b.name));
    }
    return rows
      .filter((row) => this.studentRowMatchesQuery(row, query))
      .sort((a, b) => this.nameMatchScore(b.name, query) - this.nameMatchScore(a.name, query));
  }

  private studentRowMatchesQuery(row: StudentAccountRow, query: string): boolean {
    const q = query.toLowerCase();
    if (
      row.loginId.toLowerCase().includes(q) ||
      row.detail.toLowerCase().includes(q) ||
      row.contact.toLowerCase().includes(q) ||
      row.registeredAt.toLowerCase().includes(q)
    ) {
      return true;
    }
    return this.nameMatchScore(row.name, query) > 0;
  }

  private resolveSearchNavigation(): void {
    const query = this.accountSearch.trim();
    if (!query) {
      this.highlightedStudentId = null;
      this.highlightedOfficerId = null;
      this.searchLocationHint = null;
      return;
    }

    const match = this.findBestSearchMatch(query);
    if (!match) {
      this.highlightedStudentId = null;
      this.highlightedOfficerId = null;
      this.searchLocationHint = null;
      return;
    }

    if (match.type === 'student' && match.section && match.studentId) {
      if (this.activeFilter === 'administrator' || this.activeFilter === 'admin' || this.activeFilter === 'officer') {
        this.activeFilter = 'student';
      }
      if (match.section === 'Unassigned') {
        this.expandedStudentYear = 'unassigned';
      } else {
        this.expandedStudentYear = Number(this.getSectionYearLabel(match.section));
      }
      this.expandedStudentSection = match.section;
      this.expandedOfficerOrg = null;
      this.highlightedStudentId = match.studentId;
      this.highlightedOfficerId = null;
      if (match.section === 'Unassigned') {
        this.searchLocationHint = `Found ${match.name} in Unassigned students.`;
      } else {
        const yearNum = Number(this.getSectionYearLabel(match.section));
        this.searchLocationHint = `Found ${match.name} in ${this.getYearLevelLabel(yearNum)}, Section ${match.section}.`;
      }
      setTimeout(() => this.scrollToHighlightedRow(), 150);
      return;
    }

    if (match.type === 'officer' && match.orgId != null && match.officerId != null) {
      if (this.activeFilter === 'administrator' || this.activeFilter === 'admin' || this.activeFilter === 'student') {
        this.activeFilter = 'officer';
      }
      this.expandedOfficerOrg = match.orgId;
      this.expandedStudentYear = null;
      this.expandedStudentSection = null;
      this.highlightedOfficerId = match.officerId;
      this.highlightedStudentId = null;
      const orgName = this.orgService.getById(match.orgId)?.name ?? 'organization';
      this.searchLocationHint = `Found ${match.name} in ${orgName}.`;
      setTimeout(() => this.scrollToHighlightedRow(), 150);
    }
  }

  private findBestSearchMatch(query: string): SearchMatch | null {
    let best: SearchMatch | null = null;

    for (const section of this.sectionsService.sections) {
      for (const student of this.buildSectionStudentRows(section.code, '')) {
        const score = Math.max(
          this.nameMatchScore(student.name, query),
          student.loginId.toLowerCase().includes(query.toLowerCase()) ? 60 : 0
        );
        if (score > 0 && (!best || score > best.score)) {
          best = {
            type: 'student',
            score,
            name: student.name,
            section: section.code,
            studentId: student.loginId,
          };
        }
      }
    }

    for (const student of this.buildUnassignedStudentRows('')) {
      const score = Math.max(
        this.nameMatchScore(student.name, query),
        student.loginId.toLowerCase().includes(query.toLowerCase()) ? 60 : 0
      );
      if (score > 0 && (!best || score > best.score)) {
        best = {
          type: 'student',
          score,
          name: student.name,
          section: 'Unassigned',
          studentId: student.loginId,
        };
      }
    }

    for (const officer of this.officersService.officers) {
      const score = Math.max(
        this.nameMatchScore(officer.name, query),
        officer.studentId?.toLowerCase().includes(query.toLowerCase()) ? 60 : 0,
        officer.email.toLowerCase().includes(query.toLowerCase()) ? 55 : 0
      );
      if (score > 0 && (!best || score > best.score)) {
        best = {
          type: 'officer',
          score,
          name: officer.name,
          orgId: officer.organizationId,
          officerId: officer.id,
        };
      }
    }

    return best;
  }

  private nameMatchScore(name: string, query: string): number {
    const n = name.toLowerCase().trim();
    const q = query.toLowerCase().trim();
    if (!q || !n) return 0;
    if (n === q) return 100;
    if (n.startsWith(q)) return 85;
    const tokens = q.split(/\s+/).filter(Boolean);
    if (tokens.length > 1 && tokens.every((token) => n.includes(token))) return 75;
    if (n.includes(q)) return 50;
    return 0;
  }

  private scrollToHighlightedRow(): void {
    const targetId = this.highlightedStudentId
      ? `account-student-${this.highlightedStudentId}`
      : this.highlightedOfficerId != null
        ? `account-officer-${this.highlightedOfficerId}`
        : null;
    if (!targetId) return;

    const row = document.getElementById(targetId);
    if (!row) return;

    const nestedWrap = row.closest('.accounts-table-wrap--nested') as HTMLElement | null;
    if (nestedWrap) {
      const rowTop = row.offsetTop;
      nestedWrap.scrollTo({
        top: Math.max(0, rowTop - nestedWrap.clientHeight / 2 + row.clientHeight / 2),
        behavior: 'smooth',
      });
    }

    row.scrollIntoView({ behavior: 'smooth', block: 'center' });

    const scrollParent = row.closest('.page-main') as HTMLElement | null;
    if (scrollParent) {
      const rowRect = row.getBoundingClientRect();
      const parentRect = scrollParent.getBoundingClientRect();
      if (rowRect.top < parentRect.top || rowRect.bottom > parentRect.bottom) {
        scrollParent.scrollTo({
          top: scrollParent.scrollTop + rowRect.top - parentRect.top - parentRect.height / 2 + rowRect.height / 2,
          behavior: 'smooth',
        });
      }
    }
  }
}
