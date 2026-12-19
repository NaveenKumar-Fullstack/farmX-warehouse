'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {ArrowRight, Ban, CalendarClock, Check, CheckCircle2, Map as MapIcon, Package, Scale, Trash2, TriangleAlert, Truck, UserRound, Warehouse} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, pctText} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {BatchCard, DHeader, DR, FlowStepper} from '@/components/dispatch/DispatchKit';
import {OrderDetailsModal} from '@/components/dispatch/OrderDetailsModal';
import {ColdTag, ctl, DriverAnswer, dt, Field, fromLocal, Issues, kg, refused, ShipTag, toLocal, TripTag, useWh, windowText} from '@/components/dispatch/plan/PlanKit';
import {ReassignModal, TripTable} from '@/components/dispatch/plan/Trips';
import {PCard, PKV, pbtn} from '@/components/pickpack/PickKit';
import {ApiErrorState, EmptyState, PageSkeleton} from '@/components/ui/ApiStates';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {cn} from '@/lib/hooks';
import {dispatchOpsRepository as ops, type TripBlocker, type TripDetail, type TripStepKey} from '@/repositories/dispatch-ops.repository';
import {dispatchPlanRepository as plan} from '@/repositories/dispatch-plan.repository';
import {fulfilmentFlowRepository as flow} from '@/repositories/fulfilment-flow.repository';
import {useCan} from '@/store/shell';

export default function SchedulePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Schedule />
    </Suspense>
  );
}

function Schedule() {
  const id = useSearchParams().get('trip');
  const warehouseId = useWh();
  return (
    <div className="space-y-5">
      <DHeader
        crumbs={[{label: 'Dispatch & Delivery', href: DR.dashboard}, {label: 'Logistics Assignment', href: DR.logistics}, {label: 'Dispatch Scheduling'}]}
        title="Dispatch Scheduling"
        subtitle={id ? 'Vehicle, driver, dock, load and times of one trip.' : 'Open a trip to see and change its plan.'}
        right={
          <div className="no-scrollbar max-w-full overflow-x-auto">
            <FlowStepper active={2} />
          </div>
        }
      />
      {id ? <Trip key={id} id={id} /> : <TripTable key={warehouseId ?? 'all'} title="Choose a trip" initial="PLANNED" href={t => `${DR.schedule}?trip=${t.id}`} />}
    </div>
  );
}

const STEP_HREF: Record<TripStepKey, string> = {ASSIGN: DR.schedule, SCHEDULE: DR.schedule, CHECKLIST: DR.documents, SCAN_OUT: DR.scanOut, CONFIRM: DR.scanOut};
const BLOCKER: Record<TripBlocker, string> = {
  VEHICLE_OR_DRIVER_MISSING: 'Assign a vehicle and a driver.',
  CHECKLIST_FAILED: 'Some dispatch checklist items are not met.',
  CHECKLIST_NOT_CONFIRMED: 'Confirm the dispatch checklist.',
  CUSTODY_NOT_ACCEPTED: 'The driver has not accepted custody of the load in the app.',
  DRIVER_ACK_MISSING: 'The driver has not acknowledged the load.',
  SCAN_OUT_INCOMPLETE: 'Scan out every box.',
};

