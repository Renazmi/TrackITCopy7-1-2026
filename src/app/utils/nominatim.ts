export interface NominatimPlace {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
}

const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';
const NOMINATIM_REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';

const NOMINATIM_HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'TrackIT/1.0 (event geofence; school project)',
};

/** Search places via OpenStreetMap Nominatim (free; attribution required). */
export async function searchPlaces(query: string, limit = 5): Promise<NominatimPlace[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const params = new URLSearchParams({
    format: 'json',
    q: trimmed,
    limit: String(limit),
    addressdetails: '0',
  });

  const response = await fetch(`${NOMINATIM_SEARCH_URL}?${params.toString()}`, {
    headers: NOMINATIM_HEADERS,
  });

  if (!response.ok) {
    throw new Error('Place search is temporarily unavailable. Try again or click the map.');
  }

  const data = (await response.json()) as NominatimPlace[];
  return Array.isArray(data) ? data : [];
}

/** Resolve coordinates to a display address via Nominatim reverse geocoding. */
export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  const params = new URLSearchParams({
    format: 'json',
    lat: String(lat),
    lon: String(lng),
    zoom: '18',
    addressdetails: '0',
  });

  const response = await fetch(`${NOMINATIM_REVERSE_URL}?${params.toString()}`, {
    headers: NOMINATIM_HEADERS,
  });

  if (!response.ok) return null;

  const data = (await response.json()) as { display_name?: string };
  const name = data.display_name?.trim();
  return name || null;
}
