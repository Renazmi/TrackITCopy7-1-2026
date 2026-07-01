export type GeofenceType = 'circle' | 'polygon';

export interface GeofenceCoordinate {
  lat: number;
  lng: number;
}

export type GeofencePresetId = 'dct';

export interface EventGeofenceValue {
  enabled: boolean;
  geofenceType: GeofenceType;
  latitude: number | null;
  longitude: number | null;
  radiusMeters: number;
  placeName: string;
  polygon: GeofenceCoordinate[] | null;
  preset: GeofencePresetId | null;
}
