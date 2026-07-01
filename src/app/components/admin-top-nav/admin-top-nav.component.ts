import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router } from '@angular/router';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  gridOutline,
  peopleOutline,
  calendarOutline,
  checkmarkCircleOutline,
  trophyOutline,
  chatbubbleOutline,
  documentTextOutline,
  settingsOutline,
  notificationsOutline,
  chevronDownOutline,
  chevronUpOutline,
  logOutOutline,
  listOutline,
  addOutline,
  createOutline,
  eyeOutline,
  schoolOutline,
  keyOutline,
  checkboxOutline,
  moonOutline,
  sunnyOutline,
  informationCircleOutline,
  ellipsisHorizontalOutline,
  closeOutline,
  businessOutline,
  menuOutline,
} from 'ionicons/icons';
import { AdminAuthService } from '../../services/admin-auth.service';
import { OfficersService } from '../../services/officers.service';
import { StudentAuthService } from '../../services/student-auth.service';
import { AccessControlService } from '../../services/access-control.service';
import { ThemeService } from '../../services/theme.service';
import { AccessModule } from '../../config/role-access.config';
import {
  isVotingModuleEnabled,
  VOTING_MODULE_DISABLED_MESSAGE,
} from '../../config/module-flags';
import { filter, Subscription } from 'rxjs';

export type AdminNavPage =
  | 'dashboard'
  | 'officers'
  | 'organizations'
  | 'events'
  | 'events-list'
  | 'events-publish'
  | 'attendance'
  | 'attendance-records'
  | 'students'
  | 'accounts'
  | 'outstanding'
  | 'message'
  | 'reports'
  | 'activity-log'
  | 'voting'
  | 'settings';

interface NavLink {
  id: AdminNavPage;
  label: string;
  icon: string;
  route: string;
}

interface NavGroupChild {
  id: AdminNavPage;
  label: string;
  description: string;
  icon: string;
  route: string;
}

interface NavGroup {
  id: 'events' | 'more';
  label: string;
  icon: string;
  children: NavGroupChild[];
}

interface DevelopmentTeamMember {
  role: string;
  name: string;
}

interface AboutSystemFeature {
  icon: string;
  title: string;
  description: string;
}

interface AboutSystemAudience {
  label: string;
  description: string;
}

interface AboutTechStackGroup {
  title: string;
  items: readonly AboutTechStackItem[];
}

interface AboutTechStackItem {
  name: string;
  /** Simple Icons slug — https://simpleicons.org */
  icon?: string;
}

@Component({
  selector: 'app-admin-top-nav',
  standalone: true,
  imports: [CommonModule, IonIcon],
  templateUrl: './admin-top-nav.component.html',
  styleUrls: ['./admin-top-nav.component.scss'],
})
export class AdminTopNavComponent implements OnInit, OnDestroy {
  @ViewChild('eventsTrigger') eventsTrigger?: ElementRef<HTMLButtonElement>;
  @ViewChild('moreTrigger') moreTrigger?: ElementRef<HTMLButtonElement>;
  @ViewChild('userMenuTrigger') userMenuTrigger?: ElementRef<HTMLButtonElement>;

  @Input({ required: true }) activePage!: AdminNavPage;
  /** @deprecated Handled internally; kept for backward compatibility. */
  @Output() logoutRequest = new EventEmitter<void>();

  showUserMenu = false;
  showLogoutConfirm = false;
  showModuleDisabledNotice = false;
  moduleDisabledMessage = VOTING_MODULE_DISABLED_MESSAGE;
  showAboutTrackIt = false;
  showEventsMenu = false;
  showMoreMenu = false;
  showNotificationsMenu = false;
  showMobileNav = false;
  mobileEventsExpanded = false;
  mobileMoreExpanded = false;
  notificationCount = 3;
  readonly mobileNavBreakpoint = 768;
  eventsMenuTop = 0;
  eventsMenuLeft = 0;
  moreMenuTop = 0;
  moreMenuLeft = 0;
  userMenuTop = 0;
  userMenuRight = 0;
  private routerSub?: Subscription;

  readonly navLinksStart: NavLink[] = [
    { id: 'dashboard', label: 'Dashboard', icon: 'grid-outline', route: '/dashboard' },
    { id: 'officers', label: 'Officers', icon: 'people-outline', route: '/officers' },
  ];

