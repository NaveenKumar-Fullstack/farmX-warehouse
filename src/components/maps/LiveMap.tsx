'use client';
/**
 * Google map used across the panel: pins, the road route through them, the GPS trail and a moving truck.
 * Pins without coordinates are looked up by address and marked "approximate" unless Google finds the street.
 */
import {useTheme} from 'next-themes';
import {useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {Clock, ExternalLink, Layers, LocateFixed, MapPinOff, Maximize2, Minimize2, Navigation, TrafficCone} from 'lucide-react';
import {cn} from '@/lib/hooks';
import {driveText, kmText, mapsLink, routeKey, spread, type LatLng} from '@/lib/maps';
import {findPlace, findRoute, loadMaps, MAPS_KEY, onRefused, type GInfo, type GMap, type GMaps, type GMarker, type GShape, type Place, type RoadRoute} from './google';

export type PinKind = 'warehouse' | 'origin' | 'stop' | 'done' | 'failed' | 'vehicle';
export interface MapPin {
  key: string;
  kind: PinKind;
  label: string;
  sub?: string | null;
  /** Number inside a stop pin. */
  n?: number;
  at: LatLng | null;
  /** Looked up when `at` is null. */
  address?: string | null;
  /** The address is only a town, so the pin can never be exact. */
  rough?: boolean;
}
type Placed = MapPin & {pos: LatLng; approx: boolean};

const COLOR: Record<PinKind, string> = {warehouse: '#111827', origin: '#2563eb', stop: '#ff4a12', done: '#12b76a', failed: '#ef4444', vehicle: '#2563eb'};
const GLYPH: Partial<Record<PinKind, string>> = {
  warehouse: '<path d="M14 27v-9l8-5 8 5v9h-4v-7h-8v7z" fill="#fff"/>',
  origin: '<path d="M14 27V17l5 3v-3l5 3v-6h6v13z" fill="#fff"/>',
};
const TRUCK = '<path d="M13 17h12v10H13z M26 20h4l4 4v3h-8z" fill="#fff"/><circle cx="18" cy="28" r="2.4" fill="#fff" stroke="#2563eb"/><circle cx="29" cy="28" r="2.4" fill="#fff" stroke="#2563eb"/>';

function iconOf(g: GMaps, p: MapPin) {
  const c = COLOR[p.kind];
  if (p.kind === 'vehicle') {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="46" height="46"><circle cx="23" cy="23" r="22" fill="${c}" opacity=".2"/><circle cx="23" cy="23" r="16" fill="${c}" stroke="#fff" stroke-width="3"/>${TRUCK}</svg>`;
    return {url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`, anchor: new g.Point(23, 23), scaledSize: new g.Size(46, 46)};
  }
  const inner = GLYPH[p.kind] ?? `<text x="22" y="25.5" text-anchor="middle" font-family="Arial,sans-serif" font-size="15" font-weight="700" fill="#fff">${p.n ?? '•'}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="54"><ellipse cx="22" cy="50" rx="8" ry="3" opacity=".22"/><path d="M22 50C13 38 6 30 6 20a16 16 0 0 1 32 0c0 10-7 18-16 30z" fill="${c}" stroke="#fff" stroke-width="2.5"/>${inner}</svg>`;
  return {url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`, anchor: new g.Point(22, 50), scaledSize: new g.Size(44, 54)};
}

const off = {stylers: [{visibility: 'off'}]};
const LIGHT = [
  {featureType: 'poi.business', ...off},
  {featureType: 'transit', ...off},
  {elementType: 'geometry', stylers: [{saturation: -25}, {lightness: 8}]},
  {featureType: 'road.highway', elementType: 'geometry.fill', stylers: [{color: '#ffe3c8'}]},
  {featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{color: '#f3bd8c'}]},
];
const DARK = [
  {elementType: 'geometry', stylers: [{color: '#1d222b'}]},
  {elementType: 'labels.text.fill', stylers: [{color: '#9aa4b2'}]},
  {elementType: 'labels.text.stroke', stylers: [{color: '#1d222b'}]},
  {featureType: 'poi.business', ...off},
  {featureType: 'transit', ...off},
  {featureType: 'road', elementType: 'geometry', stylers: [{color: '#343c49'}]},
  {featureType: 'road.highway', elementType: 'geometry', stylers: [{color: '#4a4036'}]},
  {featureType: 'water', elementType: 'geometry', stylers: [{color: '#10151d'}]},
];

/** Glide a marker to its next position instead of jumping. Returns a stop function. */
function glide(m: GMarker, from: LatLng, to: LatLng) {
  const t0 = performance.now();
  let id = 0;
  const step = (t: number) => {
    const k = Math.min(1, Math.max(0, (t - t0) / 1500));
    const e = k * (2 - k);
    m.setPosition({lat: from.lat + (to.lat - from.lat) * e, lng: from.lng + (to.lng - from.lng) * e});
    if (k < 1) id = requestAnimationFrame(step);
  };
  id = requestAnimationFrame(step);
  return () => {
    cancelAnimationFrame(id);
    m.setPosition(to);
  };
}

/** The bubble of a pin, built as DOM text so names from the API can never run as HTML. */
function bubble(p: Placed) {
  const box = document.createElement('div');
  box.style.cssText = 'color:#111827;font:13px/1.45 Inter,Arial,sans-serif;max-width:230px';
  const add = (tag: string, text: string) => {
    const el = document.createElement(tag);
    el.textContent = text;
    box.append(el);
  };
  add('b', p.label);
  if (p.sub) add('div', p.sub);
  if (p.approx) add('div', 'Approximate location');
  return box;
}

export function LiveMap({
  pins,
  routeKeys = [],
  trail = [],
  live = false,
  badge,
  note,
  className,
}: {
  pins: MapPin[];
  /** Keys of the pins the road route goes through, in order. */
  routeKeys?: string[];
  /** GPS points already driven, oldest first. */
  trail?: LatLng[];
  /** Truck on the road: include traffic. */
  live?: boolean;
  badge?: ReactNode;
  note?: ReactNode;
  className?: string;
}) {
  const {resolvedTheme} = useTheme();
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const info = useRef<GInfo | null>(null);
  const truck = useRef<{m: GMarker; pos: LatLng} | null>(null);
  const [api, setApi] = useState<{g: GMaps; map: GMap} | null>(null);
  const [failed, setFailed] = useState(!MAPS_KEY);
  const [found, setFound] = useState<Record<string, Place | null>>({});
  const [road, setRoad] = useState<{key: string; r: RoadRoute | null} | null>(null);
  const [traffic, setTraffic] = useState(false);
  const [satellite, setSatellite] = useState(false);
  const [full, setFull] = useState(false);

  // 1. Map
  useEffect(() => {
    if (!MAPS_KEY) return;
    let gone = false;
    const stop = onRefused(() => setFailed(true));
    loadMaps().then(
      g => {
        if (gone || !box.current) return;
        info.current = new g.InfoWindow();
        setApi({g, map: new g.Map(box.current, {center: {lat: 22.9, lng: 78.6}, zoom: 5, disableDefaultUI: true, zoomControl: true, gestureHandling: 'cooperative', clickableIcons: false})});
      },
      () => !gone && setFailed(true),
    );
    return () => {
      gone = true;
      stop();
    };
  }, []);

  useEffect(() => api?.map.setOptions({styles: resolvedTheme === 'dark' ? DARK : LIGHT}), [api, resolvedTheme]);
  useEffect(() => api?.map.setMapTypeId(satellite ? 'hybrid' : 'roadmap'), [api, satellite]);
  useEffect(() => {
    if (!api || !traffic) return;
    const t = new api.g.TrafficLayer();
    t.setMap(api.map);
    return () => t.setMap(null);
  }, [api, traffic]);

  // 2. Addresses → positions
  const wanted = [...new Set(pins.flatMap(p => (p.at || !p.address ? [] : [p.address])))].join('\n');
  useEffect(() => {
    if (!api || !wanted) return;
    let gone = false;
    for (const a of wanted.split('\n')) findPlace(a).then(p => !gone && setFound(f => ({...f, [a]: p})));
    return () => {
      gone = true;
    };
  }, [api, wanted]);

  const placed = useMemo<Placed[]>(
    () =>
      pins.flatMap(p => {
        if (p.at) return [{...p, pos: p.at, approx: false}];
        const f = p.address ? found[p.address] : null;
        return f ? [{...p, pos: {lat: f.lat, lng: f.lng}, approx: f.approx || !!p.rough}] : [];
      }),
    [pins, found],
  );
  const looking = !!api && pins.some(p => !p.at && p.address && found[p.address] === undefined);
  const way = looking ? [] : routeKeys.flatMap(k => placed.find(p => p.key === k)?.pos ?? []);
  const wayKey = way.length > 1 ? `${live}:${routeKey(way)}` : '';
  const wayRef = useRef(way);
  const trailRef = useRef(trail);
  const vehicle = placed.find(p => p.kind === 'vehicle') ?? null;
  const vehicleRef = useRef(vehicle);
  useEffect(() => {
    wayRef.current = way;
    trailRef.current = trail;
    vehicleRef.current = vehicle;
  });

  // 3. Road route
  useEffect(() => {
    if (!api || !wayKey) return setRoad(null);
    let gone = false;
    findRoute(wayRef.current, live).then(r => !gone && setRoad({key: wayKey, r}));
    return () => {
      gone = true;
    };
  }, [api, wayKey, live]);

  // 4. Lines: the route with a white edge (dashed and straight when there is no road route), then the driven trail
  const end = trail[trail.length - 1];
  const trailKey = end ? `${trail.length}:${end.lat},${end.lng}` : '';
  useEffect(() => {
    if (!api) return;
    const shapes: GShape[] = [];
    const add = (path: LatLng[], o: object) => shapes.push(new api.g.Polyline({map: api.map, path, ...o}));
    if (road?.r) {
      add(road.r.path, {strokeColor: '#ffffff', strokeWeight: 9, strokeOpacity: 0.95, zIndex: 1});
      add(road.r.path, {strokeColor: '#ff4a12', strokeWeight: 5, zIndex: 2});
    } else if (road) {
      add(wayRef.current, {strokeOpacity: 0, zIndex: 1, icons: [{icon: {path: 'M 0,-1 0,1', strokeOpacity: 0.8, strokeColor: '#ff4a12', scale: 3}, offset: '0', repeat: '14px'}]});
    }
    if (trailKey) {
      add(trailRef.current, {strokeColor: '#ffffff', strokeWeight: 8, strokeOpacity: 0.9, zIndex: 3});
      add(trailRef.current, {strokeColor: '#2563eb', strokeWeight: 4, zIndex: 4});
    }
    return () => shapes.forEach(s => s.setMap(null));
  }, [api, road, trailKey]);

  // 5. Pins
  const pinKey = JSON.stringify(placed.filter(p => p.kind !== 'vehicle'));
  useEffect(() => {
    if (!api) return;
    const list = (JSON.parse(pinKey) as Placed[]).map(p => {
      const m = new api.g.Marker({map: api.map, position: p.pos, icon: iconOf(api.g, p), title: p.label, zIndex: 10});
      m.addListener('click', () => {
        info.current?.setContent(bubble(p));
        info.current?.open({map: api.map, anchor: m});
      });
      return m;
    });
    return () => list.forEach(m => m.setMap(null));
  }, [api, pinKey]);

  const spot = vehicle ? `${vehicle.pos.lat},${vehicle.pos.lng}` : '';
  useEffect(() => {
    if (!api) return;
    const [lat, lng] = spot.split(',').map(Number);
    if (lat === undefined || lng === undefined) {
      truck.current?.m.setMap(null);
      truck.current = null;
      return;
    }
    const pos = {lat, lng};
    if (truck.current) {
      const from = truck.current.pos;
      truck.current.pos = pos;
      return glide(truck.current.m, from, pos);
    }
    const v = vehicleRef.current;
    if (!v) return;
    const m = new api.g.Marker({map: api.map, position: pos, icon: iconOf(api.g, v), title: v.label, zIndex: 50});
    m.addListener('click', () => {
      info.current?.setContent(bubble(vehicleRef.current ?? v));
      info.current?.open({map: api.map, anchor: m});
    });
    truck.current = {m, pos};
  }, [api, spot]);

  // 6. Frame everything when the pins or the route change, not on every GPS update
  const fit = () => {
    const only = placed[0];
    if (!api || !only) return;
    const pts = [...placed.map(p => p.pos), ...(road?.r?.path ?? []), ...trail];
    // One place, or everything within about 400 m: a street view instead of the closest zoom.
    if (!spread(pts, 0.004)) {
      api.map.setCenter(only.pos);
      api.map.setZoom(only.approx ? 12 : 16);
      return;
    }
    const b = new api.g.LatLngBounds();
    pts.forEach(p => b.extend(p));
    api.map.fitBounds(b, {top: 70, right: 65, bottom: 35, left: 40});
  };
  const fitRef = useRef(fit);
  useEffect(() => {
    fitRef.current = fit;
  });
  const frameKey = `${placed.map(p => (p.kind === 'vehicle' ? p.key : `${p.key}:${p.pos.lat},${p.pos.lng}`)).join()}|${road ? (live ? 'route' : road.key) : ''}`;
  useEffect(() => fitRef.current(), [api, frameKey, full]);

  useEffect(() => {
    const f = () => setFull(!!frame.current && document.fullscreenElement === frame.current);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);
  const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : frame.current?.requestFullscreen())?.catch(() => undefined);

  const link = mapsLink(way.length > 1 ? way : placed[0] ? [placed[0].pos] : []);
  const approx = placed.filter(p => p.approx);
  const missing = looking ? [] : pins.filter(p => !placed.some(x => x.key === p.key));
  const current = road?.key === wayKey ? road : null;
  const ready = !!api && !failed && placed.length > 0;

  return (
    <div ref={frame} role="region" aria-label="Map" className={cn('relative isolate flex h-[420px] min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface', className)}>
      <div className="relative min-h-0 flex-1 bg-muted">
        {/* Google sets its own position on this element, so size it here instead of with inset-0. */}
        <div ref={box} className="size-full" />
        {failed || (api && !looking && !placed.length) ? (
          <div className="absolute inset-0 z-10 grid place-items-center bg-surface p-6 text-center">
            <div>
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-muted text-ink-3">
                <MapPinOff size={22} />
              </span>
              <p className="mt-3 font-semibold">{failed ? 'The map could not load' : 'No location to show'}</p>
              <p className="mt-1 text-[0.84rem] text-ink-2">{failed ? 'Google Maps is not available for this site. Ask your admin to check the map key.' : 'No address or coordinates are saved here yet.'}</p>
            </div>
          </div>
        ) : !api || looking ? (
          <div className="absolute inset-0 z-10 animate-pulse bg-muted" role="status" aria-label="Loading map" />
        ) : null}
        {ready && badge ? <div className="absolute top-3 left-3 z-10 max-w-[calc(100%-5rem)]">{badge}</div> : null}
        {ready ? (
          <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
            <MapBtn label={full ? 'Exit full screen' : 'Full screen'} onClick={toggleFull}>
              {full ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </MapBtn>
            <MapBtn label="Show everything" onClick={fit}>
              <LocateFixed size={17} />
            </MapBtn>
            <MapBtn label="Satellite view" on={satellite} onClick={() => setSatellite(s => !s)}>
              <Layers size={17} />
            </MapBtn>
            <MapBtn label="Live traffic" on={traffic} onClick={() => setTraffic(s => !s)}>
              <TrafficCone size={17} />
            </MapBtn>
          </div>
        ) : null}
      </div>
      {ready ? (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line px-4 py-3">
          {wayKey ? (
            current?.r ? (
              <>
                <Fig icon={<Navigation size={16} />} k={live ? 'Road distance left' : 'Road distance'} v={kmText(current.r.meters)} />
                <Fig icon={<Clock size={16} />} k={live ? 'Drive time with traffic' : 'Drive time'} v={driveText(current.r.seconds)} />
              </>
            ) : (
              <p className="text-[0.84rem] text-ink-2">{current ? 'No road route found. The dashed line is straight.' : 'Finding the road route…'}</p>
            )
          ) : null}
          <div className="min-w-0 flex-1 basis-40 text-[0.8rem] break-words text-ink-2">
            {note ? <p>{note}</p> : null}
            {approx.length ? <p>Approximate: {approx.map(p => p.label).join(', ')}</p> : null}
            {missing.length ? <p>Not on the map: {missing.map(p => p.label).join(', ')}</p> : null}
          </div>
          {link ? (
            <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-4 text-[0.84rem] font-semibold transition hover:border-brand hover:text-brand">
              Open in Google Maps <ExternalLink size={14} />
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

const MapBtn = ({label, on, onClick, children}: {label: string; on?: boolean; onClick: () => void; children: ReactNode}) => (
  <button type="button" aria-label={label} title={label} aria-pressed={on} onClick={onClick} className={cn('grid size-10 place-items-center rounded-xl border shadow-card transition', on ? 'border-brand bg-brand text-white' : 'border-line bg-surface text-ink-2 hover:text-brand')}>
    {children}
  </button>
);

const Fig = ({icon, k, v}: {icon: ReactNode; k: string; v: string}) => (
  <div className="flex items-center gap-2.5">
    <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand">{icon}</span>
    <div>
      <p className="text-[0.74rem] text-ink-3">{k}</p>
      <p className="text-[1rem] font-bold">{v}</p>
    </div>
  </div>
);
