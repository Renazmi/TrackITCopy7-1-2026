import { GeofenceCoordinate } from '../components/event-geofence-map/event-geofence-map.model';

export type PredefinedGeofenceId = 'dct';

export interface PredefinedGeofence {
  id: PredefinedGeofenceId;
  name: string;
  displayName: string;
  polygon: GeofenceCoordinate[];
  center: GeofenceCoordinate;
}

/** DCT campus square boundary (Dominican College of Tarlac). */
const DCT_SOUTH_LAT = 15.3321;
const DCT_NORTH_LAT = 15.3326;
const DCT_WEST_LNG = 120.589199;
const DCT_EAST_LNG = 120.5904;

const DCT_POLYGON: GeofenceCoordinate[] = [
  { lat: DCT_SOUTH_LAT, lng: DCT_WEST_LNG },
  { lat: DCT_NORTH_LAT, lng: DCT_WEST_LNG },
  { lat: DCT_NORTH_LAT, lng: DCT_EAST_LNG },
  { lat: DCT_SOUTH_LAT, lng: DCT_EAST_LNG },
];

const dctCenter: GeofenceCoordinate = {
  lat: (DCT_SOUTH_LAT + DCT_NORTH_LAT) / 2,
  lng: (DCT_WEST_LNG + DCT_EAST_LNG) / 2,
};

export const DCT_PREDEFINED_GEOFENCE: PredefinedGeofence = {
  id: 'dct',
  name: 'DCT',
  displayName: 'DCT - Dominican College of Tarlac',
  polygon: DCT_POLYGON,
  center: dctCenter,
};

export const PREDEFINED_GEOFENCES: Record<PredefinedGeofenceId, PredefinedGeofence> = {
  dct: DCT_PREDEFINED_GEOFENCE,
};

/** Default pin for manual circle geofence (DCT campus area). */
export const MANUAL_GEOFENCE_DEFAULT: GeofenceCoordinate = {
  lat: 15.33235,
  lng: 120.5898,
};
