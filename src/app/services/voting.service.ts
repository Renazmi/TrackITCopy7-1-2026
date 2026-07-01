import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import * as XLSX from 'xlsx';
import { AuditTrailService } from './audit-trail.service';
import { OfficersService, Officer } from './officers.service';
import { OrganizationsService } from './organizations.service';
import { SectionsService } from './sections.service';
import { StudentAuthService } from './student-auth.service';
import {
  ELIGIBLE_VOTERS_SHEET,
  groupPartyListRowsByOrganization,
  isPartyListExcelFile,
  parseEligibleVotersSheet,
  parsePartyListExcelRows,
  PartyListRow,
  VOTING_EXCEL_COLUMN_REQUIREMENTS,
} from '../utils/party-list-import';

export type VotingEventStatus = 'upcoming' | 'active' | 'closed' | 'completed';

export interface VotingCandidate {
  id: number;
  name: string;
  studentId?: string;
  photoUrl?: string;
  bio?: string;
  /** Candidate platform statement from Excel import. */
  platform?: string;
  /** @deprecated Legacy imports only */
  partyName?: string;
}

export interface VotingPosition {
  id: number;
  title: string;
  candidates: VotingCandidate[];
  winnerCandidateId?: number;
}

export interface VotingEvent {
  id: number;
  title: string;
  description: string;
  organizationId: number;
  status: VotingEventStatus;
  positions: VotingPosition[];
  startsAt: string;
  endsAt: string;
  published: boolean;
  /** Unique token embedded in the published election QR code. */
  qrToken?: string;
  /** Student IDs allowed to vote when set from Excel import. */
  eligibleStudentIds?: string[];
  /** Organization names present in the imported Excel file. */
  importedOrganizations?: string[];
  importedFileName?: string;
  createdAt: number;
  finalizedAt?: string;
  academicYear?: string;
}

export type AdminElectionStatus = 'Draft' | 'Published' | 'Closed';

export interface VoteBallot {
  id: string;
  votingEventId: number;
  studentId: string;
  studentName: string;
  selections: Record<string, number>;
  selfieDataUrl: string;
  votedAt: string;
}

export interface PositionResult {
  positionId: number;
  positionTitle: string;
  candidates: { candidateId: number; name: string; studentId?: string; votes: number }[];
  winnerCandidateId?: number;
  winnerName?: string;
}

export interface ElectionHistoryRecord {
  id: string;
  votingEventId: number;
  title: string;
  organizationId: number;
  organizationName: string;
  finalizedAt: string;
  academicYear: string;
  results: {
    position: string;
    winnerName: string;
    winnerStudentId?: string;
    voteCount: number;
  }[];
}

const EVENTS_KEY = 'trackit_voting_events';
const BALLOTS_KEY = 'trackit_voting_ballots';
const HISTORY_KEY = 'trackit_voting_election_history';

@Injectable({ providedIn: 'root' })
export class VotingService {
  private nextEventId = 1;
  private nextEntityId = 100;
  private _events: VotingEvent[] = [];
  private _ballots: VoteBallot[] = [];
  private _history: ElectionHistoryRecord[] = [];
  private readonly changed = new Subject<void>();
  readonly votingChanged$ = this.changed.asObservable();

  constructor(
    private audit: AuditTrailService,
    private officersService: OfficersService,
    private organizationsService: OrganizationsService,
    private sectionsService: SectionsService,
    private studentAuth: StudentAuthService
  ) {
    this.load();
  }

  get events(): VotingEvent[] {
    return this._events.map((e) => this.withResolvedStatus(e));
  }

  get electionHistory(): ElectionHistoryRecord[] {
    return [...this._history].sort((a, b) => b.finalizedAt.localeCompare(a.finalizedAt));
  }

  getBallots(): VoteBallot[] {
    return [...this._ballots];
  }

  getById(id: number): VotingEvent | undefined {
    const event = this._events.find((e) => e.id === id);
    return event ? this.withResolvedStatus(event) : undefined;
  }

  getRawById(id: number): VotingEvent | undefined {
    return this._events.find((e) => e.id === id);
  }

  getActivePublishedEvents(): VotingEvent[] {
    return this.events.filter((e) => e.published && e.status === 'active');
  }

  getEventsByStatus(status: VotingEventStatus | 'all'): VotingEvent[] {
    if (status === 'all') return this.events;
    return this.events.filter((e) => e.status === status);
  }

  createEvent(input: {
    title: string;
    description: string;
    organizationId: number;
    startsAt: string;
    endsAt: string;
  }): VotingEvent {
    const event: VotingEvent = {
      id: this.nextEventId++,
      title: input.title.trim(),
      description: input.description.trim(),
      organizationId: input.organizationId,
      status: 'upcoming',
      positions: [],
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      published: false,
      createdAt: Date.now(),
    };
    this._events = [event, ...this._events];
    this.persist();
    this.audit.addEntry('Created voting event', event.title);
    return this.withResolvedStatus(event);
  }

