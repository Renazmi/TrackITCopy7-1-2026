import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import { isExcelFilename, parseStudentListFilename } from '../utils/student-list-filename';
import {
  columnImportFailure,
  emptyImportResult,
  excelTypeImportFailure,
  filenameImportFailure,
  ImportFailure,
  StudentImportResult,
  STUDENT_IMPORT_COLUMN_REQUIREMENTS,
} from '../utils/student-import-feedback';

export interface SectionItem {
  /** e.g. 1A, 2B, 4D */
  code: string;
  year: number;
  section: string;
}

export interface RosterStudent {
  name: string;
  studentId: string;
  section: string;
}

const YEARS = [1, 2, 3, 4] as const;
const SECTION_LETTERS = ['A', 'B', 'C', 'D'] as const;
const STORAGE_KEY_ROSTER = 'trackit_section_roster';
const STORAGE_KEY_SECTION_TOTALS = 'trackit_section_totals';
const STORAGE_KEY_SECTIONS = 'trackit_sections';
const TEST_STUDENT_ID = '201172223';
const TEST_STUDENT_NAME = 'Lance Enri B Diamzon';

/** Default roster entries for signup testing (includes requested ID). */
const DEFAULT_ROSTER_SEED: RosterStudent[] = [
  { studentId: TEST_STUDENT_ID, name: TEST_STUDENT_NAME, section: '1A' },
  { studentId: '201172224', name: 'Renaz Mi', section: '3B' },
  { studentId: '2021-00341', name: 'Althea Reyes', section: '3D' },
  { studentId: '2022-00201', name: 'Maria Alvarez', section: '2A' },
  { studentId: '2025-01001', name: 'Andrea Cruz', section: '1A' },
  { studentId: '2025-02001', name: 'Isabella Ramos', section: '2A' },
  { studentId: 'DEMO202601', name: 'Demo Attendee', section: '1A' },
];

/** Default sections: 1A through 4D */
function defaultSectionCodes(): string[] {
  const codes: string[] = [];
  for (const y of YEARS) {
    for (const s of SECTION_LETTERS) {
      codes.push(String(y) + s);
    }
  }
  return codes;
}

@Injectable({ providedIn: 'root' })
export class SectionsService {
  /** Section codes (e.g. 1A, 1B, ... 4D). Admin can add/remove. */
  private _sections: SectionItem[] = this.buildSectionList(defaultSectionCodes());

  /** Total students per section from uploaded Excel. sectionCode -> count */
  private _sectionTotals = new Map<string, number>();

  /** Full roster per section (from Excel). sectionCode -> students */
  private _roster = new Map<string, RosterStudent[]>();

  constructor() {
    this.loadPersistedSections();
    this.loadPersistedRoster();
    if (this._roster.size === 0) {
      this.applyRosterMap(this.buildRosterMapFromList(DEFAULT_ROSTER_SEED));
    }
    this.ensureSeededRosterStudents();
    this.persistRoster();
  }

  /** Ensures default roster entries exist (merged on each load). */
  private ensureSeededRosterStudents(): void {
    for (const seed of DEFAULT_ROSTER_SEED) {
      const studentId = seed.studentId.trim();
      const section = (seed.section || '1A').trim().toUpperCase();
      const existing = this.findRosterStudentById(studentId);

      if (existing) {
        const code = (existing.section || section).trim().toUpperCase();
        const list = [...(this._roster.get(code) ?? [])];
        const idx = list.findIndex((s) => s.studentId.trim() === studentId);
        if (idx >= 0 && list[idx].name !== seed.name) {
          list[idx] = { ...list[idx], name: seed.name };
          this._roster.set(code, list);
        }
        continue;
      }

      const list = [...(this._roster.get(section) ?? [])];
      list.push({ studentId, name: seed.name, section });
      this._roster.set(section, list);
      this._sectionTotals.set(section, list.length);
    }
  }

  private buildRosterMapFromList(students: RosterStudent[]): Map<string, RosterStudent[]> {
    const map = new Map<string, RosterStudent[]>();
    for (const s of students) {
      const code = (s.section || '1A').trim().toUpperCase();
      const list = map.get(code) ?? [];
      list.push({ ...s, section: code, studentId: s.studentId.trim() });
      map.set(code, list);
    }
    return map;
  }

