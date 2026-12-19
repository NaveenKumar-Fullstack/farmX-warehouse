'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowRight, Bell, Box, ChartColumn, ClipboardList, UserRound} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {DashHero, DashTabs} from '@/components/dashboard/Hero';
import {Chip, FLink, Panel} from '@/components/dashboard/DashKit';
import {OpsTile} from '@/components/dashboard/OpsTile';
import {NoActivity} from '@/components/dashboard/NoActivity';
import {Block, DeltaText, ago, label, nf, useDashScope} from '@/components/dashboard/useDash';
import {AssetImage} from '@/components/ui/AssetImage';
import {ComingSoon} from '@/components/ui/ApiStates';
import {rowLink} from '@/components/ui/CardLink';
import {Icon} from '@/components/ui/Icon';
import {TONE_HEX} from '@/components/ui/primitives';
import {istToday} from '@/lib/dateRange';
import {cn} from '@/lib/hooks';
import {panelLink} from '@/lib/panelLink';
import {dashboardRepository as R, type AlertSeverity, type OpsCards} from '@/repositories/dashboard.repository';
import {useMe, useWarehouseOptions} from '@/store/shell';
import type {OpsTile as Tile, StatusTone} from '@/types';

const KPI_TILE: Partial<Record<StatusTone, string>> = {orange: 'bg-orange-soft text-[#ff5a14]', blue: 'bg-blue-soft text-[#2f6bff]', grey: 'bg-muted text-ink-2'};
const SEV_TONE: Record<AlertSeverity, StatusTone> = {CRITICAL: 'red', HIGH: 'red', MEDIUM: 'amber', LOW: 'blue'};
const QUICK = [
  {title: 'Inventory', sub: 'Stock lists & reconciliation', href: '/dashboard/stock'},
  {title: 'ERP Orders', sub: 'Allocation → Dispatch', href: '/dashboard/order-status'},
  {title: 'SOR / Purchase', sub: 'Consignments & ageing', href: '/dashboard/ownership'},
  {title: 'Performance', sub: 'SLA & KPIs', href: '/dashboard/sla'},
];

/** Segmented semicircle gauge (Capacity & Load). */
function Gauge({pct}: {pct: number}) {
  const n = 22;
  const r = 70;
  const cx = 90;
  const cy = 88;
  return (
    <svg viewBox="0 0 180 100" className="h-auto w-full max-w-[172px]" aria-label={`${pct}% load`}>
      {Array.from({length: n}, (_, i) => {
        const a0 = Math.PI - (i / n) * Math.PI - 0.035;
        const a1 = Math.PI - ((i + 1) / n) * Math.PI + 0.035;
        const on = i / n < pct / 100;
        const p = (a: number, rr: number) => `${cx + rr * Math.cos(a)} ${cy - rr * Math.sin(a)}`;
        return <path key={i} d={`M ${p(a0, r)} A ${r} ${r} 0 0 1 ${p(a1, r)} L ${p(a1, r - 20)} A ${r - 20} ${r - 20} 0 0 0 ${p(a0, r - 20)} Z`} fill={on ? `color-mix(in srgb, #ff5a14 ${100 - i * 2}%, #ffb27a)` : 'var(--track)'} />;
      })}
    </svg>
  );
}

