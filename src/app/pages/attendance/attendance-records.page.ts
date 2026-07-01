import { Component, OnInit } from '@angular/core';
import { AdminTopNavComponent } from '../../components/admin-top-nav/admin-top-nav.component';
import { AccessControlService } from '../../services/access-control.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  checkmarkCircleOutline,
  calendarOutline,
  locationOutline,
  personCircleOutline,
  schoolOutline,
  downloadOutline,
  chevronDownOutline,
  peopleOutline,
} from 'ionicons/icons';
import * as XLSX from 'xlsx';
import { EventsService, EventItem } from '../../services/events.service';
import {
  AttendanceService,
  OfficerAttendanceRecord,
  AttendeesBySection,
  AttendeeEntry,
} from '../../services/attendance.service';
import { OfficersService } from '../../services/officers.service';
import { OrganizationsService } from '../../services/organizations.service';
import { DEFAULT_EVENT_OFFICERS } from '../events/event-officers';

interface CountSummary {
  present: number;
  total: number;
}

interface OfficerAttendanceRow {
  officerId: number;
  name: string;
  organization: string;
  position: string;
  yearSection: string;
  timedInAt: number;
  timedOutAt?: number;
  profilePictureUrl?: string;
}

@Component({
  selector: 'app-attendance-records',
  templateUrl: './attendance-records.page.html',
  styleUrls: ['./attendance-records.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule, AdminTopNavComponent],
})
export class AttendanceRecordsPage implements OnInit {
  filterDateFrom = '';
  filterDateTo = '';
  filterEventName = '';
  filterOfficerName = '';

  /** Which event row is expanded (only one at a time). */
  expandedEventId: number | null = null;

  /** Nested accordion keys within the open event: officers, students, sections */
  expandedKeys = new Set<string>();

  constructor(
    public eventsService: EventsService,
    public attendanceService: AttendanceService,
    private officersService: OfficersService,
    private organizationsService: OrganizationsService,
    public access: AccessControlService
  ) {
    addIcons({
      'checkmark-circle-outline': checkmarkCircleOutline,
      'calendar-outline': calendarOutline,
      'location-outline': locationOutline,
      'person-circle-outline': personCircleOutline,
      'school-outline': schoolOutline,
      'download-outline': downloadOutline,
      'chevron-down-outline': chevronDownOutline,
      'people-outline': peopleOutline,
    });
  }

  ngOnInit(): void {
    for (const event of this.eventsService.events) {
      this.attendanceService.ensureDemoAttendance(event);
    }
  }

  isEventExpanded(eventId: number): boolean {
    return this.expandedEventId === eventId;
  }

  isExpanded(key: string): boolean {
    return this.expandedKeys.has(key);
  }

  toggleExpanded(key: string, event?: MouseEvent): void {
    event?.stopPropagation();
    const next = new Set(this.expandedKeys);
    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }
    this.expandedKeys = next;
  }

  toggleEventExpanded(eventId: number): void {
    if (this.expandedEventId === eventId) {
      this.expandedEventId = null;
      const next = new Set(this.expandedKeys);
      for (const k of [...next]) {
        if (this.eventIdFromKey(k) === eventId) {
          next.delete(k);
        }
      }
      this.expandedKeys = next;
    } else {
      this.expandedEventId = eventId;
      this.expandedKeys = new Set();
    }
  }

  private eventIdFromKey(key: string): number | null {
    const match = key.match(/^e-(\d+)(?:-|$)/);
    return match ? Number(match[1]) : null;
  }

  eventKey(eventId: number): string {
    return `e-${eventId}`;
  }

  officersGroupKey(eventId: number): string {
    return `e-${eventId}-officers`;
  }

  studentsGroupKey(eventId: number): string {
    return `e-${eventId}-students`;
  }

  studentSectionKey(eventId: number, section: string): string {
    return `e-${eventId}-sec-${section}`;
  }

  getFilteredEvents(): EventItem[] {
    let list = this.eventsService.events;

    if (this.filterDateFrom) {
      list = list.filter((e) => e.whenDate >= this.filterDateFrom);
    }
    if (this.filterDateTo) {
      list = list.filter((e) => e.whenDate <= this.filterDateTo);
    }
    const name = this.filterEventName.trim().toLowerCase();
    if (name) {
      list = list.filter((e) => e.title.toLowerCase().includes(name));
    }
    const officerName = this.filterOfficerName.trim().toLowerCase();
    if (officerName) {
      list = list.filter((event) => {
        const records = this.attendanceService.getOfficerRecords(event.id);
        return records.some((r) => r.officerName.toLowerCase().includes(officerName));
      });
    }

    return list.sort((a, b) => (b.whenDate + b.whenTime).localeCompare(a.whenDate + a.whenTime));
  }

  getOfficerRecords(eventId: number): OfficerAttendanceRecord[] {
    return this.attendanceService.getOfficerRecords(eventId);
  }

  getAttendeesBySection(eventId: number): AttendeesBySection[] {
    return this.attendanceService.getAttendeesBySection(eventId);
  }

  getOfficerAttendanceRows(eventId: number): OfficerAttendanceRow[] {
    return this.getOfficerRecords(eventId).map((rec) => {
      const profile = this.officersService.getOfficerById(rec.officerId);
      const organization = profile
        ? this.organizationsService.getById(profile.organizationId)?.name ?? '—'
        : '—';
      return {
        officerId: rec.officerId,
        name: profile?.name ?? rec.officerName,
        organization,
        position: profile?.position ?? '—',
        yearSection: profile ? `${profile.yearLevel}${profile.section}` : rec.section,
        timedInAt: rec.timedInAt,
        timedOutAt: rec.timedOutAt,
        profilePictureUrl: profile ? this.officersService.getProfilePictureUrl(profile) : undefined,
      };
    });
  }

  getSectionStudents(eventId: number, section: string): AttendeeEntry[] {
    return this.attendanceService.getSectionStudents(eventId, section);
  }

  getEventOfficerCounts(event: EventItem): CountSummary {
    const present = this.getOfficerRecords(event.id).length;
    let total = present;
    if (event.assignAll) {
      total = Math.max(present, DEFAULT_EVENT_OFFICERS.length);
    } else if (event.assignedOfficerIds.length > 0) {
      total = Math.max(present, event.assignedOfficerIds.length);
    }
    return { present, total };
  }

  getEventStudentCounts(eventId: number): CountSummary {
    const sections = this.getAttendeesBySection(eventId);
    return {
      present: sections.reduce((sum, sec) => sum + sec.count, 0),
      total: sections.reduce((sum, sec) => sum + sec.total, 0),
    };
  }

  formatCount(summary: CountSummary): string {
    return `Present: ${summary.present}/${summary.total}`;
  }

  downloadSectionAttendeesExcel(eventId: number, section: string, eventTitle: string): void {
    const event = this.eventsService.getById(eventId);
    const eventDate = event?.whenDate ?? new Date().toISOString().slice(0, 10);
    const students = this.getSectionStudents(eventId, section);
    if (students.length === 0) return;

    const rows = students.map((s) => ({
      Name: s.name,
      'Student ID': s.studentId,
      Section: section,
      Event: eventTitle,
      Date: eventDate,
      'Time In': this.formatTime(s.timedInAt),
      'Time Out': s.timedOutAt != null ? this.formatTime(s.timedOutAt) : '',
    }));
    const x = XLSX as unknown as {
      utils: {
        json_to_sheet: (data: object[]) => unknown;
        book_new: () => unknown;
        book_append_sheet: (wb: unknown, ws: unknown, name: string) => void;
      };
      writeFile: (wb: unknown, filename: string) => void;
    };
    const ws = x.utils.json_to_sheet(rows);
    const wb = x.utils.book_new();
    x.utils.book_append_sheet(wb, ws, 'Attendees');
    const safeTitle = eventTitle.replace(/[\\/*?:\[\]]/g, '-').slice(0, 50);
    const filename = `Attendance_${safeTitle}_${section}_${eventDate}.xlsx`;
    x.writeFile(wb, filename);
  }

  get placeholderSelfie(): string {
    return this.attendanceService.placeholderSelfie;
  }

  formatTime(ts: number): string {
    const d = new Date(ts);
    return d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  }

  /** Display stored event time (HH:mm) in 12-hour form, e.g. 13:00 → 1:00 PM */
  formatEventTime(whenTime: string): string {
    const trimmed = (whenTime || '').trim();
    if (!trimmed) return '—';
    const normalized = trimmed.length === 5 ? `${trimmed}:00` : trimmed;
    const d = new Date(`1970-01-01T${normalized}`);
    if (isNaN(d.getTime())) return trimmed;
    return d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  }
}
