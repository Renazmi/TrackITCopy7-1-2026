import { Injectable } from '@angular/core';
import {
  GeofenceCoordinate,
  GeofencePresetId,
  GeofenceType,
} from '../components/event-geofence-map/event-geofence-map.model';

export interface GeofencePickerState {
  latitude: number | null;
  longitude: number | null;
  radiusMeters: number;
  placeName: string;
  returnUrl: string;
}

/** Snapshot of the publish form while the full-screen map picker is open. */
export interface PublishEventFormDraft {
  editingEventId: number | null;
  newEventTitle: string;
  newEventDate: string;
  newEventTime: string;
  newEventWhere: string;
  assignAll: boolean;
  selectedOfficerIds: number[];
  newEventImageUrl: string;
  expireQrWhenEventDone: boolean;
  timeInWindowStart: string;
  timeInWindowEnd: string;
  geofenceEnabled: boolean;
  geofenceType: GeofenceType;
  geofenceLatitude: number | null;
  geofenceLongitude: number | null;
  geofenceRadiusMeters: number;
  geofencePlaceName: string;
  geofencePolygon: GeofenceCoordinate[] | null;
  geofencePreset: GeofencePresetId | null;
}

@Injectable({ providedIn: 'root' })
export class GeofencePickerService {
  private pendingDraft: GeofencePickerState | null = null;
  private pendingResult: GeofencePickerState | null = null;
  private pendingFormDraft: PublishEventFormDraft | null = null;

  setDraft(draft: GeofencePickerState): void {
    this.pendingDraft = draft;
  }

  consumeDraft(): GeofencePickerState | null {
    const draft = this.pendingDraft;
    this.pendingDraft = null;
    return draft;
  }

  setFormDraft(draft: PublishEventFormDraft): void {
    this.pendingFormDraft = draft;
  }

  consumeFormDraft(): PublishEventFormDraft | null {
    const draft = this.pendingFormDraft;
    this.pendingFormDraft = null;
    return draft;
  }

  setResult(result: GeofencePickerState): void {
    this.pendingResult = result;
  }

  consumeResult(): GeofencePickerState | null {
    const result = this.pendingResult;
    this.pendingResult = null;
    return result;
  }

  hasPendingResult(): boolean {
    return this.pendingResult !== null;
  }
}
