'use client';
/** The panel's maps: a delivery trip, and a vendor truck coming to the warehouse. */
import {useMemo, type ReactNode} from 'react';
import {ago} from '@/components/dashboard/useDash';
import {cn} from '@/lib/hooks';
import {isFresh, spread, toPoint, type LatLng} from '@/lib/maps';
import type {MeWarehouse} from '@/repositories/shell.repository';
import {useWarehouses} from '@/store/shell';
import {LiveMap, type MapPin} from './LiveMap';

/** The warehouse pin: saved coordinates, else its address, else its town (marked approximate). */
function warehousePin(w: MeWarehouse | undefined): MapPin | null {
  if (!w) return null;
  const town = [w.city, w.stateName].filter(Boolean).join(', ');
  const street = w.addressLine ? [w.addressLine, town, w.pinCode].filter(Boolean).join(', ') : null;
  const at = toPoint(w.latitude, w.longitude);
  if (!at && !street && !town) return null;
  return {key: 'warehouse', kind: 'warehouse', label: w.name, sub: street ?? town, at, address: street ?? town, rough: !street};
}

const MapBadge = ({live, lost, children}: {live?: boolean; lost?: boolean; children: ReactNode}) => (
  <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2 text-[0.84rem] font-semibold shadow-card">
    <span className={cn('size-2 shrink-0 rounded-full', lost ? 'bg-amber' : live ? 'animate-pulse bg-green' : 'bg-ink-3')} />
    <span className="truncate">{children}</span>
  </span>
);

export interface MapStop {
  name: string;
  lat: number | null;
  lng: number | null;
  state?: 'PASSED' | 'NEXT' | 'UPCOMING';
  outcome?: 'DELIVERED' | 'FAILED' | 'PENDING' | null;
}
const NO_TRAIL: LatLng[] = [];

/** On the road: truck → stops left. Before: warehouse → all stops. After: the driven trail and the stops. */
export function TripMap({
  warehouseId,
  status,
  stops,
  position,
  trail = NO_TRAIL,
  vehicleNo,
  lastPingAt,
  className,
}: {
  warehouseId?: string | null;
  status: string | null | undefined;
  stops: MapStop[];
  position?: LatLng | null;
  trail?: LatLng[];
  vehicleNo?: string | null;
  lastPingAt?: string | null;
  className?: string;
}) {
  const wh = useWarehouses().find(w => w.id === warehouseId);
  const onRoad = status === 'DEPARTED';
  const over = status === 'COMPLETED' || status === 'CANCELLED';
  const lastSeen = lastPingAt ? ago(lastPingAt) : null;
  const fresh = isFresh(lastPingAt);
  const here = onRoad ? (position ?? trail[trail.length - 1] ?? null) : null;
  const {pins, routeKeys} = useMemo(() => {
    const home = warehousePin(wh);
    const drops = stops.map<MapPin>((s, i) => ({
      key: `s${i}`,
      n: i + 1,
      kind: s.outcome === 'DELIVERED' ? 'done' : s.outcome === 'FAILED' ? 'failed' : 'stop',
      label: s.name,
      sub: s.outcome === 'DELIVERED' ? 'Delivered' : s.outcome === 'FAILED' ? 'Delivery failed' : s.state === 'NEXT' && onRoad ? `Stop ${i + 1} · next` : `Stop ${i + 1}`,
      at: toPoint(s.lat, s.lng),
      // A bare document number is not an address.
      address: /^[A-Z]{2,4}-[\d-]+$/.test(s.name) ? null : s.name,
    }));
    const truck: MapPin | null = here ? {key: 'truck', kind: 'vehicle', label: vehicleNo ?? 'Truck', sub: lastSeen ? `Last seen ${lastSeen}` : null, at: here} : null;
    const left = drops.filter((d, i) => d.kind === 'stop' && stops[i]?.state !== 'PASSED').map(d => d.key);
    const all = drops.map(d => d.key);
    return {
      pins: [home, ...drops, truck].filter((p): p is MapPin => p !== null),
      routeKeys: over ? [] : truck ? ['truck', ...left] : home ? ['warehouse', ...all] : all,
    };
  }, [wh, stops, here, onRoad, over, vehicleNo, lastSeen]);
  return (
    <LiveMap
      className={className}
      pins={pins}
      routeKeys={routeKeys}
      trail={trail}
      live={!!here}
      badge={
        <MapBadge live={!!here && fresh} lost={onRoad && !fresh}>
          {here ? (fresh ? `Live · updated ${lastSeen}` : `No signal · last seen ${lastSeen ?? 'earlier'}`) : onRoad ? 'Waiting for GPS signal' : over ? 'Trip finished' : 'Planned route'}
        </MapBadge>
      }
      note={spread(trail) ? 'Blue line: road already driven' : null}
    />
  );
}

/** Vendor truck → warehouse. Vendor trucks send no GPS, so this shows the route, never a made-up position. */
export function InboundMap({warehouseId, vendorName, source, arrived, className}: {warehouseId: string; vendorName?: string | null; source: string | null; arrived: boolean; className?: string}) {
  const wh = useWarehouses().find(w => w.id === warehouseId);
  const pins = useMemo(() => {
    const from: MapPin | null = source ? {key: 'origin', kind: 'origin', label: vendorName ?? 'Vendor', sub: source, at: null, address: source} : null;
    return [from, warehousePin(wh)].filter((p): p is MapPin => p !== null);
  }, [wh, vendorName, source]);
  return (
    <LiveMap
      className={className}
      pins={pins}
      routeKeys={INBOUND}
      badge={<MapBadge live={arrived}>{arrived ? 'Truck reached the warehouse' : 'Expected route'}</MapBadge>}
      note={!source ? 'This shipment has no pickup address, so only the warehouse is shown.' : arrived ? null : 'Vendor trucks do not share live GPS.'}
    />
  );
}
const INBOUND = ['origin', 'warehouse'];
