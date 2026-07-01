import { Component } from '@angular/core';
import { AdminTopNavComponent } from '../../components/admin-top-nav/admin-top-nav.component';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { listOutline, trashOutline, searchOutline } from 'ionicons/icons';
import { AuditTrailService } from '../../services/audit-trail.service';

@Component({
  selector: 'app-activity-log',
  templateUrl: './activity-log.page.html',
  styleUrls: ['./activity-log.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule, AdminTopNavComponent],
})
export class ActivityLogPage {
  showResetAuditConfirm = false;
  searchQuery = '';

  constructor(public auditTrail: AuditTrailService) {
    addIcons({ listOutline, trashOutline, searchOutline });
  }

  get totalEntries(): number {
    return this.auditTrail.getEntries().length;
  }

  get auditEntries() {
    const query = this.searchQuery.trim().toLowerCase();
    const entries = this.auditTrail.getEntries();
    if (!query) return entries;
    return entries.filter(
      (entry) =>
        entry.user.toLowerCase().includes(query) ||
        entry.action.toLowerCase().includes(query) ||
        entry.details.toLowerCase().includes(query)
    );
  }

  openResetAuditConfirm(): void {
    this.showResetAuditConfirm = true;
  }

  closeResetAuditConfirm(): void {
    this.showResetAuditConfirm = false;
  }

  confirmResetAudit(): void {
    this.auditTrail.resetAuditTrail();
    this.closeResetAuditConfirm();
  }
}
