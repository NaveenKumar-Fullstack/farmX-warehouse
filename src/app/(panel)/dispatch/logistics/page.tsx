'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowRight, Clock, Gauge, Handshake, Truck, Wrench} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, pctText} from '@/components/dashboard/useDash';
import {DHeader, DR, FlowStepper} from '@/components/dispatch/DispatchKit';
import {ColdTag, ctl, kg, SearchBox, useWh} from '@/components/dispatch/plan/PlanKit';
import {ReassignModal, TripTable} from '@/components/dispatch/plan/Trips';
import {PCard, pbtn, PTag} from '@/components/pickpack/PickKit';
import {ApiErrorState, ComingSoon, EmptyState, Skeleton} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {dispatchOpsRepository as repo, type CarrierType, type TripRow, type VehicleClass} from '@/repositories/dispatch-ops.repository';
import {useCan} from '@/store/shell';

export default function LogisticsAssignmentPage() {
  const warehouseId = useWh();
  const can = useCan();
  const canPlan = can('logistics.dispatch_assign');
  const [tick, setTick] = useState(0);
  const [edit, setEdit] = useState<TripRow | null>(null);
  const fleet = useLoad(s => repo.fleetSummary({warehouseId}, s), [warehouseId, tick]);
  return (
    <div className="space-y-5">
      <DHeader
        crumbs={[{label: 'Dispatch & Delivery', href: DR.dashboard}, {label: 'Logistics Assignment'}]}
        title="Logistics Assignment"
        subtitle="Vehicles, drivers and delivery partners for every trip."
        right={
          <div className="no-scrollbar max-w-full overflow-x-auto">
            <FlowStepper active={2} />
          </div>
        }
      />
      <Block s={fleet} h="h-24">
        {f => (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              {t: 'Vehicles available', v: nf(f.vehiclesAvailable), sub: `of ${f.vehicles}, ${f.vehiclesOnTrip} on a trip`, icon: <Truck size={18} />, cls: 'bg-green-soft text-green'},
              {t: 'Active trips', v: nf(f.activeTrips), sub: `${f.delayedTrips} past their ETA`, icon: <Clock size={18} />, cls: 'bg-blue-soft text-blue'},
              {t: 'Load used', v: pctText(f.utilisationPct), sub: 'of vehicle capacity', icon: <Gauge size={18} />, cls: 'bg-orange-soft text-brand'},
              {t: 'In service', v: nf(f.vehiclesInService), sub: `${f.servicesDueSoon} services due soon`, icon: <Wrench size={18} />, cls: 'bg-purple-soft text-purple'},
            ].map(c => (
              <div key={c.t} className="flex min-w-0 items-center gap-3 rounded-[18px] border border-line bg-surface p-4 shadow-card">
                <span className={cn('hidden size-11 shrink-0 place-items-center rounded-xl sm:grid', c.cls)}>{c.icon}</span>
                <div className="min-w-0">
                  <p className="text-[0.8rem] text-ink-2">{c.t}</p>
                  <p className="text-[1.35rem] leading-tight font-bold">{c.v}</p>
                  <p className="text-[0.74rem] text-ink-3">{c.sub}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Block>
      <TripTable
        key={warehouseId ?? 'all'}
        title="Dispatch trips"
        refresh={tick}
        href={t => `${DR.schedule}?trip=${t.id}`}
        onReassign={canPlan ? setEdit : undefined}
        emptyAction={
          canPlan ? (
            <Link href={DR.assign} className={pbtn('orange')}>
              Plan a trip <ArrowRight size={16} />
            </Link>
          ) : null
        }
      />
      <Partners canPlan={canPlan} />
      {edit ? <ReassignModal key={edit.id} trip={edit} onClose={() => setEdit(null)} onDone={() => setTick(t => t + 1)} /> : null}
    </div>
  );
}

const TYPES: CarrierType[] = ['OWN_FLEET', 'THREE_PL', 'COURIER'];
const CLASSES: VehicleClass[] = ['MINI_TRUCK', 'TRUCK', 'HEAVY_TRUCK'];
const TYPE_TEXT: Record<CarrierType, string> = {OWN_FLEET: 'Own fleet', THREE_PL: 'Partner fleet (3PL)', COURIER: 'Courier'};

function Partners({canPlan}: {canPlan: boolean}) {
  const [q, setQ] = useState('');
  const [type, setType] = useState<CarrierType | ''>('');
  const [cls, setCls] = useState<VehicleClass | ''>('');
  const [minOnTime, setMin] = useState('');
  const s = useLoad(sig => repo.carriers({status: 'ACTIVE', q, type: type || undefined, vehicleClass: cls || undefined, minOnTimePct: minOnTime ? Number(minOnTime) : undefined}, sig), [q, type, cls, minOnTime]);
  const best = s.data?.reduce<number | null>((m, c) => (c.onTimePct !== null && (m === null || c.onTimePct > m) ? c.onTimePct : m), null) ?? null;
  return (
    <PCard title="Compare delivery partners" icon={<Handshake size={17} />} sub="On-time share over the last 90 days; capacity of the active vehicles.">
      <div className="flex flex-wrap gap-3">
        <SearchBox value={q} onChange={setQ} placeholder="Partner name" className="w-full sm:w-56" />
        <select aria-label="Partner type" value={type} onChange={e => setType(e.target.value as CarrierType | '')} className={cn(ctl, 'sm:w-48')}>
          <option value="">All types</option>
          {TYPES.map(t => (
            <option key={t} value={t}>
              {TYPE_TEXT[t]}
            </option>
          ))}
        </select>
        <select aria-label="Vehicle class" value={cls} onChange={e => setCls(e.target.value as VehicleClass | '')} className={cn(ctl, 'sm:w-44')}>
          <option value="">Any vehicle</option>
          {CLASSES.map(c => (
            <option key={c} value={c}>
              {label(c)}
            </option>
          ))}
        </select>
        <select aria-label="Minimum on-time share" value={minOnTime} onChange={e => setMin(e.target.value)} className={cn(ctl, 'sm:w-44')}>
          <option value="">Any on-time share</option>
          {[70, 80, 90].map(n => (
            <option key={n} value={n}>
              {n}% or more
            </option>
          ))}
        </select>
      </div>
      {s.status === 'error' ? (
        <ApiErrorState error={s.error} onRetry={s.retry} className="mt-4 shadow-none" />
      ) : !s.data ? (
        <Skeleton className="mt-4 h-48" />
      ) : s.data.length === 0 ? (
        <EmptyState title="No partners found" body="Change the filters, or add partners in the fleet settings." />
      ) : (
        <div className={cn('mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3', s.status === 'loading' && 'opacity-60')}>
          {s.data.map(c => (
            <article key={c.id} className="flex min-w-0 flex-col rounded-2xl border border-line p-4">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-[0.98rem] font-bold" title={c.name}>
                    {c.name}
                  </h3>
                  <p className="text-[0.78rem] text-ink-2">
                    {TYPE_TEXT[c.type]}
                    {c.phone ? ` · ${c.phone}` : ''}
                  </p>
                </div>
                {best !== null && c.onTimePct === best ? <PTag tone="green">Best on time</PTag> : null}
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                {[
                  ['On time', pctText(c.onTimePct)],
                  ['Capacity', c.capacityKg ? kg(c.capacityKg) : '—'],
                  ['SLA', c.slaHours === null ? '—' : `${c.slaHours} h`],
                ].map(([k, v]) => (
                  <div key={k} className="min-w-0 rounded-xl bg-muted/60 px-1 py-2.5">
                    <dt className="text-[0.72rem] text-ink-3">{k}</dt>
                    <dd className="truncate text-[0.9rem] font-bold">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[0.8rem] text-ink-2">
                {c.coldCapable ? <ColdTag /> : null}
                <span>{c.routeIds.length ? `${c.routeIds.length} named routes` : 'All routes'}</span>
                <span className="ml-auto inline-flex items-center gap-1.5">
                  Rate &amp; rating <ComingSoon />
                </span>
              </div>
              {canPlan ? (
                <Link href={`${DR.assign}?carrier=${c.id}`} className={pbtn('outline-orange', 'mt-4 h-10')}>
                  Plan trip with partner
                </Link>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </PCard>
  );
}
