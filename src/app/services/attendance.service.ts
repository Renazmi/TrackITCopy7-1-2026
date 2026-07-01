import { Injectable } from '@angular/core';
import { SectionsService } from './sections.service';
import { EventItem, EventsService } from './events.service';
import { DEFAULT_EVENT_OFFICERS } from '../pages/events/event-officers';

export interface EventAttendanceSeed {
  id: number;
  title: string;
  whenDate: string;
  whenTime: string;
  assignAll: boolean;
  assignedOfficerIds: number[];
}

export interface OfficerAttendanceRecord {
  eventId: number;
  officerId: number;
  officerName: string;
  section: string;
  timedInAt: number;
  timedOutAt?: number;
  /** Selfie captured when timing in. */
  imageUrl?: string;
  /** Selfie captured when timing out. */
  timedOutImageUrl?: string;
}

/** Single attendee (student) record with name, ID, times, and selfie. */
export interface AttendeeAttendanceRecord {
  eventId: number;
  section: string;
  name: string;
  studentId: string;
  timedInAt: number;
  timedOutAt?: number;
  /** Selfie captured when timing in. */
  imageUrl?: string;
  /** Selfie captured when timing out. */
  timedOutImageUrl?: string;
}

export interface AttendeeEntry {
  name: string;
  studentId: string;
  timedInAt: number;
  timedOutAt?: number;
  imageUrl?: string;
}

export interface AttendeesBySection {
  section: string;
  count: number;
  total: number; // total students in section (e.g. 40) for "30/40"
  entries: AttendeeEntry[];
}

@Injectable({ providedIn: 'root' })
export class AttendanceService {
  private _officerRecords: OfficerAttendanceRecord[] = [];
  private _attendeeRecords: AttendeeAttendanceRecord[] = [];
  /** Fallback section totals per event when no Excel roster: key "eventId-section" -> total */
  private _sectionTotals = new Map<string, number>();

  /** Placeholder selfie (simple avatar SVG data URL) when none provided */
  readonly placeholderSelfie = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Ccircle fill='%234a5568' cx='32' cy='32' r='30'/%3E%3Ccircle fill='%23374151' cx='32' cy='26' r='10'/%3E%3Cpath fill='%23374151' d='M12 58c0-12 8-20 20-20s20 8 20 20z'/%3E%3C/svg%3E";

  constructor(
    private sectionsService: SectionsService,
    private eventsService: EventsService
  ) {
    this.seedMockData();
  }

  /** Returns null when GPS is inside the event geofence; otherwise a user-facing rejection message. */
  validateEventCheckInGeofence(event: EventItem, latitude: number, longitude: number): string | null {
    const result = this.eventsService.validateCheckInLocation(event, latitude, longitude);
    return result.ok ? null : result.message;
  }

  parseEventQrPayload(payload: string): number | null {
    const match = /^TRACKIT-EVENT-(\d+)$/.exec(payload.trim());
    if (!match) return null;
    const id = Number(match[1]);
    return Number.isFinite(id) && id > 0 ? id : null;
  }

  /** Ensure scanned QR belongs to the selected event and is still valid. */
  validateEventQrForEvent(
    event: EventItem,
    payload: string
  ): { ok: true } | { ok: false; message: string } {
    const eventId = this.parseEventQrPayload(payload);
    if (eventId == null) {
      return { ok: false, message: 'Invalid event QR code. Scan the official event QR.' };
    }
    if (eventId !== event.id) {
      return { ok: false, message: 'This QR code is not for this event.' };
    }

    const expireWhenDone = event.expireQrWhenEventDone !== false;
    if (event.status === 'previous' && expireWhenDone) {
      return { ok: false, message: 'This event has ended. The QR code is no longer valid.' };
    }
    if (event.cancelled) {
      return { ok: false, message: 'This event was cancelled.' };
    }

    return { ok: true };
  }

  /** Validate QR for the selected event and ensure the device is inside the event geofence when enabled. */
  validateEventQrForEventWithLocation(
    event: EventItem,
    payload: string,
    latitude?: number,
    longitude?: number
  ): { ok: true } | { ok: false; message: string } {
    const qrResult = this.validateEventQrForEvent(event, payload);
    if (!qrResult.ok) {
      return qrResult;
    }

    if (!event.geofenceEnabled) {
      return { ok: true };
    }

    if (latitude == null || longitude == null) {
      return {
        ok: false,
        message: 'Location is required to verify this QR code. Allow location access and try again.',
      };
    }

    const geofenceError = this.validateEventCheckInGeofence(event, latitude, longitude);
    if (geofenceError) {
      return { ok: false, message: geofenceError };
    }

    return { ok: true };
  }