  readonly eventsNavGroup: NavGroup = {
    id: 'events',
    label: 'Events',
    icon: 'calendar-outline',
    children: [
      {
        id: 'events-list',
        label: 'View events',
        description: 'Browse, filter, and manage all events',
        icon: 'eye-outline',
        route: '/events/list',
      },
      {
        id: 'events-publish',
        label: 'Publish event',
        description: 'Create a new event and generate QR code',
        icon: 'add-outline',
        route: '/events/publish',
      },
    ],
  };

  readonly navLinksPrimary: NavLink[] = [
    {
      id: 'attendance-records',
      label: 'Attendance',
      icon: 'checkmark-circle-outline',
      route: '/attendance/records',
    },
    {
      id: 'students',
      label: 'Students',
      icon: 'school-outline',
      route: '/students',
    },
  ];

  readonly moreNavGroup: NavGroup = {
    id: 'more',
    label: 'More',
    icon: 'ellipsis-horizontal-outline',
    children: [
      {
        id: 'accounts',
        label: 'Accounts',
        description: 'Manage admin and student credentials',
        icon: 'key-outline',
        route: '/accounts',
      },
      {
        id: 'outstanding',
        label: 'Outstanding',
        description: 'Officer rankings and recognition',
        icon: 'trophy-outline',
        route: '/ranking',
      },
      {
        id: 'message',
        label: 'Message',
        description: 'Campus announcements and chat',
        icon: 'chatbubble-outline',
        route: '/message',
      },
      {
        id: 'voting',
        label: 'Voting',
        description: 'Elections and ballot management',
        icon: 'checkbox-outline',
        route: '/voting',
      },
      {
        id: 'reports',
        label: 'Reports',
        description: 'Officer reports and submissions',
        icon: 'document-text-outline',
        route: '/reports',
      },
      {
        id: 'activity-log',
        label: 'Activity Log',
        description: 'System audit trail',
        icon: 'list-outline',
        route: '/activity-log',
      },
    ],
  };

  readonly developmentTeam: DevelopmentTeamMember[] = [
    {
      role: 'Programmer',
      name: 'Lance Enri B Diamzon',
    },
    {
      role: 'Project Manager',
      name: 'Faith B Turtogo',
    },
    {
      role: 'QA Tester',
      name: 'Jhun Patrick P Ramos',
    },
    {
      role: 'Designer',
      name: 'Gicelle S Santos',
    },
  ];

  readonly projectAdviser: DevelopmentTeamMember = {
    role: 'Project Adviser',
    name: 'Airon Prince C Beltran',
  };

  readonly aboutSystemVersion = '1.0.0';
  readonly aboutSystemUpdated = 'June 2026';

  readonly aboutSystemOverview =
    'TrackIT is a web-based student organization management system built for campus operations. It centralizes officer records, event planning, attendance tracking, student accounts, voting, reports, and administrative oversight in one secure workspace.';

  readonly aboutSystemPurpose =
    'The system helps organizations run day-to-day operations with accountability—admins can publish events, monitor attendance by section, manage credentials, review officer performance, and keep a full audit trail of important actions.';

  readonly aboutSystemFeatures: AboutSystemFeature[] = [
    {
      icon: 'grid-outline',
      title: 'Dashboard',
      description: 'Summary view of officers, events, attendance, reports, and recent activity.',
    },
    {
      icon: 'people-outline',
      title: 'Officers & Organizations',
      description: 'Manage officer profiles, positions, organizations, rankings, and term history.',
    },
    {
      icon: 'calendar-outline',
      title: 'Events',
      description: 'Publish events, assign officers, set venues, and generate QR codes for check-ins.',
    },
    {
      icon: 'checkmark-circle-outline',
      title: 'Attendance',
      description: 'Track officer and student attendance by event, section, and time-in/time-out records.',
    },
    {
      icon: 'school-outline',
      title: 'Students & Sections',
      description: 'Maintain section rosters, import student lists, and link students to their accounts.',
    },
    {
      icon: 'key-outline',
      title: 'Accounts',
      description: 'Register and manage admin, officer, and student login credentials in one place.',
    },
    {
      icon: 'checkbox-outline',
      title: 'Voting',
      description: 'Create elections, manage ballots, and record student organization voting activity.',
    },
    {
      icon: 'document-text-outline',
      title: 'Reports',
      description: 'Collect and review officer submissions such as minutes and accomplishment reports.',
    },
    {
      icon: 'list-outline',
      title: 'Activity Log',
      description: 'Review a chronological audit trail of administrative changes across the system.',
    },
    {
      icon: 'chatbubble-outline',
      title: 'Messaging',
      description: 'Send announcements and communicate with officers through the built-in message module.',
    },
  ];