  updateEvent(id: number, updates: Partial<Pick<VotingEvent, 'title' | 'description' | 'organizationId' | 'startsAt' | 'endsAt' | 'status'>>): void {
    const prev = this.getRawById(id);
    if (!prev || prev.status === 'completed') return;
    this._events = this._events.map((e) => (e.id === id ? { ...e, ...updates } : e));
    this.persist();
    this.audit.addEntry('Updated voting event', prev.title);
  }

  unpublishEvent(id: number): { success: boolean; error?: string } {
    const event = this.getRawById(id);
    if (!event) return { success: false, error: 'Voting event not found.' };
    if (event.status === 'completed') return { success: false, error: 'Completed elections cannot be unpublished.' };
    if (!event.published) return { success: false, error: 'This election is not published.' };
    if (this.getTotalBallots(id) > 0) {
      return { success: false, error: 'Cannot unpublish after ballots have been cast.' };
    }

    this._events = this._events.map((e) =>
      e.id === id
        ? {
            ...e,
            published: false,
            status: this.computeStatusFromDates(e.startsAt, e.endsAt, false),
          }
        : e
    );
    this.persist();
    this.audit.addEntry('Unpublished voting event', event.title);
    return { success: true };
  }

  publishEvent(id: number): { success: boolean; error?: string } {
    const event = this.getRawById(id);
    if (!event) return { success: false, error: 'Voting event not found.' };
    if (event.status === 'completed') return { success: false, error: 'Completed elections cannot be republished.' };
    if (!event.positions.length) return { success: false, error: 'Add at least one position before publishing.' };
    for (const pos of event.positions) {
      if (pos.candidates.length < 1) {
        return { success: false, error: `Position "${pos.title}" needs at least one candidate.` };
      }
    }
    const status = this.computeStatusFromDates(event.startsAt, event.endsAt, true);
    const qrToken = event.qrToken || this.generateQrToken(event.id);
    this._events = this._events.map((e) =>
      e.id === id
        ? { ...e, published: true, qrToken, status: status === 'closed' ? 'closed' : status }
        : e
    );
    this.persist();
    this.audit.addEntry('Published voting event', event.title);
    return { success: true };
  }

  closeEvent(id: number): { success: boolean; error?: string } {
    const event = this.getRawById(id);
    if (!event) return { success: false, error: 'Voting event not found.' };
    if (event.status === 'completed') return { success: false, error: 'Election already completed.' };
    this._events = this._events.map((e) => (e.id === id ? { ...e, status: 'closed' } : e));
    this.persist();
    this.audit.addEntry('Closed voting event', event.title);
    return { success: true };
  }

  deleteEvent(id: number): void {
    const prev = this.getRawById(id);
    this._events = this._events.filter((e) => e.id !== id);
    this._ballots = this._ballots.filter((b) => b.votingEventId !== id);
    this.persist();
    if (prev) this.audit.addEntry('Deleted voting event', prev.title);
  }

  addPosition(eventId: number, title: string): { success: boolean; error?: string; position?: VotingPosition } {
    const event = this.getRawById(eventId);
    if (!event) return { success: false, error: 'Voting event not found.' };
    if (event.status === 'completed') return { success: false, error: 'Cannot edit a completed election.' };
    const trimmed = title.trim();
    if (!trimmed) return { success: false, error: 'Position title is required.' };
    if (event.positions.some((p) => p.title.toLowerCase() === trimmed.toLowerCase())) {
      return { success: false, error: 'This position already exists for this election.' };
    }
    const position: VotingPosition = { id: this.nextEntityId++, title: trimmed, candidates: [] };
    this.patchEvent(eventId, (e) => ({ ...e, positions: [...e.positions, position] }));
    return { success: true, position };
  }

  removePosition(eventId: number, positionId: number): void {
    this.patchEvent(eventId, (e) => ({
      ...e,
      positions: e.positions.filter((p) => p.id !== positionId),
    }));
  }

  addCandidate(
    eventId: number,
    positionId: number,
    input: { name: string; studentId?: string; photoUrl?: string; bio?: string; partyName?: string }
  ): { success: boolean; error?: string } {
    const event = this.getRawById(eventId);
    if (!event) return { success: false, error: 'Voting event not found.' };
    if (event.status === 'completed') return { success: false, error: 'Cannot edit a completed election.' };
    const name = input.name.trim();
    if (!name) return { success: false, error: 'Candidate name is required.' };
    const studentId = input.studentId?.trim();
    const position = event.positions.find((p) => p.id === positionId);
    if (!position) return { success: false, error: 'Position not found.' };
    if (studentId && position.candidates.some((c) => c.studentId === studentId)) {
      return { success: false, error: 'This student is already a candidate for this position.' };
    }
    const candidate: VotingCandidate = {
      id: this.nextEntityId++,
      name,
      studentId: studentId || undefined,
      photoUrl: input.photoUrl?.trim() || undefined,
      bio: input.bio?.trim() || undefined,
      partyName: input.partyName?.trim() || undefined,
    };
    this.patchEvent(eventId, (e) => ({
      ...e,
      positions: e.positions.map((p) =>
        p.id === positionId ? { ...p, candidates: [...p.candidates, candidate] } : p
      ),
    }));
    return { success: true };
  }