/** dashboard/ops-cards → the five operations tiles. */
const tiles = (o: OpsCards): Tile[] => [
  {id: 'gate', title: 'Inbound & Gate', subtitle: 'Vehicles and dock arrivals', stats: [{value: nf(o.gate.inQueue), label: 'In Queue'}, {value: nf(o.gate.blocked), label: 'Blocked', tone: 'red'}], art: 'truck', live: true, href: '/gate'},
  {id: 'putaway', title: 'Put-away', subtitle: 'Completed today vs pending', stats: [{value: nf(o.putaway.done), label: 'Done'}, {value: nf(o.putaway.pending), label: 'Pending'}], art: 'forklift', href: '/put-away'},
  {id: 'pick', title: 'Pick & Pack', subtitle: 'FEFO waves and scans', stats: [{value: nf(o.pickPack.inProgress), label: 'In Progress'}, {value: o.pickPack.completePct === null ? '—' : `${o.pickPack.completePct}%`, label: 'Complete', tone: 'green'}], art: 'rack', href: '/pick-pack'},
  {id: 'dock', title: 'Dock Capacity', subtitle: 'Truck utilization', stats: [{value: `${nf(o.dock.inDock)} / ${nf(o.dock.total)}`, label: 'In Dock'}], art: 'dock', progress: o.dock.total > 0 ? Math.round((o.dock.inDock / o.dock.total) * 100) : 0, href: '/gate/dock'},
  {id: 'storage', title: 'Storage & Expiry', subtitle: 'Bin occupancy & near expiry', stats: [{value: nf(o.storage.nearExpiry), label: 'Near Expiry'}, {value: nf(o.storage.quarantine), label: 'Quarantine'}], art: 'box', ring: o.storage.occupiedPct ?? undefined, href: '/quality/quarantine'},
];

