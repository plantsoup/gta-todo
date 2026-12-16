export interface OsmSearchResult {
  placeId: string;
  name: string;
  displayName: string;
  lat: number;
  lng: number;
  type?: string;
}

interface NominatimItem {
  place_id: number | string;
  name?: string;
  display_name: string;
  lat: string;
  lon: string;
  type?: string;
  address?: {
    amenity?: string;
    shop?: string;
    building?: string;
    road?: string;
    suburb?: string;
    town?: string;
    city?: string;
    village?: string;
  };
}

function formatShortPlace(item: NominatimItem): string {
  const addr = item.address;
  const primary =
    item.name ||
    addr?.amenity ||
    addr?.shop ||
    addr?.building ||
    addr?.road ||
    item.display_name.split(',')[0];
  const secondary = addr?.road && addr.road !== primary
    ? addr.road
    : addr?.suburb || addr?.town || addr?.city || addr?.village;

  if (primary && secondary) return `${primary}, ${secondary}`;
  return primary || item.display_name.split(',').slice(0, 2).join(', ');
}

export async function searchOsmPlaces(
  query: string,
  near?: { lat: number; lng: number }
): Promise<OsmSearchResult[]> {
  const q = query.trim();
  if (!q) return [];

  const params = new URLSearchParams({
    q,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '6',
  });

  // Gently bias search results toward user's Home Base area when available
  if (near) {
    const delta = 0.25;
    params.set(
      'viewbox',
      `${near.lng - delta},${near.lat + delta},${near.lng + delta},${near.lat - delta}`
    );
  }

  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    throw new Error('Could not reach OpenStreetMap search.');
  }

  const items = (await res.json()) as NominatimItem[];
  return items.map((item) => ({
    placeId: String(item.place_id),
    name: formatShortPlace(item),
    displayName: item.display_name,
    lat: parseFloat(item.lat),
    lng: parseFloat(item.lon),
    type: item.type,
  }));
}

export async function reverseGeocodeOsm(lat: number, lng: number): Promise<string> {
  try {
    const params = new URLSearchParams({
      lat: lat.toFixed(6),
      lon: lng.toFixed(6),
      format: 'jsonv2',
      addressdetails: '1',
      zoom: '17',
    });
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    const item = (await res.json()) as NominatimItem;
    return formatShortPlace(item) || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  } catch {
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  }
}

export function getOsmExternalUrl(lat: number, lng: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lng.toFixed(
    5
  )}#map=16/${lat.toFixed(5)}/${lng.toFixed(5)}`;
}
