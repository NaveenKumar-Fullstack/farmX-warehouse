'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState, type ReactNode} from 'react';
import {BarChart3, BatteryMedium, Clock, Info, MapPin, Package, Scale, Snowflake, Truck, User} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block} from '@/components/dashboard/useDash';
import {DHeader, DR} from '@/components/dispatch/DispatchKit';
import {clock, dt, EKV, kg, Notice, num, SHIP_TONE, TripPicker, until, usePoll, words} from '@/components/dispatch/exec/ExecKit';
import {ShipmentStop, SpeedChart, TCard, TripActions, TripAlerts, TripTimeline} from '@/components/dispatch/exec/TripLive';
import {TripMap} from '@/components/maps/PanelMaps';
import {PBtn, PTag} from '@/components/pickpack/PickKit';
import {ApiErrorState, PageSkeleton} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {dispatchExecRepository as repo, type TripDetail} from '@/repositories/dispatch-exec.repository';
import {fulfilmentFlowRepository} from '@/repositories/fulfilment-flow.repository';
import {useCan} from '@/store/shell';

const HEAD = {
  crumbs: [{label: '07 Dispatch & Delivery', href: DR.dashboard}, {label: '07.14 Live Delivery Tracking'}],
  icon: <Truck size={26} fill="currentColor" />,
  title: 'Live Delivery Tracking',
  subtitle: 'Position, stops and delivery progress of the trucks on the road.',
};
const CLOSED = ['DELIVERED', 'FULFILLED'];

export default function TrackingPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Screen />
    </Suspense>
  );
}

function Screen() {
  const id = useSearchParams().get('trip');
  if (id) return <Track key={id} id={id} />;
  return (
    <div className="space-y-5">
      <DHeader {...HEAD} />
      <TripPicker href={t => `${DR.tracking}?trip=${t}`} start="DEPARTED" sub="Open a trip to follow it." />
    </div>
  );
}

function Track({id}: {id: string}) {
  const [live, setLive] = useState(true);
  const tick = usePoll(30_000, live);
  const trip = useLoad(sig => repo.trip(id, sig), [id, tick]);
  const status = trip.data?.status;
  useEffect(() => {
    if (status) setLive(status !== 'COMPLETED' && status !== 'CANCELLED');
  }, [status]);
  if (trip.status === 'error' && !trip.data) return <ApiErrorState error={trip.error} onRetry={trip.retry} />;
  if (!trip.data) return <PageSkeleton />;
  return <Live trip={trip.data} tick={tick} reload={trip.retry} />;
}

