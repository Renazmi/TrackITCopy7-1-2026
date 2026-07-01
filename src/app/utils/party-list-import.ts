export const VOTING_EXCEL_COLUMN_REQUIREMENTS = [
  'Required columns: Organization Name (or Organization), Name, Position',
  'Optional columns: Platform, Student ID, Party',
  'Optional sheet: Eligible Voters (column: Student ID)',
  'Voter-only rows: Organization + Student ID with empty Name and Position',
  'File type: Excel (.xlsx only)',
] as const;

/** @deprecated Use VOTING_EXCEL_COLUMN_REQUIREMENTS */
export const FULL_SLATE_COLUMN_REQUIREMENTS = VOTING_EXCEL_COLUMN_REQUIREMENTS;

/** @deprecated Use VOTING_EXCEL_COLUMN_REQUIREMENTS */
export const PARTY_LIST_COLUMN_REQUIREMENTS = VOTING_EXCEL_COLUMN_REQUIREMENTS;

/** Preferred header labels shown in the upload modal. */
export const VOTING_EXCEL_REQUIRED_COLUMNS = [
  'Organization Name (or Organization)',
  'Name',
  'Position',
] as const;

export const VOTING_EXCEL_OPTIONAL_COLUMNS = ['Platform', 'Student ID', 'Party'] as const;

const ELIGIBLE_VOTERS_SHEET = 'Eligible Voters';
const ELIGIBLE_VOTER_COLUMN = 'Student ID';

const COLUMN_ALIASES = {
  organization: ['organization name', 'organization', 'org', 'org name'],
  name: ['name', 'candidate name', 'full name', 'candidate', 'student name'],
  position: ['position', 'office', 'role', 'position title'],
  platform: ['platform', 'bio', 'description', 'remarks'],
  studentId: ['student id', 'studentid', 'student id number', 'id'],
  party: ['party', 'party list', 'party name', 'slate', 'team', 'partylist'],
} as const;

export { ELIGIBLE_VOTERS_SHEET };

export interface PartyListRow {
  organization?: string;
  position: string;
  name: string;
  studentId?: string;
  partyName?: string;
  bio?: string;
  platform?: string;
}

export interface PartyListParseResult {
  rows: PartyListRow[];
  eligibleVoterIds: string[];
  eligibleVotersByOrg: Record<string, string[]>;
  errors: string[];
  warnings: string[];
  organizations: string[];
}

