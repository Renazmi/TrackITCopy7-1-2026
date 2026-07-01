import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { businessOutline, locateOutline, mapOutline, searchOutline } from 'ionicons/icons';
import * as L from 'leaflet';
import { NominatimPlace, reverseGeocode, searchPlaces } from '../../utils/nominatim';
import { configureLeafletIcons, createOsmTileLayer } from '../../utils/leaflet-map';
import { DCT_PREDEFINED_GEOFENCE, MANUAL_GEOFENCE_DEFAULT } from '../../utils/predefined-locations';
import {
  EventGeofenceValue,
  GeofenceCoordinate,
  GeofencePresetId,
  GeofenceType,
} from './event-geofence-map.model';

const DEFAULT_RADIUS = 100;
const MIN_RADIUS = 10;
const MAX_RADIUS = 500;

const BOUNDARY_STYLE: L.PathOptions = {
  color: '#e53935',
  weight: 2,
  fillColor: '#e53935',
  fillOpacity: 0.15,
  interactive: false,
};

@Component({
  selector: 'app-event-geofence-map',
  standalone: true,
  imports: [CommonModule, FormsModule, IonIcon],
  templateUrl: './event-geofence-map.component.html',
  styleUrls: ['./event-geofence-map.component.scss'],
})
export class EventGeofenceMapComponent implements OnChanges, AfterViewInit, OnDestroy {
  @ViewChild('previewMapHost') previewMapHost?: ElementRef<HTMLDivElement>;

  @Input() enabled = false;
  @Input() geofenceType: GeofenceType = 'circle';
  @Input() latitude: number | null = null;
  @Input() longitude: number | null = null;
  @Input() radiusMeters = DEFAULT_RADIUS;
  @Input() placeName = '';
  @Input() polygon: GeofenceCoordinate[] | null = null;
  @Input() preset: GeofencePresetId | null = null;

  @Output() valueChange = new EventEmitter<EventGeofenceValue>();
  @Output() openMapPickerRequest = new EventEmitter<void>();

  readonly minRadius = MIN_RADIUS;
  readonly maxRadius = MAX_RADIUS;

  searchQuery = '';
  searchResults: NominatimPlace[] = [];
  searching = false;
  mapError = '';
  locating = false;
  previewLoading = false;

  private map?: L.Map;
  private marker?: L.Marker;
  private circle?: L.Circle;
  private polygonLayer?: L.Polygon;
  private resizeObserver?: ResizeObserver;
  private previewActive = false;

  constructor() {
    addIcons({
      'map-outline': mapOutline,
      'search-outline': searchOutline,
      'locate-outline': locateOutline,
      'business-outline': businessOutline,
    });
  }

  get isPolygonMode(): boolean {
    return this.geofenceType === 'polygon' && !!this.polygon && this.polygon.length >= 3;
  }

  get hasMapPreview(): boolean {
    if (this.isPolygonMode) return true;
    return this.latitude != null && this.longitude != null;
  }

  get showMapPreview(): boolean {
    return this.previewActive || this.hasMapPreview;
  }

  get isManualModeSelected(): boolean {
    return this.enabled && this.geofenceType !== 'polygon';
  }

  get isDctModeSelected(): boolean {
    return this.enabled && this.geofenceType === 'polygon';
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['placeName'] && this.placeName) {
      this.searchQuery = this.placeName;
    }

