'use client';
/** Trip list (picker) and the vehicle / driver assignment dialog of the dispatch planning screens. */
import Link from 'next/link';
import {useState, type ReactNode} from 'react';
import {Check, Truck, UserRound} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {label} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {PCard, pbtn} from '@/components/pickpack/PickKit';
import {ApiErrorState, EmptyState, Pager, Skeleton} from '@/components/ui/ApiStates';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {cn} from '@/lib/hooks';
import {dispatchOpsRepository as ops, type Driver, type TripRow, type Vehicle} from '@/repositories/dispatch-ops.repository';
import {dispatchPlanRepository as plan} from '@/repositories/dispatch-plan.repository';
import {ctl, DriverAnswer, dt, Field, kg, refused, SearchBox, Segments, TripTag, useWh} from './PlanKit';

const TRIP_TABS = [
  {id: 'ALL', label: 'All'},
  {id: 'PLANNED', label: 'Planned'},
  {id: 'LOADING', label: 'Loading'},
  {id: 'DEPARTED', label: 'In transit'},
  {id: 'COMPLETED', label: 'Completed'},
  {id: 'CANCELLED', label: 'Cancelled'},
] as const;
type TripTab = (typeof TRIP_TABS)[number]['id'];

/** Trips of the warehouse in scope: status tabs, trip number search, pager. `href` opens one. */
export function TripTable({href, title = 'Trips', initial = 'ALL', onReassign, refresh = 0, emptyAction}: {href: (t: TripRow) => string; title?: string; initial?: TripTab; onReassign?: (t: TripRow) => void; refresh?: number; emptyAction?: ReactNode}) {
  const warehouseId = useWh();
  const [tab, setTab] = useState<TripTab>(initial);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const s = useLoad(sig => ops.trips({warehouseId, status: tab === 'ALL' ? undefined : tab, q}, {page, limit}, sig), [warehouseId, tab, q, page, limit, refresh]);
  // Only tells which drivers use the app; the list works without it.
  const drivers = useLoad(sig => ops.drivers({warehouseId}, sig), [warehouseId]);
  const appOf = (id: string | undefined) => {
    const d = drivers.data?.find(x => x.id === id);
    return d ? d.appUserId !== null : undefined;
  };
  const go = (f: () => void) => {
    f();
    setPage(1);
  };
  return (
    <PCard title={title} icon={<Truck size={17} />} sub="Vehicle, driver and the driver’s answer from the driver app.">
      <div className="flex flex-wrap items-center gap-3">
        <Segments name="Trip status" tabs={TRIP_TABS} value={tab} onChange={v => go(() => setTab(v))} />
        <SearchBox value={q} max={20} onChange={v => go(() => setQ(v))} placeholder="Trip number" className="w-full sm:ml-auto sm:w-52" />
      </div>
      {s.status === 'error' ? (
        <ApiErrorState error={s.error} onRetry={s.retry} className="mt-4 shadow-none" />
      ) : !s.data ? (
        <Skeleton className="mt-4 h-56" />
      ) : s.data.items.length === 0 ? (
        <>
          <EmptyState title="No trips here" body={q ? `No trip number contains “${q}”.` : 'Trips appear here once ready shipments are put on a vehicle.'} />
          {emptyAction ? <div className="flex justify-center pb-4">{emptyAction}</div> : null}
        </>
      ) : (
        <>
          <div className={cn('mt-4 overflow-x-auto', s.status === 'loading' && 'opacity-60')}>
            <table className="w-full min-w-[940px] text-left text-[0.84rem]">
              <thead className="border-b border-line text-[0.72rem] tracking-wide text-ink-3 uppercase">
                <tr>
                  {['Trip', 'Destination', 'Vehicle', 'Driver & answer', 'Load', 'Departure', 'Status', ''].map((h, i) => (
                    <th key={i} className="px-3 py-3 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {s.data.items.map(t => (
                  <tr key={t.id} className="align-top hover:bg-muted/40">
                    <td className="px-3 py-3.5">
                      <Link href={href(t)} className="font-bold whitespace-nowrap hover:text-brand">
                        {t.tripNo}
                      </Link>
                      <p className="text-[0.74rem] text-ink-3">{label(t.type)}</p>
                    </td>
                    <td className="max-w-[200px] px-3 py-3.5">
                      <p className="line-clamp-2" title={t.to ?? undefined}>
                        {t.to ?? '—'}
                      </p>
                      <p className="truncate text-[0.74rem] text-ink-3">{t.route ? `${t.route.code} · ${t.route.name}` : 'No named route'}</p>
                    </td>
                    <td className="px-3 py-3.5">
                      <p className="font-semibold whitespace-nowrap">{t.vehicle?.regNo ?? 'Not assigned'}</p>
                      <p className="max-w-[150px] truncate text-[0.74rem] text-ink-3" title={t.carrier?.name}>
                        {t.carrier?.name ?? (t.vehicle ? label(t.vehicle.vehicleClass) : '—')}
                      </p>
                    </td>
                    <td className="max-w-[200px] px-3 py-3.5">
                      <p className="mb-1 truncate font-semibold">{t.driver?.name ?? 'Not assigned'}</p>
                      <DriverAnswer trip={t} app={appOf(t.driver?.id)} />
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <p>{kg(t.plannedKg)}</p>
                      <p className="text-[0.74rem] text-ink-3">
                        {t.shipments} shipments · {t.packages} boxes
                      </p>
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <p>{dt(t.departedAt ?? t.plannedDepartAt)}</p>
                      <p className="text-[0.74rem] text-ink-3">ETA {dt(t.etaAt)}</p>
                    </td>
                    <td className="px-3 py-3.5">
                      <TripTag status={t.status} />
                      {t.status === 'DEPARTED' ? (
                        <p className="mt-1 text-[0.74rem] whitespace-nowrap text-ink-3">
                          {t.stopsDone} of {t.stopsTotal} delivered
                        </p>
                      ) : null}
                    </td>
                    <td className="px-3 py-3.5">
                      <span className="flex justify-end gap-2">
                        {onReassign && (t.status === 'PLANNED' || t.status === 'LOADING') ? (
                          <button type="button" onClick={() => onReassign(t)} className={pbtn(t.driverResponse === 'DECLINED' ? 'orange' : 'white', 'h-9 px-3 text-[0.8rem]')}>
                            {t.driver && t.vehicle ? 'Reassign' : 'Assign'}
                          </button>
                        ) : null}
                        <Link href={href(t)} className={pbtn('white', 'h-9 px-3 text-[0.8rem]')}>
                          Open
                        </Link>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager meta={s.data.meta} page={page} limit={limit} onPage={setPage} onLimit={n => go(() => setLimit(n))} loading={s.status === 'loading'} rowsShown={s.data.items.length} />
        </>
      )}
    </PCard>
  );
}

// ── Vehicle / driver choice ──
/** Why this vehicle / driver cannot be picked now (the backend refuses the same cases); null = free. */
export const vehicleBlock = (v: Vehicle) => (v.availability === 'AVAILABLE' ? null : v.availability === 'ON_TRIP' ? `On trip ${v.currentTripNo ?? ''}` : label(v.availability));
export const driverBlock = (d: Driver) => {
  if (d.availability === 'OFF') return label(d.status);
  if (d.availability === 'ON_TRIP') return `On trip ${d.currentTripNo ?? ''}`;
  if (d.appUserId && !d.eligible) return `Documents not cleared${d.eligibilityReasons.length ? `: ${d.eligibilityReasons.map(label).join(', ')}` : ''}`;
  return null;
};
export const vehicleText = (v: Vehicle) => [label(v.vehicleClass), kg(v.capacityKg), [v.make, v.model].filter(Boolean).join(' '), v.refrigerated ? 'Refrigerated' : ''].filter(Boolean).join(' · ');
export const driverText = (d: Driver) => [label(d.driverType), d.appUserId ? 'Uses the driver app' : 'No driver app', d.defaultVehicleRegNo ? `Usual vehicle ${d.defaultVehicleRegNo}` : ''].filter(Boolean).join(' · ');
/** Free ones first. */
export const freeFirst = <T,>(rows: T[], block: (x: T) => string | null) => [...rows].sort((a, b) => Number(block(a) !== null) - Number(block(b) !== null));

function Choices<T extends {id: string}>({title, icon, s, value, onPick, name, sub, block}: {title: string; icon: ReactNode; s: {status: string; data?: T[]; error?: unknown; retry: () => void}; value: string; onPick: (id: string) => void; name: (x: T) => string; sub: (x: T) => string; block: (x: T) => string | null}) {
  return (
    <section className="min-w-0">
      <h3 className="mb-2 flex items-center gap-2 text-[0.88rem] font-bold">
        <span className="text-brand">{icon}</span> {title}
      </h3>
      {s.status === 'error' ? (
        <ApiErrorState error={s.error} onRetry={s.retry} className="shadow-none" />
      ) : !s.data ? (
        <Skeleton className="h-40" />
      ) : s.data.length === 0 ? (
        <EmptyState title={`No ${title.toLowerCase()} at this warehouse`} />
      ) : (
        <div role="radiogroup" aria-label={title} className="max-h-64 space-y-2 overflow-y-auto pr-1">
          {freeFirst(s.data, block).map(x => {
            const on = x.id === value;
            const why = block(x);
            return (
              <button key={x.id} type="button" role="radio" aria-checked={on} disabled={!!why && !on} onClick={() => onPick(x.id)} className={cn('flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-55', on ? 'border-brand bg-orange-soft/50' : 'border-line hover:border-brand/50')}>
                <span className={cn('mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border', on ? 'border-brand bg-brand text-white' : 'border-line-strong')}>{on ? <Check size={10} strokeWidth={3.5} /> : null}</span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[0.88rem]">{name(x)}</b>
                  <span className="block text-[0.76rem] text-ink-2">{sub(x)}</span>
                  {why && !on ? <span className="block text-[0.74rem] text-red">{why}</span> : null}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Assign / change the vehicle and driver of a trip; a reason is required and audited. */
export function ReassignModal({trip, onClose, onDone}: {trip: Pick<TripRow, 'id' | 'tripNo' | 'warehouseId' | 'vehicle' | 'driver' | 'driverResponse' | 'driverResponseReason'>; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const vehicles = useLoad(s => ops.vehicles({warehouseId: trip.warehouseId}, s), [trip.warehouseId]);
  const drivers = useLoad(s => ops.drivers({warehouseId: trip.warehouseId}, s), [trip.warehouseId]);
  const [vehicleId, setVehicleId] = useState(trip.vehicle?.id ?? '');
  const [driverId, setDriverId] = useState(trip.driver?.id ?? '');
  const [reason, setReason] = useState('');
  const body = {...(vehicleId && vehicleId !== trip.vehicle?.id ? {vehicleId} : {}), ...(driverId && driverId !== trip.driver?.id ? {driverId} : {})};
  const changed = Object.keys(body).length > 0;
  const close = () => !w.busy && onClose();
  const save = async () => {
    const r = await w.run(key => plan.reassign(trip.id, {...body, reason: reason.trim()}, {idempotencyKey: key}), {success: `${trip.tripNo} updated`, onError: refused('Could not change the assignment', drivers.retry), reload: onDone});
    if (r) {
      onDone();
      onClose();
    }
  };
  return (
    <Modal open onClose={close} label="Assign vehicle and driver" className="max-w-3xl">
      <div className="max-h-[94vh] overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.15rem] font-bold">Vehicle and driver · {trip.tripNo}</h2>
            <p className="mt-1 text-[0.84rem] text-ink-2">After a change, a driver who uses the app is asked again to accept the trip.</p>
          </div>
          <ModalClose onClick={close} />
        </div>
        {trip.driverResponse === 'DECLINED' ? (
          <p className="mt-3 rounded-xl bg-red-soft p-3 text-[0.84rem] break-words">
            <b>{trip.driver?.name}</b> declined this trip{trip.driverResponseReason ? `: ${trip.driverResponseReason}` : '.'}
          </p>
        ) : null}
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <Choices<Vehicle> title="Vehicles" icon={<Truck size={16} />} s={vehicles} value={vehicleId} onPick={setVehicleId} name={v => v.regNo} sub={vehicleText} block={vehicleBlock} />
          <Choices<Driver> title="Drivers" icon={<UserRound size={16} />} s={drivers} value={driverId} onPick={setDriverId} name={d => d.name} sub={driverText} block={driverBlock} />
        </div>
        <Field label="Reason" required hint="At least 5 characters; kept in the audit trail." className="mt-4">
          <textarea value={reason} onChange={e => setReason(e.target.value)} rows={2} maxLength={500} placeholder="e.g. First driver declined" className={cn(ctl, 'h-auto py-2.5')} />
        </Field>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" disabled={w.busy} onClick={close} className={pbtn('white')}>
            Close
          </button>
          <button type="button" disabled={w.busy || !changed || reason.trim().length < 5} onClick={save} className={pbtn('orange')}>
            {w.busy ? 'Saving…' : 'Save assignment'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
