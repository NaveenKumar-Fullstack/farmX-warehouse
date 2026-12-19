'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CalendarClock, MapPin, Package, Route as RouteIcon, RotateCcw, Scale, Sparkles} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {ago, label, nf} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {BatchCard, DHeader, DR, FlowStepper} from '@/components/dispatch/DispatchKit';
import {ctl, DriverAnswer, dt, Field, fromLocal, kg, refused, toLocal, TripTag, useWh} from '@/components/dispatch/plan/PlanKit';
import {TripTable} from '@/components/dispatch/plan/Trips';
import {TripMap} from '@/components/maps/PanelMaps';
import {PCard, PKV, pbtn, PTag} from '@/components/pickpack/PickKit';
import {ApiErrorState, ComingSoon, EmptyState, PageSkeleton, Skeleton} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {dispatchOpsRepository as ops, type TripDetail} from '@/repositories/dispatch-ops.repository';
import {dispatchPlanRepository as plan, type TripRoute} from '@/repositories/dispatch-plan.repository';
import {useCan} from '@/store/shell';

export default function RoutePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RouteScreen />
    </Suspense>
  );
}

function RouteScreen() {
  const id = useSearchParams().get('trip');
  const warehouseId = useWh();
  return (
    <div className="space-y-5">
      <DHeader
        crumbs={[{label: 'Dispatch & Delivery', href: DR.dashboard}, {label: 'Route Optimization'}]}
        title="Route Optimization"
        subtitle={id ? 'Stops, their order and the expected arrival.' : 'Open a trip to see its stops and change their order.'}
        right={
          <div className="no-scrollbar max-w-full overflow-x-auto">
            <FlowStepper active={3} />
          </div>
        }
      />
      {id ? <Trip key={id} id={id} /> : <TripTable key={warehouseId ?? 'all'} title="Choose a trip" href={t => `${DR.route}?trip=${t.id}`} />}
    </div>
  );
}

function Trip({id}: {id: string}) {
  const trip = useLoad(s => ops.trip(id, s), [id]);
  const route = useLoad(s => plan.route(id, s), [id]);
  if (trip.status === 'error' && !trip.data) return <ApiErrorState error={trip.error} onRetry={trip.retry} title="Couldn’t load this trip" />;
  if (!trip.data) return <PageSkeleton />;
  const t = trip.data;
  const reload = () => {
    trip.retry();
    route.retry();
  };
  return (
    <>
      <BatchCard
        id={t.tripNo}
        title={route.data?.route ? `${route.data.route.code} · ${route.data.route.name}` : `${t.from ?? 'Warehouse'} to ${t.to ?? '—'}`}
        line={route.data?.route?.corridorName ?? `${t.vehicle?.regNo ?? 'No vehicle'} · ${t.driver?.name ?? 'No driver'}`}
        chip={<DriverAnswer trip={t} detail />}
        badge={<TripTag status={t.status} />}
        stats={[
          {label: 'Stops', value: t.stopsTotal, sub: `${t.stopsDone} delivered`, icon: <MapPin size={16} />},
          {label: 'Boxes', value: t.packages, icon: <Package size={16} />},
          {label: 'Weight', value: kg(t.plannedKg), icon: <Scale size={16} />},
          {label: 'Departure', value: dt(t.departedAt ?? t.plannedDepartAt), icon: <CalendarClock size={16} />},
        ]}
      />
      {route.status === 'error' && !route.data ? (
        <ApiErrorState error={route.error} onRetry={route.retry} title="Couldn’t load the route" />
      ) : !route.data ? (
        <Skeleton className="h-96 rounded-[20px]" />
      ) : (
        <Plan t={t} r={route.data} reload={reload} />
      )}
      <div className="flex flex-wrap justify-end gap-3">
        <Link href={`${DR.schedule}?trip=${t.id}`} className={pbtn('white')}>
          <ArrowLeft size={16} /> Trip plan
        </Link>
        <Link href={t.status === 'DEPARTED' ? `${DR.tracking}?trip=${t.id}` : `${DR.documents}?trip=${t.id}`} className={pbtn('orange')}>
          {t.status === 'DEPARTED' ? 'Live tracking' : 'Documents and checklist'} <ArrowRight size={16} />
        </Link>
      </div>
    </>
  );
}

const same = (a: number[]) => a.every((v, i) => v === i);