  private validateSelfie(selfieDataUrl?: string): { ok: false; message: string } | null {
    if (!selfieDataUrl?.startsWith('data:image/')) {
      return { ok: false, message: 'A verification selfie is required.' };
    }
    return null;
  }

  /**
   * Gate event QR check-in on geofence rules (circle or DCT polygon).
   * Recording attendance should call this before accepting a scan.
   */
  validateEventQrCheckIn(
    payload: string,
    latitude: number,
    longitude: number
  ): { ok: true; event: EventItem } | { ok: false; message: string } {
    const eventId = this.parseEventQrPayload(payload);
    if (eventId == null) {
      return { ok: false, message: 'Invalid event QR code.' };
    }

    const event = this.eventsService.getById(eventId);
    if (!event) {
      return { ok: false, message: 'Event not found.' };
    }

    const geofenceError = this.validateEventCheckInGeofence(event, latitude, longitude);
    if (geofenceError) {
      return { ok: false, message: geofenceError };
    }

    return { ok: true, event };
  }

  private setSectionTotal(eventId: number, section: string, total: number): void {
    this._sectionTotals.set(`${eventId}-${section}`, total);
  }

  /** Total students in section: from uploaded Excel roster, or fallback to per-event seed total. */
  getSectionTotal(eventId: number, section: string): number {
    const fromRoster = this.sectionsService.getSectionTotal(section);
    if (fromRoster > 0) return fromRoster;
    return this._sectionTotals.get(`${eventId}-${section}`) ?? 0;
  }

