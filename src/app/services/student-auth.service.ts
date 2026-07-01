import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

export interface StudentAccount {
  studentId: string;
  fullName: string;
  phone: string;
  gmail: string;
  password: string;
  verified: boolean;
  createdAt: string;
  /** False when admin created the account without contact details for the student to fill in later. */
  profileCompleted?: boolean;
  profilePictureUrl?: string;
  /** @deprecated Legacy accounts only */
  firstName?: string;
  /** @deprecated Legacy accounts only */
  middleName?: string;
  /** @deprecated Legacy accounts only */
  lastName?: string;
}

const STORAGE_KEY_STUDENTS = 'trackit_students';
const STORAGE_KEY_CURRENT_STUDENT = 'trackit_current_student';
const STORAGE_KEY_PENDING_PROFILE = 'trackit_pending_profile_student_id';

/** Pre-seeded student accounts (merged into storage on first load). */
const DEFAULT_SEEDED_STUDENTS: ReadonlyArray<{
  studentId: string;
  fullName: string;
  phone: string;
  gmail: string;
  password: string;
}> = [
  {
    studentId: '201172223',
    fullName: 'Lance Enri B Diamzon',
    phone: '09163827405',
    gmail: 'lanceenrid29@gmail.com',
    password: 'Lanceenri29',
  },
  {
    studentId: '201172224',
    fullName: 'Renaz Mi',
    phone: '09163827406',
    gmail: 'renazmi30@gmail.com',
    password: 'Lanceenri29',
  },
  {
    studentId: '2021-00341',
    fullName: 'Althea Reyes',
    phone: '09171234567',
    gmail: 'altheareyes01@gmail.com',
    password: 'Altheareyes01',
  },
  {
    studentId: '2022-00201',
    fullName: 'Maria Alvarez',
    phone: '09181234567',
    gmail: 'mariaalvarez01@gmail.com',
    password: 'Mariaalvarez01',
  },
  {
    studentId: '2025-01001',
    fullName: 'Andrea Cruz',
    phone: '09191234567',
    gmail: 'andreacruz01@gmail.com',
    password: 'Andreacruz01',
  },
  {
    studentId: '2025-02001',
    fullName: 'Isabella Ramos',
    phone: '09201234567',
    gmail: 'isabellaramos01@gmail.com',
    password: 'Isabellaramos01',
  },
  {
    studentId: 'DEMO202601',
    fullName: 'Demo Attendee',
    phone: '09170000002',
    gmail: 'demo.attendee@gmail.com',
    password: 'DemoAttendee1',
  },
];

@Injectable({ providedIn: 'root' })
export class StudentAuthService {
  private readonly accountsChangedSubject = new Subject<void>();
  /** Emits when a student account is created or accounts are reloaded. */
  readonly accountsChanged$ = this.accountsChangedSubject.asObservable();

  constructor() {
    this.ensureSeededStudents();
  }

  normalizeStudentId(studentId: string): string {
    return String(studentId ?? '').trim();
  }

  private readStudents(): StudentAccount[] {
    this.ensureSeededStudents();
    return this.readStudentsFromStorage();
  }