  private loadPersistedSections(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_SECTIONS);
      if (!raw) return;
      const codes = JSON.parse(raw) as string[];
      if (Array.isArray(codes) && codes.length > 0) {
        this._sections = this.buildSectionList(codes);
      }
    } catch {
      // keep defaults
    }
  }

  private persistSections(): void {
    try {
      localStorage.setItem(
        STORAGE_KEY_SECTIONS,
        JSON.stringify(this._sections.map((s) => s.code))
      );
    } catch {
      // ignore quota errors
    }
  }

  private loadPersistedRoster(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_ROSTER);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, RosterStudent[]>;
      if (!parsed || typeof parsed !== 'object') return;
      this._roster = new Map(Object.entries(parsed));
      const totalsRaw = localStorage.getItem(STORAGE_KEY_SECTION_TOTALS);
      if (totalsRaw) {
        const totals = JSON.parse(totalsRaw) as Record<string, number>;
        Object.entries(totals).forEach(([code, n]) => this._sectionTotals.set(code, n));
      }
    } catch {
      this._roster = new Map();
    }
  }

  private persistRoster(): void {
    try {
      const obj: Record<string, RosterStudent[]> = {};
      this._roster.forEach((students, code) => {
        obj[code] = students;
      });
      localStorage.setItem(STORAGE_KEY_ROSTER, JSON.stringify(obj));
      const totals: Record<string, number> = {};
      this._sectionTotals.forEach((n, code) => {
        totals[code] = n;
      });
      localStorage.setItem(STORAGE_KEY_SECTION_TOTALS, JSON.stringify(totals));
    } catch {
      // ignore quota errors
    }
  }

  private applyRosterMap(map: Map<string, RosterStudent[]>): void {
    this._roster = map;
    this._sectionTotals.clear();
    map.forEach((students, code) => this._sectionTotals.set(code, students.length));
  }

  /** Lookup student by ID (trimmed, case-sensitive ID match). */
  findRosterStudentById(studentId: string): RosterStudent | null {
    const id = studentId.trim();
    if (!id) return null;
    return this.getAllRosterStudents().find((s) => s.studentId.trim() === id) ?? null;
  }

  private buildSectionList(codes: string[]): SectionItem[] {
    return codes.map((code) => {
      const year = parseInt(code.slice(0, 1), 10);
      const section = code.slice(1) || '';
      return { code, year: isNaN(year) ? 1 : year, section };
    }).sort((a, b) => a.code.localeCompare(b.code));
  }

  get sections(): SectionItem[] {
    return [...this._sections];
  }

  get sectionCodes(): string[] {
    return this._sections.map((s) => s.code);
  }

  /** Total students in section (from uploaded roster). */
  getSectionTotal(sectionCode: string): number {
    return this._sectionTotals.get(sectionCode) ?? 0;
  }

  /** Students enrolled in a section (from uploaded Excel). */
  getStudentsBySection(sectionCode: string): RosterStudent[] {
    return this.getRosterBySection(sectionCode);
  }

  /** Number of enrolled students in a section. */
  getStudentCount(sectionCode: string): number {
    return this.getRosterCount(sectionCode);
  }

  /** All enrolled students across sections. */
  getAllSectionStudents(): RosterStudent[] {
    return this.getAllRosterStudents();
  }

  /** Lookup enrolled student by ID. */
  findStudentById(studentId: string): RosterStudent | null {
    return this.findRosterStudentById(studentId);
  }

  /** Students in section from uploaded Excel. */
  getRosterBySection(sectionCode: string): RosterStudent[] {
    return [...(this._roster.get(sectionCode) ?? [])];
  }

  /** Count of roster students in a section. */
  getRosterCount(sectionCode: string): number {
    return this._roster.get(sectionCode)?.length ?? 0;
  }

  /** All roster students (for lookup by studentId etc.). */
  getAllRosterStudents(): RosterStudent[] {
    const list: RosterStudent[] = [];
    this._roster.forEach((students) => list.push(...students));
    return list;
  }

  /** Add section; year can be any number, sectionLetter any string (e.g. "A", "B", "1"). */
  addSection(year: number | string, sectionLetter: string): void {
    const y = typeof year === 'string' ? parseInt(year.trim(), 10) : year;
    if (isNaN(y) || y < 1) return;
    const letter = String(sectionLetter || '').trim().toUpperCase();
    if (!letter) return;
    const code = String(y) + letter;
    if (this._sections.some((s) => s.code === code)) return;
    this._sections.push({
      code,
      year: y,
      section: letter
    });
    this._sections.sort((a, b) => a.code.localeCompare(b.code));
    this.persistSections();
  }

  removeSection(code: string): void {
    const norm = code.trim().toUpperCase();
    this._sections = this._sections.filter((s) => s.code !== norm);
    this._sectionTotals.delete(norm);
    this._roster.delete(norm);
    this.persistRoster();
    this.persistSections();
  }

  /** Build section code from year + letter without saving. */
  previewSectionCode(year: number | string, sectionLetter: string): string | null {
    const y = typeof year === 'string' ? parseInt(year.trim(), 10) : year;
    if (isNaN(y)) return null;
    const letter = String(sectionLetter || '').trim().toUpperCase();
    if (!letter) return null;
    return String(y) + letter;
  }

  sectionExists(code: string): boolean {
    const norm = code.trim().toUpperCase();
    return this._sections.some((s) => s.code === norm);
  }

  /**
   * Import multiple Excel files in one operation. Each filename must follow
   * "First Year 1A.xlsx" (year label + section code). Sections are created if missing.
   */
  async loadFromExcelFiles(files: File[]): Promise<StudentImportResult> {
    const result = emptyImportResult();

    if (files.length === 0) {
      result.failures.push(
        filenameImportFailure('(no file)', 'No Excel files were selected.')
      );
      return result;
    }

    for (const file of files) {
      const fileResult = await this.loadFromExcelForSection(file, '', file.name, true);
      result.totalStudents += fileResult.totalStudents;
      result.importedFiles += fileResult.importedFiles;
      result.successes.push(...fileResult.successes);
      result.failures.push(...fileResult.failures);
      for (const code of fileResult.sectionsUpdated) {
        if (!result.sectionsUpdated.includes(code)) {
          result.sectionsUpdated.push(code);
        }
      }
    }

    result.sectionsUpdated.sort();
    return result;
  }

  private ensureSection(sectionCode: string, year: number): void {
    if (this.sectionExists(sectionCode)) return;
    const letter = sectionCode.slice(1);
    if (!letter) return;
    this.addSection(year, letter);
  }

  private parseExcelRows(arrayBuffer: ArrayBuffer): {
    students: RosterStudent[];
    failure: ImportFailure | null;
  } {
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return {
        students: [],
        failure: columnImportFailure('(file)', ['The Excel file has no sheets.'], []),
      };
    }

    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

    const normalizeKey = (key: string) => String(key || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const findColumn = (row: Record<string, unknown>, possibleNames: string[]): string | null => {
      const keys = Object.keys(row).map((k) => normalizeKey(k));
      for (const name of possibleNames) {
        const n = normalizeKey(name);
        const idx = keys.findIndex((k) => k === n || k.includes(n));
        if (idx !== -1) return Object.keys(row)[idx];
      }
      return null;
    };

    if (rows.length === 0) {
      return {
        students: [],
        failure: columnImportFailure('(file)', ['The first sheet has no student rows.'], []),
      };
    }

    const foundColumns = Object.keys(rows[0]).map((key) => String(key).trim()).filter(Boolean);
    const nameCol = findColumn(rows[0], ['Name', 'Student Name', 'StudentName', 'Full Name']);
    const idCol = findColumn(rows[0], ['Student ID', 'StudentID', 'ID', 'Student Id']);

    const issues: string[] = [];
    if (!nameCol) {
      issues.push('Missing required column: Name.');
    }
    if (!idCol) {
      issues.push('Missing required column: Student ID.');
    }
    if (issues.length > 0) {
      return {
        students: [],
        failure: columnImportFailure('(file)', issues, foundColumns),
      };
    }

    const students: RosterStudent[] = [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const name = String(row[nameCol!] ?? '').trim();
      const studentId = String(row[idCol!] ?? '').trim();
      if (!name && !studentId) continue;
      students.push({
        name: name || '—',
        studentId: studentId || `ROW-${i + 2}`,
        section: '',
      });
    }

    if (students.length === 0) {
      return {
        students: [],
        failure: columnImportFailure(
          '(file)',
          ['No student rows found. Each row must include Name and Student ID.'],
          foundColumns
        ),
      };
    }

    return { students, failure: null };
  }

  /**
   * Parse Excel file and assign all students to a single section.
   * Required columns: Name, Student ID.
   * When resolveSectionFromFilename is true, sectionCode is derived from the filename.
   */
  async loadFromExcelForSection(
    file: File,
    sectionCode = '',
    fileLabel?: string,
    resolveSectionFromFilename = false
  ): Promise<StudentImportResult> {
    const result = emptyImportResult();
    const fileName = fileLabel ?? file.name;

    if (!isExcelFilename(fileName)) {
      result.failures.push(
        resolveSectionFromFilename
          ? filenameImportFailure(fileName, 'Only Excel files (.xlsx or .xls) can be imported.')
          : excelTypeImportFailure(fileName)
      );
      return result;
    }

    let sectionCodeNorm = sectionCode.trim().toUpperCase();

    if (resolveSectionFromFilename) {
      const parsed = parseStudentListFilename(fileName);
      if (!parsed.ok) {
        result.failures.push(filenameImportFailure(fileName, parsed.error));
        return result;
      }
      sectionCodeNorm = parsed.data.sectionCode;
      this.ensureSection(sectionCodeNorm, parsed.data.year);
    }

    if (!sectionCodeNorm) {
      result.failures.push(
        filenameImportFailure(fileName, 'No target section was provided for this file.')
      );
      return result;
    }

    if (!this._sections.some((s) => s.code === sectionCodeNorm)) {
      result.failures.push(
        filenameImportFailure(
          fileName,
          `Section "${sectionCodeNorm}" does not exist. Add it under Year & Section first.`
        )
      );
      return result;
    }

    try {
      const arrayBuffer = await file.arrayBuffer();
      const parsed = this.parseExcelRows(arrayBuffer);
      if (parsed.failure) {
        result.failures.push({
          ...parsed.failure,
          fileName,
          requirements: parsed.failure.requirements.length
            ? parsed.failure.requirements
            : [...STUDENT_IMPORT_COLUMN_REQUIREMENTS],
        });
        return result;
      }

      const students = parsed.students.map((student) => ({
        ...student,
        section: sectionCodeNorm,
      }));

      this._sectionTotals.set(sectionCodeNorm, students.length);
      this._roster.set(sectionCodeNorm, students);
      this.persistRoster();

      result.totalStudents = students.length;
      result.sectionsUpdated = [sectionCodeNorm];
      result.importedFiles = 1;
      result.successes.push({
        fileName,
        sectionCode: sectionCodeNorm,
        studentCount: students.length,
      });
      return result;
    } catch (e) {
      result.failures.push(
        columnImportFailure(fileName, [
          `Could not read the Excel file. ${e instanceof Error ? e.message : String(e)}`,
        ])
      );
      return result;
    }
  }

  /**
   * Parse Excel file and update section totals + roster (legacy: Section column in file).
   * Expected columns: Name (or "Student Name"), Student ID (or "ID"), Section (e.g. 1A).
   * Section can also be "Year" + "Section" if two columns.
   */
  async loadFromExcel(file: File): Promise<{ totalStudents: number; sectionsUpdated: string[]; errors: string[] }> {
    const errors: string[] = [];
    const sectionsUpdated: string[] = [];
    let totalStudents = 0;

    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return { totalStudents: 0, sectionsUpdated: [], errors: ['Excel file has no sheets.'] };
    }
    const sheet = workbook.Sheets[firstSheetName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

    const normalizeKey = (key: string) => String(key || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const findColumn = (row: Record<string, unknown>, possibleNames: string[]): string | null => {
      const keys = Object.keys(row).map((k) => normalizeKey(k));
      for (const name of possibleNames) {
        const n = normalizeKey(name);
        const idx = keys.findIndex((k) => k === n || k.includes(n));
        if (idx !== -1) return Object.keys(row)[idx];
      }
      return null;
    };

    if (rows.length === 0) {
      return { totalStudents: 0, sectionsUpdated: [], errors: ['No rows in the first sheet.'] };
    }

    const nameCol = findColumn(rows[0], ['Name', 'Student Name', 'StudentName', 'Full Name']);
    const idCol = findColumn(rows[0], ['Student ID', 'StudentID', 'ID', 'Student Id']);
    const sectionCol = findColumn(rows[0], ['Section', 'Class', 'Section/Year']);
    const yearCol = findColumn(rows[0], ['Year', 'Year Level']);
    const sectionLetterCol = findColumn(rows[0], ['Section Letter', 'Letter']);

    if (!nameCol && !idCol) {
      errors.push('Could not find Name or Student ID column. Expected: "Name" (or "Student Name"), "Student ID" (or "ID"), "Section" (e.g. 1A).');
    }

    const countBySection = new Map<string, RosterStudent[]>();

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const name = nameCol ? String(row[nameCol] ?? '').trim() : '';
      const studentId = idCol ? String(row[idCol] ?? '').trim() : '';
      let sectionCode = sectionCol ? String(row[sectionCol] ?? '').trim().toUpperCase() : '';

      if (!sectionCode && yearCol && sectionLetterCol) {
        const y = row[yearCol];
        const s = row[sectionLetterCol];
        sectionCode = String(y ?? '').trim() + String(s ?? '').trim().toUpperCase();
      }
      if (!sectionCode && yearCol && !sectionLetterCol) {
        const y = row[yearCol];
        sectionCode = String(y ?? '').trim();
      }

      if (!sectionCode) continue;
      if (!/^[1-4][A-D]$/i.test(sectionCode)) {
        sectionCode = sectionCode.replace(/\s/g, '');
        if (!/^[1-4][A-D]$/i.test(sectionCode)) continue;
      }

      const student: RosterStudent = {
        name: name || '—',
        studentId: studentId || `ROW-${i + 2}`,
        section: sectionCode
      };

      const list = countBySection.get(sectionCode) ?? [];
      list.push(student);
      countBySection.set(sectionCode, list);
      totalStudents++;
    }

    countBySection.forEach((students, code) => {
      this._sectionTotals.set(code, students.length);
      this._roster.set(code, students);
      sectionsUpdated.push(code);
    });

    this.persistRoster();
    return { totalStudents, sectionsUpdated: [...sectionsUpdated].sort(), errors };
  }
}
