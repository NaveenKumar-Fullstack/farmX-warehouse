'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {ArrowRight, CalendarClock, CheckCircle2, ClipboardCheck, Package, Plus, Truck, Users, X} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, PickWarehouse} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {DHeader, DR, FlowStepper} from '@/components/dispatch/DispatchKit';
import {BOARD_EMPTY, BoardTable} from '@/components/dispatch/plan/Board';
import {ColdTag, ctl, dt, Field, fromLocal, Issues, kg, refused, SearchBox, useWh, windowText} from '@/components/dispatch/plan/PlanKit';
import {driverBlock, driverText, freeFirst, vehicleBlock, vehicleText} from '@/components/dispatch/plan/Trips';
import {PCard, PKV, pbtn, PTag} from '@/components/pickpack/PickKit';
import {ApiErrorState, EmptyState, PageSkeleton, Pager, PermissionDenied, Skeleton} from '@/components/ui/ApiStates';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {cn} from '@/lib/hooks';
import {dispatchOpsRepository as repo, type BoardRow, type TripCreate} from '@/repositories/dispatch-ops.repository';
import {fulfilmentFlowRepository as flow} from '@/repositories/fulfilment-flow.repository';
import {useCan} from '@/store/shell';

const MAX = 100;
/** What the plan needs of a shipment, from the board row or its readiness. */
type Load = {id: string; shipmentNo: string; warehouseId: string; customer: string | null; place: string | null; weightKg: number; packages: number; cold: boolean; slot: string | null; warn: string | null};
const ofRow = (r: BoardRow): Load => ({id: r.shipmentId, shipmentNo: r.shipmentNo, warehouseId: r.warehouseId, customer: r.customer, place: r.destination.district, weightKg: r.weightKg, packages: r.packages, cold: r.coldRequired, slot: r.redelivery ? windowText(r.redelivery.slotStart, r.redelivery.slotEnd) : null, warn: null});

export default function AssignPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Assign />
    </Suspense>
  );
}

/** Shipments named in the link (from Ready, order details or a failed delivery), read one by one. */
async function loadPreset(ids: string[], signal: AbortSignal): Promise<{loads: Load[]; missing: number}> {
  const res = await Promise.allSettled(ids.map(id => repo.readiness(id, signal)));
  if (res.length && res.every(r => r.status === 'rejected')) throw (res[0] as PromiseRejectedResult).reason;
  const loads = res.flatMap(r => {
    if (r.status === 'rejected') return [];
    const s = r.value;
    const busy = s.trip && ['PLANNED', 'LOADING', 'DEPARTED'].includes(s.trip.status) ? `Already on trip ${s.trip.tripNo}` : null;
    const ready = s.status === 'READY_TO_DISPATCH' || (s.status === 'DELIVERY_FAILED' && s.redelivery);
    return [{id: s.shipmentId, shipmentNo: s.shipmentNo, warehouseId: s.warehouseId, customer: s.customer.farmName ?? s.customer.name, place: s.destination.district, weightKg: s.weightKg, packages: s.packages.total, cold: s.coldRequired, slot: s.redelivery ? windowText(s.redelivery.slotStart, s.redelivery.slotEnd) : null, warn: busy ?? (s.holdActive ? 'On hold' : ready ? null : `${label(s.status)}: not ready to plan`)}];
  });
  return {loads, missing: res.length - loads.length};
}

function Assign() {
  const params = useSearchParams();
  const can = useCan();
  const ids = [...new Set((params.get('shipments') ?? '').split(',').filter(Boolean))].slice(0, MAX);
  const key = ids.join(',');
  const s = useLoad(sig => loadPreset(ids, sig), [key]);
  return (
    <div className="space-y-5">
      <DHeader
        crumbs={[{label: 'Dispatch & Delivery', href: DR.dashboard}, {label: 'Ready for Dispatch', href: DR.ready}, {label: 'Assign Delivery Partner'}]}
        title="Assign Delivery Partner"
        subtitle="Put ready shipments on one vehicle with a driver, dock and time."
        right={
          <div className="no-scrollbar max-w-full overflow-x-auto">
            <FlowStepper active={2} />
          </div>
        }
      />
      {!can('logistics.dispatch_assign') ? (
        <PermissionDenied message="Your role can view dispatch but not plan trips for the selected warehouse." />
      ) : s.status === 'error' ? (
        <ApiErrorState error={s.error} onRetry={s.retry} title="Couldn’t load the selected shipments" />
      ) : !s.data || s.status === 'loading' ? (
        <PageSkeleton />
      ) : (
        <Planner key={key} preset={s.data.loads} missing={s.data.missing} carrier={params.get('carrier') ?? ''} />
      )}
    </div>
  );
}