  private readStudentsFromStorage(): StudentAccount[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_STUDENTS);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as StudentAccount[];
      return parsed.map((s) => ({
        ...s,
        studentId: this.normalizeStudentId(s.studentId),
      }));
    } catch {
      return [];
    }
  }

  private ensureSeededStudents(): void {
    try {
      const list = this.readStudentsFromStorage();
      let changed = false;

      for (const seed of DEFAULT_SEEDED_STUDENTS) {
        const studentId = this.normalizeStudentId(seed.studentId);
        const gmail = seed.gmail.trim().toLowerCase();
        const exists = list.some((s) => s.studentId === studentId);
        if (!exists) {
          list.push({
            studentId,
            fullName: seed.fullName,
            phone: seed.phone,
            gmail,
            password: seed.password,
            verified: true,
            profileCompleted: true,
            createdAt: new Date().toISOString(),
          });
          changed = true;
        }
      }

      if (changed) {
        localStorage.setItem(STORAGE_KEY_STUDENTS, JSON.stringify(list));
        this.accountsChangedSubject.next();
      }
    } catch {
      // ignore
    }
  }

  private writeStudents(list: StudentAccount[]): void {
    localStorage.setItem(STORAGE_KEY_STUDENTS, JSON.stringify(list));
    this.accountsChangedSubject.next();
  }

  getRegisteredStudentIds(): string[] {
    return this.readStudents()
      .map((s) => s.studentId)
      .filter(Boolean);
  }

  getStudentById(studentId: string): StudentAccount | null {
    const id = this.normalizeStudentId(studentId);
    if (!id) return null;
    const list = this.readStudents();
    return list.find((s) => s.studentId === id) ?? null;
  }

  hasRegisteredAccount(studentId: string): boolean {
    const id = this.normalizeStudentId(studentId);
    if (!id) return false;
    return this.readStudents().some((s) => s.studentId === id);
  }

  findRegisteredStudentByGmail(gmail: string): StudentAccount | null {
    const normalized = String(gmail ?? '').trim().toLowerCase();
    if (!normalized) return null;
    return (
      this.readStudents().find((s) => s.gmail?.trim().toLowerCase() === normalized) ?? null
    );
  }

  hasRegisteredLogin(login: string): boolean {
    return this.hasRegisteredAccount(String(login ?? '').trim());
  }

  getAllAccounts(): Omit<StudentAccount, 'password'>[] {
    return this.readStudents().map(({ password: _password, ...account }) => account);
  }

  needsProfileCompletion(student: StudentAccount): boolean {
    const hasPhone = !!student.phone?.trim();
    const hasGmail = !!student.gmail?.trim() && student.gmail.trim().toLowerCase().endsWith('@gmail.com');
    return !hasPhone || !hasGmail;
  }

  setPendingProfileCompletion(studentId: string): void {
    try {
      sessionStorage.setItem(STORAGE_KEY_PENDING_PROFILE, this.normalizeStudentId(studentId));
    } catch {
      // ignore
    }
  }

  clearPendingProfileCompletion(): void {
    try {
      sessionStorage.removeItem(STORAGE_KEY_PENDING_PROFILE);
    } catch {
      // ignore
    }
  }

  getPendingProfileStudent(): StudentAccount | null {
    try {
      const id = sessionStorage.getItem(STORAGE_KEY_PENDING_PROFILE);
      if (!id) return null;
      const student = this.getStudentById(id);
      if (!student || !this.needsProfileCompletion(student)) {
        this.clearPendingProfileCompletion();
        return null;
      }
      return student;
    } catch {
      return null;
    }
  }

  getCurrentStudentId(): string | null {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY_CURRENT_STUDENT);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { studentId?: string };
      const id = this.normalizeStudentId(parsed.studentId ?? '');
      return id || null;
    } catch {
      return null;
    }
  }

  getCurrentStudentAccount(): StudentAccount | null {
    const id = this.getCurrentStudentId();
    if (!id) return null;
    return this.getStudentById(id);
  }

  isCurrentStudentSessionComplete(): boolean {
    const student = this.getCurrentStudentAccount();
    if (!student) return false;
    return !this.needsProfileCompletion(student);
  }

  createStudentAccount(
    input: {
      studentId: string;
      fullName: string;
      phone?: string;
      gmail?: string;
      password: string;
    },
    options?: { allowEmptyContact?: boolean }
  ): { success: boolean; error?: string } {
    const studentId = this.normalizeStudentId(input.studentId);
    const fullName = input.fullName.trim();
    const phone = String(input.phone ?? '').trim();
    const gmail = String(input.gmail ?? '').trim().toLowerCase();
    const allowEmptyContact = options?.allowEmptyContact === true;

    if (!studentId) return { success: false, error: 'Student ID is required.' };
    if (!fullName) return { success: false, error: 'Full name is required.' };
    if (!input.password || input.password.length < 8) {
      return { success: false, error: 'Password must be at least 8 characters.' };
    }

    if (!allowEmptyContact) {
      if (!phone) return { success: false, error: 'Phone number is required.' };
      if (!gmail || !gmail.endsWith('@gmail.com')) {
        return { success: false, error: 'A valid Gmail address is required.' };
      }
    } else {
      if (gmail && !gmail.endsWith('@gmail.com')) {
        return { success: false, error: 'Gmail must end with @gmail.com.' };
      }
    }

    const list = this.readStudents();
    if (list.some((s) => s.studentId === studentId)) {
      return { success: false, error: 'This Student ID already has a TrackIT account.' };
    }
    if (gmail && list.some((s) => s.gmail.toLowerCase() === gmail)) {
      return { success: false, error: 'This Gmail is already used by another account.' };
    }

    const profileCompleted = !!phone && !!gmail;

    list.push({
      studentId,
      fullName,
      phone,
      gmail,
      password: input.password,
      verified: true,
      profileCompleted,
      createdAt: new Date().toISOString(),
    });
    this.writeStudents(list);
    return { success: true };
  }

  completeStudentProfile(
    studentId: string,
    input: { phone: string; gmail: string }
  ): { success: boolean; error?: string } {
    const id = this.normalizeStudentId(studentId);

    const list = this.readStudents();
    const idx = list.findIndex((s) => s.studentId === id);
    if (idx < 0) return { success: false, error: 'Student account not found.' };

    const current = list[idx];
    const phone = input.phone.trim() || current.phone?.trim() || '';
    const gmail = (input.gmail.trim() || current.gmail?.trim() || '').toLowerCase();

    if (!phone) return { success: false, error: 'Phone number is required.' };
    if (!gmail || !gmail.endsWith('@gmail.com')) {
      return { success: false, error: 'A valid Gmail address is required (@gmail.com).' };
    }

    if (list.some((s, i) => i !== idx && s.gmail.toLowerCase() === gmail)) {
      return { success: false, error: 'This Gmail is already used by another account.' };
    }

    list[idx] = {
      ...current,
      phone,
      gmail,
      profileCompleted: true,
    };
    this.writeStudents(list);
    return { success: true };
  }

  updateStudentAccount(
    studentId: string,
    updates: {
      fullName?: string;
      phone?: string;
      gmail?: string;
      password?: string;
      profilePictureUrl?: string;
    }
  ): { success: boolean; error?: string } {
    const id = this.normalizeStudentId(studentId);
    if (!id) return { success: false, error: 'Student ID is required.' };

    const list = this.readStudents();
    const idx = list.findIndex((s) => s.studentId === id);
    if (idx < 0) return { success: false, error: 'Student account not found.' };

    const current = { ...list[idx] };

    if (updates.fullName !== undefined) {
      const fullName = updates.fullName.trim();
      if (!fullName) return { success: false, error: 'Full name is required.' };
      current.fullName = fullName;
    }

    if (updates.phone !== undefined) {
      const phone = updates.phone.trim();
      if (!phone && current.phone) {
        return { success: false, error: 'Phone number is required.' };
      }
      current.phone = phone;
    }

    if (updates.gmail !== undefined) {
      const gmail = updates.gmail.trim().toLowerCase();
      if (!gmail) {
        if (current.gmail) {
          return { success: false, error: 'A valid Gmail address is required.' };
        }
        current.gmail = '';
      } else {
        if (!gmail.endsWith('@gmail.com')) {
          return { success: false, error: 'A valid Gmail address is required.' };
        }
        if (list.some((s, i) => i !== idx && s.gmail.toLowerCase() === gmail)) {
          return { success: false, error: 'This Gmail is already used by another account.' };
        }
        current.gmail = gmail;
      }
    }

    if (updates.password !== undefined && updates.password.trim() !== '') {
      if (updates.password.length < 8) {
        return { success: false, error: 'Password must be at least 8 characters.' };
      }
      current.password = updates.password;
    }

    if (updates.profilePictureUrl !== undefined) {
      const url = updates.profilePictureUrl.trim();
      if (
        url &&
        !url.startsWith('data:image/') &&
        !url.startsWith('assets/') &&
        !url.startsWith('http')
      ) {
        return { success: false, error: 'Invalid profile picture.' };
      }
      if (url) {
        current.profilePictureUrl = url;
      } else {
        delete current.profilePictureUrl;
      }
    }

    current.profileCompleted = !!current.phone?.trim() && !!current.gmail?.trim();

    list[idx] = current;
    this.writeStudents(list);
    return { success: true };
  }

  deleteStudentAccount(studentId: string): boolean {
    return this.deleteStudentAccounts([studentId]) > 0;
  }

  deleteStudentAccounts(studentIds: string[]): number {
    const ids = new Set(
      studentIds.map((id) => this.normalizeStudentId(id)).filter(Boolean)
    );
    if (ids.size === 0) return 0;

    const list = this.readStudents();
    const next = list.filter((s) => !ids.has(s.studentId));
    const removed = list.length - next.length;
    if (removed > 0) {
      this.writeStudents(next);
    }
    return removed;
  }

  verifyStudentLogin(login: string, password: string): StudentAccount | null {
    const id = this.normalizeStudentId(login);
    if (!id || !password) return null;
    const student = this.getStudentById(id);
    if (!student || !student.verified || student.password !== password) return null;
    return student;
  }

  verifyStudentPassword(studentId: string, password: string): boolean {
    const student = this.getStudentById(studentId);
    if (!student || !student.verified) return false;
    return student.password === password;
  }

  changeStudentPassword(
    studentId: string,
    currentPassword: string,
    newPassword: string,
    confirmPassword: string
  ): { success: boolean; error?: string } {
    const id = this.normalizeStudentId(studentId);
    if (!this.verifyStudentPassword(id, currentPassword)) {
      return { success: false, error: 'Current password is incorrect.' };
    }
    if (!newPassword || newPassword.length < 8) {
      return { success: false, error: 'Password must be at least 8 characters.' };
    }
    if (newPassword !== confirmPassword) {
      return { success: false, error: 'New password and confirmation do not match.' };
    }
    if (newPassword === currentPassword) {
      return { success: false, error: 'New password must be different from your current password.' };
    }
    return this.updateStudentAccount(id, { password: newPassword });
  }

  updateCurrentStudentProfile(updates: {
    fullName?: string;
    phone?: string;
    gmail?: string;
    profilePictureUrl?: string;
  }): { success: boolean; error?: string } {
    const id = this.getCurrentStudentId();
    if (!id) return { success: false, error: 'You are not signed in.' };
    const result = this.updateStudentAccount(id, updates);
    if (result.success) {
      const updated = this.getStudentById(id);
      if (updated) {
        this.syncCurrentStudentSession(updated);
      }
    }
    return result;
  }

  getCurrentStudentProfilePictureUrl(): string | null {
    const url = this.getCurrentStudentAccount()?.profilePictureUrl?.trim();
    return url || null;
  }

  setCurrentStudentProfilePicture(profilePictureUrl: string): { success: boolean; error?: string } {
    const url = String(profilePictureUrl ?? '').trim();
    if (!url.startsWith('data:image/')) {
      return { success: false, error: 'Choose a valid image file.' };
    }
    return this.updateCurrentStudentProfile({ profilePictureUrl: url });
  }

  clearCurrentStudentProfilePicture(): { success: boolean; error?: string } {
    const id = this.getCurrentStudentId();
    if (!id) return { success: false, error: 'You are not signed in.' };
    return this.updateStudentAccount(id, { profilePictureUrl: '' });
  }

  private syncCurrentStudentSession(student: StudentAccount): void {
    try {
      sessionStorage.setItem(
        STORAGE_KEY_CURRENT_STUDENT,
        JSON.stringify({
          studentId: this.normalizeStudentId(student.studentId),
          fullName: this.getFullName(student),
        })
      );
    } catch {
      // ignore
    }
  }

  setCurrentStudent(student: StudentAccount): void {
    if (this.needsProfileCompletion(student)) {
      this.setPendingProfileCompletion(student.studentId);
      return;
    }
    this.clearPendingProfileCompletion();
    try {
      sessionStorage.setItem(
        STORAGE_KEY_CURRENT_STUDENT,
        JSON.stringify({
          studentId: this.normalizeStudentId(student.studentId),
          fullName: this.getFullName(student),
        })
      );
    } catch {
      // ignore
    }
  }

  clearCurrentStudent(): void {
    try {
      sessionStorage.removeItem(STORAGE_KEY_CURRENT_STUDENT);
    } catch {
      // ignore
    }
  }

  getCurrentStudentDisplayName(): string {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY_CURRENT_STUDENT);
      if (!raw) return '';
      const parsed = JSON.parse(raw) as { fullName?: string; studentId?: string };
      if (parsed.fullName?.trim()) return parsed.fullName.trim();
      const account = this.getCurrentStudentAccount();
      if (account) return this.getFullName(account);
      return parsed.studentId?.trim() ?? '';
    } catch {
      return '';
    }
  }

  getFullName(student: StudentAccount): string {
    if (student.fullName?.trim()) {
      return student.fullName.trim();
    }
    return `${student.firstName ?? ''} ${student.middleName ?? ''} ${student.lastName ?? ''}`
      .replace(/\s+/g, ' ')
      .trim();
  }

  lookupStudentForPasswordReset(studentId: string): {
    success: boolean;
    hasRecoveryContact?: boolean;
    studentName?: string;
    maskedGmail?: string;
    maskedPhone?: string;
    error?: string;
  } {
    const id = this.normalizeStudentId(studentId);
    if (!id) {
      return { success: false, error: 'Enter your Student ID.' };
    }

    const student = this.getStudentById(id);
    if (!student) {
      return { success: false, error: 'No TrackIT account found for this Student ID.' };
    }

    const hasGmail = !!student.gmail?.trim();
    const hasPhone = !!student.phone?.trim();
    const studentName = this.getFullName(student);

    if (!hasGmail && !hasPhone) {
      return {
        success: true,
        hasRecoveryContact: false,
        studentName,
        error:
          'This account has no Gmail or phone on file. Please contact your administrator to reset your password.',
      };
    }

    return {
      success: true,
      hasRecoveryContact: true,
      studentName,
      maskedGmail: hasGmail ? this.maskEmail(student.gmail) : undefined,
      maskedPhone: hasPhone ? this.maskPhone(student.phone) : undefined,
    };
  }

  verifyRecoveryContact(studentId: string, contact: string): { valid: boolean; error?: string } {
    const student = this.getStudentById(this.normalizeStudentId(studentId));
    if (!student) {
      return { valid: false, error: 'Account not found.' };
    }

    const value = contact.trim();
    if (!value) {
      return { valid: false, error: 'Enter your registered Gmail or phone number.' };
    }

    const gmailMatch = student.gmail?.trim().toLowerCase() === value.toLowerCase();
    const phoneMatch = this.normalizePhone(student.phone) === this.normalizePhone(value);
    if (!gmailMatch && !phoneMatch) {
      return { valid: false, error: 'That Gmail or phone number does not match our records.' };
    }

    return { valid: true };
  }

  resetStudentPassword(
    studentId: string,
    contact: string,
    newPassword: string,
    confirmPassword: string
  ): { success: boolean; error?: string } {
    const verification = this.verifyRecoveryContact(studentId, contact);
    if (!verification.valid) {
      return { success: false, error: verification.error };
    }

    if (!newPassword || newPassword.length < 8) {
      return { success: false, error: 'Password must be at least 8 characters.' };
    }

    if (newPassword !== confirmPassword) {
      return { success: false, error: 'Passwords do not match.' };
    }

    return this.updateStudentAccount(studentId, { password: newPassword });
  }

  private maskEmail(email: string): string {
    const trimmed = email.trim();
    const at = trimmed.indexOf('@');
    if (at <= 0) return '***';
    const local = trimmed.slice(0, at);
    const domain = trimmed.slice(at + 1);
    const visible = local.slice(0, Math.min(2, local.length));
    return `${visible}***@${domain}`;
  }

  private maskPhone(phone: string): string {
    const digits = this.normalizePhone(phone);
    if (digits.length < 4) return '***';
    return `${digits.slice(0, 2)}${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-2)}`;
  }

  private normalizePhone(phone: string): string {
    return String(phone ?? '').replace(/\D/g, '');
  }
}