function Trip({id}: {id: string}) {
  const can = useCan();
  const s = useLoad(sig => ops.trip(id, sig), [id]);
  const [tick, setTick] = useState(0);
  const [modal, setModal] = useState<'assign' | 'cancel' | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  if (s.status === 'error' && !s.data) return <ApiErrorState error={s.error} onRetry={s.retry} title="Couldn’t load this trip" />;
  if (!s.data) return <PageSkeleton />;
  const t = s.data;
  const editable = (t.status === 'PLANNED' || t.status === 'LOADING') && can('logistics.dispatch_assign');
  const reload = () => {
    s.retry();
    setTick(n => n + 1);
  };
  const steps = t.steps;
  const current = steps?.findIndex(x => !x.done) ?? -1;
  return (
    <>
      <BatchCard
        id={t.tripNo}
        title={`${t.from ?? 'Warehouse'} to ${t.to ?? '—'}`}
        line={[label(t.type), t.route ? `${t.route.code} · ${t.route.name}` : null, t.carrier?.name].filter(Boolean).join(' · ')}
        badge={<TripTag status={t.status} />}
        stats={[
          {label: 'Shipments', value: t.shipments.length, icon: <Package size={16} />},
          {label: 'Boxes', value: t.packages, icon: <Package size={16} />},
          {label: 'Weight', value: kg(t.plannedKg), icon: <Scale size={16} />},
          {label: 'Departure', value: dt(t.departedAt ?? t.plannedDepartAt), icon: <CalendarClock size={16} />},
          {label: 'ETA', value: dt(t.etaAt), icon: <CalendarClock size={16} />},
        ]}
      />

      {t.driverResponse === 'DECLINED' && editable ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-red/30 bg-red-soft p-4">
          <TriangleAlert size={18} className="shrink-0 text-red" />
          <p className="min-w-0 flex-1 basis-52 text-[0.88rem] break-words">
            <b>{t.driver?.name ?? 'The driver'} declined this trip</b>
            {t.driverResponseReason ? `: ${t.driverResponseReason}` : '.'}
          </p>
          <button type="button" onClick={() => setModal('assign')} className={pbtn('orange', 'h-10 px-4')}>
            Assign another driver
          </button>
        </div>
      ) : null}

      {steps ? (
        <PCard title="Trip progress" icon={<CheckCircle2 size={17} />}>
          <ol className="grid gap-3 sm:grid-cols-5">
            {steps.map((x, i) => (
              <li key={x.key} className="min-w-0">
                <Link href={`${STEP_HREF[x.key]}?trip=${t.id}`} className={cn('flex h-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[0.84rem] font-semibold', x.done ? 'border-green/30 bg-green-soft' : i === current ? 'border-brand bg-orange-soft/60' : 'border-line')}>
                  <span className={cn('grid size-6 shrink-0 place-items-center rounded-full text-[0.74rem]', x.done ? 'bg-green text-white' : i === current ? 'bg-brand text-white' : 'bg-muted text-ink-3')}>{x.done ? <Check size={13} strokeWidth={3} /> : i + 1}</span>
                  <span className="min-w-0">{x.label}</span>
                </Link>
              </li>
            ))}
          </ol>
          {t.blockers.length && (t.status === 'PLANNED' || t.status === 'LOADING') ? (
            <div className="mt-4 rounded-xl bg-[#fff6e0] p-3.5 text-[0.84rem] dark:bg-amber-soft">
              <b>Before the vehicle can leave</b>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-ink-2">
                {t.blockers.map(b => (
                  <li key={b}>{BLOCKER[b] ?? label(b)}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </PCard>
      ) : null}

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <PCard
          title="Vehicle and driver"
          icon={<Truck size={17} />}
          action={
            editable ? (
              <button type="button" onClick={() => setModal('assign')} className={pbtn('white', 'h-10 px-4')}>
                {t.vehicle && t.driver ? 'Change' : 'Assign'}
              </button>
            ) : null
          }>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex min-w-0 items-start gap-3 rounded-xl border border-line p-3.5">
              <Truck size={18} className="mt-0.5 shrink-0 text-brand" />
              <div className="min-w-0">
                <b className="block truncate">{t.vehicle?.regNo ?? 'No vehicle yet'}</b>
                <span className="text-[0.78rem] text-ink-2">{t.vehicle ? `${label(t.vehicle.vehicleClass)} · ${kg(t.vehicle.capacityKg)}` : 'Needed before departure'}</span>
                {t.carrier ? <span className="block truncate text-[0.78rem] text-ink-3">{t.carrier.name}</span> : null}
              </div>
            </div>
            <div className="flex min-w-0 items-start gap-3 rounded-xl border border-line p-3.5">
              <UserRound size={18} className="mt-0.5 shrink-0 text-brand" />
              <div className="min-w-0">
                <b className="mb-1 block truncate">{t.driver?.name ?? 'No driver yet'}</b>
                <TripAnswer t={t} />
              </div>
            </div>
          </div>
        </PCard>
        <Times key={t.version} t={t} editable={can('logistics.dispatch_assign') && (t.status === 'PLANNED' || t.status === 'LOADING' || t.status === 'DEPARTED')} reload={reload} />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <LoadPlanCard id={t.id} editable={editable} tick={tick} reload={reload} />
        <Docks t={t} tick={tick} />
      </div>

      <Shipments t={t} editable={editable} reload={reload} onOpen={setOpen} />

      <div className="flex flex-wrap justify-end gap-3">
        {editable ? (
          <button type="button" onClick={() => setModal('cancel')} className={pbtn('outline-red')}>
            <Ban size={16} /> Cancel trip
          </button>
        ) : null}
        <Link href={`${DR.route}?trip=${t.id}`} className={pbtn('white')}>
          <MapIcon size={16} /> Route and stops
        </Link>
        {editable ? (
          <Link href={`${DR.documents}?trip=${t.id}`} className={pbtn('orange')}>
            Documents and checklist <ArrowRight size={16} />
          </Link>
        ) : null}
      </div>

      {modal === 'assign' ? <ReassignModal trip={t} onClose={() => setModal(null)} onDone={reload} /> : null}
      {modal === 'cancel' ? <CancelModal t={t} onClose={() => setModal(null)} onDone={reload} /> : null}
      <OrderDetailsModal shipmentId={open} onClose={() => setOpen(null)} />
    </>
  );
}

/** Says "No driver app" instead of "awaiting" for drivers who cannot answer. */
function TripAnswer({t}: {t: TripDetail}) {
  const d = useLoad(s => ops.drivers({warehouseId: t.warehouseId}, s), [t.warehouseId]);
  const me = d.data?.find(x => x.id === t.driver?.id);
  return <DriverAnswer trip={t} detail app={me ? me.appUserId !== null : undefined} />;
}

function Times({t, editable, reload}: {t: TripDetail; editable: boolean; reload: () => void}) {
  const w = useWrite();
  const [eta, setEta] = useState(toLocal(t.etaAt));
  const dirty = eta !== toLocal(t.etaAt);
  const save = async () => {
    const r = await w.run(key => plan.updateRoute(t.id, {etaAt: fromLocal(eta) ?? null, expectedVersion: t.version}, {idempotencyKey: key}), {success: 'ETA updated', reload, onError: refused('The ETA was not saved', reload)});
    if (r) reload();
  };
  return (
    <PCard title="Dates and times" icon={<CalendarClock size={17} />}>
      <PKV k="Planned departure" v={dt(t.plannedDepartAt)} />
      {t.departedAt ? <PKV k="Left at" v={dt(t.departedAt)} /> : null}
      <PKV k="Delivery window" v={windowText(t.windowStart, t.windowEnd)} />
      {t.completedAt ? <PKV k="Completed" v={dt(t.completedAt)} /> : null}
      {editable ? (
        <div className="mt-2 flex flex-wrap items-end gap-3">
          <Field label="Estimated arrival (ETA)" className="flex-1 basis-52" error={w.fieldErrors['body.etaAt']}>
            <input type="datetime-local" value={eta} onChange={e => setEta(e.target.value)} className={ctl} />
          </Field>
          <button type="button" disabled={!dirty || w.busy} onClick={save} className={pbtn('orange')}>
            {w.busy ? 'Saving…' : 'Save ETA'}
          </button>
        </div>
      ) : (
        <PKV k="ETA" v={dt(t.etaAt)} />
      )}
      {t.note ? <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-[0.82rem] break-words">{t.note}</p> : null}
      <p className="mt-3 text-[0.76rem] text-ink-3">Departure, window and dock are set when the trip is created. To change them, cancel the trip and plan it again.</p>
    </PCard>
  );
}

function LoadPlanCard({id, editable, tick, reload}: {id: string; editable: boolean; tick: number; reload: () => void}) {
  const w = useWrite();
  const s = useLoad(sig => plan.loadPlan(id, sig), [id, tick]);
  const confirm = async (v: number) => {
    const r = await w.run(key => plan.confirmLoadPlan(id, v, {idempotencyKey: key}), {success: 'Load plan confirmed', reload: s.retry, onError: refused('The load plan was not confirmed', s.retry)});
    if (r) reload();
  };
  return (
    <PCard title="Load plan" icon={<Scale size={17} />} sub="Weight, space and cold capacity of the vehicle.">
      <Block s={s} h="h-44">
        {p => (
          <>
            <div className="space-y-4">
              {[
                {t: 'Weight', pct: p.weight.pct, text: `${kg(p.weight.kg)} of ${kg(p.weight.capacityKg)}`},
                {t: 'Space', pct: p.volume.pct, text: `${p.volume.m3 === null ? '—' : `${nf(p.volume.m3, 2)} m³`} of ${p.volume.capacityM3 === null ? '—' : `${nf(p.volume.capacityM3, 1)} m³`}${p.volume.unsizedPackages ? ` · ${p.volume.unsizedPackages} boxes without size` : ''}`},
                ...(p.cold.kg > 0 ? [{t: 'Cold', pct: p.cold.pct, text: `${kg(p.cold.kg)} of ${kg(p.cold.capacityKg)}`}] : []),
              ].map(b => (
                <div key={b.t}>
                  <p className="flex flex-wrap justify-between gap-x-3 text-[0.84rem]">
                    <span className="font-semibold">{b.t}</span>
                    <span className="text-ink-2">
                      {b.text} · <b className={cn((b.pct ?? 0) > 100 ? 'text-red' : 'text-ink')}>{pctText(b.pct)}</b>
                    </span>
                  </p>
                  <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-[var(--track)]">
                    <span className={cn('block h-full rounded-full', (b.pct ?? 0) > 100 ? 'bg-red' : 'bg-[linear-gradient(90deg,#ff8a3d,#ff5a14)]')} style={{width: `${Math.min(100, b.pct ?? 0)}%`}} />
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[0.8rem] text-ink-2">
              {p.packages.total} boxes: {p.packages.ambient} ambient, {p.packages.cold} cold
            </p>
            {p.issues.length ? <Issues items={p.issues} className="mt-3" /> : null}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className={cn('min-w-0 flex-1 text-[0.82rem]', p.confirmation?.current ? 'text-[#128a5c] dark:text-green' : 'text-ink-2')}>{p.confirmation ? (p.confirmation.current ? `Confirmed ${dt(p.confirmation.at)}` : 'The trip changed after the confirmation. Confirm again.') : 'Not confirmed yet'}</span>
              {editable && !p.confirmation?.current ? (
                <button type="button" disabled={w.busy || !p.canConfirm} onClick={() => confirm(p.assignmentVersion)} className={pbtn('orange', 'h-10 px-4')}>
                  {w.busy ? 'Saving…' : 'Confirm load plan'}
                </button>
              ) : null}
            </div>
          </>
        )}
      </Block>
    </PCard>
  );
}

function Docks({t, tick}: {t: TripDetail; tick: number}) {
  const bays = useLoad(s => flow.bulkBays(t.warehouseId, s), [t.warehouseId, tick]);
  const slots = useLoad(s => flow.dispatchSlots(t.warehouseId, 2, s), [t.warehouseId]);
  return (
    <PCard title="Dock doors" icon={<Warehouse size={17} />} note={bays.data?.avgTurnaroundMinutes ? `average turnaround ${nf(bays.data.avgTurnaroundMinutes)} min` : undefined}>
      <Block s={bays} h="h-28">
        {b =>
          b.bays.length === 0 ? (
            <EmptyState title="No dock doors set up" />
          ) : (
            <ul className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2">
              {b.bays.map(d => {
                const mine = d.dockDoorId === t.dockDoorId;
                return (
                  <li key={d.dockDoorId} className={cn('min-w-0 rounded-xl border p-3', mine ? 'border-brand bg-orange-soft/50' : 'border-line')}>
                    <p className="flex items-center justify-between gap-2 text-[0.88rem] font-bold">
                      <span className="truncate">{d.code}</span>
                      {mine ? <span className="shrink-0 text-[0.74rem] text-brand">This trip</span> : null}
                    </p>
                    <p className="truncate text-[0.78rem] text-ink-2">{d.name}</p>
                    <p className="text-[0.76rem] text-ink-3">{d.status !== 'ACTIVE' ? label(d.status) : d.loadingTrip ? `Loading ${d.loadingTrip.tripNo} (${d.loadingPct}%)` : 'Free now'}{d.queue.length ? ` · ${d.queue.length} waiting` : ''}</p>
                  </li>
                );
              })}
            </ul>
          )
        }
      </Block>
      {!t.dockDoorId ? <p className="mt-3 text-[0.8rem] text-ink-2">No dock door was chosen for this trip.</p> : null}
      <h3 className="mt-5 mb-2 text-[0.86rem] font-bold">Next dispatch slots</h3>
      <Block s={slots} h="h-12">
        {rows =>
          rows.length === 0 ? (
            <p className="text-[0.82rem] text-ink-3">No dispatch slots set for this warehouse.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {rows.slice(0, 8).map(x => (
                <span key={x.at} className="rounded-xl border border-line px-3 py-1.5 text-[0.78rem]">
                  <b>{dt(x.at)}</b> <span className="text-ink-3">{x.bookings} booked</span>
                </span>
              ))}
            </div>
          )
        }
      </Block>
    </PCard>
  );
}

function Shipments({t, editable, reload, onOpen}: {t: TripDetail; editable: boolean; reload: () => void; onOpen: (id: string) => void}) {
  const w = useWrite();
  const [ask, setAsk] = useState<string | null>(null);
  const remove = async (id: string) => {
    const r = await w.run(key => plan.removeShipment(t.id, id, {idempotencyKey: key}), {success: 'Shipment taken off the trip', reload, onError: refused('The shipment stays on the trip', reload)});
    setAsk(null);
    if (r) reload();
  };
  return (
    <PCard title={`Shipments (${t.shipments.length})`} icon={<Package size={17} />} action={editable ? <AddShipments t={t} reload={reload} /> : null}>
      {t.shipments.length === 0 ? (
        <EmptyState title="No shipments on this trip" body={t.type === 'TRANSFER' ? 'This trip carries stock transfers between warehouses.' : undefined} />
      ) : (
        <ul className="divide-y divide-line">
          {t.shipments.map(x => (
            <li key={x.shipmentId} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-[0.8rem] font-bold">{x.seq}</span>
              <div className="min-w-0 flex-1 basis-44">
                <button type="button" onClick={() => onOpen(x.shipmentId)} className="text-[0.9rem] font-bold hover:text-brand">
                  {x.shipment?.shipmentNo ?? 'Shipment'}
                </button>
                <p className="truncate text-[0.8rem] text-ink-2">
                  {x.shipment ? `${x.shipment.customer.farmName ?? x.shipment.customer.name ?? '—'} · ${x.shipment.destination.district ?? '—'}` : 'Details not available'}
                </p>
              </div>
              <span className="text-[0.84rem] whitespace-nowrap">{kg(x.plannedKg)}</span>
              {x.leg > 1 ? <span className="text-[0.78rem] text-[#2f5bd3] dark:text-blue">Delivery attempt {x.leg}</span> : null}
              {x.shipment?.coldRequired ? <ColdTag /> : null}
              {x.shipment ? <ShipTag status={x.shipment.status} /> : null}
              {editable ? (
                ask === x.shipmentId ? (
                  <span className="flex gap-2">
                    <button type="button" disabled={w.busy} onClick={() => remove(x.shipmentId)} className={pbtn('outline-red', 'h-9 px-3 text-[0.8rem]')}>
                      Take off
                    </button>
                    <button type="button" disabled={w.busy} onClick={() => setAsk(null)} className={pbtn('white', 'h-9 px-3 text-[0.8rem]')}>
                      Keep
                    </button>
                  </span>
                ) : (
                  <button type="button" aria-label="Take this shipment off the trip" onClick={() => setAsk(x.shipmentId)} className="grid size-9 place-items-center rounded-lg text-ink-3 hover:bg-muted hover:text-red">
                    <Trash2 size={16} />
                  </button>
                )
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </PCard>
  );
}

function AddShipments({t, reload}: {t: TripDetail; reload: () => void}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} disabled={t.type === 'TRANSFER'} className={pbtn('white', 'h-10 px-4')}>
        Add shipments
      </button>
      {open ? <AddModal t={t} reload={reload} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
function AddModal({t, reload, onClose}: {t: TripDetail; reload: () => void; onClose: () => void}) {
  const w = useWrite();
  const s = useLoad(sig => ops.board('ready', {warehouseId: t.warehouseId}, {page: 1, limit: 50}, sig), [t.warehouseId]);
  const [ids, setIds] = useState<string[]>([]);
  const close = () => !w.busy && onClose();
  const save = async () => {
    const r = await w.run(key => plan.addShipments(t.id, ids, {idempotencyKey: key}), {success: 'Shipments added', reload, onError: refused('The shipments were not added', s.retry)});
    if (r) {
      reload();
      onClose();
    }
  };
  return (
    <Modal open onClose={close} label="Add shipments" className="max-w-xl">
      <div className="max-h-[94vh] overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <h2 className="min-w-0 flex-1 text-[1.15rem] font-bold">Add shipments to {t.tripNo}</h2>
          <ModalClose onClick={close} />
        </div>
        <Block s={s} h="h-48" className="mt-4">
          {d =>
            d.items.length === 0 ? (
              <EmptyState title="No ready shipments" body="Every ready shipment of this warehouse is already on a trip." />
            ) : (
              <>
                <ul className="mt-4 max-h-80 space-y-2 overflow-y-auto pr-1">
                  {d.items.map(r => (
                    <li key={r.shipmentId}>
                      <label className={cn('flex items-center gap-3 rounded-xl border px-3 py-2.5', ids.includes(r.shipmentId) ? 'border-brand bg-orange-soft/50' : 'border-line', r.holdActive && 'opacity-50')}>
                        <input type="checkbox" disabled={r.holdActive} checked={ids.includes(r.shipmentId)} onChange={e => setIds(l => (e.target.checked ? [...l, r.shipmentId] : l.filter(x => x !== r.shipmentId)))} className="size-4 shrink-0 accent-[#ff6b1a]" />
                        <span className="min-w-0 flex-1">
                          <b className="block truncate text-[0.88rem]">{r.shipmentNo}</b>
                          <span className="block truncate text-[0.78rem] text-ink-2">
                            {r.customer ?? '—'} · {r.destination.district ?? '—'}
                            {r.holdActive ? ' · on hold' : ''}
                          </span>
                        </span>
                        <span className="shrink-0 text-[0.82rem]">{kg(r.weightKg)}</span>
                      </label>
                    </li>
                  ))}
                </ul>
                {(d.meta.total ?? 0) > d.items.length ? <p className="mt-2 text-[0.78rem] text-ink-3">First {d.items.length} of {d.meta.total} ready shipments.</p> : null}
              </>
            )
          }
        </Block>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" disabled={w.busy} onClick={close} className={pbtn('white')}>
            Close
          </button>
          <button type="button" disabled={w.busy || ids.length === 0} onClick={save} className={pbtn('orange')}>
            {w.busy ? 'Adding…' : `Add ${ids.length || ''}`.trim()}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function CancelModal({t, onClose, onDone}: {t: TripDetail; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [reason, setReason] = useState('');
  const close = () => !w.busy && onClose();
  const save = async () => {
    const r = await w.run(key => plan.cancel(t.id, reason.trim(), {idempotencyKey: key}), {success: `${t.tripNo} cancelled`, reload: onDone, onError: refused('The trip was not cancelled', onDone)});
    if (r) {
      onDone();
      onClose();
    }
  };
  return (
    <Modal open onClose={close} label="Cancel trip" className="max-w-md">
      <div className="p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <h2 className="min-w-0 flex-1 text-[1.15rem] font-bold">Cancel {t.tripNo}?</h2>
          <ModalClose onClick={close} />
        </div>
        <p className="mt-1 text-[0.86rem] text-ink-2">Its {t.shipments.length} shipments go back to the ready list and the vehicle and driver become free. This cannot be undone.</p>
        <Field label="Reason" required hint="At least 5 characters." className="mt-4">
          <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} maxLength={500} className={cn(ctl, 'h-auto py-2.5')} />
        </Field>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" disabled={w.busy} onClick={close} className={pbtn('white')}>
            Keep trip
          </button>
          <button type="button" disabled={w.busy || reason.trim().length < 5} onClick={save} className={pbtn('outline-red')}>
            {w.busy ? 'Cancelling…' : 'Cancel trip'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
