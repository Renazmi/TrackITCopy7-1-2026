import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import { AuditTrailService } from './audit-trail.service';

export interface OrgItem {
  id: number;
  name: string;
  logoUrl?: string;
}

const ORGS_STORAGE_KEY = 'trackit_organizations';

/** Bundled logos applied when an org has no custom upload. */
const DEFAULT_ORG_LOGOS: Record<string, string> = {
  elite: 'assets/images/elite.jpg',
  obra: 'assets/images/obra.jpg',
  asp: 'assets/images/asp.jpg',
};

const DEFAULT_ORGANIZATIONS: OrgItem[] = [
  { id: 1, name: 'ELITE', logoUrl: DEFAULT_ORG_LOGOS['elite'] },
  { id: 2, name: 'Obra', logoUrl: DEFAULT_ORG_LOGOS['obra'] },
  { id: 3, name: 'ASP', logoUrl: DEFAULT_ORG_LOGOS['asp'] },
];

function resolveDefaultOrgLogo(name: string): string | undefined {
  const key = name.trim().toLowerCase();
  if (key.includes('elite')) return DEFAULT_ORG_LOGOS['elite'];
  if (key.includes('obra')) return DEFAULT_ORG_LOGOS['obra'];
  if (key === 'asp' || key.startsWith('asp ') || key.includes('alliance of student programmers')) {
    return DEFAULT_ORG_LOGOS['asp'];
  }
  return DEFAULT_ORG_LOGOS[key];
}

/** Standard student-org roles used when no org-specific list is defined. */
export const DEFAULT_ORG_POSITIONS = [
  'President',
  'Vice President',
  'Secretary',
  'Treasurer',
  'Auditor',
  'P.R.O.',
  'Member',
] as const;

/** Position options keyed by organization name (case-insensitive). */
const ORG_POSITIONS_BY_NAME: Record<string, readonly string[]> = {
  elite: [
    'President',
    'Vice President',
    'Secretary',
    'Treasurer',
    'Auditor',
    'P.R.O.',
    'Member',
  ],
  obra: [
    'Editor-in-Chief',
    'Managing Editor',
    'Associate Editor',
    'Editor',
    'Literary Editor',
    'Feature Editor',
    'Sports Editor',
    'News Editor',
    'Layout Editor',
    'Photo Editor',
    'Staff Writer',
    'Member',
  ],
  asp: [
    'President',
    'Vice President',
    'Secretary',
    'Treasurer',
    'Auditor',
    'P.R.O.',
    'Member',
  ],
};

interface StoredOrgs {
  organizations: OrgItem[];
  defaultId: number | null;
  nextId: number;
  organizationPositions?: Record<string, string[]>;
  /** @deprecated Migrated to organizationPositions */
  customPositions?: Record<string, string[]>;
}

@Injectable({ providedIn: 'root' })
export class OrganizationsService {
  private nextId = 3;
  private _organizations: OrgItem[] = [];
  private _organizationPositions: Record<number, string[]> = {};

  /** Default org pre-selected when adding a new officer. */
  private _defaultOrganizationId: number | null = 1;
  private readonly organizationsChanged = new Subject<void>();
  /** Emits whenever organizations are added, updated, or removed. */
  readonly organizationsChanged$ = this.organizationsChanged.asObservable();

  constructor(private audit: AuditTrailService) {
    try {
      const raw = localStorage.getItem(ORGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredOrgs;
        if (parsed?.organizations && Array.isArray(parsed.organizations)) {
          this._organizations = parsed.organizations;
          this._defaultOrganizationId = parsed.defaultId ?? this._organizations[0]?.id ?? null;
          this.nextId =
            typeof parsed.nextId === 'number'
              ? parsed.nextId
              : parsed.organizations.length === 0
                ? 1
                : Math.max(...this._organizations.map((o) => o.id), 0) + 1;
          this._organizationPositions = this.loadOrganizationPositions(parsed);
          this.initializeOrganizationPositions();
          if (
            this.migrateLegacyOrganizations() ||
            this.applyDefaultOrgLogos() ||
            this.ensureBundledOrganizations()
          ) {
            this.save();
          } else if (parsed.customPositions && !parsed.organizationPositions &&
              Object.keys(this._organizationPositions).length) {
            this.save();
          }
          return;
        }
      }
    } catch {}
    this._organizations = DEFAULT_ORGANIZATIONS.map((org) => ({ ...org }));
    this._defaultOrganizationId = 1;
    this.nextId = 4;
    this._organizationPositions = {};
    this.initializeOrganizationPositions();
    this.save();
  }

