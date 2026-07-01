import * as L from 'leaflet';
import { MANUAL_GEOFENCE_DEFAULT } from './predefined-locations';

const DEFAULT_CENTER: L.LatLngExpression = [
  MANUAL_GEOFENCE_DEFAULT.lat,
  MANUAL_GEOFENCE_DEFAULT.lng,
];

let iconsConfigured = false;

export function configureLeafletIcons(): void {
  if (iconsConfigured) return;
  iconsConfigured = true;

  delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'assets/leaflet/marker-icon-2x.png',
    iconUrl: 'assets/leaflet/marker-icon.png',
    shadowUrl: 'assets/leaflet/marker-shadow.png',
  });
}

export function createOsmTileLayer(): L.TileLayer {
  return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19,
  });
}

export function getDefaultMapCenter(): L.LatLngExpression {
  return DEFAULT_CENTER;
}

export { DEFAULT_CENTER };