function Planner({preset, missing, carrier}: {preset: Load[]; missing: number; carrier: string}) {
  const scope = useWh();
  const [loads, setLoads] = useState<Load[]>(preset);
  const [adding, setAdding] = useState(preset.length === 0);
  const warehouseId = loads[0]?.warehouseId ?? scope;
  const remove = (id: string) => setLoads(l => l.filter(x => x.id !== id));
  const toggle = (r: BoardRow) => setLoads(l => (l.some(x => x.id === r.shipmentId) ? l.filter(x => x.id !== r.shipmentId) : [...l, ofRow(r)]));
  return (
    <div className="space-y-5">
      <PCard
        title={`Shipments on this trip (${loads.length})`}
        icon={<Package size={17} />}
        sub={loads.length ? `${kg(loads.reduce((n, l) => n + l.weightKg, 0))} · ${loads.reduce((n, l) => n + l.packages, 0)} boxes` : 'Choose at least one ready shipment.'}
        action={
          <button type="button" onClick={() => setAdding(v => !v)} aria-expanded={adding} className={pbtn('white', 'h-10 px-4')}>
            {adding ? <X size={15} /> : <Plus size={15} />} {adding ? 'Close list' : 'Add shipments'}
          </button>
        }>
        {missing ? <p className="mb-3 rounded-lg bg-amber-soft px-3 py-2 text-[0.82rem]">{missing} of the linked shipments could not be read and were left out.</p> : null}
        {loads.length ? (
          <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {loads.map(l => (
              <li key={l.id} className={cn('flex min-w-0 items-start gap-3 rounded-xl border p-3', l.warn ? 'border-red/40 bg-red-soft/40' : 'border-line bg-muted/40')}>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 text-[0.88rem] font-bold">
                    {l.shipmentNo} {l.cold ? <ColdTag /> : null}
                  </p>
                  <p className="truncate text-[0.8rem] text-ink-2" title={l.customer ?? undefined}>
                    {l.customer ?? '—'} · {l.place ?? '—'}
                  </p>
                  <p className="text-[0.76rem] text-ink-3">
                    {kg(l.weightKg)} · {l.packages} boxes
                  </p>
                  {l.slot ? <p className="text-[0.76rem] text-[#2f5bd3] dark:text-blue">Re-delivery slot {l.slot}</p> : null}
                  {l.warn ? <p className="text-[0.78rem] font-semibold text-red">{l.warn}</p> : null}
                </div>
                <button type="button" aria-label={`Remove ${l.shipmentNo}`} onClick={() => remove(l.id)} className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-surface hover:text-red">
                  <X size={15} />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {adding ? <ReadyPicker className={loads.length ? 'mt-4 border-t border-line pt-4' : undefined} scope={scope} loads={loads} toggle={toggle} /> : null}
      </PCard>
      {warehouseId ? <PlanForm key={warehouseId} warehouseId={warehouseId} loads={loads} carrier={carrier} /> : <PickWarehouse what="The fleet, dock and partner choice" />}
    </div>
  );
}

function ReadyPicker({scope, loads, toggle, className}: {scope?: string; loads: Load[]; toggle: (r: BoardRow) => void; className?: string}) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const s = useLoad(sig => repo.board('ready', {warehouseId: scope, q}, {page, limit}, sig), [scope, q, page, limit]);
  const site = loads[0]?.warehouseId;
  return (
    <div className={className}>
      <SearchBox
        value={q}
        onChange={v => {
          setQ(v);
          setPage(1);
        }}
        placeholder="Search ready shipments"
        className="mb-3 w-full sm:w-72"
      />
      {s.status === 'error' ? (
        <ApiErrorState error={s.error} onRetry={s.retry} className="shadow-none" />
      ) : !s.data ? (
        <Skeleton className="h-48" />
      ) : s.data.items.length === 0 ? (
        <EmptyState title="No ready shipments" body={q ? `Nothing matches “${q}”.` : BOARD_EMPTY.ready} />
      ) : (
        <>
          <BoardTable rows={s.data.items} tab="ready" dim={s.status === 'loading'} pick={{ids: new Set(loads.map(l => l.id)), toggle, block: r => (r.holdActive ? 'The order is on hold' : site && site !== r.warehouseId ? 'Belongs to another warehouse' : loads.length >= MAX ? `Up to ${MAX} shipments on one trip` : null)}} />
          <Pager
            meta={s.data.meta}
            page={page}
            limit={limit}
            onPage={setPage}
            onLimit={n => {
              setLimit(n);
              setPage(1);
            }}
            loading={s.status === 'loading'}
            rowsShown={s.data.items.length}
          />
        </>
      )}
    </div>
  );
}

function PlanForm({warehouseId, loads, carrier: presetCarrier}: {warehouseId: string; loads: Load[]; carrier: string}) {
  const router = useRouter();
  const w = useWrite();
  const [carrierId, setCarrier] = useState(presetCarrier);
  const [vehicleId, setVehicle] = useState('');
  const [driverId, setDriver] = useState('');
  const [routeId, setRoute] = useState('');
  const [dockDoorId, setDock] = useState('');
  const [depart, setDepart] = useState('');
  const [eta, setEta] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  const [review, setReview] = useState(false);

  const carriers = useLoad(s => repo.carriers({status: 'ACTIVE'}, s), []);
  const vehicles = useLoad(s => repo.vehicles({warehouseId, status: 'ACTIVE'}, s), [warehouseId]);
  const drivers = useLoad(s => repo.drivers({warehouseId, status: 'ACTIVE'}, s), [warehouseId]);
  const routes = useLoad(s => repo.routes({warehouseId, active: true}, s), [warehouseId]);
  const bays = useLoad(s => flow.bulkBays(warehouseId, s), [warehouseId]);

  const ids = loads.map(l => l.id);
  const pickedIds = ids.join(',');
  const picks = {...(vehicleId ? {vehicleId} : {}), ...(driverId ? {driverId} : {}), ...(carrierId ? {carrierId} : {}), ...(routeId ? {routeId} : {})};
  const fit = useLoad(s => (ids.length ? repo.fitCheck({warehouseId, shipmentIds: ids, ...picks}, s) : Promise.resolve(null)), [warehouseId, pickedIds, vehicleId, driverId, carrierId, routeId]);

  const ofCarrier = (x: {carrierId: string | null}) => !carrierId || x.carrierId === null || x.carrierId === carrierId;
  const vehicleRows = freeFirst((vehicles.data ?? []).filter(ofCarrier), vehicleBlock);
  const driverRows = freeFirst((drivers.data ?? []).filter(ofCarrier), driverBlock);
  const vehicle = vehicles.data?.find(v => v.id === vehicleId);
  const driver = drivers.data?.find(d => d.id === driverId);
  const chooseCarrier = (id: string) => {
    setCarrier(id);
    const keep = (x?: {carrierId: string | null}) => !id || !x || x.carrierId === null || x.carrierId === id;
    if (!keep(vehicle)) setVehicle('');
    if (!keep(driver)) setDriver('');
  };
  const chooseDriver = (id: string) => {
    setDriver(id);
    const d = drivers.data?.find(x => x.id === id);
    const v = vehicleId ? undefined : vehicles.data?.find(x => x.id === d?.defaultVehicleId);
    if (v && !vehicleBlock(v) && ofCarrier(v)) setVehicle(v.id);
  };

  const windowError = (!!from && !!to && to <= from) || (!from && !!to) ? (from ? 'The end must be after the start.' : 'Enter the start too.') : undefined;
  const etaError = eta && depart && eta <= depart ? 'The ETA must be after the departure.' : undefined;
  const blocked = loads.filter(l => l.warn);
  const ready = ids.length > 0 && blocked.length === 0 && !windowError && !etaError;
  const body: TripCreate = {
    warehouseId,
    shipmentIds: ids,
    ...picks,
    ...(dockDoorId ? {dockDoorId} : {}),
    ...(depart ? {plannedDepartAt: fromLocal(depart)} : {}),
    ...(eta ? {etaAt: fromLocal(eta)} : {}),
    ...(from ? {windowStart: fromLocal(from)} : {}),
    ...(to ? {windowEnd: fromLocal(to)} : {}),
    ...(note.trim() ? {note: note.trim()} : {}),
  };
  const create = async () => {
    const t = await w.run(key => repo.createTrip(body, {idempotencyKey: key}), {
      success: 'Trip created',
      reload: fit.retry,
      onError: refused('The trip was not created', () => {
        fit.retry();
        vehicles.retry();
        drivers.retry();
      }),
    });
    if (t) router.push(`${DR.schedule}?trip=${t.id}`);
  };
  const err = (f: string) => w.fieldErrors[`body.${f}`] ?? w.fieldErrors[f];
  const loading = (s: {status: string; data?: unknown}, none: string) => (s.status === 'error' && !s.data ? 'Could not be loaded' : !s.data ? 'Loading…' : none);

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-5">
        <PCard title="Partner, vehicle and driver" icon={<Truck size={17} />} sub="Free ones first. Busy or uncleared ones cannot be picked.">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Delivery partner" hint="Optional; taken from the vehicle when left empty." error={err('carrierId')}>
              <select value={carriers.data?.some(c => c.id === carrierId) ? carrierId : ''} onChange={e => chooseCarrier(e.target.value)} className={ctl}>
                <option value="">{loading(carriers, 'Any partner')}</option>
                {(carriers.data ?? []).map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {label(c.type)}
                    {c.onTimePct === null ? '' : ` · ${c.onTimePct}% on time`}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Named route" hint="Optional; else one stop per shipment." error={err('routeId')}>
              <select value={routeId} onChange={e => setRoute(e.target.value)} className={ctl}>
                <option value="">{loading(routes, 'From the shipments')}</option>
                {(routes.data ?? []).map(r => (
                  <option key={r.id} value={r.id}>
                    {r.code} · {r.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Vehicle" hint={vehicle ? vehicleText(vehicle) : 'Can also be assigned later.'} error={err('vehicleId')}>
              <select value={vehicleId} onChange={e => setVehicle(e.target.value)} className={ctl}>
                <option value="">{loading(vehicles, vehicleRows.length ? 'Choose a vehicle' : 'No vehicle for this choice')}</option>
                {vehicleRows.map(v => {
                  const why = vehicleBlock(v);
                  return (
                    <option key={v.id} value={v.id} disabled={!!why}>
                      {v.regNo} · {kg(v.capacityKg)}
                      {v.refrigerated ? ' · refrigerated' : ''}
                      {why ? ` (${why})` : ''}
                    </option>
                  );
                })}
              </select>
            </Field>
            <Field label="Driver" hint={driver ? driverText(driver) : 'Drivers with the app are asked to accept the trip.'} error={err('driverId')}>
              <select value={driverId} onChange={e => chooseDriver(e.target.value)} className={ctl}>
                <option value="">{loading(drivers, driverRows.length ? 'Choose a driver' : 'No driver for this choice')}</option>
                {driverRows.map(d => {
                  const why = driverBlock(d);
                  return (
                    <option key={d.id} value={d.id} disabled={!!why}>
                      {d.name} · {label(d.driverType)}
                      {why ? ` (${why})` : ''}
                    </option>
                  );
                })}
              </select>
            </Field>
          </div>
        </PCard>

        <PCard title="Dock and time" icon={<CalendarClock size={17} />} sub="Indian time. Only the ETA can be changed after the trip is created.">
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Dock door" hint={bays.data?.avgTurnaroundMinutes ? `Average turnaround ${nf(bays.data.avgTurnaroundMinutes)} min` : undefined} error={err('dockDoorId')} className="md:col-span-2">
              <select value={dockDoorId} onChange={e => setDock(e.target.value)} className={ctl}>
                <option value="">{loading(bays, bays.data?.bays.length ? 'Not decided' : 'No dock doors set up')}</option>
                {(bays.data?.bays ?? []).map(b => (
                  <option key={b.dockDoorId} value={b.dockDoorId} disabled={b.status !== 'ACTIVE'}>
                    {b.code} · {b.name}
                    {b.status !== 'ACTIVE' ? ` (${label(b.status)})` : b.loadingTrip ? ` · loading ${b.loadingTrip.tripNo}` : ''}
                    {b.queue.length ? ` · ${b.queue.length} waiting` : ''}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Planned departure" error={err('plannedDepartAt')}>
              <input type="datetime-local" value={depart} onChange={e => setDepart(e.target.value)} className={ctl} />
            </Field>
            <Field label="Estimated arrival (ETA)" error={etaError ?? err('etaAt')}>
              <input type="datetime-local" value={eta} min={depart || undefined} onChange={e => setEta(e.target.value)} className={ctl} />
            </Field>
            <Field label="Delivery window from" error={err('windowStart')}>
              <input type="datetime-local" value={from} onChange={e => setFrom(e.target.value)} className={ctl} />
            </Field>
            <Field label="Delivery window to" error={windowError ?? err('windowEnd')}>
              <input type="datetime-local" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} className={ctl} />
            </Field>
            <Field label="Note for the trip" className="md:col-span-2" error={err('note')}>
              <textarea value={note} onChange={e => setNote(e.target.value)} rows={2} maxLength={500} className={cn(ctl, 'h-auto py-2.5')} />
            </Field>
          </div>
        </PCard>

        <PCard title="Drivers" icon={<Users size={17} />} note={drivers.data ? `${driverRows.filter(d => !driverBlock(d)).length} free` : undefined}>
          <Block s={drivers} h="h-40">
            {() =>
              driverRows.length === 0 ? (
                <EmptyState title="No drivers here" body="Drivers of this warehouse and the shared pool appear here." />
              ) : (
                <div className="max-h-96 overflow-auto">
                  <table className="w-full min-w-[640px] text-left text-[0.84rem]">
                    <thead className="sticky top-0 border-b border-line bg-surface text-[0.72rem] tracking-wide text-ink-3 uppercase">
                      <tr>
                        {['Driver', 'Type', 'Usual vehicle', 'Documents', 'Availability', ''].map((h, i) => (
                          <th key={i} className="px-3 py-2.5 font-semibold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {driverRows.map(d => {
                        const why = driverBlock(d);
                        return (
                          <tr key={d.id} className={cn(d.id === driverId && 'bg-orange-soft/40')}>
                            <td className="px-3 py-3">
                              <b className="block">{d.name}</b>
                              <span className="text-[0.76rem] text-ink-3">{d.phone}</span>
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">
                              {label(d.driverType)}
                              <span className="block text-[0.76rem] text-ink-3">{d.appUserId ? 'Driver app' : 'No driver app'}</span>
                            </td>
                            <td className="px-3 py-3 whitespace-nowrap">{d.defaultVehicleRegNo ?? '—'}</td>
                            <td className="max-w-[200px] px-3 py-3">
                              {d.appUserId ? <PTag tone={d.eligible ? 'green' : 'red'}>{d.eligible ? 'Cleared' : 'Not cleared'}</PTag> : '—'}
                              {d.appUserId && !d.eligible && d.eligibilityReasons.length ? <span className="mt-1 block text-[0.74rem] text-ink-2">{d.eligibilityReasons.map(label).join(', ')}</span> : null}
                            </td>
                            <td className="px-3 py-3">
                              <PTag tone={d.availability === 'AVAILABLE' ? 'green' : d.availability === 'ON_TRIP' ? 'blue' : 'grey'}>{d.availability === 'ON_TRIP' ? `On ${d.currentTripNo ?? 'a trip'}` : label(d.availability)}</PTag>
                            </td>
                            <td className="px-3 py-3 text-right">
                              <button type="button" disabled={!!why && d.id !== driverId} onClick={() => (d.id === driverId ? setDriver('') : chooseDriver(d.id))} className={pbtn(d.id === driverId ? 'orange' : 'white', 'h-9 px-3 text-[0.8rem]')}>
                                {d.id === driverId ? 'Chosen' : 'Choose'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            }
          </Block>
        </PCard>
      </div>

      <PCard title="Load check" icon={<ClipboardCheck size={17} />} className="xl:sticky xl:top-4">
        {ids.length === 0 ? (
          <EmptyState title="No shipments yet" body="Add shipments to check the load." />
        ) : (
          <Block s={fit} h="h-40">
            {f =>
              f ? (
                <div className={cn(fit.status === 'loading' && 'opacity-60')}>
                  <PKV k="Shipments" v={f.totals.shipments} />
                  <PKV k="Weight" v={kg(f.totals.weightKg)} />
                  <PKV k="Vehicle capacity" v={kg(f.totals.capacityKg)} />
                  <PKV k="Cold chain" v={f.totals.coldRequired ? 'Required' : 'Not needed'} />
                  {f.totals.utilisationPct !== null ? (
                    <div className="mt-2">
                      <p className="flex justify-between text-[0.8rem] text-ink-2">
                        Capacity used <b className={cn(f.totals.utilisationPct > 100 ? 'text-red' : 'text-ink')}>{f.totals.utilisationPct}%</b>
                      </p>
                      <span className="mt-1 block h-2 overflow-hidden rounded-full bg-[var(--track)]">
                        <span className={cn('block h-full rounded-full', f.totals.utilisationPct > 100 ? 'bg-red' : 'bg-green')} style={{width: `${Math.min(100, f.totals.utilisationPct)}%`}} />
                      </span>
                    </div>
                  ) : null}
                  {f.issues.length ? (
                    <Issues items={f.issues} className="mt-4" />
                  ) : (
                    <p className="mt-4 flex items-center gap-2 rounded-lg bg-green-soft px-3 py-2 text-[0.82rem] text-[#128a5c] dark:text-green">
                      <CheckCircle2 size={15} className="shrink-0" /> {vehicleId ? 'The load fits this choice.' : 'No problem found. Choose a vehicle to check the capacity.'}
                    </p>
                  )}
                </div>
              ) : null
            }
          </Block>
        )}
        {blocked.length ? <p className="mt-3 text-[0.8rem] text-red">Remove the shipments marked red to continue.</p> : null}
        <button type="button" disabled={!ready} onClick={() => setReview(true)} className={pbtn('orange', 'mt-5 w-full')}>
          Review trip <ArrowRight size={16} />
        </button>
      </PCard>

      <Modal open={review} onClose={() => !w.busy && setReview(false)} label="Review trip" className="max-w-lg">
        <div className="max-h-[94vh] overflow-y-auto p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <h2 className="min-w-0 flex-1 text-[1.15rem] font-bold">Create this trip?</h2>
            <ModalClose onClick={() => !w.busy && setReview(false)} />
          </div>
          <div className="mt-3 divide-y divide-line">
            <PKV k="Shipments" v={`${loads.length} · ${kg(loads.reduce((n, l) => n + l.weightKg, 0))}`} />
            <PKV k="Partner" v={carriers.data?.find(c => c.id === carrierId)?.name ?? 'From the vehicle'} />
            <PKV k="Vehicle" v={vehicle?.regNo ?? 'Assign later'} />
            <PKV k="Driver" v={driver?.name ?? 'Assign later'} />
            <PKV k="Dock door" v={bays.data?.bays.find(b => b.dockDoorId === dockDoorId)?.code ?? 'Not decided'} />
            <PKV k="Departure" v={dt(fromLocal(depart))} />
            <PKV k="ETA" v={dt(fromLocal(eta))} />
            <PKV k="Delivery window" v={windowText(fromLocal(from), fromLocal(to))} />
          </div>
          {fit.data?.issues.length ? <Issues items={fit.data.issues} className="mt-3" /> : null}
          <p className="mt-3 text-[0.8rem] text-ink-2">{driver?.appUserId ? `${driver.name} gets this trip in the driver app and must accept it. ` : ''}Departure, dock and window are fixed once the trip is created.</p>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" disabled={w.busy} onClick={() => setReview(false)} className={pbtn('white')}>
              Back
            </button>
            <button type="button" disabled={w.busy || !ready} onClick={create} className={pbtn('orange')}>
              {w.busy ? 'Creating…' : 'Create trip'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
