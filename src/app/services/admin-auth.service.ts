import { Injectable } from '@angular/core';

const STORAGE_KEY_PASSWORD = 'trackit_admin_password';
const STORAGE_KEY_USERNAME = 'trackit_admin_username';
const STORAGE_KEY_PROFILE_PICTURE = 'trackit_admin_profile_picture';
const STORAGE_KEY_CONTACT = 'trackit_admin_contact';
const STORAGE_KEY_DISPLAY_NAME = 'trackit_admin_display_name';
const STORAGE_KEY_COADMINS = 'trackit_coadmins';
const STORAGE_KEY_CURRENT_USER = 'trackit_current_user';

/** Pre-seeded super admin accounts (merged into storage on first load). */
const DEFAULT_SEEDED_SUPER_ADMINS: ReadonlyArray<{
  email: string;
  password: string;
  displayName: string;
}> = [
  { email: 'gicellesantos01@gmail.com', password: 'Gicellesantos01', displayName: 'Gicelle' },
  { email: 'faithturtogo01@gmail.com', password: 'Faithturtogo01', displayName: 'Faith' },
  { email: 'aironprince01@gmail.com', password: 'Aironprince01', displayName: 'Airon' },
  { email: 'jhunepatrick01@gmail.com', password: 'Jhunepatrick01', displayName: 'Jhun' },
];

export type AdminRole = 'super' | 'admin';

export interface CoAdmin {
  email: string;
  password: string;
  displayName: string;
  role?: AdminRole;
  createdAt?: string;
}

export interface AdminContactInfo {
  email: string;
  phone: string;
  secondaryEmail?: string;
  secondaryPhone?: string;
}

export type CurrentUser = 'main' | { email: string; displayName: string };

/** Minimum length for passwords across admin, co-admin, and officer accounts. */
export const MIN_PASSWORD_LENGTH = 8;

/** Validates password strength: length, upper, lower, number, symbol. */
export function validateStrongPassword(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must include at least one uppercase letter.';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must include at least one lowercase letter.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must include at least one number.';
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return 'Password must include at least one symbol (e.g. ! @ # $).';
  }
  return null;
}

