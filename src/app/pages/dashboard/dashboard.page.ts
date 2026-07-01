import { Component, OnInit } from '@angular/core';
import { AdminTopNavComponent } from '../../components/admin-top-nav/admin-top-nav.component';
import { OrganizationOfficersPanelComponent } from '../../components/organization-officers-panel/organization-officers-panel.component';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon, ViewWillEnter } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { OfficersService } from '../../services/officers.service';
import { EventsService, EventItem } from '../../services/events.service';
import { ReportsService } from '../../services/reports.service';
import { ChatService } from '../../services/chat.service';
import { AttendanceService } from '../../services/attendance.service';
import { OrganizationsService } from '../../services/organizations.service';
import { AccessControlService } from '../../services/access-control.service';
import { addIcons } from 'ionicons';
import {
  peopleOutline,
  calendarOutline,
  checkmarkCircleOutline,
  documentTextOutline,
  trophyOutline,
  chatbubbleOutline,
  calendarNumberOutline,
  documentAttachOutline,
  arrowForwardOutline,
  addCircleOutline,
  clipboardOutline,
  ribbonOutline,
  schoolOutline,
} from 'ionicons/icons';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.page.html',
  styleUrls: ['./dashboard.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule, AdminTopNavComponent, OrganizationOfficersPanelComponent]
})
export class DashboardPage implements OnInit, ViewWillEnter {

  constructor(
    private router: Router,
    public officersService: OfficersService,
    public eventsService: EventsService,
    public reportsService: ReportsService,
    public chatService: ChatService,
    private attendanceService: AttendanceService,
    private organizationsService: OrganizationsService,
    public access: AccessControlService
  ) {
    addIcons({
      'people-outline': peopleOutline,
      'calendar-outline': calendarOutline,
      'checkmark-circle-outline': checkmarkCircleOutline,
      'document-text-outline': documentTextOutline,
      'trophy-outline': trophyOutline,
      'chatbubble-outline': chatbubbleOutline,
      'calendar-number-outline': calendarNumberOutline,
      'document-attach-outline': documentAttachOutline,
      'arrow-forward-outline': arrowForwardOutline,
      'add-circle-outline': addCircleOutline,
      'clipboard-outline': clipboardOutline,
      'ribbon-outline': ribbonOutline,
      'school-outline': schoolOutline,
    });
  }

  ngOnInit() {}

  ionViewWillEnter(): void {
    this.officersService.refreshOfficersFromStorage();
  }

  get todayLabel(): string {
    return new Date().toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
  }

  get organizationsCount(): number {
    return this.organizationsService.organizations.length;
  }

  get checkInsToday(): number {
    const eventIds = new Set(
      this.eventsService.events
        .filter((e) => !e.cancelled && (e.whenDate === this.todayStr || e.status === 'current'))
        .map((e) => e.id)
    );
    let count = 0;
    for (const id of eventIds) {
      count += this.attendanceService.getAttendeeRecords(id).length;
    }
    return count;
  }

  get totalOfficers(): number {
    return this.officersService.officers.length;
  }

  get todayStr(): string {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  get eventsToday(): EventItem[] {
    return this.eventsService.events.filter((e) => !e.cancelled && e.whenDate === this.todayStr);
  }

  get eventsTodayCount(): number {
    return this.eventsToday.length;
  }

  get upcomingEvents(): EventItem[] {
    const events = this.eventsService.events.filter((e) => !e.cancelled);
    const order = (s: EventItem['status']) => (s === 'current' ? 0 : s === 'upcoming' ? 1 : 2);
    return [...events]
      .sort((a, b) => {
        const o = order(a.status) - order(b.status);
        if (o !== 0) return o;
        if (a.status === 'previous' && b.status === 'previous')
          return b.whenDate.localeCompare(a.whenDate) || (b.whenTime || '').localeCompare(a.whenTime || '');
        return a.whenDate.localeCompare(b.whenDate) || (a.whenTime || '').localeCompare(b.whenTime || '');
      })
      .slice(0, 8);
  }

  get currentEventsCount(): number {
    return this.eventsService.events.filter((e) => !e.cancelled && e.status === 'current').length;
  }

  get totalReports(): number {
    return this.reportsService.reports.length;
  }

  get recentReports() {
    return [...this.reportsService.reports]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 4);
  }

  get recentMessagesCount(): number {
    return this.chatService.messages.length;
  }

  formatEventShortDate(dateStr: string): string {
    const d = new Date(dateStr + 'T12:00:00');
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  formatEventTime(timeStr?: string): string {
    if (!timeStr) return 'All day';
    const d = new Date(`1970-01-01T${timeStr}`);
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  formatReportDate(ts: number): string {
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  goToOfficers() {
    this.router.navigate(['/officers']);
  }

  goToRanking() {
    this.router.navigate(['/ranking']);
  }

  goToEvents() {
    this.router.navigate(['/events/list']);
  }

  goToAttendance() {
    if (!this.access.canAccessModule('attendance')) return;
    this.router.navigate(['/attendance/records']);
  }

  goToReports() {
    this.router.navigate(['/reports']);
  }

  goToSettings() {
    this.router.navigate(['/settings']);
  }

  goToMessage() {
    this.router.navigate(['/message']);
  }

}
