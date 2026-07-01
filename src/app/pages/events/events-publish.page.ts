/// <reference path="../../../qrcode.d.ts" />
import { Component, OnDestroy, OnInit } from '@angular/core';
import { AdminTopNavComponent } from '../../components/admin-top-nav/admin-top-nav.component';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonIcon, ViewWillEnter } from '@ionic/angular/standalone';
import { ActivatedRoute, Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  calendarOutline,
  addOutline,
  createOutline,
  qrCodeOutline,
  imageOutline,
  shareOutline,
  downloadOutline,
} from 'ionicons/icons';
import { EventsService, EventItem } from '../../services/events.service';
import { DEFAULT_EVENT_OFFICERS } from './event-officers';
import { Subscription } from 'rxjs';
import { GeofencePickerService, PublishEventFormDraft } from '../../services/geofence-picker.service';
import { MANUAL_GEOFENCE_DEFAULT } from '../../utils/predefined-locations';
import { EventGeofenceMapComponent } from '../../components/event-geofence-map/event-geofence-map.component';
import {
  EventGeofenceValue,
  GeofenceCoordinate,
  GeofencePresetId,
  GeofenceType,
} from '../../components/event-geofence-map/event-geofence-map.model';

interface ActionConfirmConfig {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  run: () => void;
}

@Component({
  selector: 'app-events-publish',
  templateUrl: './events-publish.page.html',
  styleUrls: ['./events-publish.page.scss'],
  standalone: true,
  imports: [IonContent, IonIcon, CommonModule, FormsModule, AdminTopNavComponent, EventGeofenceMapComponent],
})
export class EventsPublishPage implements OnInit, OnDestroy, ViewWillEnter {
  officers = DEFAULT_EVENT_OFFICERS;

  newEventTitle = '';
  newEventDate = '';
  newEventTime = '';
  newEventWhere = '';
  assignAll = false;
  selectedOfficerIds: number[] = [];
  newEventImageUrl = '';
  expireQrWhenEventDone = true;
  timeInWindowStart = '';
  timeInWindowEnd = '';
  geofenceEnabled = false;
  geofenceType: GeofenceType = 'circle';
  geofenceLatitude: number | null = null;
  geofenceLongitude: number | null = null;
  geofenceRadiusMeters = 100;
  geofencePlaceName = '';
  geofencePolygon: GeofenceCoordinate[] | null = null;
  geofencePreset: GeofencePresetId | null = null;
  editingEventId: number | null = null;
  formError = '';