  removeCandidate(eventId: number, positionId: number, candidateId: number): void {
    this.patchEvent(eventId, (e) => ({
      ...e,
      positions: e.positions.map((p) =>
        p.id === positionId ? { ...p, candidates: p.candidates.filter((c) => c.id !== candidateId) } : p
      ),
    }));
  }

  getPartyListColumnRequirements(): readonly string[] {
    return VOTING_EXCEL_COLUMN_REQUIREMENTS;
  }

  async validateVotingExcelFile(file: File): Promise<{
    valid: boolean;
    candidateCount: number;
    organizationCount: number;
    eligibleVoterCount: number;
    errors: string[];
    warnings: string[];
    organizations: string[];
  }> {
    const empty = {
      valid: false,
      candidateCount: 0,
      organizationCount: 0,
      eligibleVoterCount: 0,
      errors: [] as string[],
      warnings: [] as string[],
      organizations: [] as string[],
    };

    if (!isPartyListExcelFile(file)) {
      return { ...empty, errors: ['Only Excel files (.xlsx) are accepted.'] };
    }

    const workbook = await this.readExcelWorkbook(file);
    if ('error' in workbook) {
      return { ...empty, errors: [workbook.error] };
    }

    const parsed = this.parseWorkbookCandidates(workbook.workbook);
    return {
      valid: parsed.errors.length === 0 && parsed.rows.length > 0,
      candidateCount: parsed.rows.length,
      organizationCount: parsed.organizations.length,
      eligibleVoterCount: parsed.eligibleVoterIds.length,
      errors: parsed.errors,
      warnings: parsed.warnings,
      organizations: parsed.organizations,
    };
  }

  async importFullSlateFromExcel(file: File): Promise<{
    success: boolean;
    electionsCreated: number;
    orgsCreated: number;
    positionsCreated: number;
    candidatesAdded: number;
    rowsSkipped: number;
    createdEventIds: number[];
    errors: string[];
    warnings: string[];
  }> {
    const empty = {
      success: false,
      electionsCreated: 0,
      orgsCreated: 0,
      positionsCreated: 0,
      candidatesAdded: 0,
      rowsSkipped: 0,
      createdEventIds: [] as number[],
      errors: [] as string[],
      warnings: [] as string[],
    };

    if (!isPartyListExcelFile(file)) {
      return { ...empty, errors: ['Only Excel files (.xlsx) are accepted.'] };
    }

    const workbook = await this.readExcelWorkbook(file);
    if ('error' in workbook) {
      return { ...empty, errors: [workbook.error] };
    }

    const parsed = this.parseWorkbookCandidates(workbook.workbook);
    if (parsed.errors.length) {
      return { ...empty, errors: parsed.errors, warnings: parsed.warnings };
    }

    const groups = groupPartyListRowsByOrganization(parsed.rows);
    let electionsCreated = 0;
    let orgsCreated = 0;
    let positionsCreated = 0;
    let candidatesAdded = 0;
    let rowsSkipped = 0;
    const warnings = [...parsed.warnings];
    const createdEventIds: number[] = [];
    const { startsAt, endsAt } = this.defaultElectionDates();

    for (const [orgName, rows] of groups.entries()) {
      if (orgName === '__default__') {
        warnings.push('Some rows had no organization and were skipped.');
        rowsSkipped += rows.length;
        continue;
      }

      const { org, created } = this.resolveOrCreateOrganization(orgName);
      if (created) orgsCreated++;

      const event = this.createEvent({
        title: `${org.name} Elections ${new Date().getFullYear()}`,
        description: `Imported from ${file.name}. Review dates and publish when ready.`,
        organizationId: org.id,
        startsAt,
        endsAt,
      });

      const orgEligible =
        parsed.eligibleVotersByOrg[orgName] ??
        (parsed.eligibleVoterIds.length ? parsed.eligibleVoterIds : undefined);

      const applied = this.applyPartyListRowsToEvent(event.id, rows, warnings, {
        eligibleStudentIds: orgEligible,
        importedOrganizations: [orgName],
        importedFileName: file.name,
      });
      if (!applied.success) {
        this.deleteEvent(event.id);
        return {
          ...empty,
          errors: applied.errors.length ? applied.errors : [`Could not import slate for ${org.name}.`],
          warnings,
        };
      }

      electionsCreated++;
      createdEventIds.push(event.id);
      positionsCreated += applied.positionsCreated;
      candidatesAdded += applied.candidatesAdded;
      rowsSkipped += applied.rowsSkipped;
    }

    if (electionsCreated === 0) {
      return {
        ...empty,
        rowsSkipped,
        errors: ['No elections were created. Check Organization Name, Name, and Position in your file.'],
        warnings,
      };
    }

    this.audit.addEntry(
      'Quick-imported election slate',
      `${file.name}: ${electionsCreated} election(s), ${candidatesAdded} candidate(s)`
    );

    return {
      success: true,
      electionsCreated,
      orgsCreated,
      positionsCreated,
      candidatesAdded,
      rowsSkipped,
      createdEventIds,
      errors: [],
      warnings,
    };
  }

