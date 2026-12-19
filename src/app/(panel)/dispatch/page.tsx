'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useState, type ReactNode} from 'react';
import {Activity, ArrowRight, ArrowUpRight, Box, CheckCircle2, ClipboardList, Clock, FileCheck2, MapPin, Package, RefreshCw, TriangleAlert, Truck} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {ago, Block, DeltaText, label, nf, pctText} from '@/components/dashboard/useDash';
import {DHeader, DR} from '@/components/dispatch/DispatchKit';
import {OrderDetailsModal} from '@/components/dispatch/OrderDetailsModal';
import {BOARD_EMPTY, BOARD_TABS, BoardTable} from '@/components/dispatch/plan/Board';
import {Donut, DriverAnswer, dt, kg, Ring, Segments, TripTag, useWh} from '@/components/dispatch/plan/PlanKit';
import {PCard, pbtn} from '@/components/pickpack/PickKit';
import {ApiErrorState, EmptyState, Pager, Skeleton} from '@/components/ui/ApiStates';
import {ASSETS} from '@/constants/assets';
import {cn} from '@/lib/hooks';
import {dispatchOpsRepository as repo, type BoardKpis, type BoardTab, type TripRow} from '@/repositories/dispatch-ops.repository';
import {useCan} from '@/store/shell';

const MIX = {READY: {text: 'Ready', color: '#ff6b1a'}, IN_TRANSIT: {text: 'In transit', color: '#3b82f6'}, DELIVERED_TODAY: {text: 'Delivered today', color: '#12b76a'}, FAILED: {text: 'Failed', color: '#ef4444'}} as const;
const POD = {OTP: {text: 'OTP verified', color: '#12b76a'}, OVERRIDE: {text: 'Approved without OTP', color: '#f5a524'}, NO_POD: {text: 'No proof', color: '#ef4444'}} as const;