  /** Rename legacy seeded org "Tera" to ELITE. */
  private migrateLegacyOrganizations(): boolean {
    let changed = false;
    this._organizations = this._organizations.map((org) => {
      if (org.name.trim().toLowerCase() !== 'tera') return org;
      changed = true;
      return {
        ...org,
        name: 'ELITE',
        logoUrl: org.logoUrl || DEFAULT_ORG_LOGOS['elite'],
      };
    });
    return changed;
  }

  /** Backfill bundled logos for orgs that match ELITE, Obra, or ASP. */
  private applyDefaultOrgLogos(): boolean {
    let changed = false;
    this._organizations = this._organizations.map((org) => {
      if (org.logoUrl) return org;
      const logoUrl = resolveDefaultOrgLogo(org.name);
      if (!logoUrl) return org;
      changed = true;
      return { ...org, logoUrl };
    });
    return changed;
  }

  /** Ensure ELITE, Obra, and ASP exist for officer directory views. */
  private ensureBundledOrganizations(): boolean {
    const bundled: OrgItem[] = [
      { id: 1, name: 'ELITE', logoUrl: DEFAULT_ORG_LOGOS['elite'] },
      { id: 2, name: 'Obra', logoUrl: DEFAULT_ORG_LOGOS['obra'] },
      { id: 3, name: 'ASP', logoUrl: DEFAULT_ORG_LOGOS['asp'] },
    ];
    let changed = false;

    for (const seed of bundled) {
      const exists = this._organizations.some(
        (org) =>
          org.id === seed.id ||
          this.normalizeOrgNameKey(org.name) === this.normalizeOrgNameKey(seed.name)
      );
      if (!exists) {
        this._organizations.push({ ...seed });
        changed = true;
      }
    }

    if (changed) {
      this.nextId = Math.max(this.nextId, ...this._organizations.map((org) => org.id), 0) + 1;
      this.initializeOrganizationPositions();
    }

    return changed;
  }

  private normalizeOrgNameKey(name: string): string {
    const normalized = name.trim().toLowerCase();
    if (normalized.includes('elite')) return 'elite';
    if (normalized.includes('obra')) return 'obra';
    if (normalized === 'asp' || normalized.startsWith('asp ') || normalized.includes('alliance')) {
      return 'asp';
    }
    return normalized;
  }

  /** Seed every organization with a persisted position list when missing. */
  private initializeOrganizationPositions(): void {
    let changed = false;
    for (const org of this._organizations) {
      if (!this._organizationPositions[org.id]?.length) {
        this._organizationPositions[org.id] = [...this.getDefaultPositionsForOrganization(org.id)];
        changed = true;
      }
    }
    if (changed) this.save();
  }

  private parsePositionMap(raw?: Record<string, string[]>): Record<number, string[]> {
    const result: Record<number, string[]> = {};
    if (!raw || typeof raw !== 'object') return result;
    for (const [key, list] of Object.entries(raw)) {
      const orgId = Number(key);
      if (!Number.isFinite(orgId) || !Array.isArray(list)) continue;
      const cleaned = list.map((p) => String(p).trim()).filter(Boolean);
      if (cleaned.length) result[orgId] = cleaned;
    }
    return result;
  }