  readonly aboutSystemAudience: AboutSystemAudience[] = [
    {
      label: 'Administrators',
      description: 'Super admins and admins who configure the system, manage accounts, and oversee operations.',
    },
    {
      label: 'Officers',
      description: 'Organization officers who participate in events, submit reports, and use assigned modules.',
    },
    {
      label: 'Students',
      description: 'Registered students who sign in for attendance, voting, and other organization activities.',
    },
  ];

  readonly aboutSystemTechStack: AboutTechStackGroup[] = [
    {
      title: 'Frontend',
      items: [
        { name: 'Angular 20', icon: 'angular' },
        { name: 'TypeScript', icon: 'typescript' },
        { name: 'Ionic 8', icon: 'ionic' },
        { name: 'Capacitor 8', icon: 'capacitor' },
        { name: 'RxJS', icon: 'reactivex' },
        { name: 'SCSS & design tokens', icon: 'sass' },
        { name: 'Ionicons', icon: 'ionic' },
      ],
    },
    {
      title: 'Backend & Cloud',
      items: [
        { name: 'Node.js', icon: 'nodedotjs' },
        { name: 'Express.js (API layer)', icon: 'express' },
        { name: 'Firebase', icon: 'firebase' },
        { name: 'Firebase Authentication', icon: 'firebase' },
        { name: 'Cloud Firestore', icon: 'firebase' },
        { name: 'Firebase Storage', icon: 'firebase' },
        { name: 'Firebase Cloud Functions', icon: 'firebase' },
      ],
    },
    {
      title: 'Notifications',
      items: [
        { name: 'Firebase Cloud Messaging (FCM)', icon: 'firebase' },
        { name: 'Gmail', icon: 'gmail' },
        { name: 'Twilio', icon: 'twilio' },
      ],
    },
    {
      title: 'Maps & Location',
      items: [
        { name: 'Leaflet', icon: 'leaflet' },
        { name: 'OpenStreetMap tiles', icon: 'openstreetmap' },
        { name: 'Nominatim geocoding', icon: 'openstreetmap' },
        { name: 'Browser Geolocation API', icon: 'googlechrome' },
      ],
    },
    {
      title: 'Data & Files',
      items: [
        { name: 'SheetJS (xlsx)', icon: 'microsoftexcel' },
        { name: 'docx', icon: 'microsoftword' },
      ],
    },
    {
      title: 'Tools & Testing',
      items: [
        { name: 'Angular CLI', icon: 'angular' },
        { name: 'ESLint', icon: 'eslint' },
        { name: 'Karma & Jasmine', icon: 'jasmine' },
        { name: 'Git', icon: 'git' },
      ],
    },
  ];

  constructor(
    private router: Router,
    private adminAuth: AdminAuthService,
    private officersService: OfficersService,
    private studentAuth: StudentAuthService,
    public access: AccessControlService,
    public themeService: ThemeService
  ) {
    addIcons({
      gridOutline,
      peopleOutline,
      businessOutline,
      calendarOutline,
      checkmarkCircleOutline,
      trophyOutline,
      chatbubbleOutline,
      documentTextOutline,
      settingsOutline,
      notificationsOutline,
      chevronDownOutline,
      chevronUpOutline,
      logOutOutline,
      listOutline,
      addOutline,
      createOutline,
      eyeOutline,
      schoolOutline,
      keyOutline,
      checkboxOutline,
      moonOutline,
      sunnyOutline,
      informationCircleOutline,
      ellipsisHorizontalOutline,
      closeOutline,
      menuOutline,
    });
  }

