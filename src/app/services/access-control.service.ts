import { Injectable } from '@angular/core';
import { AdminAuthService } from './admin-auth.service';
import { OfficersService } from './officers.service';
import { StudentAuthService } from './student-auth.service';
import {
  AccessModule,
  ROLE_DEFAULT_ROUTE,
  ROLE_LOGIN_ROUTE,
  ROLE_MODULE_ACCESS,
  TrackitRole,
  resolveAccessModule,
  roleCanAccessModule,
} from '../config/role-access.config';
import { isVotingModuleEnabled } from '../config/module-flags';

@Injectable({ providedIn: 'root' })
export class AccessControlService {
  constructor(
    private adminAuth: AdminAuthService,
    private officersService: OfficersService,
    private studentAuth: StudentAuthService
  ) {}

  /** Currently signed-in role, if any. Admin session takes precedence over officer. */
  getCurrentRole(): TrackitRole | null {
    if (this.adminAuth.getCurrentUser()) {
      return 'admin';
    }
    if (this.officersService.getCurrentOfficer()) {
      return 'officer';
    }
    if (this.studentAuth.getCurrentStudentAccount()) {
      return 'student';
    }
    return null;
  }

  isAdmin(): boolean {
    return this.getCurrentRole() === 'admin';
  }

  isOfficer(): boolean {
    return this.getCurrentRole() === 'officer';
  }

  isStudent(): boolean {
    return this.getCurrentRole() === 'student';
  }

  /** Create, edit, reschedule, cancel, delete events, and share event QR codes. */
  canManageEvents(): boolean {
    return this.isAdmin();
  }

  /** Time in and time out on published events (students and officers). */
  canRecordEventAttendance(): boolean {
    return this.isStudent() || this.isOfficer();
  }

  /** Event/daily/overall counts on the Outstanding Officers page. */
  canViewOutstandingOfficerStats(): boolean {
    return this.isAdmin() || this.isOfficer();
  }

  /** Admin and officer shells share the admin top navigation (filtered by role). */
  usesAdminNav(): boolean {
    const role = this.getCurrentRole();
    return role === 'admin' || role === 'officer';
  }

  canAccessModule(module: AccessModule): boolean {
    const role = this.getCurrentRole();
    if (!role) return false;
    if (module === 'voting' && !isVotingModuleEnabled()) {
      return false;
    }
    return roleCanAccessModule(role, module);
  }

  canAccessPath(path: string): boolean {
    const module = resolveAccessModule(path);
    if (!module) return true;
    return this.canAccessModule(module);
  }

  getDefaultRoute(role?: TrackitRole | null): string {
    const resolved = role ?? this.getCurrentRole();
    return resolved ? ROLE_DEFAULT_ROUTE[resolved] : '/admin-login';
  }

  getLoginRouteForModule(module: AccessModule): string {
    if (ROLE_MODULE_ACCESS.student.includes(module)) {
      return ROLE_LOGIN_ROUTE.student;
    }
    return ROLE_LOGIN_ROUTE.admin;
  }

  getLoginRouteForPath(path: string): string {
    const module = resolveAccessModule(path);
    if (!module) return ROLE_LOGIN_ROUTE.admin;
    return this.getLoginRouteForModule(module);
  }

  /** Clear every local session (logout all roles). */
  clearAllSessions(): void {
    this.adminAuth.clearCurrentUser();
    this.officersService.clearCurrentOfficer();
    this.studentAuth.clearCurrentStudent();
  }

  getRoleLabel(): string {
    const role = this.getCurrentRole();
    if (role === 'admin') {
      return this.adminAuth.getCurrentUserRoleLabel();
    }
    if (role === 'officer') {
      return 'Officer';
    }
    if (role === 'student') {
      return 'Student';
    }
    return 'Guest';
  }

  getDisplayName(): string {
    const role = this.getCurrentRole();
    if (role === 'admin') {
      return this.adminAuth.getCurrentDisplayName();
    }
    if (role === 'officer') {
      return this.officersService.getCurrentOfficer()?.name ?? 'Officer';
    }
    if (role === 'student') {
      return (
        this.studentAuth.getCurrentStudentDisplayName() ??
        this.studentAuth.getCurrentStudentAccount()?.fullName ??
        'Student'
      );
    }
    return 'Guest';
  }
}

export { ROLE_MODULE_ACCESS };
