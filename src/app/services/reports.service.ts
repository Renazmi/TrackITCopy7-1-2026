import { Injectable } from '@angular/core';
import { AuditTrailService } from './audit-trail.service';

export type ReportType = 'minutes' | 'accomplishment' | 'other';

export interface Report {
  id: number;
  officerId: number;
  officerName: string;
  /** Position of the officer who submitted the report (e.g. President, Secretary) */
  officerPosition?: string;
  type: ReportType;
  title: string;
  content: string;
  createdAt: number;
  /** Optional: link to event */
  eventId?: number;
  eventTitle?: string;
}

const STORAGE_KEY = 'trackit_reports';

const SAMPLE_REPORTS: Report[] = [
  {
    id: 1,
    officerId: 3,
    officerName: 'Santos Gicelle',
    officerPosition: 'Secretary',
    type: 'minutes',
    title: 'General Assembly – February 2026',
    content: 'Minutes of the Meeting\n\nDate: February 20, 2026\nVenue: Main Hall\n\n1. Call to order – President Faith Turtogo called the meeting to order at 2:00 PM.\n\n2. Roll call – Secretary Santos Gicelle took attendance. 24 members present.\n\n3. Approval of previous minutes – Motion to approve by Lance Enri Diamzon, seconded by Jhun Patrick Ramos. Carried.\n\n4. Treasurer\'s report – Jhun Patrick Ramos presented the financial report. Budget on track.\n\n5. New business – Discussion on upcoming Leadership Workshop. Committee formed.\n\n6. Adjournment – Meeting adjourned at 3:45 PM.\n\nSubmitted by: Santos Gicelle, Secretary',
    createdAt: Date.now() - 86400000 * 2
  },
  {
    id: 2,
    officerId: 1,
    officerName: 'Faith Turtogo',
    officerPosition: 'President',
    type: 'accomplishment',
    title: 'Q1 2026 Accomplishment Report',
    content: 'Accomplishment Report – President\n\nPeriod: January–March 2026\n\n• Conducted 4 general assemblies with 90% average attendance.\n• Led coordination with 2 partner organizations for joint events.\n• Initiated mentorship program; 8 new members paired with senior officers.\n• Represented the organization at the Regional Leadership Summit.\n• Achieved Outstanding Officer 2023 recognition.\n\nGoals for next quarter: Increase member engagement, finalize annual plan.',
    createdAt: Date.now() - 86400000 * 5
  },
  {
    id: 3,
    officerId: 2,
    officerName: 'Lance Enri Diamzon',
    officerPosition: 'Vice President',
    type: 'minutes',
    title: 'Leadership Workshop Planning Meeting',
    content: 'Minutes – Workshop Planning\n\nDate: February 18, 2026\n\nAttendees: Faith Turtogo, Lance Enri Diamzon, Santos Gicelle, Bangate Diamzon\n\nAgenda:\n- Venue: Conference Room B confirmed for Feb 28.\n- Session topics: Team building, Time management, Communication.\n- Materials: Handouts and certificates to be prepared by Secretary.\n- Promotion: P.R.O. to post on social media by Feb 25.\n\nNext meeting: Feb 25, 10:00 AM.',
    createdAt: Date.now() - 86400000 * 4
  },
  {
    id: 4,
    officerId: 6,
    officerName: 'Bangate Diamzon',
    officerPosition: 'P.R.O.',
    type: 'accomplishment',
    title: 'P.R.O. Monthly Report – February',
    content: 'Accomplishment Report – P.R.O.\n\n• Published 12 social media posts promoting events and milestones.\n• Designed and released poster for Leadership Workshop; 200+ shares.\n• Managed organization Instagram and Facebook; follower growth +15%.\n• Coordinated with 3 officers for content and photos.\n• Won Best P.R.O. 2023 award.\n\nPlanned: Video recap of Orientation Day, campaign for next event.',
    createdAt: Date.now() - 86400000 * 1
  }
];

@Injectable({ providedIn: 'root' })
export class ReportsService {
  private _reports: Report[] = [];
  private nextId = 10;

  constructor(private audit: AuditTrailService) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Report[];
        if (Array.isArray(parsed)) {
          this._reports = parsed;
          this.nextId = parsed.length === 0 ? 1 : Math.max(...this._reports.map((r) => r.id), 0) + 1;
          return;
        }
      }
    } catch {}
    this._reports = SAMPLE_REPORTS.map((r) => ({ ...r }));
    this.nextId = 10;
    this.save();
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._reports));
    } catch {}
  }

  get reports(): Report[] {
    return this._reports;
  }

  getById(id: number): Report | undefined {
    return this._reports.find((r) => r.id === id);
  }

  addReport(report: Omit<Report, 'id'>): Report {
    const newReport: Report = { ...report, id: this.nextId++ };
    this._reports = [newReport, ...this._reports];
    this.save();
    this.audit.addEntry('Added report', newReport.title);
    return newReport;
  }

  updateReport(id: number, updates: Partial<Pick<Report, 'officerId' | 'officerName' | 'officerPosition' | 'type' | 'title' | 'content' | 'eventId' | 'eventTitle'>>): void {
    const idx = this._reports.findIndex((r) => r.id === id);
    if (idx === -1) return;
    const title = this._reports[idx].title;
    this._reports = [...this._reports];
    this._reports[idx] = { ...this._reports[idx], ...updates };
    this.save();
    this.audit.addEntry('Updated report', title);
  }

  removeReport(id: number): void {
    const r = this._reports.find((x) => x.id === id);
    const title = r?.title ?? 'Report #' + id;
    this._reports = this._reports.filter((x) => x.id !== id);
    this.save();
    this.audit.addEntry('Removed report', title);
  }

  getReportTypes(): { value: ReportType; label: string }[] {
    return [
      { value: 'minutes', label: 'Minutes of the meeting' },
      { value: 'accomplishment', label: 'Accomplishment report' },
      { value: 'other', label: 'Other' }
    ];
  }
}