  private mergePositionLists(base: string[], extra: string[]): string[] {
    const seen = new Set(base.map((p) => p.toLowerCase()));
    const merged = [...base];
    for (const position of extra) {
      const key = position.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(position);
      }
    }
    return merged;
  }

  private loadOrganizationPositions(parsed: StoredOrgs): Record<number, string[]> {
    if (parsed.organizationPositions) {
      return this.parsePositionMap(parsed.organizationPositions);
    }
    const migrated: Record<number, string[]> = {};
    const legacyCustom = this.parsePositionMap(parsed.customPositions);
    for (const org of parsed.organizations) {
      if (legacyCustom[org.id]?.length) {
        migrated[org.id] = this.mergePositionLists(
          this.getDefaultPositionsForOrganization(org.id),
          legacyCustom[org.id]
        );
      }
    }
    return migrated;
  }

  private save(): void {
    try {
      const organizationPositions: Record<string, string[]> = {};
      for (const [orgId, list] of Object.entries(this._organizationPositions)) {
        if (list.length) organizationPositions[String(orgId)] = list;
      }
      const data: StoredOrgs = {
        organizations: this._organizations,
        defaultId: this._defaultOrganizationId,
        nextId: this.nextId,
        organizationPositions,
      };
      localStorage.setItem(ORGS_STORAGE_KEY, JSON.stringify(data));
      this.organizationsChanged.next();
    } catch {}
  }

  get organizations(): OrgItem[] {
    return this._organizations;
  }

  get defaultOrganizationId(): number | null {
    const id = this._defaultOrganizationId;
    if (id != null && this._organizations.some((o) => o.id === id)) return id;
    return this._organizations[0]?.id ?? null;
  }

  setDefaultOrganizationId(id: number | null): void {
    this._defaultOrganizationId = id;
    this.save();
    const name = id != null ? this.getById(id)?.name : null;
    this.audit.addEntry('Set default organization', name ?? (id != null ? '#' + id : 'None'));
  }

  getById(id: number): OrgItem | undefined {
    return this._organizations.find((o) => o.id === id);
  }

  getDefaultPositionsForOrganization(orgId: number): string[] {
    const org = this.getById(orgId);
    if (!org) return [...DEFAULT_ORG_POSITIONS];
    const key = org.name.trim().toLowerCase();
    if (key.includes('obra')) return [...ORG_POSITIONS_BY_NAME['obra']];
    if (key.includes('elite')) return [...ORG_POSITIONS_BY_NAME['elite']];
    const list = ORG_POSITIONS_BY_NAME[key];
    return list ? [...list] : [...DEFAULT_ORG_POSITIONS];
  }

  private ensureOrgPositions(orgId: number): string[] {
    if (!this.getById(orgId)) return [];
    const stored = this._organizationPositions[orgId];
    if (stored?.length) return stored;
    const defaults = [...this.getDefaultPositionsForOrganization(orgId)];
    this._organizationPositions = { ...this._organizationPositions, [orgId]: defaults };
    this.save();
    return defaults;
  }

  /** Ensures a persisted list exists and includes any officer-held positions. */
  ensurePositionsReady(orgId: number, extraPositions: string[] = []): string[] {
    let list = [...this.ensureOrgPositions(orgId)];
    let changed = false;
    for (const raw of extraPositions) {
      const position = raw?.trim();
      if (!position || list.includes(position)) continue;
      list.push(position);
      changed = true;
    }
    if (changed) {
      this._organizationPositions[orgId] = list;
      this.save();
    }
    return list;
  }

  getPositionsForOrganization(orgId: number): string[] {
    if (!this.getById(orgId)) return [...DEFAULT_ORG_POSITIONS];
    return [...this.ensureOrgPositions(orgId)];
  }

  /** Lower index = higher rank (President first, then VP, etc.). */
  getPositionSortIndex(orgId: number, position: string): number {
    const positions = this.getPositionsForOrganization(orgId);
    const normalized = position.trim().toLowerCase();
    const idx = positions.findIndex((p) => p.trim().toLowerCase() === normalized);
    return idx >= 0 ? idx : positions.length;
  }

  /** Sort officers by org position hierarchy, then name. */
  sortByOrgHierarchy<T extends { position: string; name: string }>(orgId: number, officers: T[]): T[] {
    return [...officers].sort((a, b) => {
      const rankDiff = this.getPositionSortIndex(orgId, a.position) - this.getPositionSortIndex(orgId, b.position);
      if (rankDiff !== 0) return rankDiff;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
  }

  addPosition(orgId: number, position: string): boolean {
    const name = position.trim();
    if (!name || !this.getById(orgId)) return false;
    const list = [...this.ensureOrgPositions(orgId)];
    if (list.some((p) => p.toLowerCase() === name.toLowerCase())) return false;
    list.push(name);
    this._organizationPositions = { ...this._organizationPositions, [orgId]: list };
    this.save();
    const orgName = this.getById(orgId)?.name ?? '#' + orgId;
    this.audit.addEntry('Added organization position', `${orgName}: ${name}`);
    return true;
  }

  removePosition(orgId: number, position: string): boolean {
    if (!this.getById(orgId)) return false;
    const list = [...this.ensureOrgPositions(orgId)];
    if (!list.includes(position)) return false;
    this._organizationPositions = {
      ...this._organizationPositions,
      [orgId]: list.filter((p) => p !== position),
    };
    this.save();
    const orgName = this.getById(orgId)?.name ?? '#' + orgId;
    this.audit.addEntry('Removed organization position', `${orgName}: ${position}`);
    return true;
  }

  renamePosition(orgId: number, oldName: string, newName: string): boolean {
    const trimmed = newName.trim();
    if (!trimmed || !this.getById(orgId)) return false;
    const list = [...this.ensureOrgPositions(orgId)];
    const index = list.indexOf(oldName);
    if (index === -1) return false;
    if (list.some((p, i) => i !== index && p.toLowerCase() === trimmed.toLowerCase())) return false;
    list[index] = trimmed;
    this._organizationPositions = { ...this._organizationPositions, [orgId]: list };
    this.save();
    const orgName = this.getById(orgId)?.name ?? '#' + orgId;
    this.audit.addEntry('Renamed organization position', `${orgName}: ${oldName} → ${trimmed}`);
    return true;
  }

  addCustomPosition(orgId: number, position: string): boolean {
    return this.addPosition(orgId, position);
  }

  removeCustomPosition(orgId: number, position: string): boolean {
    return this.removePosition(orgId, position);
  }

  getCustomPositions(orgId: number): string[] {
    return this.getPositionsForOrganization(orgId);
  }

  removeOrganization(id: number): void {
    const prev = this.getById(id)?.name;
    this._organizations = this._organizations.filter((o) => o.id !== id);
    const { [id]: _removed, ...restPositions } = this._organizationPositions;
    this._organizationPositions = restPositions;
    this.save();
    this.audit.addEntry('Removed organization', prev ?? '#' + id);
  }

  addOrganization(name: string, logoUrl?: string): OrgItem {
    const trimmed = name.trim();
    const org: OrgItem = {
      id: this.nextId++,
      name: trimmed,
      logoUrl: logoUrl || resolveDefaultOrgLogo(trimmed),
    };
    this._organizations = [...this._organizations, org];
    this._organizationPositions = {
      ...this._organizationPositions,
      [org.id]: [...DEFAULT_ORG_POSITIONS],
    };
    this.save();
    this.audit.addEntry('Added organization', org.name);
    return org;
  }

  updateOrganization(id: number, name: string): boolean {
    const trimmed = name.trim();
    if (!trimmed || !this.getById(id)) return false;
    if (this._organizations.some((o) => o.id !== id && o.name.toLowerCase() === trimmed.toLowerCase())) {
      return false;
    }
    const prev = this.getById(id)?.name;
    if (prev === trimmed) return true;
    this._organizations = this._organizations.map((o) =>
      o.id === id ? { ...o, name: trimmed } : o
    );
    this.save();
    this.audit.addEntry('Renamed organization', `${prev ?? '#' + id} → ${trimmed}`);
    return true;
  }

  setOrgLogo(id: number, logoUrl: string): void {
    const name = this.getById(id)?.name;
    this._organizations = this._organizations.map((o) =>
      o.id === id ? { ...o, logoUrl } : o
    );
    this.save();
    this.audit.addEntry('Set organization logo', name ?? '#' + id);
  }

  removeOrgLogo(id: number): void {
    const name = this.getById(id)?.name;
    this._organizations = this._organizations.map((o) =>
      o.id === id ? { ...o, logoUrl: undefined } : o
    );
    this.save();
    this.audit.addEntry('Removed organization logo', name ?? '#' + id);
  }
}