  private seedMockData(): void {
    const t = (d: string, time: string) => new Date(`${d}T${time}`).getTime();
    const placeholder = this.placeholderSelfie;

    const seedOfficers = (
      eventId: number,
      date: string,
      startTime: string,
      officers: { officerId: number; officerName: string; section: string; timedOut?: string }[]
    ): void => {
      officers.forEach((o, i) => {
        this._officerRecords.push({
          eventId,
          officerId: o.officerId,
          officerName: o.officerName,
          section: o.section,
          timedInAt: t(date, startTime) + i * 120000,
          timedOutAt: o.timedOut ? t(date, o.timedOut) : undefined,
        });
      });
    };

    const seedStudents = (
      eventId: number,
      date: string,
      startTime: string,
      section: string,
      total: number,
      students: { name: string; studentId: string }[],
      withTimeOut = true
    ): void => {
      this.setSectionTotal(eventId, section, total);
      students.forEach((s, i) => {
        this._attendeeRecords.push({
          eventId,
          section,
          name: s.name,
          studentId: s.studentId,
          timedInAt: t(date, startTime) + i * 90000,
          timedOutAt: withTimeOut ? t(date, startTime) + i * 90000 + 3600000 : undefined,
          imageUrl: placeholder,
        });
      });
    };

    // Event 1 - Weekly General Assembly (2026-02-25)
    seedOfficers(1, '2026-02-25', '13:50:00', [
      { officerId: 1, officerName: 'Faith Turtogo', section: '3D', timedOut: '16:00:00' },
      { officerId: 2, officerName: 'Lance Enri Diamzon', section: '3B', timedOut: '16:00:00' },
      { officerId: 3, officerName: 'Santos Gicelle', section: '3C' },
      { officerId: 4, officerName: 'Jhun Patrick Ramos', section: '2A', timedOut: '15:45:00' },
      { officerId: 5, officerName: 'Bongar Faith', section: '2B', timedOut: '16:00:00' },
      { officerId: 6, officerName: 'Bangate Diamzon', section: '1D' },
      { officerId: 7, officerName: 'Santos Gicelle', section: '1C', timedOut: '15:50:00' },
    ]);
    seedStudents(1, '2026-02-25', '14:05:00', '1A', 40, [
      { name: 'Andrea Cruz', studentId: '2025-01001' },
      { name: 'Benjamin Uy', studentId: '2025-01002' },
      { name: 'Chloe Tan', studentId: '2025-01003' },
      { name: 'Daniel Go', studentId: '2025-01004' },
      { name: 'Ella Chua', studentId: '2025-01005' },
      { name: 'Francis Lim', studentId: '2025-01006' },
      { name: 'Grace Sy', studentId: '2025-01007' },
      { name: 'Hugo Ong', studentId: '2025-01008' },
    ]);
    seedStudents(1, '2026-02-25', '14:10:00', '2A', 38, [
      { name: 'Isabella Ramos', studentId: '2025-02001' },
      { name: 'Jacob Villar', studentId: '2025-02002' },
      { name: 'Kylie Mendoza', studentId: '2025-02003' },
      { name: 'Luis Castillo', studentId: '2025-02004' },
      { name: 'Mia Soriano', studentId: '2025-02005' },
    ], false);
    seedStudents(1, '2026-02-25', '14:15:00', '3D', 42, [
      { name: 'Nathan Reyes', studentId: '2025-03001' },
      { name: 'Olivia Bautista', studentId: '2025-03002' },
      { name: 'Patrick Dela Rosa', studentId: '2025-03003' },
      { name: 'Quinn Navarro', studentId: '2025-03004' },
      { name: 'Rachel Torres', studentId: '2025-03005' },
      { name: 'Samuel Aquino', studentId: '2025-03006' },
      { name: 'Tessa Guzman', studentId: '2025-03007' },
      { name: 'Ulrich Pascual', studentId: '2025-03008' },
      { name: 'Vera Santos', studentId: '2025-03009' },
      { name: 'Wesley Cruz', studentId: '2025-03010' },
    ]);
    seedStudents(1, '2026-02-25', '14:20:00', '4B', 36, [
      { name: 'Xena Lopez', studentId: '2025-04001' },
      { name: 'Yuri Fernandez', studentId: '2025-04002' },
      { name: 'Zoe Martinez', studentId: '2025-04003' },
    ]);

    // Event 2 - Leadership Workshop (2026-02-28)
    seedOfficers(2, '2026-02-28', '08:45:00', [
      { officerId: 1, officerName: 'Faith Turtogo', section: '3D', timedOut: '11:30:00' },
      { officerId: 2, officerName: 'Lance Enri Diamzon', section: '3B', timedOut: '11:30:00' },
      { officerId: 3, officerName: 'Santos Gicelle', section: '2B' },
      { officerId: 4, officerName: 'Jhun Patrick Ramos', section: '1D', timedOut: '11:15:00' },
    ]);
    seedStudents(2, '2026-02-28', '09:05:00', '3A', 40, [
      { name: 'Adrian Koh', studentId: '2024-02801' },
      { name: 'Bianca Lee', studentId: '2024-02802' },
      { name: 'Christian Wu', studentId: '2024-02803' },
      { name: 'Diana Zhang', studentId: '2024-02804' },
      { name: 'Ethan Liu', studentId: '2024-02805' },
      { name: 'Fiona Chen', studentId: '2024-02806' },
    ]);
    seedStudents(2, '2026-02-28', '09:10:00', '3B', 39, [
      { name: 'George Huang', studentId: '2024-02807' },
      { name: 'Hannah Lin', studentId: '2024-02808' },
      { name: 'Ian Song', studentId: '2024-02809' },
      { name: 'Julia Tang', studentId: '2024-02810' },
    ]);
    seedStudents(2, '2026-02-28', '09:15:00', '2B', 37, [
      { name: 'Kevin Wei', studentId: '2024-02811' },
      { name: 'Laura Feng', studentId: '2024-02812' },
      { name: 'Marcus Deng', studentId: '2024-02813' },
      { name: 'Nadia Zhou', studentId: '2024-02814' },
      { name: 'Oscar Ma', studentId: '2024-02815' },
      { name: 'Penny Xu', studentId: '2024-02816' },
      { name: 'Quincy He', studentId: '2024-02817' },
    ]);
    seedStudents(2, '2026-02-28', '09:20:00', '1D', 35, [
      { name: 'Rita Fang', studentId: '2024-02818' },
      { name: 'Steven Jin', studentId: '2024-02819' },
      { name: 'Trina Luo', studentId: '2024-02820' },
    ]);

    // Event 3 - Monthly Briefing (2026-02-20)
    seedOfficers(3, '2026-02-20', '09:55:00', [
      { officerId: 1, officerName: 'Faith Turtogo', section: '3D', timedOut: '11:30:00' },
      { officerId: 2, officerName: 'Lance Enri Diamzon', section: '3B' },
      { officerId: 5, officerName: 'Bongar Faith', section: '2B', timedOut: '11:25:00' },
    ]);
    seedStudents(3, '2026-02-20', '10:00:00', '3D', 40, [
      { name: 'Althea Reyes', studentId: '2021-00341' },
      { name: 'Bryan Santos', studentId: '2021-00342' },
      { name: 'Carmela Cruz', studentId: '2021-00343' },
      { name: 'Dennis Lopez', studentId: '2021-00344' },
      { name: 'Elena Torres', studentId: '2021-00345' },
      { name: 'Felipe Garcia', studentId: '2021-00346' },
      { name: 'Gina Mendoza', studentId: '2021-00347' },
      { name: 'Hector Ramos', studentId: '2021-00348' },
      { name: 'Irene Villanueva', studentId: '2021-00349' },
      { name: 'Jerome Dela Cruz', studentId: '2021-00350' },
      { name: 'Karen Bautista', studentId: '2021-00351' },
      { name: 'Leo Fernandez', studentId: '2021-00352' },
    ]);
    seedStudents(3, '2026-02-20', '10:05:00', '2A', 38, [
      { name: 'Maria Alvarez', studentId: '2022-00201' },
      { name: 'Neil Ocampo', studentId: '2022-00202' },
      { name: 'Olivia Pangilinan', studentId: '2022-00203' },
      { name: 'Paul Salazar', studentId: '2022-00204' },
      { name: 'Queenie Tan', studentId: '2022-00205' },
    ], false);
    seedStudents(3, '2026-02-20', '10:10:00', '1C', 35, [
      { name: 'Rico Dizon', studentId: '2023-00111' },
      { name: 'Sofia Enriquez', studentId: '2023-00112' },
      { name: 'Tommy Gutierrez', studentId: '2023-00113' },
    ]);

    // Event 4 - Orientation Day (2026-02-15)
    seedOfficers(4, '2026-02-15', '07:45:00', [
      { officerId: 1, officerName: 'Faith Turtogo', section: '3D' },
      { officerId: 2, officerName: 'Lance Enri Diamzon', section: '3B' },
      { officerId: 3, officerName: 'Santos Gicelle', section: '3C' },
      { officerId: 4, officerName: 'Jhun Patrick Ramos', section: '2A' },
      { officerId: 5, officerName: 'Bongar Faith', section: '2B' },
      { officerId: 6, officerName: 'Bangate Diamzon', section: '1D' },
      { officerId: 7, officerName: 'Lisa Fernandez', section: '1C' },
      { officerId: 8, officerName: 'David Martinez', section: '4A' },
    ]);
    const sections4 = ['3D', '3D', '3B', '2A', '2A', '2B', '1D', '1C', '4A', '3D'];
    const names4 = ['Anna Lim', 'Ben Yu', 'Cathy Wong', 'Dave Chan', 'Eva Liu', 'Fred Ng', 'Grace Ho', 'Henry Ko', 'Ivy Park', 'Jack Sun', 'Kate Lin', 'Luke Chen', 'Maya Huang', 'Noah Xu', 'Owen Zheng', 'Paula Wu', 'Quinn Jiang', 'Rose Zhang', 'Sam Liu', 'Tina Wang', 'Uma Lee', 'Victor Guo', 'Wendy Cai', 'Xander Deng', 'Yara Zhou', 'Zack Ma', 'Amy Xu', 'Brian He', 'Claire Fang', 'Dan Jin', 'Emma Luo', 'Frank Song', 'Gina Tang', 'Harry Wei', 'Iris Feng', 'Jay Cao', 'Kara Xue', 'Leo Shi', 'Mia Ruan', 'Nick Huang', 'Olivia Shen', 'Peter Lu'];
    for (let i = 0; i < 42; i++) {
      const sec = sections4[i % sections4.length];
      if (i === 0) this.setSectionTotal(4, '3D', 45);
      if (i === 0) this.setSectionTotal(4, '3B', 42);
      if (i === 0) this.setSectionTotal(4, '2A', 40);
      if (i === 0) this.setSectionTotal(4, '2B', 38);
      if (i === 0) this.setSectionTotal(4, '1D', 40);
      if (i === 0) this.setSectionTotal(4, '1C', 39);
      if (i === 0) this.setSectionTotal(4, '4A', 43);
      this._attendeeRecords.push({
        eventId: 4, section: sec, name: names4[i], studentId: `2024-${String(4000 + i).padStart(4, '0')}`,
        timedInAt: t('2026-02-15', '08:00:00') + i * 90000,
        timedOutAt: i >= 39 ? t('2026-02-15', '12:00:00') : undefined,
        imageUrl: placeholder
      });
    }

    // Event 5 - Team Building (2026-02-10)
    seedOfficers(5, '2026-02-10', '12:50:00', [
      { officerId: 1, officerName: 'Faith Turtogo', section: '3D' },
      { officerId: 2, officerName: 'Lance Enri Diamzon', section: '3B' },
      { officerId: 3, officerName: 'Santos Gicelle', section: '3C' },
      { officerId: 4, officerName: 'Jhun Patrick Ramos', section: '2A' },
      { officerId: 5, officerName: 'Bongar Faith', section: '2B' },
      { officerId: 6, officerName: 'Bangate Diamzon', section: '1D' },
    ]);
    const sec5 = ['3D', '2A', '1C', '4A', '2B'];
    this.setSectionTotal(5, '3D', 40);
    this.setSectionTotal(5, '2A', 38);
    this.setSectionTotal(5, '1C', 35);
    this.setSectionTotal(5, '4A', 42);
    this.setSectionTotal(5, '2B', 36);
    const names5 = ['Alex Rivera', 'Bea Soriano', 'Carlo Navarro', 'Dina Mercado', 'Eric Castillo', 'Faye Romero', 'Gio Acosta', 'Hazel Silva', 'Ivan Castro', 'Jade Reyes', 'Ken Soriano', 'Liza Mendoza', 'Mark Villar', 'Nina Guzman', 'Omar Cruz', 'Pia Del Rosario', 'Rex Marquez', 'Sara Bautista', 'Troy Santiago', 'Una Legaspi', 'Vince Cordero', 'Willa Espino', 'Xavi Tolentino', 'Yuki Sato', 'Zeno Reyes', 'Aria Lopez', 'Brett Ong', 'Cielo Tan', 'Dax Lim', 'Echo Chua', 'Finn Sy' ];
    for (let i = 0; i < 30; i++) {
      const section = sec5[i % 5];
      this._attendeeRecords.push({
        eventId: 5, section, name: names5[i], studentId: `2023-${String(5000 + i).padStart(4, '0')}`,
        timedInAt: t('2026-02-10', '13:00:00') + i * 120000,
        imageUrl: placeholder
      });
    }
    this._attendeeRecords.push({
      eventId: 5, section: '3D', name: 'Zara Nolasco', studentId: '2023-5030',
      timedInAt: t('2026-02-10', '13:05:00'), timedOutAt: t('2026-02-10', '16:00:00'),
      imageUrl: placeholder
    });
    this._attendeeRecords.push({
      eventId: 5, section: '2A', name: 'Aaron Palma', studentId: '2023-5031',
      timedInAt: t('2026-02-10', '13:10:00'), timedOutAt: t('2026-02-10', '15:55:00'),
      imageUrl: placeholder
    });
  }

