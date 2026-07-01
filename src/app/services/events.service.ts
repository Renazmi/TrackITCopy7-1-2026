import { Injectable } from '@angular/core';
import { AuditTrailService } from './audit-trail.service';
import { GeofenceCoordinate, GeofencePresetId, GeofenceType } from '../components/event-geofence-map/event-geofence-map.model';
import { isPointInPolygon, isWithinGeofence } from '../utils/geofence';

export type EventStatus = 'upcoming' | 'current' | 'previous';

export interface EventItem {
  id: number;
  title: string;
  /** Short summary shown on event cards and dashboards. */
  description?: string;
  whenDate: string;
  whenTime: string;
  where: string;
  assignAll: boolean;
  assignedOfficerIds: number[];
  officersAttended: number;
  attendeesScanned: number;
  officersTimedIn: number;
  officersTimedOut: number;
  attendeesTimedIn: number;
  attendeesTimedOut: number;
  status: EventStatus;
  createdAt: number;
  imageUrl?: string;
  cancelled?: boolean;
  /** When true (default), QR code expires when event is marked as done (status previous). */
  expireQrWhenEventDone?: boolean;
  /** Time-in window start (HH:mm). Scans from this time can count as on time. */
  timeInWindowStart?: string;
  /** Time-in window end (HH:mm). Scans after this time are marked late. */
  timeInWindowEnd?: string;
  /** When true, time in/out requires the user to be within the geofence area. */
  geofenceEnabled?: boolean;
  /** Circle pin or polygon boundary center for map display. */
  geofenceLatitude?: number;
  geofenceLongitude?: number;
  /** Allowed distance from the pin, in meters (circle mode only). */
  geofenceRadiusMeters?: number;
  /** Human-readable label from search / map pin / predefined preset. */
  geofencePlaceName?: string;
  /** circle = manual pin + radius; polygon = predefined or custom boundary. */
  geofenceType?: GeofenceType;
  /** Closed polygon vertices when geofenceType is polygon. */
  geofencePolygon?: GeofenceCoordinate[];
  /** Predefined campus preset (e.g. DCT). */
  geofencePreset?: GeofencePresetId;
}

const EVENTS_STORAGE_KEY = 'trackit_events';
const EVENTS_CATALOG_VERSION_KEY = 'trackit_events_catalog_version';
/** Bump when default campus events change so fresh installs and upgrades get the latest list. */
const EVENTS_CATALOG_VERSION = 2;

function campusEvent(
  id: number,
  title: string,
  description: string,
  whenDate: string,
  whenTime: string,
  where: string,
  status: EventStatus,
  createdDaysAgo: number,
  stats?: Partial<
    Pick<
      EventItem,
      | 'officersAttended'
      | 'attendeesScanned'
      | 'officersTimedIn'
      | 'officersTimedOut'
      | 'attendeesTimedIn'
      | 'attendeesTimedOut'
      | 'assignAll'
      | 'assignedOfficerIds'
    >
  >
): EventItem {
  return {
    id,
    title,
    description,
    whenDate,
    whenTime,
    where,
    assignAll: stats?.assignAll ?? true,
    assignedOfficerIds: stats?.assignedOfficerIds ?? [],
    officersAttended: stats?.officersAttended ?? 0,
    attendeesScanned: stats?.attendeesScanned ?? 0,
    officersTimedIn: stats?.officersTimedIn ?? 0,
    officersTimedOut: stats?.officersTimedOut ?? 0,
    attendeesTimedIn: stats?.attendeesTimedIn ?? 0,
    attendeesTimedOut: stats?.attendeesTimedOut ?? 0,
    status,
    createdAt: Date.now() - 86400000 * createdDaysAgo,
  };
}