export default function DispatchDashboardPage() {
  const warehouseId = useWh();
  const can = useCan();
  const kpis = useLoad(s => repo.kpis({warehouseId}, s), [warehouseId]);
  const fleet = useLoad(s => repo.fleetSummary({warehouseId}, s), [warehouseId]);
  const queue = useLoad(s => repo.board('ready', {warehouseId}, {page: 1, limit: 5}, s), [warehouseId]);
  const activity = useLoad(s => repo.activity({warehouseId, limit: 8}, s), [warehouseId]);
  const [open, setOpen] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const refresh = () => {
    kpis.retry();
    fleet.retry();
    queue.retry();
    activity.retry();
    setTick(t => t + 1);
  };

  return (
    <div className="space-y-5">
      <DHeader
        crumbs={[{label: 'Dispatch & Delivery'}]}
        title="Dispatch & Delivery"
        subtitle="Plan trips, follow vehicles and close deliveries."
        right={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={refresh} className={pbtn('white')}>
              <RefreshCw size={16} /> Refresh
            </button>
            {can('logistics.dispatch_assign') ? (
              <Link href={DR.assign} className={pbtn('orange')}>
                Plan a trip <ArrowRight size={16} />
              </Link>
            ) : null}
          </div>
        }
      />

      <Kpis s={kpis} />

      <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <section className="relative min-w-0 overflow-hidden rounded-[20px] border border-line bg-[linear-gradient(120deg,#fff4ec,#ffe6d6)] p-5 shadow-card sm:p-6 dark:bg-none dark:bg-surface">
          <div className="relative z-10 max-w-md">
            <p className="text-[0.84rem] font-semibold text-brand">Today’s dispatch plan</p>
            <h2 className="mt-1 text-[1.35rem] leading-snug font-bold tracking-tight">Share of ready shipments already on a trip</h2>
            <Block s={kpis} className="mt-4" h="h-28">
              {k => (
                <div className="mt-4 flex flex-wrap items-center gap-5">
                  <Ring pct={k.planCoveragePct}>
                    <b className="text-[1.25rem]">{pctText(k.planCoveragePct)}</b>
                  </Ring>
                  <dl className="space-y-1.5 text-[0.86rem]">
                    {[
                      ['Trips planned or loading', k.vehiclesScheduled],
                      ['Trips on the road', k.tripsInTransit],
                      ['Re-deliveries scheduled', k.redelivery],
                    ].map(([t, v]) => (
                      <div key={t} className="flex items-center gap-2">
                        <dd className="min-w-8 text-right text-[1rem] font-bold">{v}</dd>
                        <dt className="text-ink-2">{t}</dt>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </Block>
          </div>
          <Image src={ASSETS.truckPhoto.src} alt="" width={ASSETS.truckPhoto.w} height={ASSETS.truckPhoto.h} className="pointer-events-none absolute right-0 bottom-0 hidden w-64 object-contain lg:block xl:w-56 2xl:w-64" />
        </section>

        <PCard title="Fleet today" icon={<Truck size={17} />} action={<More href={DR.logistics} />}>
          <Block s={fleet} h="h-36">
            {f => (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  ['Available', f.vehiclesAvailable, `of ${f.vehicles} vehicles`],
                  ['On a trip', f.vehiclesOnTrip, `${f.activeTrips} active trips`],
                  ['In service', f.vehiclesInService, `${f.servicesDueSoon} services due soon`],
                  ['Delayed trips', f.delayedTrips, 'past their ETA'],
                  ['Load used', pctText(f.utilisationPct), 'of vehicle capacity'],
                ].map(([t, v, sub]) => (
                  <div key={t} className="min-w-0 rounded-xl border border-line bg-muted/40 p-3">
                    <p className="text-[0.76rem] text-ink-2">{t}</p>
                    <p className={cn('text-[1.2rem] font-bold', t === 'Delayed trips' && Number(v) > 0 && 'text-red')}>{v}</p>
                    <p className="text-[0.72rem] text-ink-3">{sub}</p>
                  </div>
                ))}
              </div>
            )}
          </Block>
        </PCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <PCard title="Ready to plan" icon={<ClipboardList size={17} />} action={<More href={DR.ready} />}>
          <Block s={queue} h="h-56">
            {d =>
              d.items.length === 0 ? (
                <EmptyState title="Nothing waiting" body="All ready shipments are on a trip." />
              ) : (
                <ul className="divide-y divide-line">
                  {d.items.map(r => (
                    <li key={r.shipmentId} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-soft text-brand">
                        <Package size={17} />
                      </span>
                      <button type="button" onClick={() => setOpen(r.shipmentId)} className="min-w-0 flex-1 text-left">
                        <b className="block truncate text-[0.9rem]">{r.customer ?? r.shipmentNo}</b>
                        <span className="block truncate text-[0.78rem] text-ink-2">
                          {r.shipmentNo} · {r.destination.district ?? '—'} · {kg(r.weightKg)}
                        </span>
                      </button>
                      <span className="shrink-0 text-right text-[0.76rem] text-ink-3">
                        Due
                        <b className="block text-ink">{dt(r.slaDueAt)}</b>
                      </span>
                    </li>
                  ))}
                </ul>
              )
            }
          </Block>
        </PCard>
        <ActiveTrips key={warehouseId ?? 'all'} warehouseId={warehouseId} refresh={tick} />
      </div>

      <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-4">
        <PCard title="Shipment status" icon={<Box size={17} />}>
          <Block s={kpis} h="h-32">
            {k => <Mix rows={k.statusMix.map(m => ({...MIX[m.status], count: m.count}))} unit="shipments" />}
          </Block>
        </PCard>
        <PCard title="Proof of delivery" icon={<FileCheck2 size={17} />} note="last 7 days">
          <Block s={kpis} h="h-32">
            {k => <Mix rows={k.podMix.map(m => ({...POD[m.type], count: m.count}))} unit="deliveries" />}
          </Block>
        </PCard>
        <PCard title="On-time delivery" icon={<Clock size={17} />}>
          <Block s={kpis} h="h-32">
            {k => (
              <div className="flex items-center gap-4">
                <Ring pct={k.onTimePct} color="#12b76a">
                  <b className="text-[1.1rem]">{pctText(k.onTimePct)}</b>
                </Ring>
                <p className="min-w-0 text-[0.84rem] text-ink-2">{k.onTimePct === null ? 'No delivery with a due time in this period.' : `Delivered before the due time, last ${k.onTimeDays} days.`}</p>
              </div>
            )}
          </Block>
        </PCard>
        <PCard title="Documents" icon={<FileCheck2 size={17} />} action={<More href={DR.documents} />}>
          <Block s={kpis} h="h-32">
            {k => <Documents rows={k.documents} />}
          </Block>
        </PCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <Orders key={warehouseId ?? 'all'} warehouseId={warehouseId} refresh={tick} onOpen={setOpen} />
        <PCard title="Latest activity" icon={<Activity size={17} />} className="h-fit">
          <Block s={activity} h="h-64">
            {rows =>
              rows.length === 0 ? (
                <EmptyState title="No activity yet" body="Dispatch events show here as they happen." />
              ) : (
                <ol className="space-y-4">
                  {rows.map(a => (
                    <li key={a.id} className="flex gap-3">
                      <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', a.toStatus === 'DELIVERY_FAILED' || a.toStatus === 'CANCELLED' ? 'bg-red' : a.toStatus === 'DELIVERED' || a.toStatus === 'FULFILLED' ? 'bg-green' : 'bg-brand')} />
                      <div className="min-w-0 flex-1">
                        <button type="button" onClick={() => setOpen(a.shipmentId)} className="block max-w-full truncate text-left text-[0.86rem] font-semibold hover:text-brand">
                          {a.shipmentNo} · {label(a.toStatus)}
                        </button>
                        {a.note ? (
                          <p className="truncate text-[0.78rem] text-ink-2" title={a.note}>
                            {a.note}
                          </p>
                        ) : null}
                        <p className="text-[0.74rem] text-ink-3">
                          {ago(a.at)} · {label(a.actorType)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              )
            }
          </Block>
        </PCard>
      </div>
      <OrderDetailsModal shipmentId={open} onClose={() => setOpen(null)} />
    </div>
  );
}

const More = ({href}: {href: string}) => (
  <Link href={href} className="inline-flex items-center gap-1 text-[0.82rem] font-semibold text-brand hover:underline">
    View all <ArrowUpRight size={14} />
  </Link>
);

function Kpis({s}: {s: {status: string; data?: BoardKpis; error?: unknown; retry: () => void}}) {
  if (s.status === 'error' && !s.data) return <ApiErrorState error={s.error} onRetry={s.retry} />;
  if (!s.data)
    return (
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map(i => (
          <Skeleton key={i} className="h-28 rounded-[18px]" />
        ))}
      </div>
    );
  const k = s.data;
  const cards: {t: string; v: number; icon: ReactNode; cls: string; href: string; sub?: ReactNode}[] = [
    {t: 'Ready to dispatch', v: k.readyToDispatch, icon: <Box size={18} />, cls: 'bg-orange-soft text-brand', href: DR.ready, sub: `${k.redelivery} re-deliveries`},
    {t: 'In transit', v: k.shipmentsInTransit, icon: <MapPin size={18} />, cls: 'bg-blue-soft text-blue', href: DR.tracking, sub: `${k.tripsInTransit} trips on the road`},
    {t: 'Delivered today', v: k.delivered, icon: <CheckCircle2 size={18} />, cls: 'bg-green-soft text-green', href: DR.pod, sub: k.delta.changePct.delivered === null ? `${k.delta.previous.delivered} yesterday` : <DeltaText pct={k.delta.changePct.delivered} className="text-[0.76rem]" />},
    {t: 'Failed deliveries', v: k.failedDeliveries, icon: <TriangleAlert size={18} />, cls: 'bg-red-soft text-red', href: DR.failed, sub: 'Waiting for a decision or slot'},
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {cards.map(c => (
        <Link key={c.t} href={c.href} className="min-w-0 rounded-[18px] border border-line bg-surface p-4 shadow-card transition hover:border-brand/50">
          <span className="flex items-start justify-between gap-2">
            <span className="min-w-0 text-[0.84rem] text-ink-2">{c.t}</span>
            <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', c.cls)}>{c.icon}</span>
          </span>
          <b className="block text-[1.7rem] leading-tight tracking-tight">{nf(c.v)}</b>
          <span className="block text-[0.76rem] text-ink-3">{c.sub}</span>
        </Link>
      ))}
    </div>
  );
}

function Mix({rows, unit}: {rows: {text: string; color: string; count: number}[]; unit: string}) {
  const total = rows.reduce((n, r) => n + r.count, 0);
  return (
    <div className="flex items-center gap-4">
      <Donut segments={rows.map(r => ({value: r.count, color: r.color}))}>
        <span>
          <b className="block text-[1.15rem] leading-tight">{nf(total)}</b>
          <span className="text-[0.68rem] text-ink-3">{unit}</span>
        </span>
      </Donut>
      <ul className="min-w-0 flex-1 space-y-2 text-[0.82rem]">
        {rows.map(r => (
          <li key={r.text} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-full" style={{background: r.color}} />
            <span className="min-w-0 flex-1 truncate text-ink-2" title={r.text}>
              {r.text}
            </span>
            <b>{nf(r.count)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Documents({rows}: {rows: BoardKpis['documents']}) {
  return (
    <ul className="space-y-3">
      {rows.map(d => (
        <li key={d.key}>
          <p className="flex justify-between gap-2 text-[0.82rem]">
            <span className="min-w-0 truncate text-ink-2">{d.label}</span>
            <b className="shrink-0">
              {d.done} / {d.total}
            </b>
          </p>
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[var(--track)]">
            <span className="block h-full rounded-full bg-green" style={{width: `${d.total ? Math.min(100, (d.done / d.total) * 100) : 0}%`}} />
          </span>
        </li>
      ))}
    </ul>
  );
}

const ACTIVE_TABS = [
  {id: 'DEPARTED', label: 'On the road'},
  {id: 'PLANNED', label: 'Planned'},
  {id: 'LOADING', label: 'Loading'},
] as const;
function ActiveTrips({warehouseId, refresh}: {warehouseId?: string; refresh: number}) {
  const [tab, setTab] = useState<(typeof ACTIVE_TABS)[number]['id']>('DEPARTED');
  const s = useLoad(sig => repo.trips({warehouseId, status: tab}, {page: 1, limit: 4}, sig), [warehouseId, tab, refresh]);
  return (
    <PCard title="Trips" icon={<Truck size={17} />} action={<More href={DR.logistics} />}>
      <Segments name="Trips" tabs={ACTIVE_TABS} value={tab} onChange={setTab} />
      <div className={cn('mt-4', s.status === 'loading' && s.data && 'opacity-60')}>
        <Block s={s} h="h-40">
          {d =>
            d.items.length === 0 ? (
              <EmptyState title="No trips here" />
            ) : (
              <ul className="divide-y divide-line">
                {d.items.map(t => (
                  <TripLine key={t.id} t={t} />
                ))}
              </ul>
            )
          }
        </Block>
      </div>
    </PCard>
  );
}
function TripLine({t}: {t: TripRow}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 basis-40">
        <Link href={`${DR.schedule}?trip=${t.id}`} className="text-[0.9rem] font-bold hover:text-brand">
          {t.tripNo}
        </Link>
        <p className="truncate text-[0.78rem] text-ink-2" title={t.to ?? undefined}>
          {t.to ?? '—'}
        </p>
        <p className="truncate text-[0.76rem] text-ink-3">
          {t.vehicle?.regNo ?? 'No vehicle'} · {t.driver?.name ?? 'No driver'}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {t.status === 'DEPARTED' ? <TripTag status={t.status} /> : <DriverAnswer trip={t} />}
        <span className="text-[0.74rem] text-ink-3">{t.status === 'DEPARTED' ? `${t.stopsDone} of ${t.stopsTotal} · ETA ${dt(t.etaAt)}` : `Leaves ${dt(t.plannedDepartAt)}`}</span>
      </div>
    </li>
  );
}

function Orders({warehouseId, refresh, onOpen}: {warehouseId?: string; refresh: number; onOpen: (id: string) => void}) {
  const [tab, setTab] = useState<BoardTab>('in_transit');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const s = useLoad(sig => repo.board(tab, {warehouseId}, {page, limit}, sig), [warehouseId, tab, page, limit, refresh]);
  return (
    <PCard title="Orders" icon={<Package size={17} />}>
      <Segments
        name="Orders"
        tabs={BOARD_TABS}
        value={tab}
        onChange={t => {
          setTab(t);
          setPage(1);
        }}
      />
      {s.status === 'error' ? (
        <ApiErrorState error={s.error} onRetry={s.retry} className="mt-4 shadow-none" />
      ) : !s.data ? (
        <Skeleton className="mt-4 h-56" />
      ) : s.data.items.length === 0 ? (
        <EmptyState title="No shipments here" body={BOARD_EMPTY[tab]} />
      ) : (
        <div className="mt-3">
          <BoardTable rows={s.data.items} tab={tab} onOpen={onOpen} dim={s.status === 'loading'} />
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
        </div>
      )}
    </PCard>
  );
}