  /** Fill demo attendance for events that have no records yet (e.g. newly published). */
  ensureDemoAttendance(event: EventAttendanceSeed): void {
    if (this.getOfficerRecords(event.id).length > 0 || this.getAttendeeRecords(event.id).length > 0) {
      return;
    }

    const sections = ['1A', '2B', '3C', '4D'];
    const sectionTotals = [40, 38, 42, 36];
    const timeStr = event.whenTime.length === 5 ? `${event.whenTime}:00` : event.whenTime;
    const baseMs = new Date(`${event.whenDate}T${timeStr}`).getTime();
    const placeholder = this.placeholderSelfie;

    const officerPool = event.assignAll
      ? DEFAULT_EVENT_OFFICERS
      : DEFAULT_EVENT_OFFICERS.filter((o) => event.assignedOfficerIds.includes(o.id));

    const officersToSeed = (officerPool.length > 0 ? officerPool : DEFAULT_EVENT_OFFICERS.slice(0, 4)).slice(0, 6);
    officersToSeed.forEach((o, i) => {
      const section = sections[i % sections.length];
      this._officerRecords.push({
        eventId: event.id,
        officerId: o.id,
        officerName: o.name,
        section,
        timedInAt: baseMs - 600000 + i * 120000,
        timedOutAt: i % 2 === 0 ? baseMs + 7200000 : undefined,
      });
    });

    const firstNames = ['Alex', 'Bea', 'Carlo', 'Dina', 'Eric', 'Faye', 'Gio', 'Hazel', 'Ivan', 'Jade'];
    const lastNames = ['Reyes', 'Santos', 'Cruz', 'Lopez', 'Torres', 'Garcia', 'Mendoza', 'Ramos', 'Villanueva', 'Bautista'];

    sections.forEach((section, secIdx) => {
      const total = sectionTotals[secIdx];
      this.setSectionTotal(event.id, section, total);
      const count = 4 + (event.id % 3) + secIdx;
      for (let i = 0; i < count; i++) {
        const name = `${firstNames[(secIdx + i) % firstNames.length]} ${lastNames[(event.id + i) % lastNames.length]}`;
        const timedInAt = baseMs + 300000 + secIdx * 300000 + i * 90000;
        this._attendeeRecords.push({
          eventId: event.id,
          section,
          name,
          studentId: `${2020 + secIdx}-${String(event.id * 100 + i).padStart(4, '0')}`,
          timedInAt,
          timedOutAt: i % 3 !== 2 ? timedInAt + 3600000 : undefined,
          imageUrl: placeholder,
        });
      }
    });
  }