  async importPartyListFromExcel(
    eventId: number,
    file: File
  ): Promise<{
    success: boolean;
    positionsCreated: number;
    candidatesAdded: number;
    rowsSkipped: number;
    errors: string[];
    warnings: string[];
  }> {
    const empty = {
      success: false,
      positionsCreated: 0,
      candidatesAdded: 0,
      rowsSkipped: 0,
      errors: [] as string[],
      warnings: [] as string[],
    };

    const event = this.getRawById(eventId);
    if (!event) {
      return { ...empty, errors: ['Voting event not found.'] };
    }
    if (event.status === 'completed') {
      return { ...empty, errors: ['Cannot import into a completed election.'] };
    }
    if (!isPartyListExcelFile(file)) {
      return { ...empty, errors: ['Only Excel files (.xlsx) are accepted.'] };
    }

    const workbook = await this.readExcelWorkbook(file);
    if ('error' in workbook) {
      return { ...empty, errors: [workbook.error] };
    }

    const parsed = this.parseWorkbookCandidates(workbook.workbook);
    if (parsed.errors.length) {
      return { ...empty, errors: parsed.errors, warnings: parsed.warnings };
    }

    const eventOrgName = this.organizationsService.getById(event.organizationId)?.name ?? '';
    const warnings = [...parsed.warnings];
    let rows = parsed.rows;

    if (parsed.rows.some((r) => r.organization)) {
      const matching = parsed.rows.filter(
        (r) =>
          !r.organization ||
          r.organization.trim().toLowerCase() === eventOrgName.trim().toLowerCase()
      );
      const skipped = parsed.rows.length - matching.length;
      if (skipped > 0) {
        warnings.push(
          `${skipped} row(s) skipped because they belong to a different organization than this election (${eventOrgName}).`
        );
      }
      rows = matching;
    }

    const applied = this.applyPartyListRowsToEvent(eventId, rows, warnings, {
      eligibleStudentIds: parsed.eligibleVoterIds,
      importedOrganizations: parsed.organizations,
      importedFileName: file.name,
      replaceSlate: true,
    });
    if (!applied.success) {
      return {
        ...empty,
        positionsCreated: applied.positionsCreated,
        rowsSkipped: applied.rowsSkipped,
        errors: applied.errors.length ? applied.errors : ['No candidates were imported. Check the file format and try again.'],
        warnings,
      };
    }

    this.audit.addEntry(
      'Imported party list',
      `${file.name}: ${applied.candidatesAdded} candidate(s), ${applied.positionsCreated} new position(s)`
    );

    return {
      success: true,
      positionsCreated: applied.positionsCreated,
      candidatesAdded: applied.candidatesAdded,
      rowsSkipped: applied.rowsSkipped,
      errors: [],
      warnings,
    };
  }

