import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { AdminAuthService } from './admin-auth.service';
import { OfficersService } from './officers.service';
import { StudentAuthService } from './student-auth.service';

export type TrackItTheme = 'light' | 'dark';

const STORAGE_PREFIX = 'trackit_theme_';
/** Theme while signed out (login / register screen). */
export const LOGIN_THEME_STORAGE_KEY = `${STORAGE_PREFIX}guest`;

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly themeSubject = new BehaviorSubject<TrackItTheme>('dark');
  readonly theme$ = this.themeSubject.asObservable();

  constructor(
    private adminAuth: AdminAuthService,
    private officersService: OfficersService,
    private studentAuth: StudentAuthService
  ) {
    this.applyForCurrentUser();
  }

  get isDarkMode(): boolean {
    return this.themeSubject.value === 'dark';
  }

  get logoPath(): string {
    return this.isDarkMode
      ? 'assets/images/forblacktheme.png'
      : 'assets/images/TrackITlogoblackversion.png';
  }

  /** Apply saved theme for the signed-in user, or guest/login default. */
  applyForCurrentUser(): void {
    const key = this.getActiveThemeStorageKey();
    const theme =
      key === LOGIN_THEME_STORAGE_KEY ? this.loadGuestLoginTheme() : this.loadThemeByKey(key);
    this.applyTheme(theme);
  }

  /** Login / register screen — guest preference, default dark. */
  applyLoginTheme(): void {
    this.applyTheme(this.loadGuestLoginTheme());
  }

  /** @deprecated Use applyLoginTheme(). Kept for existing call sites. */
  applyAdminLoginTheme(): void {
    this.applyLoginTheme();
  }

  /** @deprecated Use applyForCurrentUser(). Kept for existing call sites. */
  applyStudentLoginTheme(): void {
    this.applyForCurrentUser();
  }

  setLoginDarkMode(enabled: boolean): void {
    this.persistTheme(enabled ? 'dark' : 'light', LOGIN_THEME_STORAGE_KEY);
  }

  setDarkMode(enabled: boolean): void {
    this.persistTheme(enabled ? 'dark' : 'light', this.getActiveThemeStorageKey());
  }

  private persistTheme(theme: TrackItTheme, key: string): void {
    this.applyTheme(theme);
    this.saveThemeByKey(key, theme);
  }

  /** Storage key for whoever is signed in, or guest when signed out. */
  private getActiveThemeStorageKey(): string {
    return this.getUserThemeKey() ?? LOGIN_THEME_STORAGE_KEY;
  }

  private getUserThemeKey(): string | null {
    const admin = this.adminAuth.getCurrentUser();
    if (admin === 'main') {
      return `${STORAGE_PREFIX}admin_main`;
    }
    if (admin && typeof admin === 'object' && admin.email) {
      return `${STORAGE_PREFIX}admin_${admin.email.trim().toLowerCase()}`;
    }

    const officer = this.officersService.getCurrentOfficer();
    if (officer) {
      return `${STORAGE_PREFIX}officer_${officer.id}`;
    }

    const student = this.studentAuth.getCurrentStudentAccount();
    if (student?.studentId) {
      return `${STORAGE_PREFIX}student_${this.studentAuth.normalizeStudentId(student.studentId).toLowerCase()}`;
    }

    return null;
  }

  private loadGuestLoginTheme(): TrackItTheme {
    return this.loadThemeByKey(LOGIN_THEME_STORAGE_KEY, 'dark');
  }

  private loadThemeByKey(key: string, fallback: TrackItTheme = 'light'): TrackItTheme {
    try {
      const stored = localStorage.getItem(key);
      if (stored === 'dark' || stored === 'light') {
        return stored;
      }
    } catch {
      // ignore storage errors
    }
    return fallback;
  }

  private saveThemeByKey(key: string, theme: TrackItTheme): void {
    try {
      localStorage.setItem(key, theme);
    } catch {
      // ignore storage errors
    }
  }

  private applyTheme(theme: TrackItTheme): void {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      root.classList.add('ion-palette-dark');
    } else {
      root.classList.remove('ion-palette-dark');
    }
    this.themeSubject.next(theme);
  }
}