function Live({trip, tick, reload}: {trip: TripDetail; tick: number; reload: () => void}) {
  const can = useCan();
  const mayWrite = can('logistics.dispatch_assign');
  const mayExceptions = can('logistics.exceptions_manage');
  const cold = trip.shipments.some(s => s.shipment?.coldRequired) && can('logistics.consignment_view');
  const track = useLoad(sig => repo.tracking(trip.id, sig), [trip.id, tick]);
  const route = useLoad(sig => repo.route(trip.id, sig), [trip.id, tick]);
  const alerts = useLoad(async sig => (mayExceptions ? (await repo.exceptions({tripId: trip.id, warehouseId: trip.warehouseId}, sig)).items : null), [trip.id, tick, mayExceptions]);
  const chain = useLoad(async sig => (cold ? repo.coldChain(trip.id, sig) : null), [trip.id, tick, cold]);
  const first = trip.shipments[0]?.shipmentId;
  const phone = useLoad(async sig => (first ? ((await fulfilmentFlowRepository.vehicle(first, sig)).driver?.phone ?? null) : null), [first, trip.driver?.id]);

  const onRoad = trip.status === 'DEPARTED';
  const waiting = trip.status === 'PLANNED' || trip.status === 'LOADING';
  const done = trip.shipments.filter(s => s.shipment && CLOSED.includes(s.shipment.status)).length;
  const total = trip.shipments.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const next = track.data?.nextMilestone ?? null;
  const eta = track.data?.etaAt ?? trip.etaAt;
  const late = onRoad && !!eta && new Date(eta).getTime() < Date.now();
  const stops = route.data?.stops ?? [];
  const nextStop = stops.find(s => s.state === 'NEXT') ?? null;
  const current = trip.shipments.find(s => s.shipmentId === nextStop?.shipmentId) ?? null;
  const podFor = current?.shipmentId ?? trip.shipments.find(s => s.shipment && !CLOSED.includes(s.shipment.status))?.shipmentId ?? first;

  return (
    <div className="space-y-5">
      <DHeader {...HEAD} right={<PBtn href={DR.tracking}>Change trip</PBtn>} />

      {/* Trip header */}
      <section className="rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-soft text-brand">
            <Truck size={20} fill="currentColor" />
          </span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-orange-soft px-2 py-0.5 text-[0.76rem] font-bold text-brand">{trip.tripNo}</span>
              {onRoad ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-red-soft px-2 py-0.5 text-[0.76rem] font-semibold text-red">
                  <span className="size-1.5 animate-pulse rounded-full bg-red" /> Live
                </span>
              ) : (
                <PTag tone={trip.status === 'COMPLETED' ? 'green' : 'grey'}>{waiting ? 'Not departed yet' : words(trip.status)}</PTag>
              )}
            </p>
            <h2 className="mt-1 text-[1.05rem] font-bold break-words">{trip.route?.name || [trip.from, trip.to].filter(Boolean).join(' to ') || 'Trip'}</h2>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-7 gap-y-3">
          <HeadStat icon={<Truck size={14} />} k="Vehicle" v={trip.vehicle?.regNo ?? '—'} />
          <HeadStat icon={<User size={14} />} k="Driver" v={trip.driver?.name ?? '—'} />
          <HeadStat icon={<Package size={14} />} k="Packages" v={num(trip.packages)} />
          <HeadStat icon={<Scale size={14} />} k="Weight" v={kg(trip.netKg ?? trip.plannedKg)} />
          <HeadStat icon={<MapPin size={14} />} k="Stops" v={route.data ? num(stops.length) : num(trip.stopsTotal)} />
          <HeadStat icon={<Clock size={14} />} k="Final ETA" v={dt(eta)} />
          {track.data?.batteryPct != null ? <HeadStat icon={<BatteryMedium size={14} />} k="Phone battery" v={`${track.data.batteryPct}%`} /> : null}
        </div>
      </section>

      {waiting ? (
        <Notice>
          This trip is still at the warehouse. Tracking starts after it departs.{' '}
          <Link href={`${DR.scanOut}?trip=${trip.id}`} className="font-semibold text-brand hover:underline">
            Open scan-out
          </Link>
        </Notice>
      ) : null}

      <TCard>
        <div className="mb-3 flex items-center gap-2">
          <MapPin size={16} className="text-brand" />
          <h2 className="text-[1rem] font-bold">Live map</h2>
        </div>
        <Block s={route} h="h-[480px]">
          {r => <TripMap warehouseId={trip.warehouseId} status={trip.status} stops={r.stops} position={track.data?.position ?? trip.position} trail={r.breadcrumb} vehicleNo={trip.vehicle?.regNo} lastPingAt={track.data?.lastPingAt} className="h-[480px]" />}
        </Block>
      </TCard>

      {/* Row 1 */}
      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,0.9fr)]">
        <TCard>
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-ink-2" />
            <h2 className="text-[1rem] font-bold">ETA Monitor</h2>
            <Info size={13} className="text-ink-3" aria-label="Expected arrival at the last stop" />
          </div>
          <Block s={track} h="h-24" className="mt-3">
            {t => (
              <>
                <div className="mt-1 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[0.74rem] text-ink-3">Final ETA</p>
                    <p className="mt-1 text-[1.2rem] font-bold">{dt(eta)}</p>
                  </div>
                  {onRoad && eta ? <span className={cn('mb-2 rounded-full border px-2.5 py-1 text-[0.74rem] font-semibold whitespace-nowrap', late ? 'border-red/40 bg-red-soft text-red' : 'border-green/40 bg-green-soft text-[#128a5c]')}>{late ? 'Delayed' : 'On schedule'}</span> : null}
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Shipments delivered">
                  <div className="h-full rounded-full bg-brand transition-[width] duration-700" style={{width: `${pct}%`}} />
                </div>
                <div className="mt-5 flex items-end justify-between gap-3 text-[0.8rem]">
                  <div className="min-w-0">
                    <p className="truncate text-[0.7rem] text-ink-3" title={next?.name}>
                      Next stop {next ? `(${next.name})` : ''}
                    </p>
                    <p className="font-semibold">
                      {clock(next?.etaAt)}
                      {next?.distanceKm != null ? <span className="font-normal text-ink-2"> · {num(next.distanceKm, ' km')}</span> : null}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[0.7rem] text-ink-3">Time remaining</p>
                    <p className="font-semibold">{(onRoad && until(eta)) || '—'}</p>
                  </div>
                </div>
                <p className="mt-4 text-[0.74rem] text-ink-3">{t.lastPingAt ? `Last position ${dt(t.lastPingAt)}${t.network ? ` · ${t.network}` : ''}` : 'No position received yet.'}</p>
              </>
            )}
          </Block>
        </TCard>

        <TCard>
          <div className="flex items-center gap-2">
            <MapPin size={16} className="shrink-0 fill-red text-red" />
            <h2 className="min-w-0 text-[1rem] font-bold">
              Next Stop{' '}
              {nextStop ? (
                <span className="text-[0.86rem] font-normal text-ink-2">
                  (Stop {stops.indexOf(nextStop) + 1} of {stops.length})
                </span>
              ) : null}
            </h2>
          </div>
          <Block s={route} h="h-28" className="mt-3">
            {() =>
              nextStop ? (
                <>
                  <div className="mt-4 flex items-start justify-between gap-3 border-b border-line pb-4">
                    <div className="min-w-0">
                      <p className="text-[0.95rem] font-bold break-words">{nextStop.name}</p>
                      <p className="text-[0.82rem] break-words text-ink-2">{current?.shipment?.destination.formatted ?? current?.shipment?.destination.district ?? '—'}</p>
                    </div>
                    {current?.shipment ? <PTag tone={SHIP_TONE[current.shipment.status] ?? 'grey'}>{words(current.shipment.status)}</PTag> : null}
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 text-[0.8rem] sm:grid-cols-3">
                    <Mini k="Shipment" v={current?.shipment?.shipmentNo ?? '—'} />
                    <Mini k="Distance" v={num(nextStop.distanceKm ?? next?.distanceKm, ' km')} />
                    <Mini k="Deliver by" v={dt(current?.shipment?.slaDueAt)} />
                  </div>
                </>
              ) : (
                <p className="mt-4 text-[0.84rem] text-ink-3">{trip.status === 'COMPLETED' ? 'The trip is finished.' : 'No next stop. All stops are done, or the trip has no stops with a location.'}</p>
              )
            }
          </Block>
        </TCard>

        <TripActions trip={trip} phone={phone.data ?? null} podFor={podFor} mayWrite={mayWrite} position={track.data?.position ?? trip.position} reload={reload} />
      </div>

      {/* Row 2 */}
      <div className="grid items-start gap-5 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,0.9fr)]">
        <TCard>
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-ink-2" />
            <h2 className="text-[1rem] font-bold">Dispatch Status Timeline</h2>
          </div>
          <TripTimeline trip={trip} />
        </TCard>

        <div className="min-w-0 space-y-5">
          <TCard>
            <div className="flex flex-wrap items-center gap-2">
              <Package size={16} className="text-[#b4570d]" />
              <h2 className="min-w-0 flex-1 text-[1rem] font-bold">Proof of Delivery Progress</h2>
              <span className="text-[0.82rem] font-semibold text-brand">
                {done} of {total} delivered
              </span>
            </div>
            {total ? (
              <ul className="mt-3 divide-y divide-line">
                {trip.shipments.map((s, i) => (
                  <ShipmentStop key={s.shipmentId} n={i + 1} s={s} mayWrite={mayWrite} onRoad={onRoad} />
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[0.84rem] text-ink-3">No shipments on this trip.</p>
            )}
          </TCard>
          {mayExceptions ? <TripAlerts s={alerts} /> : null}
        </div>

        <TCard>
          <div className="flex items-center gap-2">
            <BarChart3 size={16} className="text-blue" />
            <h2 className="text-[0.98rem] font-bold">Trip Insights</h2>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
            <Tile v={total ? `${pct}%` : '—'} k="Shipments done" accent />
            <Tile v={num(track.data?.remainingKm, ' km')} k="Distance left" />
            <Tile v={onRoad ? num(track.data?.speedKmh, ' km/h') : '—'} k="Speed now" />
          </div>
          <p className="mt-4 text-[0.82rem] font-bold">Speed trend (last 24 hours)</p>
          <Block s={route} h="h-28" className="mt-2">
            {r => <SpeedChart crumbs={r.breadcrumb} />}
          </Block>
          {cold ? (
            <Block s={chain} h="h-16" className="mt-4">
              {c =>
                c ? (
                  <div className="mt-4 rounded-xl border border-line p-3">
                    <p className="flex items-center gap-2 text-[0.84rem] font-bold">
                      <Snowflake size={14} className="text-sky" /> Cold chain
                    </p>
                    <EKV k="Temperature" v={c.summary.minC === null || c.summary.maxC === null ? '—' : `${c.summary.minC} to ${c.summary.maxC} °C`} />
                    <EKV k="Readings" v={num(c.summary.readings)} />
                    <EKV k="Outside the range" v={<span className={c.summary.excursions ? 'text-red' : undefined}>{num(c.summary.excursions)}</span>} />
                  </div>
                ) : null
              }
            </Block>
          ) : null}
        </TCard>
      </div>
    </div>
  );
}

const HeadStat = ({icon, k, v}: {icon: ReactNode; k: string; v: ReactNode}) => (
  <div className="flex min-w-0 items-center gap-2.5">
    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-ink-2">{icon}</span>
    <div className="min-w-0">
      <p className="text-[0.7rem] text-ink-3">{k}</p>
      <p className="text-[0.86rem] font-bold break-words">{v}</p>
    </div>
  </div>
);

const Mini = ({k, v}: {k: string; v: ReactNode}) => (
  <div className="min-w-0">
    <p className="text-[0.7rem] text-ink-3">{k}</p>
    <p className="font-semibold break-words">{v}</p>
  </div>
);

const Tile = ({k, v, accent}: {k: string; v: string; accent?: boolean}) => (
  <div className="min-w-0 rounded-lg border border-line px-1 py-2">
    <p className={cn('truncate text-[0.82rem] font-bold', accent && 'text-brand')}>{v}</p>
    <p className="text-[0.64rem] leading-tight text-ink-3">{k}</p>
  </div>
);