export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidPhoneFormat(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

/** Service for admin password verification, profile, contact, and co-admin accounts. */
@Injectable({ providedIn: 'root' })
export class AdminAuthService {
  readonly minPasswordLength = MIN_PASSWORD_LENGTH;
  private readonly defaultPassword = 'Lanceenri29';
  /** Admin login email (username). */
  readonly defaultEmail = 'renazmi29@gmail.com';
  /** Default system contact Gmail shown in account settings. */
  readonly defaultSystemContactEmail = 'trackit.edu@gmail.com';
  /** Default admin display name. */
  readonly adminName = 'Lance';

  /** Default recovery phone for the main admin account (used when none is saved yet). */
  readonly defaultRecoveryPhone = '09284736109';

  /** Temporarily block main admin username/password changes during tester builds. */
  readonly adminLoginChangeEnabled = false;

  constructor() {
    this.ensureSeededSuperAdmins();
    this.ensureDefaultContactInfo();
  }

  verifyAdminPassword(password: string): boolean {
    const stored = this.getStoredPassword();
    if (stored !== null) return password === stored;
    return password === this.defaultPassword;
  }

  getStoredPassword(): string | null {
    try {
      return localStorage.getItem(STORAGE_KEY_PASSWORD);
    } catch {
      return null;
    }
  }

  setStoredPassword(password: string): boolean {
    if (!this.adminLoginChangeEnabled) {
      return false;
    }
    localStorage.setItem(STORAGE_KEY_PASSWORD, password);
    return true;
  }

  /** Login username for the main administrator (defaults to defaultEmail). */
  getLoginUsername(): string {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_USERNAME);
      if (stored?.trim()) {
        const trimmed = stored.trim();
        if (trimmed.toLowerCase() === 'renazmi29') {
          return this.defaultEmail;
        }
        return trimmed;
      }
    } catch {}
    return this.defaultEmail;
  }

  /** Whether an email belongs to the main admin or a co-admin account. */
  isRegisteredAdminEmail(email: string): boolean {
    const normalized = email.trim().toLowerCase();
    if (!normalized) return false;
    if (this.getLoginUsername().toLowerCase() === normalized) return true;
    return this.getCoAdmins().some((c) => c.email.toLowerCase() === normalized);
  }

  /**
   * Simulates server-side email lookup before the password step.
   * Delay is 1–2 seconds so verification feels intentional.
   */
  verifyAdminEmailExists(email: string): Promise<{ exists: boolean; error?: string }> {
    const trimmed = email.trim();
    if (!trimmed) {
      return Promise.resolve({ exists: false, error: 'Email is required.' });
    }
    if (!isValidEmailFormat(trimmed)) {
      return Promise.resolve({ exists: false, error: 'Enter a valid email address.' });
    }

    const delayMs = 1000 + Math.floor(Math.random() * 1001);
    return new Promise((resolve) => {
      setTimeout(() => {
        if (this.isRegisteredAdminEmail(trimmed)) {
          resolve({ exists: true });
          return;
        }
        resolve({
          exists: false,
          error: 'No admin account found for this email. Contact your system administrator.',
        });
      }, delayMs);
    });
  }

  setLoginUsername(username: string): boolean {
    if (!this.adminLoginChangeEnabled) {
      return false;
    }
    localStorage.setItem(STORAGE_KEY_USERNAME, username.trim());
    return true;
  }

  /** True if username is already used by main admin or a co-admin account. */
  isUsernameTaken(username: string, excludeUsername?: string): boolean {
    const normalized = username.trim().toLowerCase();
    const exclude = excludeUsername?.trim().toLowerCase();
    if (!normalized) return true;
    if (exclude && normalized === exclude) return false;
    if (this.getLoginUsername().toLowerCase() === normalized) return true;
    return this.getCoAdmins().some((c) => c.email.toLowerCase() === normalized);
  }

  isContactEmailTaken(email: string, excludeEmail?: string): boolean {
    const normalized = email.trim().toLowerCase();
    const exclude = excludeEmail?.trim().toLowerCase();
    if (!normalized) return false;
    const contact = this.getContactInfo();
    const emails = [
      contact.email,
      contact.secondaryEmail,
      ...this.getCoAdmins().map((c) => c.email),
      this.getLoginUsername(),
    ]
      .filter(Boolean)
      .map((e) => e!.trim().toLowerCase());
    return emails.some((e) => e === normalized && e !== exclude);
  }

  isContactPhoneTaken(phone: string, excludePhone?: string): boolean {
    const normalized = phone.replace(/\s/g, '');
    const exclude = excludePhone?.replace(/\s/g, '');
    if (!normalized) return false;
    const contact = this.getContactInfo();
    const phones = [contact.phone, contact.secondaryPhone]
      .filter(Boolean)
      .map((p) => p!.replace(/\s/g, ''));
    return phones.some((p) => p === normalized && p !== exclude);
  }

  clearStoredPassword(): void {
    try {
      localStorage.removeItem(STORAGE_KEY_PASSWORD);
    } catch {}
  }

  /** Profile picture (data URL). */
  getProfilePictureUrl(): string | null {
    try {
      return localStorage.getItem(STORAGE_KEY_PROFILE_PICTURE);
    } catch {
      return null;
    }
  }

  setProfilePictureUrl(url: string): void {
    localStorage.setItem(STORAGE_KEY_PROFILE_PICTURE, url);
  }

  clearProfilePicture(): void {
    try {
      localStorage.removeItem(STORAGE_KEY_PROFILE_PICTURE);
    } catch {}
  }

  /** Contact info (primary + optional linked secondary Gmail / phone). */
  getContactInfo(): AdminContactInfo {
    const defaults = this.getDefaultContactInfo();
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CONTACT);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AdminContactInfo>;
        return {
          email: parsed.email?.trim() || defaults.email,
          phone: parsed.phone?.trim() || defaults.phone,
          secondaryEmail: parsed.secondaryEmail?.trim() || undefined,
          secondaryPhone: parsed.secondaryPhone?.trim() || undefined,
        };
      }
    } catch {}
    return { ...defaults };
  }

  setContactInfo(info: Partial<AdminContactInfo>): void {
    const current = this.getContactInfo();
    const next: AdminContactInfo = {
      email: info.email !== undefined ? info.email : current.email,
      phone: info.phone !== undefined ? info.phone : current.phone,
      secondaryEmail:
        info.secondaryEmail !== undefined
          ? info.secondaryEmail.trim() || undefined
          : current.secondaryEmail,
      secondaryPhone:
        info.secondaryPhone !== undefined
          ? info.secondaryPhone.trim() || undefined
          : current.secondaryPhone,
    };
    if (!next.secondaryEmail) delete next.secondaryEmail;
    if (!next.secondaryPhone) delete next.secondaryPhone;
    localStorage.setItem(STORAGE_KEY_CONTACT, JSON.stringify(next));
  }

  linkSecondaryEmail(email: string): boolean {
    const normalized = email.trim().toLowerCase();
    if (!this.isGmailAddress(normalized)) return false;
    const contact = this.getContactInfo();
    if (contact.email.trim().toLowerCase() === normalized) return false;
    this.setContactInfo({ secondaryEmail: normalized });
    return true;
  }

  unlinkSecondaryEmail(): void {
    this.setContactInfo({ secondaryEmail: '' });
  }

  linkSecondaryPhone(phone: string): boolean {
    const normalized = phone.trim();
    if (!normalized) return false;
    const contact = this.getContactInfo();
    if (contact.phone.trim() === normalized) return false;
    this.setContactInfo({ secondaryPhone: normalized });
    return true;
  }

  unlinkSecondaryPhone(): void {
    this.setContactInfo({ secondaryPhone: '' });
  }

  isGmailAddress(email: string): boolean {
    return /^[^\s@]+@gmail\.com$/i.test(email.trim());
  }

  /** Display name for main admin (stored). */
  getDisplayName(): string {
    try {
      const name = localStorage.getItem(STORAGE_KEY_DISPLAY_NAME);
      if (name) return name;
    } catch {}
    return this.adminName;
  }

  setDisplayName(name: string): void {
    localStorage.setItem(STORAGE_KEY_DISPLAY_NAME, name.trim());
  }

  /** Current logged-in user: 'main' or co-admin. Used for display name in app. */
  getCurrentUser(): CurrentUser | null {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY_CURRENT_USER);
      if (raw === 'main') return 'main';
      if (raw) {
        const parsed = JSON.parse(raw) as { email: string; displayName: string };
        return { email: parsed.email, displayName: parsed.displayName };
      }
    } catch {}
    return null;
  }

  setCurrentUser(user: CurrentUser): void {
    if (user === 'main') {
      sessionStorage.setItem(STORAGE_KEY_CURRENT_USER, 'main');
    } else {
      sessionStorage.setItem(STORAGE_KEY_CURRENT_USER, JSON.stringify(user));
    }
  }

  clearCurrentUser(): void {
    try {
      sessionStorage.removeItem(STORAGE_KEY_CURRENT_USER);
    } catch {}
  }

  /** Display name for the currently logged-in user. */
  getCurrentDisplayName(): string {
    const current = this.getCurrentUser();
    if (current === null) return this.adminName;
    if (current === 'main') return this.getDisplayName();
    return current.displayName;
  }

  /** Main administrator (super admin) — top of the admin hierarchy. */
  isSuperAdmin(): boolean {
    const user = this.getCurrentUser();
    if (user === 'main' || user === null) return true;
    const co = this.getCoAdmins().find((c) => c.email.toLowerCase() === user.email.toLowerCase());
    return co?.role === 'super';
  }

  /** Accepts the main admin password or any seeded super admin password. */
  verifySuperAdminPassword(password: string): boolean {
    if (this.verifyAdminPassword(password)) return true;
    return this.getCoAdmins().some((c) => c.role === 'super' && c.password === password);
  }

  /** Role label for the signed-in admin user. */
  getCurrentUserRoleLabel(): string {
    return this.isSuperAdmin() ? 'Super Admin' : 'Admin';
  }

  /** Co-admins / admin accounts (one level below super admin). */
  getCoAdmins(): CoAdmin[] {
    this.ensureSeededSuperAdmins();
    try {
      const raw = localStorage.getItem(STORAGE_KEY_COADMINS);
      if (raw) return JSON.parse(raw) as CoAdmin[];
    } catch {}
    return [];
  }

  private ensureSeededSuperAdmins(): void {
    try {
      const list = this.readCoAdminsFromStorage();
      let changed = false;

      for (const seed of DEFAULT_SEEDED_SUPER_ADMINS) {
        const email = seed.email.toLowerCase();
        const existing = list.find((c) => c.email.toLowerCase() === email);
        if (!existing) {
          list.push({
            email,
            password: seed.password,
            displayName: seed.displayName,
            role: 'super',
            createdAt: new Date().toISOString(),
          });
          changed = true;
        } else if (existing.role !== 'super') {
          existing.role = 'super';
          changed = true;
        } else if (existing.password === 'Lanceenri29' && existing.password !== seed.password) {
          existing.password = seed.password;
          changed = true;
        }
      }

      if (changed) {
        localStorage.setItem(STORAGE_KEY_COADMINS, JSON.stringify(list));
      }
    } catch {}
  }

  private readCoAdminsFromStorage(): CoAdmin[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_COADMINS);
      if (raw) return JSON.parse(raw) as CoAdmin[];
    } catch {}
    return [];
  }

  createAdminAccount(
    email: string,
    password: string,
    displayName: string
  ): { success: boolean; error?: string } {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      return { success: false, error: 'Email is required.' };
    }
    if (!isValidEmailFormat(trimmed)) {
      return { success: false, error: 'Enter a valid email address.' };
    }
    const strengthError = validateStrongPassword(password);
    if (strengthError) {
      return { success: false, error: strengthError };
    }
    if (this.isUsernameTaken(trimmed)) {
      return { success: false, error: 'An account with this email already exists.' };
    }

    const list = this.getCoAdmins();
    list.push({
      email: trimmed,
      password,
      displayName: displayName.trim() || trimmed,
      role: 'admin',
      createdAt: new Date().toISOString(),
    });
    localStorage.setItem(STORAGE_KEY_COADMINS, JSON.stringify(list));
    return { success: true };
  }

  addCoAdmin(email: string, password: string, displayName: string): boolean {
    return this.createAdminAccount(email, password, displayName).success;
  }

  removeCoAdmin(email: string): void {
    const list = this.getCoAdmins().filter((c) => c.email.toLowerCase() !== email.trim().toLowerCase());
    localStorage.setItem(STORAGE_KEY_COADMINS, JSON.stringify(list));
  }

  /** Update an existing admin account (super admin only). */
  updateAdminAccount(
    currentEmail: string,
    updates: { email?: string; password?: string; displayName?: string }
  ): { success: boolean; error?: string; updatedEmail?: string } {
    const list = this.getCoAdmins();
    const idx = list.findIndex((c) => c.email.toLowerCase() === currentEmail.trim().toLowerCase());
    if (idx === -1) {
      return { success: false, error: 'Admin account not found.' };
    }

    const current = list[idx];
    const nextDisplayName =
      updates.displayName !== undefined ? updates.displayName.trim() : current.displayName;
    if (updates.displayName !== undefined && !nextDisplayName) {
      return { success: false, error: 'Display name is required.' };
    }

    let newEmail = current.email;
    if (updates.email !== undefined) {
      const trimmed = updates.email.trim().toLowerCase();
      if (!trimmed) {
        return { success: false, error: 'Email is required.' };
      }
      if (!isValidEmailFormat(trimmed)) {
        return { success: false, error: 'Enter a valid email address.' };
      }
      if (trimmed !== current.email.toLowerCase() && this.isUsernameTaken(trimmed)) {
        return { success: false, error: 'An account with this email already exists.' };
      }
      newEmail = trimmed;
    }

    let newPassword = current.password;
    if (updates.password !== undefined && updates.password.length > 0) {
      const strengthError = validateStrongPassword(updates.password);
      if (strengthError) {
        return { success: false, error: strengthError };
      }
      newPassword = updates.password;
    }

    list[idx] = {
      ...current,
      email: newEmail,
      password: newPassword,
      displayName: nextDisplayName || newEmail,
    };
    localStorage.setItem(STORAGE_KEY_COADMINS, JSON.stringify(list));

    const sessionUser = this.getCurrentUser();
    if (
      sessionUser &&
      sessionUser !== 'main' &&
      sessionUser.email.toLowerCase() === current.email.toLowerCase()
    ) {
      this.setCurrentUser({ email: newEmail, displayName: nextDisplayName || newEmail });
    }

    return { success: true, updatedEmail: newEmail };
  }

  /** @deprecated Use updateAdminAccount for clearer errors. */
  updateCoAdmin(
    currentEmail: string,
    updates: { email?: string; password?: string; displayName?: string }
  ): boolean {
    return this.updateAdminAccount(currentEmail, updates).success;
  }

  verifyCoAdmin(email: string, password: string): CoAdmin | null {
    const trimmed = email.trim().toLowerCase();
    const co = this.getCoAdmins().find((c) => c.email.toLowerCase() === trimmed);
    if (co && co.password === password) return co;
    return null;
  }

  lookupAdminForPasswordReset(identifier: string): {
    success: boolean;
    accountEmail?: string;
    displayName?: string;
    accountType?: 'main' | 'co-admin';
    hasRecoveryContact?: boolean;
    maskedPhone?: string;
    maskedSecondaryPhone?: string;
    error?: string;
  } {
    const raw = identifier.trim();
    if (!raw) {
      return { success: false, error: 'Enter your admin email or registered phone number.' };
    }

    const contact = this.getContactInfo();
    const phones = [contact.phone, contact.secondaryPhone].filter(Boolean) as string[];
    const normalizedInputPhone = this.normalizePhone(raw);

    if (normalizedInputPhone.length >= 10) {
      const phoneMatch = phones.some((p) => this.normalizePhone(p) === normalizedInputPhone);
      if (phoneMatch) {
        const accountEmail = this.getLoginUsername();
        return this.buildRecoveryLookupResult(accountEmail, 'main', contact);
      }
      return { success: false, error: 'No admin account found for this phone number.' };
    }

    if (!isValidEmailFormat(raw)) {
      return { success: false, error: 'Enter a valid admin email or registered phone number.' };
    }

    const email = raw.toLowerCase();
    if (this.getLoginUsername().toLowerCase() === email) {
      return this.buildRecoveryLookupResult(email, 'main', contact);
    }

    const coAdmin = this.getCoAdmins().find((c) => c.email.toLowerCase() === email);
    if (coAdmin) {
      const hasRecoveryContact = phones.length > 0;
      if (!hasRecoveryContact) {
        return {
          success: true,
          accountEmail: coAdmin.email,
          displayName: coAdmin.displayName,
          accountType: 'co-admin',
          hasRecoveryContact: false,
          error: 'No recovery phone is on file. Contact your super administrator.',
        };
      }
      return {
        success: true,
        accountEmail: coAdmin.email,
        displayName: coAdmin.displayName,
        accountType: 'co-admin',
        hasRecoveryContact: true,
        maskedPhone: contact.phone ? this.maskPhone(contact.phone) : undefined,
        maskedSecondaryPhone: contact.secondaryPhone ? this.maskPhone(contact.secondaryPhone) : undefined,
      };
    }

    return { success: false, error: 'No admin account found for this email.' };
  }

  verifyAdminRecoveryContact(_accountEmail: string, contact: string): { valid: boolean; error?: string } {
    const value = contact.trim();
    if (!value) {
      return { valid: false, error: 'Enter the phone number registered with the school office.' };
    }

    const info = this.getContactInfo();
    const phones = [info.phone, info.secondaryPhone].filter(Boolean) as string[];
    if (!phones.length) {
      return { valid: false, error: 'No recovery phone is configured. Contact your super administrator.' };
    }

    const normalized = this.normalizePhone(value);
    const match = phones.some((p) => this.normalizePhone(p) === normalized);
    if (!match) {
      return { valid: false, error: 'That phone number does not match our records.' };
    }

    return { valid: true };
  }

  resetAdminPasswordAfterRecovery(
    accountEmail: string,
    contact: string,
    newPassword: string,
    confirmPassword: string
  ): { success: boolean; error?: string } {
    const email = accountEmail.trim().toLowerCase();
    const verification = this.verifyAdminRecoveryContact(email, contact);
    if (!verification.valid) {
      return { success: false, error: verification.error };
    }

    const strengthError = validateStrongPassword(newPassword);
    if (strengthError) {
      return { success: false, error: strengthError };
    }

    if (newPassword !== confirmPassword) {
      return { success: false, error: 'Passwords do not match.' };
    }

    if (this.getLoginUsername().toLowerCase() === email) {
      localStorage.setItem(STORAGE_KEY_PASSWORD, newPassword);
      return { success: true };
    }

    const result = this.updateAdminAccount(email, { password: newPassword });
    if (!result.success) {
      return { success: false, error: result.error ?? 'Could not reset password.' };
    }
    return { success: true };
  }

  private buildRecoveryLookupResult(
    accountEmail: string,
    accountType: 'main' | 'co-admin',
    contact: AdminContactInfo
  ) {
    const phones = [contact.phone, contact.secondaryPhone].filter(Boolean) as string[];
    const displayName =
      accountType === 'main'
        ? this.getDisplayName()
        : this.getCoAdmins().find((c) => c.email.toLowerCase() === accountEmail.toLowerCase())?.displayName;

    if (!phones.length) {
      return {
        success: true as const,
        accountEmail,
        displayName,
        accountType,
        hasRecoveryContact: false,
        error: 'No recovery phone is on file. Contact your super administrator.',
      };
    }

    return {
      success: true as const,
      accountEmail,
      displayName,
      accountType,
      hasRecoveryContact: true,
      maskedPhone: contact.phone ? this.maskPhone(contact.phone) : undefined,
      maskedSecondaryPhone: contact.secondaryPhone ? this.maskPhone(contact.secondaryPhone) : undefined,
    };
  }

  private ensureDefaultContactInfo(): void {
    const defaults = this.getDefaultContactInfo();
    const legacyDefaultPhones = ['09171234567', '09513165266'];
    const legacyDefaultEmails = [this.defaultEmail.toLowerCase(), ''];
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CONTACT);
      if (!raw) {
        localStorage.setItem(STORAGE_KEY_CONTACT, JSON.stringify(defaults));
        return;
      }
      const parsed = JSON.parse(raw) as Partial<AdminContactInfo>;
      const phone = String(parsed.phone ?? '').trim();
      const email = String(parsed.email ?? '').trim();
      const normalizedPhone = this.normalizePhone(phone);
      const shouldUseDefaultPhone =
        !phone ||
        legacyDefaultPhones.some((legacy) => normalizedPhone === this.normalizePhone(legacy));
      const shouldUseDefaultEmail =
        !email || legacyDefaultEmails.includes(email.toLowerCase());

      if (shouldUseDefaultEmail || shouldUseDefaultPhone) {
        const next: AdminContactInfo = {
          email: shouldUseDefaultEmail ? defaults.email : email,
          phone: shouldUseDefaultPhone ? defaults.phone : phone,
        };
        if (parsed.secondaryEmail?.trim()) {
          next.secondaryEmail = parsed.secondaryEmail.trim();
        }
        if (parsed.secondaryPhone?.trim()) {
          next.secondaryPhone = parsed.secondaryPhone.trim();
        }
        localStorage.setItem(STORAGE_KEY_CONTACT, JSON.stringify(next));
      }
    } catch {
      localStorage.setItem(STORAGE_KEY_CONTACT, JSON.stringify(defaults));
    }
  }

  private getDefaultContactInfo(): AdminContactInfo {
    return {
      email: this.defaultSystemContactEmail,
      phone: this.defaultRecoveryPhone,
    };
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
