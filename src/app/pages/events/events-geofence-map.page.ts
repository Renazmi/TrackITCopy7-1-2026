import {
  AfterViewInit,
  Component,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { arrowBackOutline, locateOutline } from 'ionicons/icons';
import * as L from 'leaflet';
import { GeofencePickerService } from '../../services/geofence-picker.service';
import { configureLeafletIcons, createOsmTileLayer, getDefaultMapCenter } from '../../utils/leaflet-map';
import { MANUAL_GEOFENCE_DEFAULT } from '../../utils/predefined-locations';
import { reverseGeocode } from '../../utils/nominatim';

const MIN_RADIUS = 10;
const MAX_RADIUS = 500;

@Component({
  selector: 'app-events-geofence-map',
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonIcon],
  templateUrl: './events-geofence-map.page.html',
  styleUrls: ['./events-geofence-map.page.scss'],
})
export class EventsGeofenceMapPage implements OnInit, AfterViewInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly picker = inject(GeofencePickerService);

  @ViewChild('mapHost') mapHost?: ElementRef<HTMLDivElement>;

  latitude: number | null = null;
  longitude: number | null = null;
  radiusMeters = 100;
  placeName = '';
  returnUrl = '/events/publish';
  mapError = '';
  mapLoading = true;
  locating = false;

  readonly minRadius = MIN_RADIUS;
  readonly maxRadius = MAX_RADIUS;

  private map?: L.Map;
  private marker?: L.Marker;
  private circle?: L.Circle;
  private resizeObserver?: ResizeObserver;
  private hasDraft = false;

  constructor() {
    addIcons({
      'arrow-back-outline': arrowBackOutline,
      'locate-outline': locateOutline,
    });
  }

  ngOnInit(): void {
    const draft = this.picker.consumeDraft();
    if (!draft) {
      void this.router.navigateByUrl('/events/publish');
      return;
    }

    this.hasDraft = true;
    this.latitude = draft.latitude ?? MANUAL_GEOFENCE_DEFAULT.lat;
    this.longitude = draft.longitude ?? MANUAL_GEOFENCE_DEFAULT.lng;
    this.radiusMeters = draft.radiusMeters;
    this.placeName = draft.placeName;
    this.returnUrl = draft.returnUrl;
  }

  ngAfterViewInit(): void {
    if (!this.hasDraft) return;
    setTimeout(() => void this.initMap(), 300);
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.destroyMap();
  }

  onRadiusInput(value: string | number): void {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return;
    this.radiusMeters = Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, Math.round(parsed)));
    this.circle?.setRadius(this.radiusMeters);
  }

  useMyLocation(): void {
    if (!navigator.geolocation) {
      this.mapError = 'Location is not supported on this device.';
      return;
    }

    this.locating = true;
    this.mapError = '';
    navigator.geolocation.getCurrentPosition(
      (position) => {
        this.locating = false;
        this.applyPin(position.coords.latitude, position.coords.longitude, 'Current location');
      },
      () => {
        this.locating = false;
        this.mapError = 'Could not get your location.';
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 }
    );
  }

  saveAndReturn(): void {
    if (this.latitude == null || this.longitude == null) {
      this.mapError = 'Place a pin on the map before saving.';
      return;
    }
    void this.commitResultAndReturn();
  }

  private async commitResultAndReturn(): Promise<void> {
    if (this.latitude == null || this.longitude == null) return;

    if (!this.placeName.trim()) {
      try {
        const resolved = await reverseGeocode(this.latitude, this.longitude);
        if (resolved) {
          this.placeName = resolved;
        }
      } catch {
        // Coordinates are enough when reverse geocoding fails.
      }
    }

    this.picker.setResult({
      latitude: this.latitude,
      longitude: this.longitude,
      radiusMeters: this.radiusMeters,
      placeName: this.placeName.trim() || `Pin (${this.latitude.toFixed(5)}, ${this.longitude.toFixed(5)})`,
      returnUrl: this.returnUrl,
    });
    void this.router.navigateByUrl(this.returnUrl);
  }

  goBack(): void {
    void this.router.navigateByUrl(this.returnUrl);
  }

  private async initMap(): Promise<void> {
    const host = this.mapHost?.nativeElement;
    if (!host || this.map) return;

    this.mapLoading = true;
    this.mapError = '';

    try {
      await this.waitForSize(host);

      configureLeafletIcons();

      const hasPin = this.latitude != null && this.longitude != null;
      const center: L.LatLngExpression = hasPin
        ? [this.latitude!, this.longitude!]
        : getDefaultMapCenter();

      this.map = L.map(host, {
        center,
        zoom: hasPin ? 17 : 13,
        zoomControl: true,
        scrollWheelZoom: true,
      });

      createOsmTileLayer().addTo(this.map);

      this.marker = L.marker(center, { draggable: true });
      this.circle = L.circle(center, {
        radius: this.radiusMeters,
        color: '#e53935',
        weight: 2,
        fillColor: '#e53935',
        fillOpacity: 0.15,
        interactive: false,
      });

      this.map.on('click', (event: L.LeafletMouseEvent) => {
        this.applyPin(event.latlng.lat, event.latlng.lng, this.placeName);
      });

      this.marker.on('dragend', () => {
        const pos = this.marker?.getLatLng();
        if (!pos) return;
        this.applyPin(pos.lat, pos.lng, this.placeName);
      });

      if (hasPin) {
        this.marker.addTo(this.map);
        this.circle.addTo(this.map);
      }

      this.bindResizeObserver(host);

      this.map.whenReady(() => {
        this.refreshMapSize();
        setTimeout(() => this.refreshMapSize(), 150);
        setTimeout(() => this.refreshMapSize(), 400);
        this.mapLoading = false;
      });
    } catch (error) {
      this.mapLoading = false;
      this.mapError = error instanceof Error ? error.message : 'Map failed to load.';
      this.destroyMap();
    }
  }

  private async waitForSize(host: HTMLElement): Promise<void> {
    for (let i = 0; i < 40; i++) {
      if (host.offsetWidth > 100 && host.offsetHeight > 100) return;
      await new Promise((r) => requestAnimationFrame(r));
    }
  }

  private bindResizeObserver(host: HTMLElement): void {
    if (typeof ResizeObserver === 'undefined') return;
    this.resizeObserver?.disconnect();
    this.resizeObserver = new ResizeObserver(() => this.refreshMapSize());
    this.resizeObserver.observe(host);
  }

  private refreshMapSize(): void {
    if (!this.map) return;
    this.map.invalidateSize({ animate: false, pan: false });
  }

  private applyPin(lat: number, lng: number, placeName: string): void {
    this.latitude = lat;
    this.longitude = lng;
    if (placeName) {
      this.placeName = placeName;
    }
    this.mapError = '';

    if (!this.map || !this.marker || !this.circle) return;

    const position: L.LatLngExpression = [lat, lng];
    this.marker.setLatLng(position);
    this.marker.addTo(this.map);
    this.circle.setLatLng(position);
    this.circle.setRadius(this.radiusMeters);
    this.circle.addTo(this.map);
    this.map.setView(position, Math.max(this.map.getZoom(), 16), { animate: false });
    this.refreshMapSize();

    if (!this.placeName.trim()) {
      void this.resolvePlaceName(lat, lng);
    }
  }

  private async resolvePlaceName(lat: number, lng: number): Promise<void> {
    try {
      const resolved = await reverseGeocode(lat, lng);
      if (resolved) {
        this.placeName = resolved;
      }
    } catch {
      // Ignore lookup failures; save still uses coordinates.
    }
  }

  private destroyMap(): void {
    this.resizeObserver?.disconnect();
    this.map?.remove();
    this.map = undefined;
    this.marker = undefined;
    this.circle = undefined;
  }
}
