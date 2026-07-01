import { Injectable } from '@angular/core';
import { AdminAuthService } from './admin-auth.service';

export interface AuditEntry {
  id: number;
  timestamp: number;
  user: string;
  action: string;
  details: string;
}

const STORAGE_KEY = 'trackit_audit_trail';
const MAX_ENTRIES = 100;

@Injectable({ providedIn: 'root' })
export class AuditTrailService {
  private nextId = 1;
  private _entries: AuditEntry[] = [];

  constructor(private adminAuth: AdminAuthService) {
    this.load();
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AuditEntry[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          this._entries = parsed;
          this.nextId = Math.max(...this._entries.map((e) => e.id), 0) + 1;
          return;
        }
      }
    } catch {}
    this._entries = [];
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._entries));
    } catch {}
  }

  /** Log an action for the audit trail (user is taken from current admin). */
  addEntry(action: string, details: string = ''): void {
    const user = this.adminAuth.getCurrentDisplayName() || 'Admin';
    const entry: AuditEntry = {
      id: this.nextId++,
      timestamp: Date.now(),
      user,
      action: action.trim(),
      details: details.trim()
    };
    this._entries = [entry, ...this._entries].slice(0, MAX_ENTRIES);
    this.save();
  }

  /** Get entries newest first. */
  getEntries(): AuditEntry[] {
    return this._entries;
  }

  /** Clear all audit entries (admin reset). */
  resetAuditTrail(): void {
    this._entries = [];
    this.nextId = 1;
    this.save();
  }

  /** Date part for layout (e.g. "Feb 20, 2026"). */
  formatDatePart(ts: number): string {
    return new Date(ts).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
  }

  /** Time part for layout (e.g. "9:15 AM"). */
  formatTimePart(ts: number): string {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  /** Format date and time for display (e.g. "Feb 20, 2026, 9:15 AM"). */
  formatTime(ts: number): string {
    const d = new Date(ts);
    const dateStr = d.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
    const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `${dateStr}, ${timeStr}`;
  }
}
