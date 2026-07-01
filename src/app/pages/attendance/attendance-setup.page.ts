import { Component, ChangeDetectorRef, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { AdminTopNavComponent } from '../../components/admin-top-nav/admin-top-nav.component';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  schoolOutline,
  documentAttachOutline,
  addOutline,
  trashOutline,
  peopleOutline,
  chevronDownOutline,
  warningOutline,
  checkmarkCircleOutline,
  searchOutline,
} from 'ionicons/icons';
import { SectionsService, SectionItem } from '../../services/sections.service';
import { AttendanceService } from '../../services/attendance.service';
import { StudentAuthService } from '../../services/student-auth.service';
import { Subscription } from 'rxjs';
import { isExcelFilename, parseStudentListFilename } from '../../utils/student-list-filename';
import {
  excelTypeImportFailure,
  filenameImportFailure,
  ImportFailure,
  StudentImportResult,
  emptyImportResult,
} from '../../utils/student-import-feedback';

interface YearSectionGroup {
  year: number;
  sections: SectionItem[];
}

interface SectionStudentRow {
  name: string;
  studentId: string;
  hasAccount: boolean;
}

interface PendingImportItem {
  file: File;
  sectionCode: string;
  yearLabel: string;
}

@Component({
  selector: 'app-attendance-setup',
  templateUrl: './attendance-setup.page.html',
  styleUrls: ['./attendance-setup.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule, AdminTopNavComponent],
})
export class AttendanceSetupPage implements OnInit, OnDestroy {
  @ViewChild('bulkImportFeedback') bulkImportFeedback?: ElementRef<HTMLElement>;

  showAddSectionForm = false;
  newSectionYear = '1';
  newSectionLetter = 'A';
  addSectionError = '';

  sectionToAdd: string | null = null;
  sectionToRemove: string | null = null;

  expandedSectionCode: string | null = null;
  expandedYear: number | null = null;
  sectionSearch = '';

  excelSectionCode = '';
  excelUploadResult: StudentImportResult | null = null;
  excelUploading = false;
  bulkRejectModalOpen = false;
  bulkUploadFailures: ImportFailure[] = [];
  bulkUploadSuccesses: StudentImportResult['successes'] = [];

  pendingImportItems: PendingImportItem[] = [];
  pendingImportRejectedErrors: ImportFailure[] = [];
  pendingImportMode: 'section' | 'bulk' = 'section';

  private registeredAccountIds = new Set<string>();
  private accountsSub?: Subscription;

  constructor(
    public sectionsService: SectionsService,
    private attendanceService: AttendanceService,
    private studentAuthService: StudentAuthService,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({
      'school-outline': schoolOutline,
      'document-attach-outline': documentAttachOutline,
      'add-outline': addOutline,
      'trash-outline': trashOutline,
      'people-outline': peopleOutline,
      'chevron-down-outline': chevronDownOutline,
      'warning-outline': warningOutline,
      'checkmark-circle-outline': checkmarkCircleOutline,
      'search-outline': searchOutline,
    });
  }

  ngOnInit(): void {
    this.refreshRegisteredAccounts();
    this.accountsSub = this.studentAuthService.accountsChanged$.subscribe(() => {
      this.refreshRegisteredAccounts();
    });
  }

  ngOnDestroy(): void {
    this.accountsSub?.unsubscribe();
  }

  private refreshRegisteredAccounts(): void {
    this.registeredAccountIds = new Set(this.studentAuthService.getRegisteredStudentIds());
  }

  get totalSections(): number {
    return this.sectionsService.sections.length;
  }

  get totalEnrolledStudents(): number {
    return this.sectionsService.getAllSectionStudents().length;
  }

  get pendingAddCode(): string {
    return this.sectionsService.previewSectionCode(this.newSectionYear, this.newSectionLetter) ?? '';
  }

  getSectionsByYear(): YearSectionGroup[] {
    const query = this.sectionSearch.trim().toLowerCase();
    let sections = this.sectionsService.sections;
    if (query) {
      sections = sections.filter((s) => s.code.toLowerCase().includes(query));
    }

    const byYear = new Map<number, SectionItem[]>();
    for (const s of sections) {
      const list = byYear.get(s.year) ?? [];
      list.push(s);
      byYear.set(s.year, list);
    }

    return Array.from(byYear.entries())
      .sort(([a], [b]) => a - b)
      .map(([year, items]) => ({
        year,
        sections: items.sort((a, b) => a.code.localeCompare(b.code)),
      }));
  }

  getStudentCount(code: string): number {
    return this.sectionsService.getStudentCount(code);
  }

  getSectionStudentRows(sectionCode: string): SectionStudentRow[] {
    return this.sectionsService.getStudentsBySection(sectionCode).map((student) => ({
      name: student.name,
      studentId: student.studentId,
      hasAccount: this.hasTrackItAccount(student.studentId),
    }));
  }

  hasTrackItAccount(studentId: string): boolean {
    const id = this.studentAuthService.normalizeStudentId(studentId);
    return id !== '' && this.registeredAccountIds.has(id);
  }

  getStudentNamePreview(code: string, limit = 5): string {
    const students = this.sectionsService.getStudentsBySection(code);
    if (students.length === 0) return '';
    const names = students.slice(0, limit).map((s) => s.name);
    const extra = students.length > limit ? ` and ${students.length - limit} more` : '';
    return names.join(', ') + extra;
  }

  getYearLevelLabel(year: number): string {
    const labels: Record<number, string> = {
      1: 'First Year',
      2: 'Second Year',
      3: 'Third Year',
      4: 'Fourth Year',
    };
    return labels[year] ?? `Year ${year}`;
  }

  getYearStudentCount(year: number): number {
    return this.sectionsService.sections
      .filter((s) => s.year === year)
      .reduce((sum, s) => sum + this.getStudentCount(s.code), 0);
  }

  isYearExpanded(year: number): boolean {
    if (this.sectionSearch.trim()) {
      return true;
    }
    return this.expandedYear === year;
  }

  toggleYear(year: number): void {
    if (this.sectionSearch.trim()) {
      return;
    }
    if (this.expandedYear === year) {
      const openSection = this.expandedSectionCode;
      if (openSection) {
        const section = this.sectionsService.sections.find((s) => s.code === openSection);
        if (section?.year === year) {
          this.expandedSectionCode = null;
        }
      }
      this.expandedYear = null;
      return;
    }
    this.expandedYear = year;
  }

  toggleSectionExpanded(code: string, year?: number): void {
    const opening = this.expandedSectionCode !== code;
    this.expandedSectionCode = opening ? code : null;
    if (opening) {
      if (year !== undefined) {
        this.expandedYear = year;
      }
      this.excelSectionCode = code;
    }
  }

  isSectionExpanded(code: string): boolean {
    return this.expandedSectionCode === code;
  }

  openAddSectionForm(): void {
    this.newSectionYear = '1';
    this.newSectionLetter = 'A';
    this.addSectionError = '';
    this.showAddSectionForm = true;
  }

  closeAddSectionForm(): void {
    this.showAddSectionForm = false;
    this.addSectionError = '';
  }

  onYearLevelInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    let digit = input.value.replace(/\D/g, '').slice(0, 1);
    if (digit === '0') {
      digit = '';
      this.addSectionError = 'Year level cannot be 0. Use 1–9 (e.g. 1, 2, 4).';
    } else {
      this.addSectionError = '';
    }
    input.value = digit;
    this.newSectionYear = digit;
  }

  onSectionLetterInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const lettersOnly = input.value.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 1);
    input.value = lettersOnly;
    this.newSectionLetter = lettersOnly;
    this.addSectionError = '';
  }

  requestAddSection(): void {
    const year = this.newSectionYear.trim();
    const letter = this.newSectionLetter.trim();
    if (!year || !/^[1-9]$/.test(year)) {
      this.addSectionError = 'Year level must be 1–9 (0 is not allowed).';
      return;
    }
    if (!letter || !/^[A-Z]$/.test(letter)) {
      this.addSectionError = 'Section must be exactly 1 letter (e.g. A, B, D).';
      return;
    }
    const code = this.pendingAddCode;
    if (!code) {
      this.addSectionError = 'Enter a valid year and section letter.';
      return;
    }
    if (this.sectionsService.sectionExists(code)) {
      this.addSectionError = `Section ${code} already exists.`;
      return;
    }
    this.addSectionError = '';
    this.sectionToAdd = code;
  }

  closeAddSectionConfirm(): void {
    this.sectionToAdd = null;
  }

  confirmAddSection(): void {
    if (!this.sectionToAdd) return;
    this.sectionsService.addSection(this.newSectionYear, this.newSectionLetter);
    this.sectionToAdd = null;
    this.closeAddSectionForm();
  }

  openRemoveSectionConfirm(code: string, event?: MouseEvent): void {
    event?.stopPropagation();
    this.sectionToRemove = code;
  }

  closeRemoveSectionConfirm(): void {
    this.sectionToRemove = null;
  }

  getRemoveStudentCount(): number {
    if (!this.sectionToRemove) return 0;
    return this.sectionsService.getStudentCount(this.sectionToRemove);
  }

  confirmRemoveSection(): void {
    if (!this.sectionToRemove) return;
    const code = this.sectionToRemove;
    this.sectionsService.removeSection(code);
    this.attendanceService.removeSectionFromAllEvents(code);
    if (this.expandedSectionCode === code) {
      this.expandedSectionCode = null;
    }
    if (this.excelSectionCode === code) {
      this.excelSectionCode = '';
    }
    this.sectionToRemove = null;
  }

  selectSectionForUpload(code: string): void {
    this.excelSectionCode = code;
    const section = this.sectionsService.sections.find((s) => s.code === code);
    if (section) {
      this.expandedYear = section.year;
    }
    this.expandedSectionCode = code;
  }

  onSectionExcelSelected(event: Event, sectionCode: string): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    input.value = '';
    if (!file) return;

    const section = sectionCode.trim().toUpperCase();
    if (!section) return;

    if (!isExcelFilename(file.name)) {
      const failure = excelTypeImportFailure(file.name);
      this.showBulkUploadFailures([failure]);
      this.excelUploadResult = emptyImportResult();
      this.excelUploadResult.failures = [failure];
      return;
    }

    const sectionItem = this.sectionsService.sections.find((s) => s.code === section);
    this.pendingImportMode = 'section';
    this.pendingImportRejectedErrors = [];
    this.pendingImportItems = [
      {
        file,
        sectionCode: section,
        yearLabel: this.getYearLevelLabel(sectionItem?.year ?? parseInt(section.charAt(0), 10)),
      },
    ];
  }

  onBulkExcelSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const fileList = input?.files;
    if (!fileList || fileList.length === 0) {
      input.value = '';
      return;
    }

    this.bulkRejectModalOpen = false;
    this.excelUploadResult = null;
    this.bulkUploadFailures = [];
    this.bulkUploadSuccesses = [];

    const rejectedFailures: ImportFailure[] = [];
    const validItems: PendingImportItem[] = [];

    for (const file of Array.from(fileList)) {
      if (!isExcelFilename(file.name)) {
        rejectedFailures.push(
          filenameImportFailure(file.name, 'Only Excel files (.xlsx or .xls) can be imported.')
        );
        continue;
      }

      const parsed = parseStudentListFilename(file.name);
      if (!parsed.ok) {
        rejectedFailures.push(filenameImportFailure(file.name, parsed.error));
        continue;
      }

      validItems.push({
        file,
        sectionCode: parsed.data.sectionCode,
        yearLabel: parsed.data.yearLabel,
      });
    }

    input.value = '';

    if (validItems.length === 0) {
      this.bulkUploadFailures =
        rejectedFailures.length > 0
          ? rejectedFailures
          : [
              filenameImportFailure(
                '(file)',
                'No valid Excel files were selected. Use filenames like "First Year 1A.xlsx".'
              ),
            ];
      this.excelUploadResult = emptyImportResult();
      this.excelUploadResult.failures = this.bulkUploadFailures;
      this.bulkRejectModalOpen = true;
      this.pendingImportItems = [];
      this.pendingImportRejectedErrors = [];
      this.cdr.detectChanges();
      this.scrollBulkImportFeedbackIntoView();
      return;
    }

    this.pendingImportMode = 'bulk';
    this.pendingImportRejectedErrors = rejectedFailures;
    this.pendingImportItems = validItems;
    this.cdr.detectChanges();
  }

  private showBulkUploadFailures(failures: ImportFailure[]): void {
    this.bulkUploadFailures = failures;
    this.bulkUploadSuccesses = [];
    this.bulkRejectModalOpen = failures.length > 0;
    this.cdr.detectChanges();
    this.scrollBulkImportFeedbackIntoView();
  }

  private showBulkUploadResult(result: StudentImportResult): void {
    this.excelUploadResult = result;
    this.bulkUploadFailures = result.failures;
    this.bulkUploadSuccesses = result.successes;
    this.bulkRejectModalOpen = result.failures.length > 0 && result.successes.length === 0;
    this.cdr.detectChanges();
    if (result.failures.length > 0) {
      this.scrollBulkImportFeedbackIntoView();
    }
  }

  closeBulkRejectModal(): void {
    this.bulkRejectModalOpen = false;
  }

  private scrollBulkImportFeedbackIntoView(): void {
    setTimeout(() => {
      this.bulkImportFeedback?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  hasImportFailures(): boolean {
    return (this.excelUploadResult?.failures.length ?? 0) > 0;
  }

  hasImportSuccesses(): boolean {
    return (this.excelUploadResult?.successes.length ?? 0) > 0;
  }

  isPartialImport(): boolean {
    return this.hasImportSuccesses() && this.hasImportFailures();
  }

  closeImportConfirm(): void {
    this.pendingImportItems = [];
    this.pendingImportRejectedErrors = [];
    this.pendingImportMode = 'section';
  }

  async confirmImportStudents(): Promise<void> {
    const items = [...this.pendingImportItems];
    const rejectedFailures = [...this.pendingImportRejectedErrors];
    const mode = this.pendingImportMode;
    if (items.length === 0) return;

    this.closeImportConfirm();
    this.excelUploading = true;
    this.excelUploadResult = null;

    try {
      let result: StudentImportResult;

      if (mode === 'bulk') {
        result = await this.sectionsService.loadFromExcelFiles(items.map((item) => item.file));
      } else {
        const item = items[0];
        result = await this.sectionsService.loadFromExcelForSection(item.file, item.sectionCode);
      }

      result.failures = [...rejectedFailures, ...result.failures];
      this.showBulkUploadResult(result);
    } catch (e) {
      const failure = filenameImportFailure(
        items[0]?.file.name ?? '(file)',
        `Could not read the Excel file. ${e instanceof Error ? e.message : String(e)}`
      );
      this.excelUploadResult = emptyImportResult();
      this.excelUploadResult.failures = [...rejectedFailures, failure];
      this.showBulkUploadFailures(this.excelUploadResult.failures);
    } finally {
      this.excelUploading = false;
    }
  }

  clearExcelResult(): void {
    this.excelUploadResult = null;
    this.bulkRejectModalOpen = false;
    this.bulkUploadFailures = [];
    this.bulkUploadSuccesses = [];
  }
}