  actionConfirm: ActionConfirmConfig | null = null;
  qrModalEvent: { id: number; title: string } | null = null;
  qrCodeDataUrl = '';
  qrExpired = false;
  private querySub?: Subscription;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    public eventsService: EventsService,
    private geofencePicker: GeofencePickerService
  ) {
    addIcons({
      'calendar-outline': calendarOutline,
      'add-outline': addOutline,
      'create-outline': createOutline,
      'qr-code-outline': qrCodeOutline,
      'image-outline': imageOutline,
      'share-outline': shareOutline,
      'download-outline': downloadOutline,
    });
  }

  ngOnInit(): void {
    const fromPicker = this.applyReturnFromPicker();
    this.syncEditFromRoute(fromPicker);
    this.querySub = this.route.queryParamMap.subscribe(() => {
      if (this.applyReturnFromPicker()) {
        return;
      }
      this.syncEditFromRoute();
    });
  }

  ionViewWillEnter(): void {
    this.applyReturnFromPicker();
  }

  private applyReturnFromPicker(): boolean {
    const result = this.geofencePicker.consumeResult();
    if (!result) return false;

    const formDraft = this.geofencePicker.consumeFormDraft();
    if (formDraft) {
      this.restoreFormDraft(formDraft);
    }

    this.geofenceEnabled = true;
    this.geofenceType = 'circle';
    this.geofencePolygon = null;
    this.geofencePreset = null;
    this.geofenceLatitude = result.latitude;
    this.geofenceLongitude = result.longitude;
    this.geofenceRadiusMeters = result.radiusMeters;
    this.geofencePlaceName = result.placeName;
    if (result.placeName) {
      this.newEventWhere = result.placeName;
    }

    return true;
  }

  openMapPicker(): void {
    this.geofencePicker.setFormDraft(this.captureFormDraft());
    this.geofencePicker.setDraft({
      latitude: this.geofenceLatitude ?? MANUAL_GEOFENCE_DEFAULT.lat,
      longitude: this.geofenceLongitude ?? MANUAL_GEOFENCE_DEFAULT.lng,
      radiusMeters: this.geofenceRadiusMeters,
      placeName: this.geofencePlaceName,
      returnUrl: this.buildPublishReturnUrl(),
    });
    void this.router.navigate(['/events/geofence-map']);
  }

  private buildPublishReturnUrl(): string {
    if (this.editingEventId) {
      return `/events/publish?edit=${this.editingEventId}`;
    }
    return '/events/publish';
  }

  private captureFormDraft(): PublishEventFormDraft {
    return {
      editingEventId: this.editingEventId,
      newEventTitle: this.newEventTitle,
      newEventDate: this.newEventDate,
      newEventTime: this.newEventTime,
      newEventWhere: this.newEventWhere,
      assignAll: this.assignAll,
      selectedOfficerIds: [...this.selectedOfficerIds],
      newEventImageUrl: this.newEventImageUrl,
      expireQrWhenEventDone: this.expireQrWhenEventDone,
      timeInWindowStart: this.timeInWindowStart,
      timeInWindowEnd: this.timeInWindowEnd,
      geofenceEnabled: this.geofenceEnabled,
      geofenceType: this.geofenceType,
      geofenceLatitude: this.geofenceLatitude,
      geofenceLongitude: this.geofenceLongitude,
      geofenceRadiusMeters: this.geofenceRadiusMeters,
      geofencePlaceName: this.geofencePlaceName,
      geofencePolygon: this.geofencePolygon ? this.geofencePolygon.map((point) => ({ ...point })) : null,
      geofencePreset: this.geofencePreset,
    };
  }

  private restoreFormDraft(draft: PublishEventFormDraft): void {
    this.formError = '';
    this.editingEventId = draft.editingEventId;
    this.newEventTitle = draft.newEventTitle;
    this.newEventDate = draft.newEventDate;
    this.newEventTime = draft.newEventTime;
    this.newEventWhere = draft.newEventWhere;
    this.assignAll = draft.assignAll;
    this.selectedOfficerIds = [...draft.selectedOfficerIds];
    this.newEventImageUrl = draft.newEventImageUrl;
    this.expireQrWhenEventDone = draft.expireQrWhenEventDone;
    this.timeInWindowStart = draft.timeInWindowStart;
    this.timeInWindowEnd = draft.timeInWindowEnd;
    this.geofenceEnabled = draft.geofenceEnabled;
    this.geofenceType = draft.geofenceType;
    this.geofenceLatitude = draft.geofenceLatitude;
    this.geofenceLongitude = draft.geofenceLongitude;
    this.geofenceRadiusMeters = draft.geofenceRadiusMeters;
    this.geofencePlaceName = draft.geofencePlaceName;
    this.geofencePolygon = draft.geofencePolygon ? draft.geofencePolygon.map((point) => ({ ...point })) : null;
    this.geofencePreset = draft.geofencePreset;
  }

  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
  }

  private syncEditFromRoute(skipReset = false): void {
    const editParam = this.route.snapshot.queryParamMap.get('edit');
    const editId = editParam ? Number(editParam) : NaN;
    if (!skipReset && !isNaN(editId) && editId > 0) {
      const event = this.eventsService.getById(editId);
      if (event) {
        this.loadEventForEdit(event);
        return;
      }
    }
    if (!this.qrModalEvent && !skipReset) {
      this.resetForm();
    }
  }

  get pageTitle(): string {
    return this.editingEventId ? 'Edit event' : 'Publish event';
  }

  get pageDescription(): string {
    return this.editingEventId
      ? 'Update event details, officer assignments, and QR settings.'
      : 'Create a new event and generate a QR code for officer attendance.';
  }

  isOfficerSelected(id: number): boolean {
    return this.selectedOfficerIds.includes(id);
  }

  toggleOfficer(id: number): void {
    const idx = this.selectedOfficerIds.indexOf(id);
    if (idx === -1) {
      this.selectedOfficerIds = [...this.selectedOfficerIds, id];
    } else {
      this.selectedOfficerIds = this.selectedOfficerIds.filter((x) => x !== id);
    }
  }

  setOfficerSelected(id: number, selected: boolean): void {
    if (selected) {
      if (!this.selectedOfficerIds.includes(id)) {
        this.selectedOfficerIds = [...this.selectedOfficerIds, id];
      }
    } else {
      this.selectedOfficerIds = this.selectedOfficerIds.filter((x) => x !== id);
    }
  }

  loadEventForEdit(event: EventItem): void {
    this.formError = '';
    this.editingEventId = event.id;
    this.newEventTitle = event.title;
    this.newEventDate = event.whenDate;
    this.newEventTime = event.whenTime;
    this.newEventWhere = event.where;
    this.assignAll = event.assignAll;
    this.selectedOfficerIds = event.assignedOfficerIds ? [...event.assignedOfficerIds] : [];
    this.newEventImageUrl = event.imageUrl || '';
    this.expireQrWhenEventDone = event.expireQrWhenEventDone !== false;
    this.timeInWindowStart = event.timeInWindowStart || '';
    this.timeInWindowEnd = event.timeInWindowEnd || '';
    this.geofenceEnabled = event.geofenceEnabled === true;
    this.geofenceType = event.geofenceType === 'polygon' ? 'polygon' : 'circle';
    this.geofenceLatitude = event.geofenceLatitude ?? null;
    this.geofenceLongitude = event.geofenceLongitude ?? null;
    this.geofenceRadiusMeters = event.geofenceRadiusMeters ?? 100;
    this.geofencePlaceName = event.geofencePlaceName || '';
    this.geofencePolygon = event.geofencePolygon ? event.geofencePolygon.map((point) => ({ ...point })) : null;
    this.geofencePreset = event.geofencePreset ?? null;
  }

  resetForm(): void {
    this.formError = '';
    this.editingEventId = null;
    this.newEventTitle = '';
    this.newEventDate = '';
    this.newEventTime = '';
    this.newEventWhere = '';
    this.assignAll = false;
    this.selectedOfficerIds = [];
    this.newEventImageUrl = '';
    this.expireQrWhenEventDone = true;
    this.timeInWindowStart = '';
    this.timeInWindowEnd = '';
    this.geofenceEnabled = false;
    this.geofenceType = 'circle';
    this.geofenceLatitude = null;
    this.geofenceLongitude = null;
    this.geofenceRadiusMeters = 100;
    this.geofencePlaceName = '';
    this.geofencePolygon = null;
    this.geofencePreset = null;
  }

  cancelEdit(): void {
    this.resetForm();
    this.router.navigate(['/events/list']);
  }

  onGeofenceChange(value: EventGeofenceValue): void {
    this.geofenceEnabled = value.enabled;
    this.geofenceType = value.geofenceType;
    this.geofenceLatitude = value.latitude;
    this.geofenceLongitude = value.longitude;
    this.geofenceRadiusMeters = value.radiusMeters;
    this.geofencePlaceName = value.placeName;
    this.geofencePolygon = value.polygon ? value.polygon.map((point) => ({ ...point })) : null;
    this.geofencePreset = value.preset;
    if (value.enabled && value.placeName && !this.newEventWhere.trim()) {
      this.newEventWhere = value.placeName === 'DCT' ? 'Dominican College of Tarlac (DCT)' : value.placeName;
    }
  }

  private geofencePayload(): Pick<
    EventItem,
    | 'geofenceEnabled'
    | 'geofenceType'
    | 'geofenceLatitude'
    | 'geofenceLongitude'
    | 'geofenceRadiusMeters'
    | 'geofencePlaceName'
    | 'geofencePolygon'
    | 'geofencePreset'
  > {
    if (!this.geofenceEnabled) {
      return {
        geofenceEnabled: false,
        geofenceType: undefined,
        geofenceLatitude: undefined,
        geofenceLongitude: undefined,
        geofenceRadiusMeters: undefined,
        geofencePlaceName: undefined,
        geofencePolygon: undefined,
        geofencePreset: undefined,
      };
    }

    if (this.geofenceType === 'polygon' && this.geofencePolygon && this.geofencePolygon.length >= 3) {
      return {
        geofenceEnabled: true,
        geofenceType: 'polygon',
        geofenceLatitude: this.geofenceLatitude ?? undefined,
        geofenceLongitude: this.geofenceLongitude ?? undefined,
        geofenceRadiusMeters: undefined,
        geofencePlaceName: this.geofencePlaceName.trim() || undefined,
        geofencePolygon: this.geofencePolygon.map((point) => ({ ...point })),
        geofencePreset: this.geofencePreset ?? undefined,
      };
    }

    return {
      geofenceEnabled: true,
      geofenceType: 'circle',
      geofenceLatitude: this.geofenceLatitude ?? undefined,
      geofenceLongitude: this.geofenceLongitude ?? undefined,
      geofenceRadiusMeters: this.geofenceRadiusMeters,
      geofencePlaceName: this.geofencePlaceName.trim() || undefined,
      geofencePolygon: undefined,
      geofencePreset: undefined,
    };
  }

  private isFormValid(): boolean {
    const title = (this.newEventTitle || '').trim();
    const whenDate = (this.newEventDate || '').trim();
    const whenTime = (this.newEventTime || '').trim();
    const where = (this.newEventWhere || '').trim();
    if (!title || !whenDate || !whenTime || !where) {
      this.formError = 'Please fill in event title, date, time, and location.';
      return false;
    }
    if (!this.assignAll && this.selectedOfficerIds.length === 0) {
      this.formError = 'Select at least one officer, or choose Select all.';
      return false;
    }
    if (this.geofenceEnabled) {
      if (this.geofenceType === 'polygon') {
        if (!this.geofencePolygon || this.geofencePolygon.length < 3) {
          this.formError = 'Set the event area using DCT default or the manual location picker.';
          return false;
        }
      } else if (this.geofenceLatitude == null || this.geofenceLongitude == null) {
        this.formError = 'Set the event location on the map when location check is enabled.';
        return false;
      }
    }
    this.formError = '';
    return true;
  }

  saveEdit(): void {
    const id = this.editingEventId;
    if (id == null || !this.isFormValid()) return;

    const title = this.newEventTitle.trim();
    const whenDate = this.newEventDate.trim();
    const whenTime = this.newEventTime.trim();
    const where = this.newEventWhere.trim();

    this.eventsService.updateEvent(id, {
      title,
      whenDate,
      whenTime,
      where,
      assignAll: this.assignAll,
      assignedOfficerIds: this.assignAll ? [] : [...this.selectedOfficerIds],
      imageUrl: this.newEventImageUrl || undefined,
      expireQrWhenEventDone: this.expireQrWhenEventDone,
      timeInWindowStart: this.timeInWindowStart.trim() || undefined,
      timeInWindowEnd: this.timeInWindowEnd.trim() || undefined,
      ...this.geofencePayload(),
    });
    this.router.navigate(['/events/list'], { queryParams: { updated: id } });
  }

  publishEvent(): void {
    if (!this.isFormValid()) return;

    const title = this.newEventTitle.trim();
    const whenDate = this.newEventDate.trim();
    const whenTime = this.newEventTime.trim();
    const where = this.newEventWhere.trim();

    const newEvent = this.eventsService.addEvent({
      title,
      whenDate,
      whenTime,
      where,
      assignAll: this.assignAll,
      assignedOfficerIds: this.assignAll ? [] : [...this.selectedOfficerIds],
      officersAttended: 0,
      attendeesScanned: 0,
      officersTimedIn: 0,
      officersTimedOut: 0,
      attendeesTimedIn: 0,
      attendeesTimedOut: 0,
      status: 'upcoming',
      createdAt: Date.now(),
      imageUrl: this.newEventImageUrl || undefined,
      expireQrWhenEventDone: this.expireQrWhenEventDone,
      timeInWindowStart: this.timeInWindowStart.trim() || undefined,
      timeInWindowEnd: this.timeInWindowEnd.trim() || undefined,
      ...this.geofencePayload(),
    });

    this.router.navigate(['/events/publish'], { queryParams: { edit: newEvent.id } });
    this.openQrModal(newEvent.id, newEvent.title);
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

  onPublishFormSubmit(event: Event): void {
    event.preventDefault();
    if (!this.isFormValid()) return;

    const title = this.newEventTitle.trim();
    const whenDate = this.newEventDate.trim();
    const whenTime = this.newEventTime.trim();

    if (this.editingEventId) {
      this.openActionConfirm({
        title: 'Save event changes',
        message: `Save updates to "${title}"?`,
        confirmLabel: 'Save changes',
        run: () => this.saveEdit(),
      });
    } else {
      this.openActionConfirm({
        title: 'Publish event',
        message: `Publish "${title}" on ${whenDate} at ${whenTime}?`,
        confirmLabel: 'Publish event',
        run: () => this.publishEvent(),
      });
    }
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      this.newEventImageUrl = (reader.result as string) || '';
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  removeImage(): void {
    this.newEventImageUrl = '';
  }

  getQrPayload(eventId: number): string {
    return `TRACKIT-EVENT-${eventId}`;
  }

  openQrModal(eventId: number, eventTitle: string): void {
    this.qrModalEvent = { id: eventId, title: eventTitle };
    this.qrCodeDataUrl = '';
    this.qrExpired = false;
    this.generateQrCode(eventId);
  }

  closeQrModal(): void {
    this.dismissQrModal();
    this.router.navigate(['/events/list']);
  }

  editPublishedEvent(): void {
    if (!this.qrModalEvent) return;
    const event = this.eventsService.getById(this.qrModalEvent.id);
    if (!event) return;
    this.dismissQrModal();
    this.loadEventForEdit(event);
    this.router.navigate(['/events/publish'], { queryParams: { edit: event.id } });
  }

  private dismissQrModal(): void {
    this.qrModalEvent = null;
    this.qrCodeDataUrl = '';
    this.qrExpired = false;
  }

  downloadQr(): void {
    if (!this.qrCodeDataUrl || !this.qrModalEvent) return;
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
    if (!this.qrCodeDataUrl || !this.qrModalEvent) return;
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
}
