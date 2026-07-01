import { Component } from '@angular/core';
import { AdminTopNavComponent } from '../../components/admin-top-nav/admin-top-nav.component';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  documentTextOutline,
  logOutOutline,
  addOutline,
  createOutline,
  closeOutline,
  downloadOutline,
  trashOutline,
  eyeOutline,
  searchOutline,
} from 'ionicons/icons';
import { AdminAuthService } from '../../services/admin-auth.service';
import { AccessControlService } from '../../services/access-control.service';
import { ReportsService, Report, ReportType } from '../../services/reports.service';
import { OfficersService } from '../../services/officers.service';

interface ActionConfirmConfig {
  title: string;
  message: string;
  confirmLabel: string;
  run: () => void;
}

@Component({
  selector: 'app-reports',
  templateUrl: './reports.page.html',
  styleUrls: ['./reports.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule, AdminTopNavComponent],
})
export class ReportsPage {
  showLogoutConfirm = false;
  filterType: ReportType | '' = '';
  filterOfficerId: number | '' = '';
  searchTitle = '';

  reportToView: Report | null = null;
  reportToEdit: Report | null = null;
  reportToDelete: Report | null = null;
  showAddForm = false;
  editTitle = '';
  editContent = '';
  editType: ReportType = 'minutes';
  editOfficerId = 0;
  editOfficerName = '';
  addTitle = '';
  addContent = '';
  addType: ReportType = 'minutes';
  addOfficerId = 0;

  actionConfirm: ActionConfirmConfig | null = null;

  constructor(
    private router: Router,
    private adminAuth: AdminAuthService,
    public access: AccessControlService,
    public reportsService: ReportsService,
    public officersService: OfficersService
  ) {
    addIcons({
      'document-text-outline': documentTextOutline,
      'log-out-outline': logOutOutline,
      'add-outline': addOutline,
      'create-outline': createOutline,
      'close-outline': closeOutline,
      'download-outline': downloadOutline,
      'trash-outline': trashOutline,
      'eye-outline': eyeOutline,
      'search-outline': searchOutline,
    });
  }

  get reportTypes() {
    return this.reportsService.getReportTypes();
  }

  get officers() {
    return this.officersService.officers;
  }

  get currentOfficerId(): number | null {
    return this.officersService.getCurrentOfficer()?.id ?? null;
  }

  get isOfficerAccount(): boolean {
    return this.access.isOfficer();
  }

  get isAdminAccount(): boolean {
    return this.access.isAdmin();
  }

  canManageReport(report: Report): boolean {
    if (this.isAdminAccount) return true;
    if (!this.isOfficerAccount) return false;
    return report.officerId === this.currentOfficerId;
  }

  canAddReport(): boolean {
    return this.isAdminAccount || (this.isOfficerAccount && this.currentOfficerId != null);
  }

  get addReportOfficerLabel(): string {
    const officer = this.officersService.getCurrentOfficer();
    if (!officer) return '';
    const org = this.officers.find((o) => o.id === officer.id);
    return org ? `${officer.name} · ${officer.position}` : officer.name;
  }

  get totalReports(): number {
    return this.reportsService.reports.length;
  }

  get countByType(): Record<ReportType, number> {
    const counts: Record<ReportType, number> = {
      minutes: 0,
      accomplishment: 0,
      other: 0,
    };
    for (const report of this.reportsService.reports) {
      counts[report.type]++;
    }
    return counts;
  }

  get filteredReports(): Report[] {
    let list = this.reportsService.reports;
    if (this.filterType) list = list.filter((r) => r.type === this.filterType);
    const officerId = this.filterOfficerId === '' ? null : Number(this.filterOfficerId);
    if (officerId != null && !isNaN(officerId)) list = list.filter((r) => r.officerId === officerId);
    if (this.searchTitle.trim()) {
      const q = this.searchTitle.trim().toLowerCase();
      list = list.filter(
        (r) => r.title.toLowerCase().includes(q) || r.officerName.toLowerCase().includes(q)
      );
    }
    return list.sort((a, b) => b.createdAt - a.createdAt);
  }

  setTypeFilter(type: ReportType | ''): void {
    this.filterType = type;
  }

  getTypeLabel(type: ReportType): string {
    return this.reportTypes.find((t) => t.value === type)?.label ?? type;
  }

  formatDate(ts: number): string {
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  getExcerpt(content: string): string {
    const line = content.replace(/\s+/g, ' ').trim();
    if (line.length <= 72) return line;
    return line.slice(0, 72) + '…';
  }

  getOfficerPosition(report: Report): string {
    if (report.officerPosition) return report.officerPosition;
    return this.officersService.getOfficerById(report.officerId)?.position ?? '';
  }

  openView(report: Report): void {
    this.reportToView = report;
  }

  closeView(): void {
    this.reportToView = null;
  }

  openEdit(report: Report): void {
    if (!this.canManageReport(report)) return;
    this.reportToEdit = report;
    this.editTitle = report.title;
    this.editContent = report.content;
    this.editType = report.type;
    this.editOfficerId = report.officerId;
    this.editOfficerName = report.officerName;
  }

  closeEdit(): void {
    this.reportToEdit = null;
  }

  openActionConfirm(config: ActionConfirmConfig): void {
    this.actionConfirm = config;
  }

  closeActionConfirm(): void {
    this.actionConfirm = null;
  }

  runActionConfirm(): void {
    const run = this.actionConfirm?.run;
    this.closeActionConfirm();
    run?.();
  }

  requestSaveEditConfirm(): void {
    if (!this.reportToEdit || !this.canManageReport(this.reportToEdit)) return;
    const title = this.editTitle.trim();
    if (!title) return;
    this.openActionConfirm({
      title: 'Save report changes',
      message: `Save updates to "${title}"?`,
      confirmLabel: 'Save changes',
      run: () => this.saveEdit(),
    });
  }

  saveEdit(): void {
    if (!this.reportToEdit || !this.canManageReport(this.reportToEdit)) return;
    const officerId = this.isOfficerAccount ? this.currentOfficerId! : this.editOfficerId;
    const officer = this.officers.find((o) => o.id === officerId);
    this.reportsService.updateReport(this.reportToEdit.id, {
      title: this.editTitle.trim(),
      content: this.editContent.trim(),
      type: this.editType,
      officerId,
      officerName: officer ? officer.name : this.editOfficerName,
      officerPosition: officer ? officer.position : undefined,
    });
    this.closeEdit();
  }

  openAddForm(): void {
    if (!this.canAddReport()) return;
    this.showAddForm = true;
    this.addTitle = '';
    this.addContent = '';
    this.addType = 'minutes';
    this.addOfficerId = this.isOfficerAccount
      ? (this.currentOfficerId ?? 0)
      : (this.officers[0]?.id ?? 0);
  }

  closeAddForm(): void {
    this.showAddForm = false;
  }

  requestSaveAddConfirm(): void {
    const officer = this.officers.find((o) => o.id === this.addOfficerId);
    if (!officer || !this.addTitle.trim()) return;
    this.openActionConfirm({
      title: 'Add report',
      message: `Add report "${this.addTitle.trim()}" for ${officer.name}?`,
      confirmLabel: 'Add report',
      run: () => this.saveAdd(),
    });
  }

  saveAdd(): void {
    const officerId = this.isOfficerAccount ? this.currentOfficerId : this.addOfficerId;
    const officer = this.officers.find((o) => o.id === officerId);
    if (!officer || !this.addTitle.trim()) return;
    if (this.isOfficerAccount && officer.id !== this.currentOfficerId) return;
    this.reportsService.addReport({
      officerId: officer.id,
      officerName: officer.name,
      officerPosition: officer.position,
      type: this.addType,
      title: this.addTitle.trim(),
      content: this.addContent.trim(),
      createdAt: Date.now(),
    });
    this.closeAddForm();
  }

  downloadReport(report: Report): void {
    const position = this.getOfficerPosition(report);
    const lines = [
      report.title,
      '—',
      `Type: ${this.getTypeLabel(report.type)}`,
      `Author: ${report.officerName}`,
      ...(position ? [`Position: ${position}`] : []),
      `Date: ${this.formatDate(report.createdAt)}`,
      '',
      report.content,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.title.replace(/[\\/*?:[\]]/g, '-').slice(0, 50)}-${report.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  openDeleteConfirm(report: Report): void {
    if (!this.canManageReport(report)) return;
    this.reportToDelete = report;
  }

  closeDeleteConfirm(): void {
    this.reportToDelete = null;
  }

  confirmDeleteReport(): void {
    if (!this.reportToDelete || !this.canManageReport(this.reportToDelete)) return;
    const report = this.reportToDelete;
    this.reportsService.removeReport(report.id);
    if (this.reportToView?.id === report.id) this.closeView();
    if (this.reportToEdit?.id === report.id) this.closeEdit();
    this.closeDeleteConfirm();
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
}
