/** Pure helpers for the Google map (no DOM), so they can be unit tested. */
export interface LatLng {
  lat: number;
  lng: number;
}

type Raw = number | string | null | undefined;

/** Coordinates from the API: empty, NaN, (0,0) or out of range → no position. */
export function toPoint(lat: Raw, lng: Raw): LatLng | null {
  if (lat == null || lat === '' || lng == null || lng === '') return null;
  const p = {lat: Number(lat), lng: Number(lng)};
  if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng) || Math.abs(p.lat) > 90 || Math.abs(p.lng) > 180) return null;
  return p.lat === 0 && p.lng === 0 ? null : p;
}

/** Google's encoded polyline (precision 5). */
export function decodePolyline(s: string): LatLng[] {
  const out: LatLng[] = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  const read = () => {
    let shift = 0;
    let v = 0;
    let b: number;
    do {
      b = s.charCodeAt(i++) - 63;
      v |= (b & 31) << shift;
      shift += 5;
    } while (b >= 32);
    return v & 1 ? ~(v >> 1) : v >> 1;
  };
  while (i < s.length) {
    lat += read();
    lng += read();
    out.push({lat: lat / 1e5, lng: lng / 1e5});
  }
  return out;
}

export const kmText = (meters: number) => (meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toLocaleString('en-IN', {maximumFractionDigits: meters < 100_000 ? 1 : 0})} km`);

export function driveText(seconds: number) {
  const m = Math.max(1, Math.round(seconds / 60));
  if (m < 60) return `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`;
}

/** Same key while a truck moves under ~500 m, so polling does not buy a new route each time. */
export const routeKey = (pts: LatLng[]) => pts.map(p => `${(Math.round(p.lat * 200) / 200).toFixed(3)},${(Math.round(p.lng * 200) / 200).toFixed(3)}`).join('|');

/** True when the points cover more than about 50 m. */
export function spread(pts: LatLng[], deg = 0.0005) {
  const lats = pts.map(p => p.lat);
  const lngs = pts.map(p => p.lng);
  return pts.length > 1 && (Math.max(...lats) - Math.min(...lats) > deg || Math.max(...lngs) - Math.min(...lngs) > deg);
}

/** A truck is "live" only while its phone has reported in the last 10 minutes. */
export const isFresh = (iso: string | null | undefined, now = Date.now()) => !!iso && now - new Date(iso).getTime() < 10 * 60_000;

/** Google Maps link: directions through the points, or one place. */
export function mapsLink(pts: LatLng[]): string | null {
  const at = (p: LatLng) => `${p.lat},${p.lng}`;
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (!first || !last) return null;
  if (pts.length === 1) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(at(first))}`;
  const q = new URLSearchParams({api: '1', origin: at(first), destination: at(last), travelmode: 'driving'});
  const mid = pts.slice(1, -1).slice(0, 9);
  if (mid.length) q.set('waypoints', mid.map(at).join('|'));
  return `https://www.google.com/maps/dir/?${q}`;
}