function normalizeKey(key: string): string {
  return String(key ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Excel renames duplicate headers as Organization_1, Name_2, etc. */
function normalizeHeaderForMatch(header: string): string {
  return normalizeKey(String(header ?? '').replace(/_\d+$/, ''));
}

function findColumn(headers: string[], aliases: readonly string[]): string | null {
  for (const alias of aliases) {
    const match = headers.find((h) => normalizeHeaderForMatch(h) === alias);
    if (match) return match;
  }
  return null;
}

function isRowEmpty(row: Record<string, unknown>, columns: string[]): boolean {
  return columns.every((col) => !String(row[col] ?? '').trim());
}

function cell(row: Record<string, unknown>, col: string | null): string {
  if (!col) return '';
  return String(row[col] ?? '').trim();
}

export function isPartyListExcelFile(file: File): boolean {
  return file.name.trim().toLowerCase().endsWith('.xlsx');
}

/** @deprecated Use isPartyListExcelFile */
export function isVotingExcelFile(file: File): boolean {
  return isPartyListExcelFile(file);
}

export function validateVotingExcelHeaders(headers: string[]): string[] {
  const trimmed = headers.filter((h) => String(h ?? '').trim());

  if (!trimmed.length) {
    return ['The Excel file has no column headers.'];
  }

  const errors: string[] = [];

  if (!findColumn(trimmed, COLUMN_ALIASES.organization)) {
    errors.push('Missing required column: Organization Name (or Organization).');
  }
  if (!findColumn(trimmed, COLUMN_ALIASES.name)) {
    errors.push('Missing required column: Name.');
  }
  if (!findColumn(trimmed, COLUMN_ALIASES.position)) {
    errors.push('Missing required column: Position.');
  }

  return errors;
}

export function parseEligibleVotersSheet(rows: Record<string, unknown>[]): { ids: string[]; errors: string[] } {
  if (!rows.length) {
    return { ids: [], errors: [] };
  }

  const headers = Object.keys(rows[0] ?? {});
  const studentIdCol = findColumn(headers, COLUMN_ALIASES.studentId);
  if (!studentIdCol) {
    return {
      ids: [],
      errors: [`Sheet "${ELIGIBLE_VOTERS_SHEET}" must include a "${ELIGIBLE_VOTER_COLUMN}" column.`],
    };
  }

  const ids: string[] = [];
  const errors: string[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const id = cell(row, studentIdCol);
    if (!id) {
      if (!isRowEmpty(row, headers)) {
        errors.push(`Eligible Voters row ${i + 2}: Student ID is required.`);
      }
      continue;
    }
    ids.push(id);
  }

  return { ids, errors };
}

export function parsePartyListExcelRows(
  rows: Record<string, unknown>[],
  options?: { requireOrganization?: boolean; eligibleVoterIds?: string[] }
): PartyListParseResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const parsed: PartyListRow[] = [];
  const eligibleFromRows: string[] = [...(options?.eligibleVoterIds ?? [])];
  const eligibleVotersByOrg: Record<string, string[]> = {};
  const organizations = new Set<string>();

  const addEligibleVoter = (org: string, id: string): void => {
    const key = org.trim();
    if (!key) {
      eligibleFromRows.push(id);
      return;
    }
    organizations.add(key);
    const list = eligibleVotersByOrg[key] ?? [];
    list.push(id);
    eligibleVotersByOrg[key] = list;
    eligibleFromRows.push(id);
  };

  if (!rows.length) {
    return {
      rows: [],
      eligibleVoterIds: [],
      eligibleVotersByOrg: {},
      errors: ['No rows found in the first sheet.'],
      warnings,
      organizations: [],
    };
  }

  const headers = Object.keys(rows[0] ?? {});
  const headerErrors = validateVotingExcelHeaders(headers);
  if (headerErrors.length) {
    return {
      rows: [],
      eligibleVoterIds: [],
      eligibleVotersByOrg: {},
      errors: headerErrors,
      warnings,
      organizations: [],
    };
  }

  const orgCol = findColumn(headers, COLUMN_ALIASES.organization)!;
  const nameCol = findColumn(headers, COLUMN_ALIASES.name)!;
  const positionCol = findColumn(headers, COLUMN_ALIASES.position)!;
  const platformCol = findColumn(headers, COLUMN_ALIASES.platform);
  const studentIdCol = findColumn(headers, COLUMN_ALIASES.studentId);
  const partyCol = findColumn(headers, COLUMN_ALIASES.party);

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const organizationName = cell(row, orgCol);
    const name = cell(row, nameCol);
    const position = cell(row, positionCol);
    const platform = cell(row, platformCol);
    const studentId = cell(row, studentIdCol);
    const partyName = cell(row, partyCol);

    if (isRowEmpty(row, [orgCol, nameCol, positionCol, platformCol, studentIdCol, partyCol].filter(Boolean) as string[])) {
      continue;
    }

    const isVoterOnly = !name && !position && !!studentId;
    const isCandidate = !!name || !!position;

    if (isVoterOnly) {
      if (!organizationName) {
        errors.push(`Row ${i + 2}: Organization is required for eligible voter rows.`);
        continue;
      }
      organizations.add(organizationName);
      addEligibleVoter(organizationName, studentId);
      continue;
    }

    if (!isCandidate) {
      errors.push(`Row ${i + 2}: each row must include candidate data (Name and Position) or a voter Student ID.`);
      continue;
    }

    if (!organizationName) {
      errors.push(`Row ${i + 2}: Organization is required.`);
      continue;
    }
    if (!name) {
      errors.push(`Row ${i + 2}: Name is required.`);
      continue;
    }
    if (!position) {
      errors.push(`Row ${i + 2}: Position is required.`);
      continue;
    }

    organizations.add(organizationName);
    parsed.push({
      organization: organizationName,
      position,
      name,
      studentId: studentId || undefined,
      partyName: partyName || undefined,
      platform: platform || undefined,
      bio: platform || partyName || undefined,
    });
  }

  if (!parsed.length && !errors.length) {
    errors.push('No valid candidate rows found. Add rows with Organization, Name, and Position.');
  }

  const eligibleVoterIds = [...new Set(eligibleFromRows.map((id) => id.trim()).filter(Boolean))];
  for (const key of Object.keys(eligibleVotersByOrg)) {
    eligibleVotersByOrg[key] = [...new Set(eligibleVotersByOrg[key].map((id) => id.trim()).filter(Boolean))];
  }

  return {
    rows: parsed,
    eligibleVoterIds,
    eligibleVotersByOrg,
    errors,
    warnings,
    organizations: [...organizations],
  };
}

export function groupPartyListRowsByOrganization(rows: PartyListRow[]): Map<string, PartyListRow[]> {
  const groups = new Map<string, PartyListRow[]>();
  for (const row of rows) {
    const key = (row.organization ?? '').trim() || '__default__';
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }
  return groups;
}