const DEFAULT_EVENTS: EventItem[] = [
  campusEvent(
    1,
    'Colloquium',
    'Student research presentations and academic panel discussions.',
    '2026-09-08',
    '09:00',
    'DCT Auditorium',
    'upcoming',
    3
  ),
  campusEvent(
    2,
    'Intramurals',
    'Campus-wide sports and games competition among student teams.',
    '2026-10-06',
    '07:00',
    'DCT Gymnasium & Sports Grounds',
    'upcoming',
    2
  ),
  campusEvent(
    3,
    'Foundation Day',
    'Annual celebration of the institution’s founding and heritage.',
    '2026-08-15',
    '08:00',
    'DCT Main Grounds',
    'upcoming',
    5
  ),
  campusEvent(
    4,
    'Buwan ng Wika',
    'Programs and activities honoring Filipino language and culture.',
    '2026-06-24',
    '09:00',
    'DCT Covered Court',
    'current',
    8,
    {
      officersAttended: 6,
      attendeesScanned: 120,
      officersTimedIn: 6,
      officersTimedOut: 2,
      attendeesTimedIn: 98,
      attendeesTimedOut: 45,
    }
  ),
  campusEvent(
    5,
    'Graduation',
    'Commencement ceremony honoring graduating students and their families.',
    '2026-04-18',
    '14:00',
    'DCT Auditorium',
    'previous',
    70,
    {
      officersAttended: 8,
      attendeesScanned: 420,
      officersTimedIn: 8,
      officersTimedOut: 8,
      attendeesTimedIn: 380,
      attendeesTimedOut: 375,
    }
  ),
  campusEvent(
    6,
    'Acculturation',
    'Welcome program helping new students adjust to campus life.',
    '2026-05-12',
    '08:30',
    'DCT Student Lounge',
    'previous',
    45,
    {
      officersAttended: 5,
      attendeesScanned: 180,
      officersTimedIn: 5,
      officersTimedOut: 5,
      attendeesTimedIn: 165,
      attendeesTimedOut: 160,
    }
  ),
  campusEvent(
    7,
    'Capstone Orientation',
    'Briefing on capstone requirements, timelines, and deliverables.',
    '2026-05-20',
    '13:00',
    'DCT Conference Hall',
    'previous',
    38,
    {
      officersAttended: 4,
      attendeesScanned: 95,
      officersTimedIn: 4,
      officersTimedOut: 4,
      attendeesTimedIn: 88,
      attendeesTimedOut: 85,
    }
  ),
  campusEvent(
    8,
    'OJT Orientation',
    'Pre-deployment orientation for on-the-job training requirements.',
    '2026-05-26',
    '10:00',
    'DCT Room 301',
    'previous',
    32,
    {
      officersAttended: 4,
      attendeesScanned: 110,
      officersTimedIn: 4,
      officersTimedOut: 3,
      attendeesTimedIn: 102,
      attendeesTimedOut: 98,
    }
  ),
];

@Injectable({ providedIn: 'root' })
export class EventsService {
  private nextId = 9;
  private _events: EventItem[] = [];

  constructor(private audit: AuditTrailService) {
    this.loadEvents();
  }

  private loadEvents(): void {
    const catalogVersion = localStorage.getItem(EVENTS_CATALOG_VERSION_KEY);
    const useDefaults = catalogVersion !== String(EVENTS_CATALOG_VERSION);

    if (!useDefaults) {
      try {
        const raw = localStorage.getItem(EVENTS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as EventItem[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            this._events = parsed;
            this.nextId = Math.max(...this._events.map((e) => e.id), 0) + 1;
            return;
          }
        }
      } catch {
        // Fall through to defaults.
      }
    }

    this._events = DEFAULT_EVENTS.map((e) => ({ ...e }));
    this.nextId = 9;
    this.save();
    try {
      localStorage.setItem(EVENTS_CATALOG_VERSION_KEY, String(EVENTS_CATALOG_VERSION));
    } catch {}
  }

  private save(): void {
    try {
      localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(this._events));
    } catch {}
  }

  get events(): EventItem[] {
    return this._events;
  }

  getById(id: number): EventItem | undefined {
    return this._events.find((e) => e.id === id);
  }

  addEvent(event: Omit<EventItem, 'id'>): EventItem {
    const newEvent: EventItem = { ...event, id: this.nextId++ };
    this._events = [newEvent, ...this._events];
    this.save();
    this.audit.addEntry('Created event', newEvent.title);
    return newEvent;
  }

  updateEvent(id: number, updates: Partial<EventItem>): void {
    const prev = this.getById(id);
    this._events = this._events.map((e) => (e.id === id ? { ...e, ...updates } : e));
    this.save();
    this.audit.addEntry('Updated event', prev?.title ?? 'Event #' + id);
  }

  removeEvent(id: number): void {
    const prev = this.getById(id);
    this._events = this._events.filter((e) => e.id !== id);
    this.save();
    this.audit.addEntry('Removed event', prev?.title ?? 'Event #' + id);
  }

  getNextId(): number {
    return this.nextId;
  }

  isWithinEventGeofence(event: EventItem, latitude: number, longitude: number): boolean {
    if (!event.geofenceEnabled) return true;

    if (event.geofenceType === 'polygon' && event.geofencePolygon && event.geofencePolygon.length >= 3) {
      return isPointInPolygon(latitude, longitude, event.geofencePolygon);
    }

    if (
      event.geofenceLatitude == null ||
      event.geofenceLongitude == null ||
      !event.geofenceRadiusMeters ||
      event.geofenceRadiusMeters <= 0
    ) {
      return false;
    }

    return isWithinGeofence(
      event.geofenceLatitude,
      event.geofenceLongitude,
      event.geofenceRadiusMeters,
      latitude,
      longitude
    );
  }

  validateCheckInLocation(
    event: EventItem,
    latitude: number,
    longitude: number
  ): { ok: true } | { ok: false; message: string } {
    if (!event.geofenceEnabled) return { ok: true };

    if (this.isWithinEventGeofence(event, latitude, longitude)) {
      return { ok: true };
    }

    const areaLabel =
      event.geofencePreset === 'dct' || event.geofencePlaceName === 'DCT'
        ? 'the DCT campus boundary'
        : 'the event area';

    return {
      ok: false,
      message: `Check-in rejected. You must be inside ${areaLabel} to time in or time out.`,
    };
  }
}
