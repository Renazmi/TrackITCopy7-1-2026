/// <reference path="../../../qrcode.d.ts" />
import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { AdminTopNavComponent } from '../../components/admin-top-nav/admin-top-nav.component';
import { AccessControlService } from '../../services/access-control.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  locationOutline,
  timeOutline,
  personOutline,
  qrCodeOutline,
  createOutline,
  trashOutline,
  closeCircleOutline,
  shareOutline,
  downloadOutline,
  logInOutline,
  logOutOutline,
  cameraOutline,
  checkmarkCircleOutline,
} from 'ionicons/icons';
import { EventsService, EventItem, EventStatus } from '../../services/events.service';
import { AttendanceService } from '../../services/attendance.service';
import { StudentAuthService } from '../../services/student-auth.service';
import { OfficersService } from '../../services/officers.service';
import { SectionsService } from '../../services/sections.service';

interface ActionConfirmConfig {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  run: () => void;
}

type AttendanceModalMode = 'time-in' | 'time-out';
type AttendanceModalStep = 'qr' | 'selfie';

interface AttendanceModalState {
  event: EventItem;
  mode: AttendanceModalMode;
  step: AttendanceModalStep;
}

@Component({
  selector: 'app-events-list',
  templateUrl: './events-list.page.html',
  styleUrls: ['./events-list.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule, AdminTopNavComponent],
})
export class EventsListPage implements OnInit, OnDestroy {
  @ViewChild('attendanceSelfieInput') attendanceSelfieInputRef?: ElementRef<HTMLInputElement>;

  eventFilter: EventStatus = 'upcoming';
  searchByName = '';
  viewPeriod: 'all' | 'daily' | 'weekly' | 'monthly' | 'yearly' = 'all';
  filterDate = '';

  deleteConfirmEventId: number | null = null;
  cancelConfirmEventId: number | null = null;
  rescheduleEventId: number | null = null;
  rescheduleDate = '';
  rescheduleTime = '';
  actionConfirm: ActionConfirmConfig | null = null;

  qrModalEvent: { id: number; title: string } | null = null;
  qrCodeDataUrl = '';
  qrExpired = false;

  attendanceFeedback = '';
  attendanceFeedbackEventId: number | null = null;
  attendanceFeedbackIsError = false;
  attendanceBusyEventId: number | null = null;

  attendanceModal: AttendanceModalState | null = null;
  attendanceModalError = '';
  attendanceQrVerified = false;
  attendanceSelfiePreview = '';
  attendanceManualQr = '';
  manualQrVerifying = false;
  qrScannerBusy = false;
  qrScannerActive = false;

  private qrScanner: import('html5-qrcode').Html5Qrcode | null = null;
  private qrScanHandled = false;

  constructor(
    private router: Router,
    public eventsService: EventsService,
    public access: AccessControlService,
    private attendanceService: AttendanceService,
    private studentAuth: StudentAuthService,
    private officersService: OfficersService,
    private sectionsService: SectionsService
  ) {
    addIcons({
      'calendar-outline': calendarOutline,
      'location-outline': locationOutline,
      'time-outline': timeOutline,
      'person-outline': personOutline,
      'qr-code-outline': qrCodeOutline,
      'create-outline': createOutline,
      'trash-outline': trashOutline,
      'close-circle-outline': closeCircleOutline,
      'share-outline': shareOutline,
      'download-outline': downloadOutline,
      'log-in-outline': logInOutline,
      'log-out-outline': logOutOutline,
      'camera-outline': cameraOutline,
      'checkmark-circle-outline': checkmarkCircleOutline,
    });
  }

  ngOnInit() {}

  ngOnDestroy(): void {
    void this.stopQrScanner();
  }

  get canManageEvents(): boolean {
    return this.access.canManageEvents();
  }

  get canRecordAttendance(): boolean {
    return this.access.canRecordEventAttendance();
  }

  get pageSubtitle(): string {
    return this.canManageEvents
      ? 'Browse, filter, and manage published events.'
      : 'Browse campus events. Time in requires scanning the event QR and a selfie; time out requires a selfie only.';
  }

  setEventFilter(status: EventStatus): void {
    this.eventFilter = status;
  }

  setViewPeriod(period: 'all' | 'daily' | 'weekly' | 'monthly' | 'yearly'): void {
    this.viewPeriod = period;
    if (!this.filterDate && period !== 'all') {
      const now = new Date();
      this.filterDate =
        now.getFullYear() +
        '-' +
        String(now.getMonth() + 1).padStart(2, '0') +
        '-' +
        String(now.getDate()).padStart(2, '0');
    }
  }

  private getPeriodRange(): { start: string; end: string } | null {
    if (this.viewPeriod === 'all') return null;
    const ref = this.filterDate ? new Date(this.filterDate + 'T12:00:00') : new Date();
    const y = ref.getFullYear();
    const m = String(ref.getMonth() + 1).padStart(2, '0');
    const d = String(ref.getDate()).padStart(2, '0');
    let start: string;
    let end: string;
    if (this.viewPeriod === 'daily') {
      start = end = `${y}-${m}-${d}`;
    } else if (this.viewPeriod === 'weekly') {
      const day = ref.getDay();
      const sun = new Date(ref);
      sun.setDate(ref.getDate() - day);
      const sat = new Date(sun);
      sat.setDate(sun.getDate() + 6);
      start =
        sun.getFullYear() +
        '-' +
        String(sun.getMonth() + 1).padStart(2, '0') +
        '-' +
        String(sun.getDate()).padStart(2, '0');
      end =
        sat.getFullYear() +
        '-' +
        String(sat.getMonth() + 1).padStart(2, '0') +
        '-' +
        String(sat.getDate()).padStart(2, '0');
    } else if (this.viewPeriod === 'monthly') {
      start = `${y}-${m}-01`;
      const lastDay = new Date(y, ref.getMonth() + 1, 0).getDate();
      end = `${y}-${m}-${String(lastDay).padStart(2, '0')}`;
    } else {
      start = `${y}-01-01`;
      end = `${y}-12-31`;
    }
    return { start, end };
  }

  getFilteredEvents(): EventItem[] {
    let list = this.eventsService.events.filter((e) => e.status === this.eventFilter);
    if (!this.canManageEvents) {
      return list;
    }
    const name = this.searchByName.trim().toLowerCase();
    if (name) {
      list = list.filter((e) => e.title.toLowerCase().includes(name));
    }
    const range = this.getPeriodRange();
    if (range) {
      list = list.filter((e) => e.whenDate >= range.start && e.whenDate <= range.end);
    }
    return list;
  }

  getAssignedOfficersCount(event: EventItem): number | string {
    if (event.assignAll) return 'All';
    return event.assignedOfficerIds.length;
  }

  formatAttendanceTime(timestamp: number): string {
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  hasTimedIn(event: EventItem): boolean {
    return this.getMyAttendanceRecord(event) != null;
  }

  hasTimedOut(event: EventItem): boolean {
    const record = this.getMyAttendanceRecord(event);
    return record?.timedOutAt != null;
  }

  canTimeIn(event: EventItem): boolean {
    return !event.cancelled && event.status !== 'previous' && !this.hasTimedIn(event);
  }

  canTimeOut(event: EventItem): boolean {
    return !event.cancelled && event.status !== 'previous' && this.hasTimedIn(event) && !this.hasTimedOut(event);
  }

  getMyTimedInLabel(event: EventItem): string | null {
    const record = this.getMyAttendanceRecord(event);
    if (!record) return null;
    return this.formatAttendanceTime(record.timedInAt);
  }

  getMyTimedOutLabel(event: EventItem): string | null {
    const record = this.getMyAttendanceRecord(event);
    if (!record?.timedOutAt) return null;
    return this.formatAttendanceTime(record.timedOutAt);
  }

  private getMyAttendanceRecord(event: EventItem): { timedInAt: number; timedOutAt?: number } | null {
    if (this.access.isStudent()) {
      const studentId = this.studentAuth.getCurrentStudentAccount()?.studentId;
      if (!studentId) return null;
      return this.attendanceService.getStudentRecord(event.id, studentId) ?? null;
    }
    if (this.access.isOfficer()) {
      const officer = this.officersService.getCurrentOfficer();
      if (!officer) return null;
      return this.attendanceService.getOfficerRecord(event.id, officer.id) ?? null;
    }
    return null;
  }

  async recordTimeIn(event: EventItem): Promise<void> {
    if (!this.canRecordAttendance || !this.canTimeIn(event)) return;
    this.openAttendanceModal(event, 'time-in');
  }

  async recordTimeOut(event: EventItem): Promise<void> {
    if (!this.canRecordAttendance || !this.canTimeOut(event)) return;
    this.openAttendanceModal(event, 'time-out');
  }

  openAttendanceModal(event: EventItem, mode: AttendanceModalMode): void {
    this.clearAttendanceFeedback();
    this.attendanceModalError = '';
    this.attendanceQrVerified = mode === 'time-out';
    this.attendanceSelfiePreview = '';
    this.attendanceManualQr = '';
    this.qrScanHandled = false;
    this.attendanceModal = {
      event,
      mode,
      step: mode === 'time-in' ? 'qr' : 'selfie',
    };

    if (mode === 'time-in') {
      setTimeout(() => void this.startQrScanner(), 150);
    }
  }

  closeAttendanceModal(): void {
    void this.stopQrScanner();
    this.attendanceModal = null;
    this.attendanceModalError = '';
    this.attendanceQrVerified = false;
    this.attendanceSelfiePreview = '';
    this.attendanceManualQr = '';
    this.qrScanHandled = false;
  }

  get attendanceModalTitle(): string {
    if (!this.attendanceModal) return '';
    return this.attendanceModal.mode === 'time-in' ? 'Time in' : 'Time out';
  }

  get attendanceModalStepLabel(): string {
    if (!this.attendanceModal) return '';
    if (this.attendanceModal.mode === 'time-out') return 'Take a selfie to time out';
    return this.attendanceModal.step === 'qr'
      ? 'Step 1 of 2 — Scan event QR code'
      : 'Step 2 of 2 — Take a selfie';
  }

  get attendanceQrRequiresLocation(): boolean {
    return this.attendanceModal?.event.geofenceEnabled === true;
  }

  async submitManualQr(): Promise<void> {
    if (!this.attendanceModal || this.manualQrVerifying) return;
    const payload = this.attendanceManualQr.trim();
    if (!payload) {
      this.attendanceModalError = 'Enter the event QR code to verify.';
      return;
    }
    await this.verifyQrPayload(payload, true);
  }

  openSelfieCapture(): void {
    this.attendanceSelfieInputRef?.nativeElement?.click();
  }

  onSelfieSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.attendanceModalError = 'Please select an image file.';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      this.attendanceSelfiePreview = String(reader.result ?? '');
      this.attendanceModalError = '';
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  backToQrStep(): void {
    if (!this.attendanceModal || this.attendanceModal.mode !== 'time-in') return;
    this.attendanceModal = { ...this.attendanceModal, step: 'qr' };
    this.attendanceSelfiePreview = '';
    this.attendanceQrVerified = false;
    this.attendanceModalError = '';
    this.qrScanHandled = false;
    setTimeout(() => void this.startQrScanner(), 150);
  }

  async confirmAttendance(): Promise<void> {
    if (!this.attendanceModal) return;
    if (!this.attendanceSelfiePreview) {
      this.attendanceModalError = 'Take a verification selfie to continue.';
      return;
    }
    if (this.attendanceModal.mode === 'time-in' && !this.attendanceQrVerified) {
      this.attendanceModalError = 'Scan the event QR code before taking a selfie.';
      return;
    }

    const event = this.attendanceModal.event;
    this.attendanceBusyEventId = event.id;
    this.attendanceModalError = '';

    const coords = event.geofenceEnabled ? await this.getCurrentCoordinates() : undefined;
    const result =
      this.attendanceModal.mode === 'time-in'
        ? this.access.isStudent()
          ? this.recordStudentTimeIn(event, coords, this.attendanceSelfiePreview)
          : this.recordOfficerTimeIn(event, coords, this.attendanceSelfiePreview)
        : this.access.isStudent()
          ? this.recordStudentTimeOut(event, coords, this.attendanceSelfiePreview)
          : this.recordOfficerTimeOut(event, coords, this.attendanceSelfiePreview);

    this.attendanceBusyEventId = null;

    if (!result.ok) {
      this.attendanceModalError = result.message;
      return;
    }

    const successMessage =
      this.attendanceModal.mode === 'time-in' ? 'Timed in successfully.' : 'Timed out successfully.';
    this.closeAttendanceModal();
    this.showAttendanceFeedback(event.id, successMessage, false);
  }

  private handleQrPayload(payload: string): void {
    void this.verifyQrPayload(payload, false);
  }

  private async verifyQrPayload(payload: string, fromManual: boolean): Promise<void> {
    if (!this.attendanceModal || this.qrScanHandled) return;

    const event = this.attendanceModal.event;
    this.attendanceModalError = '';

    if (fromManual) {
      this.manualQrVerifying = true;
    }

    try {
      const coords = event.geofenceEnabled ? await this.getCurrentCoordinates() : undefined;
      const result = this.attendanceService.validateEventQrForEventWithLocation(
        event,
        payload,
        coords?.latitude,
        coords?.longitude
      );

      if (!result.ok) {
        this.attendanceModalError = result.message;
        return;
      }

      this.qrScanHandled = true;
      this.attendanceQrVerified = true;
      await this.stopQrScanner();
      this.attendanceModal = { ...this.attendanceModal, step: 'selfie' };
    } finally {
      if (fromManual) {
        this.manualQrVerifying = false;
      }
    }
  }

  private async startQrScanner(): Promise<void> {
    if (!this.attendanceModal || this.attendanceModal.step !== 'qr') return;

    await this.stopQrScanner();
    this.qrScannerBusy = true;
    this.attendanceModalError = '';

    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      this.qrScanner = new Html5Qrcode('attendance-qr-reader');
      await this.qrScanner.start(
        { facingMode: 'environment' },
        { fps: 8, qrbox: { width: 240, height: 240 } },
        (decodedText) => this.handleQrPayload(decodedText),
        () => {}
      );
      this.qrScannerActive = true;
    } catch {
      this.attendanceModalError =
        'Could not open the camera. Allow camera access or enter the QR code manually below.';
    } finally {
      this.qrScannerBusy = false;
    }
  }

  private async stopQrScanner(): Promise<void> {
    this.qrScannerActive = false;
    if (!this.qrScanner) return;

    try {
      if (this.qrScanner.isScanning) {
        await this.qrScanner.stop();
      }
      this.qrScanner.clear();
    } catch {
      // Scanner may already be stopped when the modal closes.
    } finally {
      this.qrScanner = null;
    }
  }

  private recordStudentTimeIn(
    event: EventItem,
    coords?: { latitude: number; longitude: number },
    selfieDataUrl?: string
  ): { ok: true } | { ok: false; message: string } {
    const account = this.studentAuth.getCurrentStudentAccount();
    if (!account) {
      return { ok: false, message: 'Sign in again to record attendance.' };
    }
    const roster = this.sectionsService.findStudentById(account.studentId);
    return this.attendanceService.recordStudentTimeIn(
      event,
      {
        studentId: account.studentId,
        fullName: account.fullName,
        section: roster?.section ?? '—',
      },
      coords?.latitude,
      coords?.longitude,
      selfieDataUrl
    );
  }

  private recordStudentTimeOut(
    event: EventItem,
    coords?: { latitude: number; longitude: number },
    selfieDataUrl?: string
  ): { ok: true } | { ok: false; message: string } {
    const account = this.studentAuth.getCurrentStudentAccount();
    if (!account) {
      return { ok: false, message: 'Sign in again to record attendance.' };
    }
    return this.attendanceService.recordStudentTimeOut(
      event,
      account.studentId,
      coords?.latitude,
      coords?.longitude,
      selfieDataUrl
    );
  }

  private recordOfficerTimeIn(
    event: EventItem,
    coords?: { latitude: number; longitude: number },
    selfieDataUrl?: string
  ): { ok: true } | { ok: false; message: string } {
    const officer = this.officersService.getCurrentOfficer();
    if (!officer) {
      return { ok: false, message: 'Sign in again to record attendance.' };
    }
    return this.attendanceService.recordOfficerTimeIn(
      event,
      { id: officer.id, name: officer.name, section: officer.section },
      coords?.latitude,
      coords?.longitude,
      selfieDataUrl
    );
  }

  private recordOfficerTimeOut(
    event: EventItem,
    coords?: { latitude: number; longitude: number },
    selfieDataUrl?: string
  ): { ok: true } | { ok: false; message: string } {
    const officer = this.officersService.getCurrentOfficer();
    if (!officer) {
      return { ok: false, message: 'Sign in again to record attendance.' };
    }
    return this.attendanceService.recordOfficerTimeOut(
      event,
      officer.id,
      coords?.latitude,
      coords?.longitude,
      selfieDataUrl
    );
  }

  private getCurrentCoordinates(): Promise<{ latitude: number; longitude: number } | undefined> {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve(undefined);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (position) =>
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          }),
        () => resolve(undefined),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    });
  }

  private showAttendanceFeedback(eventId: number, message: string, isError: boolean): void {
    this.attendanceFeedbackEventId = eventId;
    this.attendanceFeedback = message;
    this.attendanceFeedbackIsError = isError;
  }

  private clearAttendanceFeedback(): void {
    this.attendanceFeedback = '';
    this.attendanceFeedbackEventId = null;
    this.attendanceFeedbackIsError = false;
  }

  editEvent(event: EventItem): void {
    if (!this.canManageEvents) return;
    this.router.navigate(['/events/publish'], { queryParams: { edit: event.id } });
  }

  openDeleteConfirm(eventId: number): void {
    this.deleteConfirmEventId = eventId;
  }

  closeDeleteConfirm(): void {
    this.deleteConfirmEventId = null;
  }

  confirmDeleteEvent(): void {
    if (this.deleteConfirmEventId != null) {
      this.eventsService.removeEvent(this.deleteConfirmEventId);
      this.closeDeleteConfirm();
    }
  }

  openCancelConfirm(event: EventItem): void {
    if (event.cancelled) return;
    this.cancelConfirmEventId = event.id;
  }

  closeCancelConfirm(): void {
    this.cancelConfirmEventId = null;
  }

  confirmCancelEvent(): void {
    if (this.cancelConfirmEventId == null) return;
    this.eventsService.updateEvent(this.cancelConfirmEventId, { cancelled: true, status: 'previous' });
    this.closeCancelConfirm();
  }

  openReschedule(event: EventItem): void {
    this.rescheduleEventId = event.id;
    this.rescheduleDate = event.whenDate;
    this.rescheduleTime = event.whenTime;
  }

  closeReschedule(): void {
    this.rescheduleEventId = null;
    this.rescheduleDate = '';
    this.rescheduleTime = '';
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

  requestRescheduleConfirm(): void {
    const whenDate = (this.rescheduleDate || '').trim();
    const whenTime = (this.rescheduleTime || '').trim();
    if (this.rescheduleEventId == null || !whenDate || !whenTime) return;
    this.openActionConfirm({
      title: 'Reschedule event',
      message: `Reschedule this event to ${whenDate} at ${whenTime}?`,
      confirmLabel: 'Apply',
      run: () => this.applyReschedule(),
    });
  }

  applyReschedule(): void {
    if (this.rescheduleEventId == null) return;
    const whenDate = (this.rescheduleDate || '').trim();
    const whenTime = (this.rescheduleTime || '').trim();
    if (!whenDate || !whenTime) return;
    this.eventsService.updateEvent(this.rescheduleEventId, { whenDate, whenTime });
    this.closeReschedule();
  }

  getQrPayload(eventId: number): string {
    return `TRACKIT-EVENT-${eventId}`;
  }

  openQrModal(eventId: number, eventTitle: string): void {
    this.qrModalEvent = { id: eventId, title: eventTitle };
    this.qrCodeDataUrl = '';
    const event = this.eventsService.getById(eventId);
    const expireWhenDone = event?.expireQrWhenEventDone !== false;
    this.qrExpired = event?.status === 'previous' && expireWhenDone;
    if (!this.qrExpired) this.generateQrCode(eventId);
  }

  closeQrModal(): void {
    this.qrModalEvent = null;
    this.qrCodeDataUrl = '';
    this.qrExpired = false;
  }

  downloadQr(): void {
    if (!this.qrCodeDataUrl || this.qrExpired || !this.qrModalEvent) return;
    const link = document.createElement('a');
    link.href = this.qrCodeDataUrl;
    link.download = this.safeQrFileName();
    link.click();
  }

  private safeQrFileName(): string {
    const title = this.qrModalEvent?.title ?? 'event';
    const safe = title.replace(/[^a-zA-Z0-9-_]/g, '-').replace(/-+/g, '-').slice(0, 40);
    return `${safe || 'event'}-QR.png`;
  }

  async shareQr(): Promise<void> {
    if (!this.qrCodeDataUrl || this.qrExpired || !this.qrModalEvent) return;
    try {
      const blob = await fetch(this.qrCodeDataUrl).then((r) => r.blob());
      const file = new File([blob], this.safeQrFileName(), { type: 'image/png' });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: this.qrModalEvent.title,
          text: 'Event QR code – officers can scan to time in and time out.',
          files: [file],
        });
      } else {
        this.downloadQr();
      }
    } catch {
      this.downloadQr();
    }
  }

  generateQrCode(eventId: number): void {
    import('qrcode')
      .then((mod) => {
        const QRCode = mod.default ?? mod;
        QRCode.toDataURL(this.getQrPayload(eventId), { width: 280, margin: 2 })
          .then((url: string) => {
            this.qrCodeDataUrl = url;
          })
          .catch(() => {
            this.qrCodeDataUrl = '';
          });
      })
      .catch(() => {
        this.qrCodeDataUrl = '';
      });
  }

  openQrForEvent(event: EventItem): void {
    const expireWhenDone = event.expireQrWhenEventDone !== false;
    if (event.status === 'previous' && expireWhenDone) {
      this.qrModalEvent = { id: event.id, title: event.title };
      this.qrCodeDataUrl = '';
      this.qrExpired = true;
      return;
    }
    this.openQrModal(event.id, event.title);
  }
}