    if (
      changes['enabled'] ||
      changes['latitude'] ||
      changes['longitude'] ||
      changes['radiusMeters'] ||
      changes['geofenceType'] ||
      changes['polygon']
    ) {
      if (this.enabled && this.hasMapPreview) {
        this.previewActive = true;
        if (this.map) {
          this.syncMapFromInputs();
        } else {
          this.scheduleMapInit();
        }
      } else if (!this.previewActive && !this.hasMapPreview) {
        this.destroyMap();
      }
    }
  }

  ngAfterViewInit(): void {
    this.scheduleMapInit();
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.destroyMap();
  }

  selectManualMode(): void {
    const switchingFromDct = this.isDctModeSelected;
    this.enabled = true;
    this.geofenceType = 'circle';
    this.preset = null;
    this.polygon = null;
    this.mapError = '';

    if (switchingFromDct) {
      this.previewActive = false;
      this.destroyMap();
    }

    if (this.latitude == null || this.longitude == null) {
      this.latitude = MANUAL_GEOFENCE_DEFAULT.lat;
      this.longitude = MANUAL_GEOFENCE_DEFAULT.lng;
    }

    if (this.latitude != null && this.longitude != null) {
      this.previewActive = true;
      this.scheduleMapInit();
    }

    this.emitValue();
  }

  selectDctMode(): void {
    const switchingFromManual = this.isManualModeSelected;
    this.enabled = true;
    if (switchingFromManual) {
      this.destroyMap();
    }
    this.applyDctLocation();
  }

  private applyDctLocation(): void {
    const dct = DCT_PREDEFINED_GEOFENCE;
    this.geofenceType = 'polygon';
    this.polygon = dct.polygon.map((point) => ({ ...point }));
    this.preset = dct.id;
    this.latitude = dct.center.lat;
    this.longitude = dct.center.lng;
    this.placeName = dct.name;
    this.searchQuery = dct.displayName;
    this.mapError = '';
    this.previewActive = true;
    this.emitValue();
    this.scheduleMapInit();
  }

  openMapPicker(): void {
    if (!this.isManualModeSelected) return;
    this.mapError = '';
    this.openMapPickerRequest.emit();
  }

  onRadiusInput(value: string | number): void {
    if (this.isPolygonMode) return;

    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return;
    this.radiusMeters = Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, Math.round(parsed)));
    this.circle?.setRadius(this.radiusMeters);
    this.recenterMap();
    this.emitValue();
  }

  onSearchKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      void this.searchPlace();
    }
  }

  async searchPlace(): Promise<void> {
    const query = this.searchQuery.trim();
    if (!query) {
      this.mapError = 'Enter a place name or address to search.';
      return;
    }

    this.searching = true;
    this.mapError = '';
    this.searchResults = [];

    try {
      const results = await searchPlaces(query);
      if (results.length === 0) {
        this.mapError = 'No places found. Try a different search.';
        return;
      }
      if (results.length === 1) {
        this.applySearchResult(results[0]);
        return;
      }
      this.searchResults = results;
    } catch (error) {
      this.mapError = error instanceof Error ? error.message : 'Place search failed.';
    } finally {
      this.searching = false;
    }
  }

  selectSearchResult(result: NominatimPlace): void {
    this.applySearchResult(result);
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
        void this.applyMyLocation(position.coords.latitude, position.coords.longitude);
      },
      () => {
        this.locating = false;
        this.mapError = 'Could not get your location.';
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }

  private async applyMyLocation(lat: number, lng: number): Promise<void> {
    let placeName = 'Current location';
    try {
      const resolved = await reverseGeocode(lat, lng);
      if (resolved) {
        placeName = resolved;
        this.searchQuery = resolved;
      }
    } catch {
      // Keep fallback label when reverse geocoding fails.
    } finally {
      this.locating = false;
    }

    this.setManualCircleLocation(lat, lng, placeName);
  }

  private applySearchResult(result: NominatimPlace): void {
    this.searchResults = [];
    this.searchQuery = result.display_name;
    this.setManualCircleLocation(Number(result.lat), Number(result.lon), result.display_name);
  }

  private setManualCircleLocation(lat: number, lng: number, placeName: string): void {
    this.enabled = true;
    this.geofenceType = 'circle';
    this.polygon = null;
    this.preset = null;
    this.latitude = lat;
    this.longitude = lng;
    this.placeName = placeName;
    this.mapError = '';
    this.previewActive = true;
    this.emitValue();
    this.scheduleMapInit();
  }

  private scheduleMapInit(): void {
    setTimeout(() => void this.ensureMap(), 0);
    setTimeout(() => void this.ensureMap(), 80);
    setTimeout(() => void this.ensureMap(), 200);
  }

  private async ensureMap(): Promise<void> {
    if (!this.enabled || !this.showMapPreview) return;

    const host = this.previewMapHost?.nativeElement;
    if (!host) return;

    if (this.map) {
      this.syncMapFromInputs();
      return;
    }

    for (let i = 0; i < 30; i++) {
      if (host.offsetWidth > 50 && host.offsetHeight > 50) break;
      await new Promise((r) => requestAnimationFrame(r));
    }

    if (host.offsetWidth < 10 || host.offsetHeight < 10) return;

    this.previewLoading = true;
    this.mapError = '';

    try {
      configureLeafletIcons();

      const center = this.getMapCenter();
      this.map = L.map(host, {
        center,
        zoom: 17,
        zoomControl: true,
        scrollWheelZoom: false,
        dragging: true,
        doubleClickZoom: true,
        attributionControl: true,
      });

      createOsmTileLayer().addTo(this.map);
      this.renderBoundaryLayers();
      this.bindResizeObserver(host);

      this.map.whenReady(() => {
        this.previewActive = true;
        this.recenterMap();
        setTimeout(() => {
          this.recenterMap();
          this.previewLoading = false;
        }, 150);
        setTimeout(() => this.recenterMap(), 400);
      });
    } catch (error) {
      this.previewLoading = false;
      this.mapError = error instanceof Error ? error.message : 'Map preview failed to load.';
      this.destroyMap();
    }
  }

  private getMapCenter(): L.LatLngExpression {
    if (this.isPolygonMode && this.polygon) {
      const lat =
        this.polygon.reduce((sum, point) => sum + point.lat, 0) / this.polygon.length;
      const lng =
        this.polygon.reduce((sum, point) => sum + point.lng, 0) / this.polygon.length;
      return [lat, lng];
    }

    return [this.latitude!, this.longitude!];
  }

  private renderBoundaryLayers(): void {
    if (!this.map) return;

    if (this.marker) {
      this.marker.remove();
      this.marker = undefined;
    }
    if (this.circle) {
      this.circle.remove();
      this.circle = undefined;
    }
    if (this.polygonLayer) {
      this.polygonLayer.remove();
      this.polygonLayer = undefined;
    }

    if (this.isPolygonMode && this.polygon) {
      const latLngs = this.polygon.map((point) => [point.lat, point.lng] as L.LatLngExpression);
      this.polygonLayer = L.polygon(latLngs, BOUNDARY_STYLE).addTo(this.map);
      return;
    }

    if (this.latitude == null || this.longitude == null) return;

    const position: L.LatLngExpression = [this.latitude, this.longitude];
    this.marker = L.marker(position, { draggable: false }).addTo(this.map);
    this.circle = L.circle(position, {
      ...BOUNDARY_STYLE,
      radius: this.radiusMeters,
    }).addTo(this.map);
  }

  private syncMapFromInputs(): void {
    if (!this.map) return;
    this.renderBoundaryLayers();
    this.recenterMap();
    setTimeout(() => this.recenterMap(), 150);
  }

  private fitMapToBoundary(): void {
    if (!this.map) return;

    if (this.isPolygonMode && this.polygonLayer) {
      this.map.fitBounds(this.polygonLayer.getBounds(), { padding: [24, 24], maxZoom: 18 });
      return;
    }

    if (this.circle) {
      this.map.fitBounds(this.circle.getBounds(), { padding: [24, 24], maxZoom: 18 });
      return;
    }

    if (this.latitude != null && this.longitude != null) {
      this.map.setView([this.latitude, this.longitude], 17, { animate: false });
    }
  }

  private recenterMap(): void {
    if (!this.map) return;
    this.map.invalidateSize({ animate: false, pan: false });
    this.fitMapToBoundary();
  }

  private bindResizeObserver(host: HTMLElement): void {
    if (typeof ResizeObserver === 'undefined') return;
    this.resizeObserver?.disconnect();
    this.resizeObserver = new ResizeObserver(() => this.recenterMap());
    this.resizeObserver.observe(host);
  }

  private refreshMapSize(): void {
    this.recenterMap();
  }

  private destroyMap(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
    this.map?.remove();
    this.map = undefined;
    this.marker = undefined;
    this.circle = undefined;
    this.polygonLayer = undefined;
    this.previewLoading = false;
  }

  private emitValue(): void {
    this.valueChange.emit({
      enabled: this.enabled,
      geofenceType: this.geofenceType,
      latitude: this.latitude,
      longitude: this.longitude,
      radiusMeters: this.radiusMeters,
      placeName: this.placeName,
      polygon: this.polygon ? this.polygon.map((point) => ({ ...point })) : null,
      preset: this.preset,
    });
  }
}
