import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, Input, OnDestroy, OnInit } from '@angular/core';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { chevronDownOutline, chevronUpOutline, peopleOutline, personOutline } from 'ionicons/icons';
import { Subscription } from 'rxjs';
import { OrgItem, OrganizationsService } from '../../services/organizations.service';
import { Officer, OfficersService } from '../../services/officers.service';

const FEATURED_ORG_KEYS = ['elite', 'obra', 'asp'] as const;

@Component({
  selector: 'app-organization-officers-panel',
  standalone: true,
  imports: [CommonModule, IonIcon],
  templateUrl: './organization-officers-panel.component.html',
  styleUrls: ['./organization-officers-panel.component.scss'],
})
export class OrganizationOfficersPanelComponent implements OnInit, OnDestroy {
  /** When false, org picker shows immediately (e.g. dedicated page). */
  @Input() showOuterCollapse = true;
  @Input() defaultExpanded = false;

  sectionExpanded = false;
  selectedOrgId: number | null = null;
  private officersSub?: Subscription;
  private orgsSub?: Subscription;

  constructor(
    public orgService: OrganizationsService,
    public officersService: OfficersService,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({
      chevronDownOutline,
      chevronUpOutline,
      peopleOutline,
      personOutline,
    });
  }

  ngOnInit(): void {
    if (!this.showOuterCollapse || this.defaultExpanded) {
      this.sectionExpanded = true;
    }
    this.officersService.refreshOfficersFromStorage();
    this.officersSub = this.officersService.officersChanged$.subscribe(() => {
      this.cdr.markForCheck();
    });
    this.orgsSub = this.orgService.organizationsChanged$.subscribe(() => {
      this.cdr.markForCheck();
    });
  }

  ngOnDestroy(): void {
    this.officersSub?.unsubscribe();
    this.orgsSub?.unsubscribe();
  }

  profilePhotoUrl(officer: Officer): string {
    return this.officersService.getProfilePictureUrl(officer);
  }

  get featuredOrgs(): OrgItem[] {
    return FEATURED_ORG_KEYS.map((key) =>
      this.orgService.organizations.find((org) => this.normalizeOrgKey(org.name) === key)
    ).filter((org): org is OrgItem => !!org);
  }

  get selectedOrg(): OrgItem | null {
    if (this.selectedOrgId == null) return null;
    return this.featuredOrgs.find((org) => org.id === this.selectedOrgId) ?? null;
  }

  get showSectionBody(): boolean {
    return !this.showOuterCollapse || this.sectionExpanded;
  }

  toggleSection(): void {
    this.sectionExpanded = !this.sectionExpanded;
    if (!this.sectionExpanded) {
      this.selectedOrgId = null;
    }
  }

  selectOrg(orgId: number): void {
    this.selectedOrgId = orgId;
  }

  getOfficersForOrg(orgId: number): Officer[] {
    const officers = this.officersService.officers.filter((officer) => officer.organizationId === orgId);
    return this.orgService.sortByOrgHierarchy(orgId, officers);
  }

  officerInitial(name: string): string {
    return (name.trim().charAt(0) || '?').toUpperCase();
  }

  trackOrg(_index: number, org: OrgItem): number {
    return org.id;
  }

  trackOfficer(_index: number, officer: Officer): number {
    return officer.id;
  }

  private normalizeOrgKey(name: string): string {
    const normalized = name.trim().toLowerCase();
    if (normalized.includes('elite')) return 'elite';
    if (normalized.includes('obra')) return 'obra';
    if (normalized === 'asp' || normalized.startsWith('asp ') || normalized.includes('alliance')) {
      return 'asp';
    }
    return normalized;
  }
}
