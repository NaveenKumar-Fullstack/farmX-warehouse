/** Google Maps JS loader, address lookup and road routes. Key: NEXT_PUBLIC_GOOGLE_MAPS_API_KEY (restrict it to the panel's domains). */
import {decodePolyline, routeKey, type LatLng} from '@/lib/maps';

export const MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';

// The few parts of the Maps JS API this panel uses.
export interface GBounds {
  extend: (p: LatLng) => void;
}
export interface GMap {
  setOptions: (o: object) => void;
  setCenter: (p: LatLng) => void;
  setZoom: (z: number) => void;
  fitBounds: (b: GBounds, padding?: number | object) => void;
  setMapTypeId: (t: string) => void;
}
export interface GShape {
  setMap: (m: GMap | null) => void;
}
export interface GMarker extends GShape {
  setPosition: (p: LatLng) => void;
  addListener: (e: string, f: () => void) => void;
}
export interface GInfo {
  setContent: (n: HTMLElement) => void;
  open: (o: object) => void;
}
interface GeoResult {
  geometry: {location: {lat: () => number; lng: () => number}; location_type: string};
  types: string[];
  partial_match?: boolean;
}
export interface GMaps {
  Map: new (el: HTMLElement, o: object) => GMap;
  Marker: new (o: object) => GMarker;
  Polyline: new (o: object) => GShape;
  InfoWindow: new (o?: object) => GInfo;
  LatLngBounds: new () => GBounds;
  TrafficLayer: new () => GShape;
  Size: new (w: number, h: number) => object;
  Point: new (x: number, y: number) => object;
  Geocoder: new () => {geocode: (o: object) => Promise<{results: GeoResult[]}>};
}
type MapsWindow = Window & {google?: {maps: GMaps}; __farmxMaps?: () => void; gm_authFailure?: () => void};

let loading: Promise<GMaps> | null = null;
const refused = new Set<() => void>();
/** Google calls this when it refuses the key (wrong domain, billing, API off). */
export const onRefused = (f: () => void) => {
  refused.add(f);
  return () => void refused.delete(f);
};

export function loadMaps(): Promise<GMaps> {
  if (!MAPS_KEY) return Promise.reject(new Error('No Google Maps key'));
  loading ??= new Promise<GMaps>((resolve, reject) => {
    const w = window as MapsWindow;
    w.gm_authFailure = () => refused.forEach(f => f());
    w.__farmxMaps = () => resolve(w.google!.maps);
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(MAPS_KEY)}&v=weekly&loading=async&callback=__farmxMaps&region=IN&language=en`;
    s.async = true;
    s.onerror = () => {
      s.remove();
      loading = null;
      reject(new Error('Google Maps did not load'));
    };
    document.head.appendChild(s);
  });
  return loading;
}

export interface Place extends LatLng {
  /** Not a street-level match. */
  approx: boolean;
}
const places = new Map<string, Promise<Place | null>>();
export function findPlace(address: string): Promise<Place | null> {
  let p = places.get(address);
  if (!p) {
    p = loadMaps()
      .then(g => new g.Geocoder().geocode({address, componentRestrictions: {country: 'IN'}}))
      .then(({results: [r]}) => {
        // Only "India" or a whole state matched: that is not a location.
        if (!r || r.types.includes('country') || r.types.includes('administrative_area_level_1')) return null;
        return {lat: r.geometry.location.lat(), lng: r.geometry.location.lng(), approx: !!r.partial_match || !['ROOFTOP', 'RANGE_INTERPOLATED'].includes(r.geometry.location_type)};
      })
      .catch((e: {code?: string}) => {
        if (e?.code !== 'ZERO_RESULTS') places.delete(address);
        return null;
      });
    places.set(address, p);
  }
  return p;
}

export interface RoadRoute {
  path: LatLng[];
  meters: number;
  seconds: number;
}
/** Google allows 25 stops between the two ends. */
const MAX_POINTS = 27;
const FRESH_MS = 5 * 60_000;
const routes = new Map<string, {at: number; p: Promise<RoadRoute | null>}>();

/** Driving route through the points in order; `traffic` adds live delays. null = no road route. */
export function findRoute(pts: LatLng[], traffic: boolean): Promise<RoadRoute | null> {
  if (pts.length < 2 || pts.length > MAX_POINTS) return Promise.resolve(null);
  const key = `${traffic}:${routeKey(pts)}`;
  const hit = routes.get(key);
  if (hit && (!traffic || Date.now() - hit.at < FRESH_MS)) return hit.p;
  const at = (p: LatLng) => ({location: {latLng: {latitude: p.lat, longitude: p.lng}}});
  const p = fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', 'X-Goog-Api-Key': MAPS_KEY, 'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline'},
    body: JSON.stringify({origin: at(pts[0]!), destination: at(pts[pts.length - 1]!), intermediates: pts.slice(1, -1).map(at), travelMode: 'DRIVE', routingPreference: traffic ? 'TRAFFIC_AWARE' : 'TRAFFIC_UNAWARE', regionCode: 'IN'}),
  })
    .then(async r => {
      if (!r.ok) throw new Error(`Routes ${r.status}`);
      const x = ((await r.json()) as {routes?: {distanceMeters?: number; duration?: string; polyline?: {encodedPolyline: string}}[]}).routes?.[0];
      return x?.polyline ? {path: decodePolyline(x.polyline.encodedPolyline), meters: x.distanceMeters ?? 0, seconds: parseInt(x.duration ?? '0', 10)} : null;
    })
    .catch(() => {
      routes.delete(key);
      return null;
    });
  routes.set(key, {at: Date.now(), p});
  return p;
}
