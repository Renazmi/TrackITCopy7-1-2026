import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { AdminTopNavComponent } from '../../components/admin-top-nav/admin-top-nav.component';
import { AccessControlService } from '../../services/access-control.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon, ViewWillEnter } from '@ionic/angular/standalone';
import { NavigationEnd, Router } from '@angular/router';
import { addIcons } from 'ionicons';
import { trophyOutline, logOutOutline, searchOutline } from 'ionicons/icons';
import {
  Officer,
  OfficerRankedRow,
  OfficersService,
  OutstandingOrgRanking,
  RankingMetricKey,
} from '../../services/officers.service';
import { OrganizationsService } from '../../services/organizations.service';
import { AdminAuthService } from '../../services/admin-auth.service';
import { filter, Subscription } from 'rxjs';

export type RankingMetric = RankingMetricKey;

interface MetricFilter {
  id: RankingMetric;
  label: string;
}

/** Matches outstanding page mobile layout breakpoint in SCSS. */
const OUTSTANDING_MOBILE_MAX_WIDTH = 768;

@Component({
  selector: 'app-ranking',
  templateUrl: './ranking.page.html',
  styleUrls: ['./ranking.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule, AdminTopNavComponent],
})
export class RankingPage implements OnInit, OnDestroy, ViewWillEnter {
  officerSearch = '';
  activeMetric: RankingMetric = 'combined';
  orgGroups: OutstandingOrgRanking[] = [];
  showLogoutConfirm = false;
  isMobileLayout = false;

  readonly metricFilters: MetricFilter[] = [
    { id: 'combined', label: 'Overall' },
    { id: 'events', label: 'Events' },
    { id: 'daily', label: 'Daily duties' },
  ];

  private routerSub?: Subscription;
  private officersSub?: Subscription;
  private organizationsSub?: Subscription;

  constructor(
    private router: Router,
    public officersService: OfficersService,
    private orgService: OrganizationsService,
    private adminAuth: AdminAuthService,
    public access: AccessControlService
  ) {
    addIcons({
      'trophy-outline': trophyOutline,
      'log-out-outline': logOutOutline,
      'search-outline': searchOutline,
    });
  }

  ngOnInit(): void {
    this.syncMobileLayout();
    this.loadRankings();
    this.officersSub = this.officersService.officersChanged$.subscribe(() => {
      this.loadRankings();
    });
    this.organizationsSub = this.orgService.organizationsChanged$.subscribe(() => {
      this.loadRankings();
    });
    this.routerSub = this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => {
        if (this.router.url.startsWith('/ranking')) {
          this.loadRankings();
        }
      });
  }

  ionViewWillEnter(): void {
    this.syncMobileLayout();
    this.officersService.refreshOfficersFromStorage();
    this.loadRankings();
  }

  ngOnDestroy(): void {
    this.routerSub?.unsubscribe();
    this.officersSub?.unsubscribe();
    this.organizationsSub?.unsubscribe();
  }

  get canViewOutstandingStats(): boolean {
    return this.access.canViewOutstandingOfficerStats();
  }

  /** Per-officer stat columns — officers/admin on desktop only. */
  get showOutstandingStatColumns(): boolean {
    return this.canViewOutstandingStats && !this.isMobileLayout;
  }

  /** Metric tabs (Overall / Events / Daily duties) — same visibility as stat columns. */
  get showOutstandingMetricFilters(): boolean {
    return this.showOutstandingStatColumns;
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.syncMobileLayout();
  }

  get metricLabel(): string {
    if (this.activeMetric === 'events') return 'Ranked by event participation';
    if (this.activeMetric === 'daily') return 'Ranked by daily duty attendance';
    return 'Ranked by overall total (events + daily duties)';
  }

  getOfficerTotal(officer: Officer): number {
    return this.officersService.getOfficerOverallTotal(officer);
  }

  formatRankChange(rankChange: number): string {
    if (rankChange > 0) return `+${rankChange}`;
    return String(rankChange);
  }

  getRankChangeTitle(row: OfficerRankedRow): string {
    return this.officersService.getRankChangeLabel(row.rankChange, row.previousRank, row.rank);
  }

  get hasAnyOfficers(): boolean {
    return this.orgGroups.some((g) => g.officerCount > 0);
  }

  getFilteredRankedOfficers(group: OutstandingOrgRanking): OfficerRankedRow[] {
    const query = this.officerSearch.trim().toLowerCase();
    if (!query) return group.ranked;
    return group.ranked.filter((row) => {
      const o = row.officer;
      const haystack = [o.name, o.position, o.yearLevel, o.section, `${o.yearLevel}${o.section}`]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }

  setMetric(metric: RankingMetric): void {
    this.activeMetric = metric;
    this.loadRankings();
  }

  openLogoutConfirm(): void {
    this.showLogoutConfirm = true;
  }

  closeLogoutConfirm(): void {
    this.showLogoutConfirm = false;
  }

  confirmLogout(): void {
    this.showLogoutConfirm = false;
    this.adminAuth.clearCurrentUser();
    this.router.navigate(['/']);
  }

  private loadRankings(): void {
    this.orgGroups = this.orgService.organizations.map((org) =>
      this.officersService.buildOutstandingOrgRanking(org.id, org.name, this.activeMetric)
    );
  }

  private syncMobileLayout(): void {
    if (typeof window === 'undefined') {
      this.isMobileLayout = false;
      return;
    }
    this.isMobileLayout = window.innerWidth <= OUTSTANDING_MOBILE_MAX_WIDTH;
  }
}