  private async readExcelWorkbook(file: File): Promise<{ workbook: XLSX.WorkBook } | { error: string }> {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      if (!workbook.SheetNames.length) {
        return { error: 'Excel file has no sheets.' };
      }
      return { workbook };
    } catch (e) {
      return {
        error: `Could not read the Excel file. ${e instanceof Error ? e.message : String(e)}`,
      };
    }
  }

  private parseWorkbookCandidates(workbook: XLSX.WorkBook): ReturnType<typeof parsePartyListExcelRows> {
    const firstSheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

    let eligibleVoterIds: string[] = [];
    const voterSheetName = workbook.SheetNames.find(
      (name) => name.trim().toLowerCase() === ELIGIBLE_VOTERS_SHEET.toLowerCase()
    );
    if (voterSheetName) {
      const voterSheet = workbook.Sheets[voterSheetName];
      const voterRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(voterSheet, { defval: '' });
      const voterParse = parseEligibleVotersSheet(voterRows);
      if (voterParse.errors.length) {
        return {
          rows: [],
          eligibleVoterIds: [],
          eligibleVotersByOrg: {},
          errors: voterParse.errors,
          warnings: [],
          organizations: [],
        };
      }
      eligibleVoterIds = voterParse.ids;
    }

    return parsePartyListExcelRows(rows, { eligibleVoterIds });
  }

  private async readExcelRows(file: File): Promise<{ rows: Record<string, unknown>[] } | { error: string }> {
    const workbook = await this.readExcelWorkbook(file);
    if ('error' in workbook) {
      return { error: workbook.error };
    }
    const firstSheetName = workbook.workbook.SheetNames[0];
    const sheet = workbook.workbook.Sheets[firstSheetName];
    return { rows: XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' }) };
  }

  private defaultElectionDates(): { startsAt: string; endsAt: string } {
    const today = new Date();
    const end = new Date(today);
    end.setDate(today.getDate() + 14);
    return { startsAt: this.toDateInput(today), endsAt: this.toDateInput(end) };
  }

  private toDateInput(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private resolveOrCreateOrganization(name: string): { org: { id: number; name: string }; created: boolean } {
    const trimmed = name.trim();
    const existing = this.organizationsService.organizations.find(
      (o) => o.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      return { org: existing, created: false };
    }
    const org = this.organizationsService.addOrganization(trimmed);
    return { org, created: true };
  }

  private applyPartyListRowsToEvent(
    eventId: number,
    rows: PartyListRow[],
    warnings: string[],
    meta?: {
      eligibleStudentIds?: string[];
      importedOrganizations?: string[];
      importedFileName?: string;
      replaceSlate?: boolean;
    }
  ): {
    success: boolean;
    positionsCreated: number;
    candidatesAdded: number;
    rowsSkipped: number;
    errors: string[];
  } {
    const event = this.getRawById(eventId);
    if (!event) {
      return { success: false, positionsCreated: 0, candidatesAdded: 0, rowsSkipped: 0, errors: ['Voting event not found.'] };
    }
    if (event.status === 'completed') {
      return { success: false, positionsCreated: 0, candidatesAdded: 0, rowsSkipped: 0, errors: ['Cannot import into a completed election.'] };
    }

    let positionsCreated = 0;
    let candidatesAdded = 0;
    let rowsSkipped = 0;
    const workingEvent: VotingEvent = JSON.parse(JSON.stringify(event)) as VotingEvent;

    if (meta?.replaceSlate) {
      workingEvent.positions = [];
    }

    if (meta?.eligibleStudentIds?.length) {
      workingEvent.eligibleStudentIds = [
        ...new Set(meta.eligibleStudentIds.map((id) => this.studentAuth.normalizeStudentId(id)).filter(Boolean)),
      ];
    }
    if (meta?.importedOrganizations?.length) {
      workingEvent.importedOrganizations = [...meta.importedOrganizations];
    }
    if (meta?.importedFileName) {
      workingEvent.importedFileName = meta.importedFileName;
    }

    const findPosition = (title: string): VotingPosition | undefined =>
      workingEvent.positions.find((p) => p.title.toLowerCase() === title.toLowerCase());

    const ensurePosition = (title: string): VotingPosition => {
      const existing = findPosition(title);
      if (existing) return existing;
      const position: VotingPosition = { id: this.nextEntityId++, title: title.trim(), candidates: [] };
      workingEvent.positions = [...workingEvent.positions, position];
      positionsCreated++;
      return position;
    };

    for (const row of rows) {
      const added = this.addPartyListRowToEvent(workingEvent, row, ensurePosition, warnings);
      if (added) {
        candidatesAdded++;
      } else {
        rowsSkipped++;
      }
    }

    if (candidatesAdded === 0) {
      return { success: false, positionsCreated, candidatesAdded, rowsSkipped, errors: [] };
    }

    this._events = this._events.map((e) => (e.id === eventId ? workingEvent : e));
    this.persist();
    return { success: true, positionsCreated, candidatesAdded, rowsSkipped, errors: [] };
  }

  private addPartyListRowToEvent(
    event: VotingEvent,
    row: PartyListRow,
    ensurePosition: (title: string) => VotingPosition,
    warnings: string[]
  ): boolean {
    const position = ensurePosition(row.position);
    const studentId = row.studentId?.trim();
    if (studentId && position.candidates.some((c) => c.studentId === studentId)) {
      warnings.push(`Skipped duplicate Student ID "${studentId}" for ${position.title}.`);
      return false;
    }
    if (
      !studentId &&
      position.candidates.some((c) => c.name.toLowerCase() === row.name.toLowerCase())
    ) {
      warnings.push(`Skipped duplicate candidate "${row.name}" for ${position.title}.`);
      return false;
    }

    const candidate: VotingCandidate = {
      id: this.nextEntityId++,
      name: row.name.trim(),
      studentId: studentId || undefined,
      partyName: row.partyName?.trim() || undefined,
      platform: row.platform?.trim() || undefined,
      bio: row.platform?.trim() || row.bio?.trim() || undefined,
    };

    position.candidates = [...position.candidates, candidate];
    return true;
  }

  verifyVoterStudentId(
    studentId: string,
    eventId?: number
  ): { valid: boolean; name?: string; error?: string } {
    const id = this.studentAuth.normalizeStudentId(studentId);
    if (!id) return { valid: false, error: 'Enter your Student ID.' };

    if (eventId != null) {
      const event = this.getRawById(eventId);
      if (event?.eligibleStudentIds?.length) {
        const normalizedEligible = event.eligibleStudentIds.map((v) => this.studentAuth.normalizeStudentId(v));
        if (!normalizedEligible.includes(id)) {
          return { valid: false, error: 'You are not on the eligible voter list for this election.' };
        }
      } else if (event) {
        return {
          valid: false,
          error: 'This election has no eligible voter list. Contact the administrator.',
        };
      }
    }

    const account = this.studentAuth.getStudentById(id);
    if (account) {
      return { valid: true, name: this.studentAuth.getFullName(account) };
    }

    const roster = this.sectionsService.findStudentById(id);
    if (roster) {
      return { valid: true, name: roster.name };
    }

    return { valid: false, error: 'Student ID not found in roster or registered accounts.' };
  }

  hasStudentVoted(eventId: number, studentId: string): boolean {
    const id = this.studentAuth.normalizeStudentId(studentId);
    return this._ballots.some((b) => b.votingEventId === eventId && b.studentId === id);
  }

  getBallotForStudent(eventId: number, studentId: string): VoteBallot | undefined {
    const id = this.studentAuth.normalizeStudentId(studentId);
    return this._ballots.find((b) => b.votingEventId === eventId && b.studentId === id);
  }

  castVote(input: {
    votingEventId: number;
    studentId: string;
    studentName: string;
    selections: Record<number, number>;
    selfieDataUrl: string;
  }): { success: boolean; error?: string } {
    const event = this.getById(input.votingEventId);
    if (!event) return { success: false, error: 'Voting event not found.' };
    if (!event.published) return { success: false, error: 'This election is not published yet.' };
    if (event.status !== 'active') {
      return { success: false, error: 'Voting is only allowed while the election is active.' };
    }

    const studentId = this.studentAuth.normalizeStudentId(input.studentId);
    const verification = this.verifyVoterStudentId(studentId, input.votingEventId);
    if (!verification.valid) return { success: false, error: verification.error };

    if (this.hasStudentVoted(input.votingEventId, studentId)) {
      return { success: false, error: 'You have already voted in this election.' };
    }

    if (!input.selfieDataUrl?.startsWith('data:image/')) {
      return { success: false, error: 'A verification selfie is required.' };
    }

    const selections: Record<string, number> = {};
    for (const position of event.positions) {
      const candidateId = input.selections[position.id];
      if (!candidateId) {
        return { success: false, error: `Select a candidate for ${position.title}.` };
      }
      const valid = position.candidates.some((c) => c.id === candidateId);
      if (!valid) {
        return { success: false, error: `Invalid candidate for ${position.title}.` };
      }
      selections[String(position.id)] = candidateId;
    }

    const ballot: VoteBallot = {
      id: `ballot-${input.votingEventId}-${studentId}-${Date.now()}`,
      votingEventId: input.votingEventId,
      studentId,
      studentName: input.studentName.trim() || verification.name || studentId,
      selections,
      selfieDataUrl: input.selfieDataUrl,
      votedAt: new Date().toISOString(),
    };

    this._ballots = [ballot, ...this._ballots];
    this.persist();
    this.audit.addEntry('Student cast vote', `${ballot.studentName} (${studentId}) — ${event.title}`);
    return { success: true };
  }

  getResults(eventId: number): PositionResult[] {
    const event = this.getRawById(eventId);
    if (!event) return [];
    const ballots = this._ballots.filter((b) => b.votingEventId === eventId);

    return event.positions.map((position) => {
      const tallies = new Map<number, number>();
      for (const candidate of position.candidates) {
        tallies.set(candidate.id, 0);
      }
      for (const ballot of ballots) {
        const pick = ballot.selections[String(position.id)];
        if (pick != null && tallies.has(pick)) {
          tallies.set(pick, (tallies.get(pick) ?? 0) + 1);
        }
      }

      const candidates = position.candidates
        .map((c) => ({
          candidateId: c.id,
          name: c.name,
          studentId: c.studentId,
          votes: tallies.get(c.id) ?? 0,
        }))
        .sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name));

      const top = candidates[0];
      const tied =
        top && candidates.filter((c) => c.votes === top.votes && c.votes > 0).length > 1;
      const winnerCandidateId = tied ? undefined : top?.votes ? top.candidateId : undefined;

      return {
        positionId: position.id,
        positionTitle: position.title,
        candidates,
        winnerCandidateId: position.winnerCandidateId ?? winnerCandidateId,
        winnerName: position.winnerCandidateId
          ? position.candidates.find((c) => c.id === position.winnerCandidateId)?.name
          : winnerCandidateId
            ? position.candidates.find((c) => c.id === winnerCandidateId)?.name
            : undefined,
      };
    });
  }

  getTotalBallots(eventId: number): number {
    return this._ballots.filter((b) => b.votingEventId === eventId).length;
  }

  getBallotsForEvent(eventId: number): VoteBallot[] {
    return this._ballots
      .filter((b) => b.votingEventId === eventId)
      .sort((a, b) => b.votedAt.localeCompare(a.votedAt));
  }

  canEditEvent(eventId: number): boolean {
    const event = this.getRawById(eventId);
    return !!event && event.status !== 'completed';
  }

  getPublishRequirements(eventId: number): { label: string; met: boolean; required: boolean }[] {
    const event = this.getRawById(eventId);
    if (!event) return [];

    const hasDates = !!event.startsAt && !!event.endsAt && event.endsAt >= event.startsAt;
    const hasPositions = event.positions.length > 0;
    const allPositionsHaveCandidates = event.positions.every((p) => p.candidates.length > 0);
    const orgExists = !!this.organizationsService.getById(event.organizationId);
    const hasEligibleVoters = (event.eligibleStudentIds?.length ?? 0) > 0;

    return [
      { label: 'Organization selected', met: orgExists, required: true },
      { label: 'Election title set', met: !!event.title.trim(), required: true },
      { label: 'Valid voting dates', met: hasDates, required: true },
      { label: 'At least one position', met: hasPositions, required: true },
      { label: 'Every position has a candidate', met: allPositionsHaveCandidates, required: true },
      { label: 'Eligible voter list uploaded', met: hasEligibleVoters, required: true },
    ];
  }

  isReadyToPublish(eventId: number): boolean {
    return this.getPublishRequirements(eventId)
      .filter((r) => r.required)
      .every((r) => r.met);
  }

  finalizeElection(eventId: number): { success: boolean; error?: string } {
    const event = this.getRawById(eventId);
    if (!event) return { success: false, error: 'Voting event not found.' };
    if (event.status === 'completed') return { success: false, error: 'Election already finalized.' };
    if (!event.published) return { success: false, error: 'Publish the election before finalizing.' };

    const results = this.getResults(eventId);
    const org = this.organizationsService.getById(event.organizationId);
    const orgName = org?.name ?? `Org #${event.organizationId}`;
    const academicYear = this.getAcademicYearForDate(new Date());
    const finalizedAt = new Date().toISOString();

    const winners: { position: VotingPosition; candidate: VotingCandidate; votes: number }[] = [];
    for (const result of results) {
      if (!result.winnerCandidateId) {
        return {
          success: false,
          error: `Cannot finalize: no clear winner for "${result.positionTitle}" (tie or no votes).`,
        };
      }
      const position = event.positions.find((p) => p.id === result.positionId);
      const candidate = position?.candidates.find((c) => c.id === result.winnerCandidateId);
      const votes = result.candidates.find((c) => c.candidateId === result.winnerCandidateId)?.votes ?? 0;
      if (!position || !candidate) {
        return { success: false, error: `Missing winner data for "${result.positionTitle}".` };
      }
      winners.push({ position, candidate, votes });
    }

    for (const { position, candidate } of winners) {
      this.applyWinnerToOfficers(event.organizationId, orgName, position.title, candidate);
    }

    const historyRecord: ElectionHistoryRecord = {
      id: `hist-${eventId}-${Date.now()}`,
      votingEventId: eventId,
      title: event.title,
      organizationId: event.organizationId,
      organizationName: orgName,
      finalizedAt,
      academicYear,
      results: winners.map(({ position, candidate, votes }) => ({
        position: position.title,
        winnerName: candidate.name,
        winnerStudentId: candidate.studentId,
        voteCount: votes,
      })),
    };

    this._history = [historyRecord, ...this._history];

    this._events = this._events.map((e) => {
      if (e.id !== eventId) return e;
      const positions = e.positions.map((p) => {
        const winner = winners.find((w) => w.position.id === p.id);
        return winner ? { ...p, winnerCandidateId: winner.candidate.id } : p;
      });
      return {
        ...e,
        positions,
        status: 'completed' as VotingEventStatus,
        finalizedAt,
        academicYear,
      };
    });

    this.persist();
    this.audit.addEntry('Finalized election results', `${event.title} (${orgName})`);
    return { success: true };
  }

  getStatusLabel(status: VotingEventStatus): string {
    const labels: Record<VotingEventStatus, string> = {
      upcoming: 'Upcoming',
      active: 'Active',
      closed: 'Closed',
      completed: 'Completed',
    };
    return labels[status];
  }

  getAdminElectionStatus(event: VotingEvent): AdminElectionStatus {
    if (event.status === 'completed' || event.status === 'closed') return 'Closed';
    if (!event.published) return 'Draft';
    return 'Published';
  }

  getAdminStatusLabel(event: VotingEvent): string {
    return this.getAdminElectionStatus(event);
  }

  buildStudentPortalUrl(eventId: number, origin?: string): string {
    const event = this.getRawById(eventId);
    if (!event?.published) return '';
    const qrToken = event.qrToken || this.ensureQrToken(eventId);
    if (!qrToken) return '';
    const base =
      origin?.replace(/\/+$/, '') ||
      (typeof window !== 'undefined' ? window.location.origin.replace(/\/+$/, '') : '');
    if (!base) return '';
    const params = new URLSearchParams({
      eventId: String(eventId),
      token: qrToken,
    });
    return `${base}/voting?${params.toString()}`;
  }

  resolveStudentPortalEvent(
    eventId: number,
    token?: string
  ): { valid: boolean; event?: VotingEvent; error?: string } {
    const event = this.getById(eventId);
    if (!event) return { valid: false, error: 'Voting event not found.' };
    if (!event.published) return { valid: false, error: 'This election has not been published yet.' };

    const raw = this.getRawById(eventId);
    if (token?.trim()) {
      if (!raw?.qrToken || raw.qrToken !== token.trim()) {
        return { valid: false, error: 'Invalid or expired voting link.' };
      }
    } else if (raw?.qrToken) {
      return { valid: false, error: 'Please scan the official election QR code to vote.' };
    }

    return { valid: true, event };
  }

  getStudentVotingAvailability(event: VotingEvent): {
    canVote: boolean;
    label: 'Active' | 'Closed' | 'Upcoming';
    message?: string;
  } {
    if (event.status === 'completed' || event.status === 'closed') {
      return { canVote: false, label: 'Closed', message: 'Voting for this election is closed.' };
    }
    if (event.status === 'upcoming') {
      return { canVote: false, label: 'Upcoming', message: 'Voting has not started yet.' };
    }
    return { canVote: true, label: 'Active' };
  }

  private generateQrToken(eventId: number): string {
    const rand =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    return `vt-${eventId}-${rand}`;
  }

  ensureQrToken(eventId: number): string | undefined {
    const event = this.getRawById(eventId);
    if (!event?.published) return undefined;
    if (event.qrToken) return event.qrToken;
    const qrToken = this.generateQrToken(eventId);
    this._events = this._events.map((e) => (e.id === eventId ? { ...e, qrToken } : e));
    this.persist();
    return qrToken;
  }

  private applyWinnerToOfficers(
    organizationId: number,
    organizationName: string,
    positionTitle: string,
    candidate: VotingCandidate
  ): void {
    const existing = this.officersService
      .getOfficersByOrgId(organizationId)
      .find((o) => o.position.toLowerCase() === positionTitle.toLowerCase());

    if (existing) {
      if (existing.studentId && candidate.studentId && existing.studentId === candidate.studentId) {
        this.officersService.updateOfficer(existing.id, {
          name: candidate.name,
          profilePictureUrl: candidate.photoUrl ?? existing.profilePictureUrl,
        });
        return;
      }
      this.officersService.removeOfficer(existing.id, organizationName);
    }

    const roster = candidate.studentId ? this.sectionsService.findStudentById(candidate.studentId) : null;
    const sectionCode = roster?.section ?? '';
    const yearLevel = sectionCode ? sectionCode.charAt(0) : '1';
    const section = sectionCode.length > 1 ? sectionCode.slice(1) : 'A';
    const account = candidate.studentId ? this.studentAuth.getStudentById(candidate.studentId) : null;

    const nextId = this.getNextOfficerId();
    const officer: Officer = {
      id: nextId,
      name: candidate.name,
      position: positionTitle,
      email: account?.gmail || `${(candidate.studentId || candidate.name).replace(/\s+/g, '.').toLowerCase()}@trackit.local`,
      yearLevel,
      section,
      attendanceCount: 0,
      dailyAttendanceCount: 0,
      organizationId,
      studentId: candidate.studentId,
      phone: account?.phone,
      profilePictureUrl: candidate.photoUrl,
      bio: candidate.bio,
      startedAt: new Date().toISOString(),
    };

    this.officersService.addOfficer(officer);
  }

  private getNextOfficerId(): number {
    const ids = this.officersService.officers.map((o) => o.id);
    return ids.length ? Math.max(...ids) + 1 : 1;
  }

  private withResolvedStatus(event: VotingEvent): VotingEvent {
    if (event.status === 'completed' || event.status === 'closed') {
      return { ...event };
    }
    if (!event.published) {
      return { ...event, status: 'upcoming' };
    }
    const computed = this.computeStatusFromDates(event.startsAt, event.endsAt, event.published);
    return { ...event, status: computed };
  }

  private computeStatusFromDates(startsAt: string, endsAt: string, published: boolean): VotingEventStatus {
    if (!published) return 'upcoming';
    const now = Date.now();
    const start = new Date(`${startsAt}T00:00:00`).getTime();
    const end = new Date(`${endsAt}T23:59:59`).getTime();
    if (now < start) return 'upcoming';
    if (now > end) return 'closed';
    return 'active';
  }

  private patchEvent(eventId: number, updater: (event: VotingEvent) => VotingEvent): void {
    this._events = this._events.map((e) => (e.id === eventId ? updater(e) : e));
    this.persist();
  }

  private getAcademicYearForDate(date: Date): string {
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const startYear = month >= 6 ? year : year - 1;
    return `${startYear}-${startYear + 1}`;
  }

  private load(): void {
    try {
      const eventsRaw = localStorage.getItem(EVENTS_KEY);
      if (eventsRaw) {
        const parsed = JSON.parse(eventsRaw) as VotingEvent[];
        if (Array.isArray(parsed)) {
          this._events = parsed;
          this.nextEventId = parsed.length ? Math.max(...parsed.map((e) => e.id), 0) + 1 : 1;
          const entityIds: number[] = [];
          for (const e of parsed) {
            for (const p of e.positions) {
              entityIds.push(p.id);
              for (const c of p.candidates) {
                entityIds.push(c.id);
              }
            }
          }
          this.nextEntityId = entityIds.length ? Math.max(...entityIds, 0) + 1 : 100;
        }
      }
    } catch {}

    try {
      const ballotsRaw = localStorage.getItem(BALLOTS_KEY);
      if (ballotsRaw) {
        const parsed = JSON.parse(ballotsRaw) as VoteBallot[];
        if (Array.isArray(parsed)) this._ballots = parsed;
      }
    } catch {}

    try {
      const historyRaw = localStorage.getItem(HISTORY_KEY);
      if (historyRaw) {
        const parsed = JSON.parse(historyRaw) as ElectionHistoryRecord[];
        if (Array.isArray(parsed)) this._history = parsed;
      }
    } catch {}
  }

  private persist(): void {
    try {
      localStorage.setItem(EVENTS_KEY, JSON.stringify(this._events));
      localStorage.setItem(BALLOTS_KEY, JSON.stringify(this._ballots));
      localStorage.setItem(HISTORY_KEY, JSON.stringify(this._history));
      this.changed.next();
    } catch {}
  }
}