  getOfficerRecords(eventId: number): OfficerAttendanceRecord[] {
    return this._officerRecords.filter((r) => r.eventId === eventId);
  }

  getAttendeeRecords(eventId: number): AttendeeAttendanceRecord[] {
    return this._attendeeRecords.filter((r) => r.eventId === eventId);
  }

  getOfficerRecord(eventId: number, officerId: number): OfficerAttendanceRecord | undefined {
    return this._officerRecords.find((r) => r.eventId === eventId && r.officerId === officerId);
  }

  getStudentRecord(eventId: number, studentId: string): AttendeeAttendanceRecord | undefined {
    const id = studentId.trim();
    return this._attendeeRecords.find((r) => r.eventId === eventId && r.studentId === id);
  }

  recordOfficerTimeIn(
    event: EventItem,
    officer: { id: number; name: string; section: string },
    latitude?: number,
    longitude?: number,
    selfieDataUrl?: string
  ): { ok: true } | { ok: false; message: string } {
    const blocked = this.validateAttendanceEvent(event);
    if (blocked) return blocked;

    const selfieError = this.validateSelfie(selfieDataUrl);
    if (selfieError) return selfieError;

    if (!event.assignAll && !event.assignedOfficerIds.includes(officer.id)) {
      return { ok: false, message: 'You are not assigned to this event.' };
    }
    if (this.getOfficerRecord(event.id, officer.id)) {
      return { ok: false, message: 'You already timed in for this event.' };
    }

    const geofenceError = this.requireGeofenceLocation(event, latitude, longitude);
    if (geofenceError) return { ok: false, message: geofenceError };

    this._officerRecords.push({
      eventId: event.id,
      officerId: officer.id,
      officerName: officer.name,
      section: officer.section,
      timedInAt: Date.now(),
      imageUrl: selfieDataUrl,
    });
    this.syncEventAttendanceCounts(event.id);
    return { ok: true };
  }