  ngOnInit(): void {
    this.syncMenusWithRoute();
    this.routerSub = this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => this.syncMenusWithRoute());
  }

  ngOnDestroy(): void {
    this.routerSub?.unsubscribe();
    this.setMobileNavBodyScroll(false);
  }

  get isDarkMode(): boolean {
    return this.themeService.isDarkMode;
  }

  get logoPath(): string {
    return this.themeService.logoPath;
  }

  onDarkModeToggle(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.themeService.setDarkMode(input.checked);
  }

  private syncMenusWithRoute(): void {
    this.showEventsMenu = false;
    this.showMoreMenu = false;
    this.showUserMenu = false;
    this.showNotificationsMenu = false;
    this.resetMobileDrawerSections();
    this.closeMobileNav();
  }

  get isMobileNavViewport(): boolean {
    return typeof window !== 'undefined' && window.innerWidth <= this.mobileNavBreakpoint;
  }

  toggleMobileNav(): void {
    if (this.showMobileNav) {
      this.closeMobileNav();
      return;
    }
    this.closeEventsMenu();
    this.closeMoreMenu();
    this.closeUserMenu();
    this.closeNotificationsMenu();
    this.resetMobileDrawerSections();
    this.showMobileNav = true;
    this.setMobileNavBodyScroll(true);
  }

  closeMobileNav(): void {
    if (!this.showMobileNav) return;
    this.showMobileNav = false;
    this.resetMobileDrawerSections();
    this.setMobileNavBodyScroll(false);
  }

  private resetMobileDrawerSections(): void {
    this.mobileEventsExpanded = false;
    this.mobileMoreExpanded = false;
  }

  toggleMobileEventsSection(): void {
    this.mobileEventsExpanded = !this.mobileEventsExpanded;
  }

  toggleMobileMoreSection(): void {
    this.mobileMoreExpanded = !this.mobileMoreExpanded;
  }

  onMobileNavChildClick(route: string, event: MouseEvent): void {
    event.stopPropagation();
    this.navigate(route);
  }

  private setMobileNavBodyScroll(locked: boolean): void {
    if (typeof document === 'undefined') return;
    document.body.style.overflow = locked ? 'hidden' : '';
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.showMobileNav) {
      this.closeMobileNav();
    }
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    if (this.isMobileNavViewport) {
      this.closeEventsMenu();
      this.closeMoreMenu();
    } else {
      this.closeMobileNav();
    }
    if (this.showEventsMenu) {
      this.updateEventsMenuPosition();
    }
    if (this.showMoreMenu) {
      this.updateMoreMenuPosition();
    }
    if (this.showUserMenu) {
      this.updateUserMenuPosition();
    }
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    if (this.showEventsMenu) {
      this.updateEventsMenuPosition();
    }
    if (this.showMoreMenu) {
      this.updateMoreMenuPosition();
    }
    if (this.showUserMenu) {
      this.updateUserMenuPosition();
    }
  }

  get displayName(): string {
    return this.access.getDisplayName();
  }

  get roleLabel(): string {
    return this.access.getRoleLabel();
  }

  get navigationSubtitle(): string {
    return `${this.roleLabel} navigation`;
  }

  get canOpenSettings(): boolean {
    return this.access.canAccessModule('settings');
  }

  /** Notification bell — admin / super admin only. */
  get showNotifications(): boolean {
    return this.access.isAdmin();
  }

  /** Student and officer shells use the profile menu instead of notifications. */
  get usesMemberAccountMenu(): boolean {
    return !this.showNotifications;
  }

  get visibleNavLinksStart(): NavLink[] {
    const dashboardRoute = this.access.isStudent() ? '/home' : '/dashboard';
    const links: NavLink[] = [
      { id: 'dashboard', label: 'Dashboard', icon: 'grid-outline', route: dashboardRoute },
    ];
    if (this.access.canAccessModule('officers')) {
      links.push({ id: 'officers', label: 'Officers', icon: 'people-outline', route: '/officers' });
    }
    return links;
  }

  private buildOrganizationNavLink(): NavLink | null {
    if (!this.access.canAccessModule('organizations')) {
      return null;
    }
    const orgLabel =
      this.access.isStudent() || this.access.isOfficer()
        ? 'Organization officers'
        : 'Organizations';
    return {
      id: 'organizations',
      label: orgLabel,
      icon: 'people-outline',
      route: '/organizations',
    };
  }

  get visibleNavLinksPrimary(): NavLink[] {
    return this.navLinksPrimary.filter((link) => this.canShowNav(link.id));
  }

  get visibleEventsChildren(): NavGroupChild[] {
    return this.eventsNavGroup.children.filter((child) => this.canShowNav(child.id));
  }

  get visibleMoreChildren(): NavGroupChild[] {
    return this.moreNavGroup.children
      .filter((child) => this.canShowNav(child.id))
      .map((child) => {
        if (child.id === 'voting' && this.access.isStudent()) {
          return { ...child, route: '/vote' };
        }
        return child;
      });
  }

  get showEventsNavGroup(): boolean {
    return this.useGroupedNav && this.visibleEventsChildren.length > 0;
  }

  get showMoreNavGroup(): boolean {
    return this.useGroupedNav && this.visibleMoreChildren.length > 0;
  }

  /** Admin keeps Events/More dropdowns; students and officers get flat top-level links. */
  get useGroupedNav(): boolean {
    return this.access.isAdmin();
  }

  get visibleFlatNavLinks(): NavLink[] {
    if (this.useGroupedNav) {
      return [];
    }

    const links: NavLink[] = [];
    const orgLink = this.buildOrganizationNavLink();
    const insertOrgAfterOutstanding = !!orgLink && (this.access.isStudent() || this.access.isOfficer());

    for (const child of this.visibleEventsChildren) {
      links.push({
        id: child.id,
        label: child.id === 'events-list' ? 'Events' : child.label,
        icon: child.icon,
        route: child.route,
      });
    }

    for (const child of this.visibleMoreChildren) {
      links.push({
        id: child.id,
        label: child.label,
        icon: child.icon,
        route: child.route,
      });
      if (insertOrgAfterOutstanding && child.id === 'outstanding') {
        links.push(orgLink);
      }
    }

    if (insertOrgAfterOutstanding && !links.some((link) => link.id === 'organizations')) {
      links.push(orgLink);
    }

    return links;
  }

  isFlatLinkActive(link: NavLink): boolean {
    if (this.activePage === link.id) {
      return true;
    }
    if (link.id === 'events-list' && (this.activePage === 'events' || this.activePage === 'events-list')) {
      return true;
    }
    if (link.id === 'organizations' && this.activePage === 'organizations') {
      return true;
    }
    return false;
  }

  private canShowNav(id: AdminNavPage): boolean {
    const map: Partial<Record<AdminNavPage, AccessModule>> = {
      dashboard: 'dashboard',
      officers: 'officers',
      organizations: 'organizations',
      'events-list': 'events',
      'events-publish': 'events-publish',
      'attendance-records': 'attendance',
      attendance: 'attendance',
      students: 'students',
      accounts: 'accounts',
      outstanding: 'outstanding',
      message: 'messages',
      voting: 'voting',
      reports: 'reports',
      'activity-log': 'activity-log',
    };
    const module = map[id];
    return module ? this.access.canAccessModule(module) : true;
  }

  get profilePictureUrl(): string | null {
    if (this.access.isStudent()) {
      return this.studentAuth.getCurrentStudentProfilePictureUrl();
    }
    if (this.access.isOfficer()) {
      const officer = this.officersService.getCurrentOfficer();
      return officer ? this.officersService.getProfilePictureUrl(officer) : null;
    }
    return this.adminAuth.getProfilePictureUrl();
  }

  get isEventsGroupActive(): boolean {
    return this.activePage === 'events-list' || this.activePage === 'events-publish' || this.activePage === 'events';
  }

  get isMoreGroupActive(): boolean {
    return this.moreNavGroup.children.some((child) => this.activePage === child.id);
  }

  isNavChildActive(childId: AdminNavPage): boolean {
    return this.activePage === childId;
  }

  isEventsChildActive(childId: AdminNavPage): boolean {
    return this.isNavChildActive(childId);
  }

  isMoreChildActive(childId: AdminNavPage): boolean {
    return this.isNavChildActive(childId);
  }

  isPrimaryLinkActive(link: NavLink): boolean {
    return (
      this.activePage === link.id ||
      (link.id === 'attendance-records' && this.activePage === 'attendance')
    );
  }

  navigate(route: string): void {
    this.closeAllMenus();
    let targetRoute = route;
    if (this.access.isStudent() && route.split('?')[0] === '/voting') {
      targetRoute = '/vote';
    }
    const path = targetRoute.split('?')[0];
    if (!isVotingModuleEnabled() && (path === '/voting' || path === '/vote')) {
      this.showModuleDisabledNotice = true;
      return;
    }
    const current = this.router.url.split('?')[0];
    if (current !== path) {
      this.router.navigateByUrl(targetRoute);
    }
  }

  closeModuleDisabledNotice(): void {
    this.showModuleDisabledNotice = false;
  }

  toggleEventsMenu(): void {
    if (this.isMobileNavViewport) {
      this.closeEventsMenu();
      return;
    }
    this.closeUserMenu();
    this.closeNotificationsMenu();
    this.closeMoreMenu();
    this.showEventsMenu = !this.showEventsMenu;
    if (this.showEventsMenu) {
      this.updateEventsMenuPosition();
    }
  }

  toggleMoreMenu(): void {
    if (this.isMobileNavViewport) {
      this.closeMoreMenu();
      return;
    }
    this.closeUserMenu();
    this.closeNotificationsMenu();
    this.closeEventsMenu();
    this.showMoreMenu = !this.showMoreMenu;
    if (this.showMoreMenu) {
      this.updateMoreMenuPosition();
    }
  }

  private updateEventsMenuPosition(): void {
    requestAnimationFrame(() => {
      const btn = this.eventsTrigger?.nativeElement;
      if (!btn) return;

      const rect = btn.getBoundingClientRect();
      const submenuWidth = 248;
      const margin = 12;
      const maxLeft = Math.max(margin, window.innerWidth - submenuWidth - margin);
      const left = Math.min(Math.max(rect.left, margin), maxLeft);

      this.eventsMenuTop = rect.bottom + 8;
      this.eventsMenuLeft = left;
    });
  }

  onEventsMenuChildClick(route: string, event: MouseEvent): void {
    event.stopPropagation();
    this.navigate(route);
  }

  onMoreMenuChildClick(route: string, event: MouseEvent): void {
    event.stopPropagation();
    this.navigate(route);
  }

  closeEventsMenu(): void {
    this.showEventsMenu = false;
  }

  closeMoreMenu(): void {
    this.showMoreMenu = false;
  }

  closeAllMenus(): void {
    this.closeEventsMenu();
    this.closeMoreMenu();
    this.closeUserMenu();
    this.closeNotificationsMenu();
    this.closeMobileNav();
  }

  private updateMoreMenuPosition(): void {
    requestAnimationFrame(() => {
      const btn = this.moreTrigger?.nativeElement;
      if (!btn) return;

      const rect = btn.getBoundingClientRect();
      const submenuWidth = 248;
      const margin = 12;
      const maxLeft = Math.max(margin, window.innerWidth - submenuWidth - margin);
      const left = Math.min(Math.max(rect.left, margin), maxLeft);

      this.moreMenuTop = rect.bottom + 8;
      this.moreMenuLeft = left;
    });
  }

  toggleNotificationsMenu(): void {
    this.showNotificationsMenu = !this.showNotificationsMenu;
    if (this.showNotificationsMenu) {
      this.closeEventsMenu();
      this.closeMoreMenu();
      this.closeUserMenu();
    }
  }

  closeNotificationsMenu(): void {
    this.showNotificationsMenu = false;
  }

  goNotifications(): void {
    this.toggleNotificationsMenu();
  }

  goToAccountSettings(): void {
    this.closeUserMenu();
    this.navigate('/settings');
  }

  onAboutSystem(): void {
    this.closeUserMenu();
    this.showAboutTrackIt = true;
  }

  closeAboutTrackIt(): void {
    this.showAboutTrackIt = false;
  }

  getMemberInitial(name: string): string {
    return String(name ?? '').trim().charAt(0).toUpperCase() || '?';
  }

  getTechIconUrl(icon: string): string {
    return `assets/tech-icons/${encodeURIComponent(icon)}.svg`;
  }

  onTechIconError(event: Event): void {
    const img = event.target as HTMLImageElement | null;
    if (img) {
      img.remove();
    }
  }

  toggleUserMenu(): void {
    this.closeEventsMenu();
    this.closeMoreMenu();
    this.closeNotificationsMenu();
    this.showUserMenu = !this.showUserMenu;
    if (this.showUserMenu) {
      this.updateUserMenuPosition();
    }
  }

  private updateUserMenuPosition(): void {
    requestAnimationFrame(() => {
      const btn = this.userMenuTrigger?.nativeElement;
      if (!btn) return;

      const rect = btn.getBoundingClientRect();
      const margin = 12;

      this.userMenuTop = rect.bottom + 10;
      this.userMenuRight = Math.max(margin, window.innerWidth - rect.right);
    });
  }

  closeUserMenu(): void {
    this.showUserMenu = false;
  }

  onLogout(): void {
    this.closeUserMenu();
    this.showLogoutConfirm = true;
  }

  closeLogoutConfirm(): void {
    this.showLogoutConfirm = false;
  }

  confirmLogout(): void {
    this.showLogoutConfirm = false;
    this.access.clearAllSessions();
    this.themeService.applyLoginTheme();
    this.router.navigate(['/']);
  }
}