function Plan({t, r, reload}: {t: TripDetail; r: TripRoute; reload: () => void}) {
  const can = useCan();
  const w = useWrite();
  const allowed = can('logistics.dispatch_assign');
  const reorder = allowed && (t.status === 'PLANNED' || t.status === 'LOADING') && r.stops.length > 1;
  const canEta = allowed && t.status !== 'COMPLETED' && t.status !== 'CANCELLED';
  // The order belongs to one version of the trip: a newer read starts again from its own stops.
  const base = r.stops.map((_, i) => i);
  const token = `${t.version}:${r.stops.length}`;
  const [draft, setDraft] = useState<{token: string; order: number[]; eta: string} | null>(null);
  const cur = draft?.token === token ? draft : {token, order: base, eta: toLocal(t.etaAt)};
  const moved = !same(cur.order);
  const etaChanged = cur.eta !== toLocal(t.etaAt);
  const move = (i: number, by: -1 | 1) => {
    const order = [...cur.order];
    const a = order[i];
    const b = order[i + by];
    if (a === undefined || b === undefined) return;
    order[i] = b;
    order[i + by] = a;
    setDraft({...cur, order});
  };
  const save = async () => {
    const ok = await w.run(key => plan.updateRoute(t.id, {...(moved ? {sequence: cur.order} : {}), ...(etaChanged ? {etaAt: fromLocal(cur.eta) ?? null} : {}), expectedVersion: t.version}, {idempotencyKey: key}), {success: 'Route saved', reload, onError: refused('The route was not saved', reload)});
    if (ok) reload();
  };
  const ordered = cur.order.flatMap(i => {
    const s = r.stops[i];
    return s ? [s] : [];
  });
  const last = r.breadcrumb[r.breadcrumb.length - 1];
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-5">
        <PCard title="Route map" icon={<RouteIcon size={17} />} sub={moved ? 'Showing your new order. Save it to keep it.' : undefined}>
          <TripMap warehouseId={t.warehouseId} status={t.status} stops={ordered} position={t.position} trail={r.breadcrumb} vehicleNo={t.vehicle?.regNo} lastPingAt={t.lastPingAt} className="h-[480px]" />
        </PCard>
        <PCard title="Automatic optimisation" icon={<Sparkles size={17} />} action={<ComingSoon />}>
          <p className="text-[0.86rem] text-ink-2">Picking the best order automatically, tolls and fuel cost are not available yet. Until then, set the order of the stops by hand.</p>
        </PCard>
      </div>
      <div className="min-w-0 space-y-5">
        <PCard
          title={`Stops (${r.stops.length})`}
          icon={<MapPin size={17} />}
          sub={reorder ? 'Use the arrows to change the order.' : t.status === 'DEPARTED' ? 'The order is fixed after departure.' : undefined}
          action={
            moved ? (
              <button type="button" onClick={() => setDraft({...cur, order: base})} className="inline-flex items-center gap-1 text-[0.82rem] font-semibold text-brand hover:underline">
                <RotateCcw size={14} /> Reset
              </button>
            ) : null
          }>
          {ordered.length === 0 ? (
            <EmptyState title="No stops yet" body="Stops come from the shipments or the named route of the trip." />
          ) : (
            <ol className="space-y-2">
              {ordered.map((s, i) => (
                <li key={cur.order[i]} className="flex items-center gap-3 rounded-xl border border-line p-3">
                  <span className={cn('grid size-8 shrink-0 place-items-center rounded-full text-[0.82rem] font-bold text-white', s.outcome === 'DELIVERED' ? 'bg-green' : s.outcome === 'FAILED' ? 'bg-red' : 'bg-brand')}>{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[0.86rem] font-semibold" title={s.name}>
                      {s.name}
                    </p>
                    <p className="text-[0.76rem] text-ink-3">
                      {s.distanceKm === null ? (s.lat === null || s.lng === null ? 'No map position' : 'Distance after the first GPS signal') : `${nf(s.distanceKm, 1)} km from the vehicle`}
                    </p>
                  </div>
                  {s.outcome && s.outcome !== 'PENDING' ? <PTag tone={s.outcome === 'DELIVERED' ? 'green' : 'red'}>{label(s.outcome)}</PTag> : t.status === 'DEPARTED' ? <PTag tone={s.state === 'NEXT' ? 'orange' : 'grey'}>{s.state === 'NEXT' ? 'Next' : label(s.state)}</PTag> : null}
                  {reorder ? (
                    <span className="flex shrink-0 flex-col gap-1">
                      <button type="button" aria-label={`Move ${s.name} up`} disabled={i === 0} onClick={() => move(i, -1)} className="grid size-7 place-items-center rounded-md border border-line hover:border-brand disabled:opacity-30">
                        <ArrowUp size={14} />
                      </button>
                      <button type="button" aria-label={`Move ${s.name} down`} disabled={i === ordered.length - 1} onClick={() => move(i, 1)} className="grid size-7 place-items-center rounded-md border border-line hover:border-brand disabled:opacity-30">
                        <ArrowDown size={14} />
                      </button>
                    </span>
                  ) : null}
                </li>
              ))}
            </ol>
          )}
        </PCard>
        <PCard title="Arrival" icon={<CalendarClock size={17} />}>
          {canEta ? (
            <Field label="Estimated arrival (ETA)" hint="Indian time." error={w.fieldErrors['body.etaAt']}>
              <input type="datetime-local" value={cur.eta} onChange={e => setDraft({...cur, eta: e.target.value})} className={ctl} />
            </Field>
          ) : (
            <PKV k="ETA" v={dt(t.etaAt)} />
          )}
          <PKV k="Last GPS signal" v={t.lastPingAt ? ago(t.lastPingAt) : '—'} />
          <PKV k="Speed" v={last?.speedKmh === null || last?.speedKmh === undefined ? '—' : `${nf(last.speedKmh)} km/h`} />
          {canEta ? (
            <button type="button" disabled={w.busy || !(moved || etaChanged)} onClick={save} className={pbtn('orange', 'mt-3 w-full')}>
              {w.busy ? 'Saving…' : moved ? 'Save order' : 'Save ETA'}
            </button>
          ) : null}
        </PCard>
      </div>
    </div>
  );
}