  recordOfficerTimeOut(
    event: EventItem,
    officerId: number,
    latitude?: number,
    longitude?: number,
    selfieDataUrl?: string
  ): { ok: true } | { ok: false; message: string } {
    const blocked = this.validateAttendanceEvent(event);
    if (blocked) return blocked;

    const selfieError = this.validateSelfie(selfieDataUrl);
    if (selfieError) return selfieError;

    const record = this.getOfficerRecord(event.id, officerId);
    if (!record) {
      return { ok: false, message: 'Time in first before timing out.' };
    }
    if (record.timedOutAt != null) {
      return { ok: false, message: 'You already timed out for this event.' };
    }

    const geofenceError = this.requireGeofenceLocation(event, latitude, longitude);
    if (geofenceError) return { ok: false, message: geofenceError };

    record.timedOutAt = Date.now();
    record.timedOutImageUrl = selfieDataUrl;
    this.syncEventAttendanceCounts(event.id);
    return { ok: true };
  }

  recordStudentTimeIn(
    event: EventItem,
    student: { studentId: string; fullName: string; section: string },
    latitude?: number,
    longitude?: number,
    selfieDataUrl?: string
  ): { ok: true } | { ok: false; message: string } {
    const blocked = this.validateAttendanceEvent(event);
    if (blocked) return blocked;

    const selfieError = this.validateSelfie(selfieDataUrl);
    if (selfieError) return selfieError;

    if (this.getStudentRecord(event.id, student.studentId)) {
      return { ok: false, message: 'You already timed in for this event.' };
    }

    const geofenceError = this.requireGeofenceLocation(event, latitude, longitude);
    if (geofenceError) return { ok: false, message: geofenceError };

    this._attendeeRecords.push({
      eventId: event.id,
      section: student.section,
      name: student.fullName,
      studentId: student.studentId.trim(),
      timedInAt: Date.now(),
      imageUrl: selfieDataUrl,
    });
    this.syncEventAttendanceCounts(event.id);
    return { ok: true };
  }