export default function OverviewPage() {
  const {warehouseId, range, period} = useDashScope();
  const me = useMe();
  const whName = useWarehouseOptions().find(w => w.id === warehouseId)?.label ?? 'your warehouses';
  const [by, setBy] = useState<'category' | 'brand'>('category');
  const [tick, setTick] = useState(0);
  const deps = [warehouseId, period.from, period.to, tick];

  const activity = useLoad(sig => R.todayActivity({warehouseId}, {signal: sig}), [warehouseId, tick]);
  const kpis = useLoad(sig => R.kpis({warehouseId, ...period}, {signal: sig}), deps);
  const recon = useLoad(sig => R.reconciliation({warehouseId, date: istToday()}, {signal: sig}), [warehouseId, tick]);
  const ops = useLoad(sig => R.opsCards({warehouseId}, {signal: sig}), [warehouseId, tick]);
  const stockBy = useLoad(sig => R.byCategory({warehouseId, groupBy: by, top: 4}, {signal: sig}), [warehouseId, by, tick]);
  const alerts = useLoad(sig => R.alerts({warehouseId, status: ['OPEN']}, undefined, {signal: sig}), [warehouseId, tick]);
  const manifest = useLoad(sig => (warehouseId ? R.gateShipments({warehouseId, tab: 'inProgress'}, undefined, {signal: sig}) : Promise.resolve(null)), [warehouseId, tick]);

  const a = activity.data;
  if (range === 'today' && a && a.receipts + a.putaways + a.dispatches + a.transfers === 0) return <NoActivity warehouseName={whName} />;

  const k = kpis.data;
  const flow = k
    ? [
        {label: 'Inbound', href: '/inbound/dashboard', done: k.receivingPending.value === 0},
        {label: 'Fulfilment', href: '/fulfilment', done: k.ordersInProcess.value === 0},
        {label: 'Dispatch', href: '/dispatch', done: k.dispatchReady.value === 0},
      ]
    : [];

  return (
    <>
      <DashHero title="Warehouse Dashboard" onRefresh={() => setTick(t => t + 1)} />
      <DashTabs />
      <div className="rise space-y-6">
        {/* KPI row (dashboard/kpis; "vs yesterday" from its deltas) */}
        <Block s={kpis} h="h-36">
          {d => (
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              {[
                {id: 'physical', label: 'Physical Stock', value: d.physical.value, unit: 'units', hint: 'all custody states', delta: d.physical.delta, icon: 'archive', tone: 'orange' as StatusTone, href: '/dashboard/stock'},
                {id: 'accounting', label: 'Accounting Stock', value: d.accounting.value, unit: 'units', hint: 'after GRN posting', delta: d.accounting.delta, icon: 'check', tone: 'blue' as StatusTone, href: '/dashboard/stock'},
                {id: 'variance', label: 'Variance', value: d.varianceToReconcile.value, unit: 'units', hint: `${nf(d.varianceToReconcile.pendingGrn)} GRN pending · ${nf(d.varianceToReconcile.rejected)} rejected`, icon: 'lock', tone: 'grey' as StatusTone, href: '/dashboard/reconciliation'},
                {id: 'orders', label: 'ERP Orders', value: d.newOrders.value, unit: 'new', hint: `${nf(d.ordersInProcess.value)} in process`, icon: 'cart', tone: 'orange' as StatusTone, href: '/dashboard/order-status'},
              ].map(c => (
                <Link key={c.id} href={c.href} className="group rounded-[20px] border border-line bg-surface px-3.5 py-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
                  <div className="flex items-start justify-between gap-2">
                    <p className="pt-1 text-[0.95rem] font-semibold tracking-[0.08em] text-ink-2 uppercase">{c.label}</p>
                    <span className={cn('grid size-[42px] shrink-0 place-items-center rounded-xl', KPI_TILE[c.tone])}>
                      <Icon name={c.icon} size={20} />
                    </span>
                  </div>
                  <p className="mt-1 flex items-baseline gap-2">
                    <span className="text-[2.3rem] leading-none font-bold tracking-tight">{nf(c.value)}</span>
                    <span className="text-[0.92rem] text-ink-2">{c.unit}</span>
                  </p>
                  <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[0.95rem] text-ink-2">
                    {'delta' in c && c.delta ? <DeltaText pct={c.delta.pct} vs={c.delta.vs} /> : <span>{c.hint}</span>}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </Block>

        {/* Hero visual + reconciliation | Warehouse operations */}
        <div className="grid gap-5 xl:grid-cols-[1fr_292px]">
          <section className="relative min-h-[340px] overflow-hidden rounded-[20px] bg-surface/40">
            <h2 className="relative z-10 px-4 pt-3 text-[1.85rem] leading-[1.25] font-bold tracking-tight">
              Every unit.Every movement.
              <br />
              <span className="text-[#ff5a14]">Fully visible.</span>
            </h2>
            <AssetImage name="truckPhoto" sizes="560px" className="absolute bottom-0 left-0 h-[250px] w-auto max-w-[80%] -scale-x-100 object-cover object-right" />
            <div className="relative z-10 mt-4 ml-auto w-full max-w-[244px] rounded-[18px] border border-line bg-surface/95 p-4 shadow-pop backdrop-blur sm:absolute sm:top-1 sm:right-8 sm:mt-0">
              <p className="flex items-center gap-2.5 text-[1.07rem] font-semibold">
                <Box size={18} /> Stock Reconciliation
              </p>
              <p className="mt-1.5 text-[0.88rem] text-ink-2">Warehouse closing snapshot</p>
              <Block s={recon} h="h-32" className="mt-4">
                {r => (
                  <ul className="mt-3 space-y-0.5 border-t border-line pt-3">
                    {[
                      {label: 'Physical Stock', value: nf(r.physical), href: '/in-stock/physical'},
                      {label: 'Accounting Stock', value: nf(r.accounting), href: '/in-stock/accounting'},
                      {label: 'Difference', value: r.variance === null ? '—' : `${nf(r.variance)} units`, href: '/dashboard/reconciliation'},
                      {label: 'EOD status', value: r.status === 'NOT_AVAILABLE' ? '—' : label(r.status), href: '/dashboard/reconciliation'},
                    ].map(x => (
                      <li key={x.label}>
                        <Link href={x.href} className={cn(rowLink, 'flex min-h-8 items-center justify-between text-[0.92rem]')}>
                          <span className="text-ink-2">{x.label}</span>
                          <span className="font-semibold">{x.value}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Block>
              <Link href="/dashboard/reconciliation" className="mt-4 flex items-center justify-center gap-1.5 border-t border-line pt-4 text-[1.07rem] font-semibold text-[#c2410c] hover:underline">
                Review Variance <ArrowRight size={16} />
              </Link>
            </div>
          </section>

          <Panel className="flex flex-col p-4">
            <p className="flex items-center gap-2.5 text-[1.07rem] font-semibold">
              <ClipboardList size={18} /> Warehouse Operations
            </p>
            <div className="mt-6 flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-orange-soft text-[#ff5a14]">
                <UserRound size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[1.2rem] leading-tight font-semibold">{me?.user.jobTitle ?? me?.user.roles[0] ?? 'Warehouse team'}</p>
                <p className="mt-1 text-[0.92rem] text-ink-2">Operations Console</p>
              </div>
            </div>
            <Block s={kpis} h="h-16" className="mt-6">
              {d => (
                <div className="mt-6 grid grid-cols-3 gap-2">
                  {[
                    {label: 'Assigned', value: nf(d.pendingTasks.total), href: '/team/tasks'},
                    {label: 'Pick / Pack', value: `${nf(d.pendingTasks.pick)} / ${nf(d.pendingTasks.pack)}`, href: '/pick-pack'},
                    {label: 'Dispatch', value: nf(d.dispatchReady.value), href: '/dispatch/ready'},
                  ].map(x => (
                    <Link key={x.label} href={x.href} className={cn(rowLink, 'mx-0 py-1.5')}>
                      <span className="block text-[0.92rem] text-ink-2">{x.label}</span>
                      <span className="mt-2 block text-[1.3rem] font-semibold">{x.value}</span>
                    </Link>
                  ))}
                </div>
              )}
            </Block>
            <p className="mt-6 text-[0.92rem] text-ink-2">Operational flow</p>
            <div className="mt-3 flex items-center gap-2 text-[0.92rem] text-ink-2">
              {flow.map((f, i) => (
                <span key={f.label} className="flex items-center gap-2">
                  <Link href={f.href} className="rounded hover:text-brand hover:underline">
                    {f.label}
                  </Link>
                  {i < flow.length - 1 ? <span className={cn('h-[5px] w-9 rounded-full', f.done ? 'bg-[#ff7a2f]' : 'bg-track')} /> : null}
                </span>
              ))}
            </div>
            <div className="mt-auto grid grid-cols-2 gap-2.5 pt-6">
              <FLink href="/dashboard/order-status" variant="orange" className="h-[46px] text-[1.07rem]">
                Order Status
              </FLink>
              <FLink href="/alerts" className="h-[46px] text-[1.07rem]">
                View Alerts
              </FLink>
            </div>
          </Panel>
        </div>

        {/* Capacity · Stock by · Alerts */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Panel className="p-4">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-full bg-muted">
                <Box size={18} />
              </span>
              <p className="flex-1 text-[1.3rem] font-semibold">Capacity &amp; Load</p>
              <Link href="/in-stock/locations" className="inline-flex items-center gap-1 text-[0.92rem] font-semibold text-[#ff4a12] hover:underline">
                View bins <ArrowRight size={14} />
              </Link>
            </div>
            <Block s={ops} h="h-32" className="mt-4">
              {o => (
                <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                  <div className="relative min-w-0">
                    <Gauge pct={o.storage.occupiedPct ?? 0} />
                    <div className="absolute inset-x-0 bottom-0 text-center">
                      <p className="text-[clamp(1.4rem,2.2vw,1.9rem)] leading-none font-bold">{o.storage.occupiedPct === null ? '—' : `${o.storage.occupiedPct}%`}</p>
                      <p className="text-[1.07rem] text-ink-2">Load</p>
                    </div>
                  </div>
                  <div className="min-w-0 space-y-3 text-right">
                    <div>
                      <p className="text-[0.92rem] text-ink-2">Used Capacity</p>
                      <p className="text-[0.92rem] text-ink-2">
                        <b className="text-[1.3rem] font-semibold text-ink">{nf(o.storage.occupiedBins)}</b> Bins
                      </p>
                    </div>
                    <div>
                      <p className="text-[0.92rem] text-ink-2">Total Capacity</p>
                      <p className="text-[0.92rem] text-ink-2">
                        <b className="text-[1.3rem] font-semibold text-ink">{nf(o.storage.totalBins)}</b> Bins
                      </p>
                    </div>
                  </div>
                  <p className="col-span-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[0.8rem] text-ink-3">
                    Pallet positions <ComingSoon />
                  </p>
                </div>
              )}
            </Block>
          </Panel>

          <Panel className="p-4">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-full bg-muted">
                <ChartColumn size={18} />
              </span>
              <p className="flex-1 text-[1.3rem] font-semibold">Stock by</p>
              <div role="tablist" className="flex rounded-full border border-line bg-surface p-1 shadow-card">
                {(['category', 'brand'] as const).map(t => (
                  <button key={t} role="tab" aria-selected={by === t} onClick={() => setBy(t)} className={cn('rounded-full px-3 py-1 text-[0.92rem] font-medium capitalize', by === t ? 'bg-[#ff4a12] text-white' : 'text-ink')}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <Block s={stockBy} h="h-36" className="mt-5">
              {d => {
                const rows = [...d.segments.map(x => ({label: x.name, pct: x.sharePct ?? 0})), ...(d.others ? [{label: d.others.name, pct: d.others.sharePct ?? 0}] : [])];
                const max = Math.max(1, ...rows.map(r => r.pct));
                return rows.length === 0 ? (
                  <p className="mt-5 text-center text-[0.9rem] text-ink-3">No stock on hand.</p>
                ) : (
                  <ul className="mt-5 space-y-2.5">
                    {rows.map((x, i) => (
                      <li key={x.label} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3 text-[0.98rem]">
                        <span className="truncate">{x.label}</span>
                        <span className="h-2.5 overflow-hidden rounded-full bg-track">
                          <span className="block h-full rounded-full" style={{width: `${(x.pct / max) * 100}%`, background: `color-mix(in srgb, #ff6a1f ${100 - i * 22}%, #ffe3cf)`}} />
                        </span>
                        <span className="text-right font-semibold">{Math.round(x.pct)}%</span>
                      </li>
                    ))}
                  </ul>
                );
              }}
            </Block>
          </Panel>

          <Panel className="p-4">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-full bg-muted">
                <Bell size={16} fill="currentColor" />
              </span>
              <p className="flex-1 text-[1.07rem] font-semibold">Alerts &amp; Tasks</p>
              <Link href="/alerts" className="inline-flex items-center gap-1 text-[0.92rem] font-semibold text-[#ff4a12] hover:underline">
                View All <ArrowRight size={14} />
              </Link>
            </div>
            <Block s={alerts} h="h-28" className="mt-5">
              {p =>
                p.items.length === 0 ? (
                  <p className="mt-5 text-center text-[0.9rem] text-ink-3">No open alerts.</p>
                ) : (
                  <ul className="mt-4 space-y-1.5">
                    {p.items.slice(0, 4).map(x => (
                      <li key={x.id}>
                        <Link href={x.action?.deepLink ? panelLink(x.action.deepLink) : '/alerts'} className={cn(rowLink, 'flex min-h-8 items-center gap-3 text-[0.92rem]')}>
                        <span className="size-2.5 shrink-0 rounded-full" style={{background: TONE_HEX[SEV_TONE[x.severity]]}} />
                        <span className="min-w-0 flex-1 truncate">
                          {x.subject.label} — {x.detail}
                        </span>
                        <span className="shrink-0 text-[0.8rem] text-ink-3">{ago(x.raisedAt)}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )
              }
            </Block>
          </Panel>
        </div>

        {/* Operations tiles (dashboard/ops-cards) */}
        <Block s={ops} h="h-40">
          {o => {
            const t = tiles(o);
            return (
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-3">
                  {t.slice(0, 3).map(x => (
                    <OpsTile key={x.id} t={x} />
                  ))}
                </div>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {t.slice(3).map(x => (
                    <OpsTile key={x.id} t={x} />
                  ))}
                  <Panel className="p-4">
                    <p className="text-[0.92rem] font-semibold">Quick Navigation</p>
                    <div className="mt-4 grid grid-cols-2 gap-2.5">
                      {QUICK.map(x => (
                        <Link key={x.title} href={x.href} className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2 px-3 py-3 transition hover:border-line-strong hover:bg-surface">
                          <Box size={15} className="shrink-0 text-ink-2" />
                          <span className="min-w-0">
                            <span className="block truncate text-[0.95rem] font-semibold">{x.title}</span>
                            <span className="block text-[0.7rem] leading-tight text-ink-2">{x.sub}</span>
                          </span>
                        </Link>
                      ))}
                    </div>
                  </Panel>
                </div>
              </div>
            );
          }}
        </Block>

        {/* Inbound manifest (gate/shipments, trucks inside the gate) */}
        <Panel className="p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-[1.3rem] font-semibold">Inbound Manifest Snapshot</h3>
              <p className="mt-0.5 text-[0.95rem] text-ink-2">Gate entries in progress at weighbridge and docks</p>
            </div>
            {ops.data ? (
              <p className="flex items-center gap-2 text-[0.95rem] text-ink-2">
                Docks in use:{' '}
                <span className="rounded-lg bg-surface-2 px-2.5 py-1 font-semibold text-ink">
                  {nf(ops.data.dock.inDock)} of {nf(ops.data.dock.total)}
                </span>
              </p>
            ) : null}
          </div>
          {!warehouseId ? (
            <p className="mt-5 text-center text-[0.9rem] text-ink-3">Choose one warehouse to see its gate entries.</p>
          ) : (
            <Block s={manifest} h="h-40" className="mt-5">
              {p =>
                !p || p.items.length === 0 ? (
                  <p className="mt-5 text-center text-[0.9rem] text-ink-3">No trucks in progress at the gate.</p>
                ) : (
                  <div className="thin-scroll mt-5 overflow-x-auto">
                    <table className="w-full min-w-[820px] text-left">
                      <thead className="text-[0.88rem] font-semibold tracking-[0.08em] text-ink-2 uppercase">
                        <tr>
                          <th className="px-6 py-4">Vehicle No</th>
                          <th className="px-3 py-4">Vendor / Shipper</th>
                          <th className="px-3 py-4">Load</th>
                          <th className="px-3 py-4 text-right">Units</th>
                          <th className="px-6 py-4">Stage</th>
                          <th className="px-6 py-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="text-[1.03rem]">
                        {p.items.slice(0, 6).map(r => (
                          <tr key={r.id}>
                            <td className="px-6 py-3.5 font-semibold">{r.vehicleDisplay ?? r.vehicleRegNo ?? '—'}</td>
                            <td className="px-3 py-3.5">{r.vendor.name ?? '—'}</td>
                            <td className="px-3 py-3.5">{r.payloadLabel}</td>
                            <td className="px-3 py-3.5 text-right font-semibold">{nf(r.totalUnits)}</td>
                            <td className="px-6 py-3.5">
                              <Chip tone={r.delayed ? 'red' : 'blue'} className="text-[0.88rem]">
                                {r.stageLabel}
                                {r.bay.code ? ` · ${r.bay.code}` : ''}
                              </Chip>
                            </td>
                            <td className="px-6 py-3.5 text-right">
                              <Link href={`/gate/shipments/${r.id}`} className="inline-flex h-8 min-w-[5.5rem] items-center justify-center rounded-lg bg-blue-soft px-3 text-[0.88rem] font-semibold text-[#2f5bd3]">
                                Open
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              }
            </Block>
          )}
        </Panel>
      </div>
    </>
  );
}