  recordStudentTimeOut(
    event: EventItem,
    studentId: string,
    latitude?: number,
    longitude?: number,
    selfieDataUrl?: string
  ): { ok: true } | { ok: false; message: string } {
    const blocked = this.validateAttendanceEvent(event);
    if (blocked) return blocked;

    const selfieError = this.validateSelfie(selfieDataUrl);
    if (selfieError) return selfieError;

    const record = this.getStudentRecord(event.id, studentId);
    if (!record) {
      return { ok: false, message: 'Time in first before timing out.' };
    }
    if (record.timedOutAt != null) {
      return { ok: false, message: 'You already timed out for this event.' };
    }

    const geofenceError = this.requireGeofenceLocation(event, latitude, longitude);
    if (geofenceError) return { ok: false, message: geofenceError };

    record.timedOutAt = Date.now();
    record.timedOutImageUrl = selfieDataUrl;
    this.syncEventAttendanceCounts(event.id);
    return { ok: true };
  }

  private validateAttendanceEvent(
    event: EventItem
  ): { ok: false; message: string } | null {
    if (event.cancelled) {
      return { ok: false, message: 'This event was cancelled.' };
    }
    if (event.status === 'previous') {
      return { ok: false, message: 'This event has ended.' };
    }
    return null;
  }

  private requireGeofenceLocation(
    event: EventItem,
    latitude?: number,
    longitude?: number
  ): string | null {
    if (!event.geofenceEnabled) return null;
    if (latitude == null || longitude == null) {
      return 'Location is required to time in or time out for this event.';
    }
    return this.validateEventCheckInGeofence(event, latitude, longitude);
  }

  private syncEventAttendanceCounts(eventId: number): void {
    const officers = this.getOfficerRecords(eventId);
    const attendees = this.getAttendeeRecords(eventId);
    this.eventsService.updateEvent(eventId, {
      officersTimedIn: officers.length,
      officersTimedOut: officers.filter((r) => r.timedOutAt != null).length,
      attendeesTimedIn: attendees.length,
      attendeesTimedOut: attendees.filter((r) => r.timedOutAt != null).length,
      officersAttended: officers.filter((r) => r.timedOutAt != null).length,
      attendeesScanned: attendees.length,
    });
  }

  getAttendeesBySection(eventId: number): AttendeesBySection[] {
    const records = this.getAttendeeRecords(eventId);
    const bySection = new Map<string, AttendeeEntry[]>();
    records.forEach((r) => {
      const list = bySection.get(r.section) ?? [];
      list.push({
        name: r.name,
        studentId: r.studentId,
        timedInAt: r.timedInAt,
        timedOutAt: r.timedOutAt,
        imageUrl: r.imageUrl
      });
      bySection.set(r.section, list);
    });
    return Array.from(bySection.entries())
      .map(([section, entries]) => ({
        section,
        count: entries.length,
        total: Math.max(entries.length, this.getSectionTotal(eventId, section)),
        entries
      }))
      .sort((a, b) => a.section.localeCompare(b.section));
  }

  /** Students who attended for a specific event and section (for View modal). */
  getSectionStudents(eventId: number, section: string): AttendeeEntry[] {
    const bySection = this.getAttendeesBySection(eventId).find((s) => s.section === section);
    return bySection?.entries ?? [];
  }

  /** Remove all attendance records and totals for a section across every event. */
  removeSectionFromAllEvents(sectionCode: string): void {
    const code = sectionCode.trim().toUpperCase();
    this._attendeeRecords = this._attendeeRecords.filter((r) => r.section !== code);
    const keysToDelete: string[] = [];
    this._sectionTotals.forEach((_, key) => {
      if (key.endsWith(`-${code}`)) {
        keysToDelete.push(key);
      }
    });
    keysToDelete.forEach((k) => this._sectionTotals.delete(k));
  }
}
