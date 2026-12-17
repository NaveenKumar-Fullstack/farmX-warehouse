'use client';
import Link from 'next/link';
import {useState} from 'react';
import {BarChart3, Box, ChevronRight, Sprout, TriangleAlert, Warehouse as WarehouseIcon} from 'lucide-react';
import {LineArea, Ring} from '@/components/charts';
import {DashboardHeading, TopNav} from '@/components/dashboard/TopNav';
import {Block, PickWarehouse, nf, useDashScope} from '@/components/dashboard/useDash';
import {AssetImage} from '@/components/ui/AssetImage';
import {Icon} from '@/components/ui/Icon';
import {ProductArt} from '@/components/illustrations/scenes';
import {useLoad} from '@/api/useOp';
import {cn} from '@/lib/hooks';
import type {DayId} from '@/lib/dateRange';
import {dashboardRepository as R} from '@/repositories/dashboard.repository';

type InvTab = 'category' | 'brand';
const INV_TABS: {id: InvTab; label: string}[] = [
  {id: 'category', label: 'By Category'},
  {id: 'brand', label: 'By Brand'},
];
const TONES = ['#16a34a', '#ea580c', '#2563eb', '#7c3aed', '#d97706'];
const card = 'rounded-[18px] border border-line bg-surface shadow-[0_6px_24px_-16px_rgba(16,24,40,.35)]';
const ticks = (max: number) => {
  const step = Math.max(1, Math.ceil(max / 4 / 10) * 10);
  return [0, step, step * 2, step * 3, step * 4];
};

/** Figma "Warehouse Dashboard" (Smart Warehouse banner version): inbound flow for one warehouse. */
export default function SmartWarehousePage() {
  const {warehouseId} = useDashScope();
  const [day, setDay] = useState<DayId>('today');
  const [inv, setInv] = useState<InvTab>('category');
  const days = day === 'week' ? 7 : 1;
  const rcv = useLoad(sig => (warehouseId ? R.receivingOverview(warehouseId, {signal: sig}) : Promise.resolve(null)), [warehouseId]);
  const gate = useLoad(sig => (warehouseId ? R.gateSummary(warehouseId, {signal: sig}) : Promise.resolve(null)), [warehouseId]);
  const labels = useLoad(sig => R.labelQueueKpis({warehouseId}, {signal: sig}), [warehouseId]);
  const putaway = useLoad(sig => R.putawaySummary({warehouseId}, {signal: sig}), [warehouseId]);
  const ops = useLoad(sig => R.opsCards({warehouseId}, {signal: sig}), [warehouseId]);
  const stockBy = useLoad(sig => R.byCategory({warehouseId, groupBy: inv, top: 5}, {signal: sig}), [warehouseId, inv]);
  const movers = useLoad(sig => R.topMovers({warehouseId, limit: 5}, {signal: sig}), [warehouseId]);
  const alerts = useLoad(sig => R.alertCounts({warehouseId}, {signal: sig}), [warehouseId]);

  return (
    <>
      <TopNav />
      <DashboardHeading subtitle="Inbound flow, storage and stock movement for the selected warehouse." day={day} onDay={setDay} />
      {!warehouseId ? (
        <PickWarehouse what="The inbound flow" />
      ) : (
        <div className="rise space-y-4">
          <Block s={rcv} h="h-28">
            {d =>
              d ? (
                <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">
                  {[
                    {id: 'expected', label: 'Expected consignments', value: d.expectedConsignments, icon: 'truck', href: '/inbound'},
                    {id: 'gate', label: 'At gate', value: d.atGate, icon: 'scan', href: '/gate'},
                    {id: 'receiving', label: 'In receiving', value: d.inReceiving, icon: 'receipt', href: '/inbound'},
                    {id: 'qc', label: 'Awaiting QC', value: d.awaitingQc, icon: 'flask', href: '/inbound'},
                    {id: 'putaway', label: 'Put-away pending', value: d.putawayPending, icon: 'forklift', href: '/put-away'},
                  ].map(k => (
                    <Link key={k.id} href={k.href} className={cn(card, 'group flex gap-3 p-4 transition hover:-translate-y-0.5')}>
                      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-orange-soft text-orange">
                        <Icon name={k.icon} size={21} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[0.88rem] text-ink-2">{k.label}</p>
                        <p className="mt-1 text-[1.75rem] leading-none font-semibold tracking-tight">{nf(k.value)}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : null
            }
          </Block>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[2.25fr_1fr] [&>*]:min-w-0">
            <div className={cn(card, 'overflow-hidden')}>
              <AssetImage name="smartHero" priority sizes="(max-width: 1280px) 100vw, 820px" className="h-full min-h-[200px] w-full object-cover object-left" />
            </div>
            <section className={cn(card, 'p-5')}>
              <h2 className="flex items-center gap-2.5 text-[1.1rem] font-semibold">
                <WarehouseIcon size={20} /> Warehouse Status
              </h2>
              <Block s={ops} h="h-40" className="mt-4">
                {o => {
                  const pct = Math.round(o.storage.occupiedPct ?? 0);
                  return (
                    <div className="mt-4 flex flex-wrap items-center justify-around gap-5">
                      <div className="relative">
                        <Ring pct={pct} size={160} stroke={22} gradient={['#ff6a2b', '#e8380d']} />
                        <div className="absolute inset-0 grid place-content-center text-center">
                          <span className="text-[1.9rem] leading-none font-bold">{o.storage.occupiedPct === null ? '—' : `${pct}%`}</span>
                          <span className="mt-1 text-[0.88rem] text-ink-2">Bins used</span>
                        </div>
                      </div>
                      <dl className="space-y-3">
                        {[
                          ['Total bins', o.storage.totalBins],
                          ['Occupied', o.storage.occupiedBins],
                          ['Available', o.storage.totalBins - o.storage.occupiedBins],
                        ].map(([l, v]) => (
                          <div key={l}>
                            <dt className="text-[0.82rem] text-ink-2">{l}</dt>
                            <dd className="text-[1.25rem] font-semibold">{nf(Number(v))}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  );
                }}
              </Block>
            </section>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-[1fr_1.12fr_1.1fr] [&>*]:min-w-0">
            <section className={cn(card, 'p-5')}>
              <h2 className="flex items-center gap-2.5 text-[1.1rem] font-semibold">
                <BarChart3 size={20} /> Inventory Overview
              </h2>
              <div role="tablist" className="mt-4 grid grid-cols-2 gap-1.5">
                {INV_TABS.map(t => (
                  <button key={t.id} role="tab" aria-selected={inv === t.id} onClick={() => setInv(t.id)} className={cn('h-9 rounded-lg px-2 text-[0.82rem] font-medium transition', inv === t.id ? 'brand-gradient text-white' : 'border border-line text-ink hover:border-line-strong')}>
                    {t.label}
                  </button>
                ))}
              </div>
              <Block s={stockBy} h="h-40" className="mt-5">
                {b => (
                  <ul className="mt-5 space-y-3.5">
                    {b.segments.map((r, i) => (
                      <li key={r.name} className="grid grid-cols-[6.5rem_1fr_3rem] items-center gap-2.5 text-[0.86rem]">
                        <span className="truncate">{r.name}</span>
                        <span className="h-2.5 overflow-hidden rounded-full bg-track">
                          <span className="block h-full rounded-full" style={{width: `${r.sharePct ?? 0}%`, background: `color-mix(in srgb, var(--brand) ${100 - i * 18}%, #ffd9c2)`}} />
                        </span>
                        <span className="text-right font-semibold">{r.sharePct === null ? '—' : `${Math.round(r.sharePct)}%`}</span>
                      </li>
                    ))}
                    {!b.segments.length ? <li className="text-center text-ink-3">No stock.</li> : null}
                  </ul>
                )}
              </Block>
            </section>

            <section className={cn(card, 'p-5')}>
              <h2 className="flex items-center gap-2.5 text-[1.1rem] font-semibold">
                <Box size={20} /> Receiving Activity
              </h2>
              <Block s={rcv} h="h-56" className="mt-2">
                {d => {
                  const pts = (d?.trend ?? []).slice(-Math.max(days, 7)).map(t => ({label: t.day.slice(5), a: t.receivedQty}));
                  return pts.length ? (
                    <div className="mt-2">
                      <LineArea data={pts} yTicks={ticks(Math.max(...pts.map(p => p.a)))} tone="orange" height={250} width={420} peak={v => `${nf(v)} units`} />
                    </div>
                  ) : (
                    <p className="mt-6 text-center text-ink-3">No receipts yet.</p>
                  );
                }}
              </Block>
            </section>

            <section className={cn(card, 'p-5 lg:col-span-2 xl:col-span-1')}>
              <h2 className="flex items-center gap-2.5 text-[1.1rem] font-semibold">
                <BarChart3 size={20} /> Top Movement (Last {movers.data?.days ?? 7} Days)
              </h2>
              <Block s={movers} h="h-48" className="mt-4">
                {m => (
                  <ul className="mt-4 space-y-3">
                    {m.items.map((x, i) => (
                      <li key={`${x.variant.id}-${x.warehouseId}`}>
                        <Link href={`/in-stock/all?q=${encodeURIComponent(x.variant.sku ?? x.variant.name ?? '')}`} title={`${x.variant.name ?? ''} · ${x.variant.sku ?? ''}`} className="flex items-center gap-3 rounded-xl p-1.5 transition hover:bg-surface-2">
                          <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-surface-2">
                            <ProductArt tone={TONES[i % TONES.length]} className="size-11" />
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[0.86rem]">{x.variant.name ?? '—'}</span>
                          <span className="text-[0.88rem] font-semibold whitespace-nowrap">{nf(x.issued)} Units</span>
                        </Link>
                      </li>
                    ))}
                    {!m.items.length ? <li className="text-center text-ink-3">No movement.</li> : null}
                  </ul>
                )}
              </Block>
            </section>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[2.25fr_1fr] [&>*]:min-w-0">
            <div className={cn(card, 'grid grid-cols-2 gap-3 p-4 md:grid-cols-4')}>
              {[
                {id: 'weigh', label: 'Gate entries today', value: gate.data ? nf(gate.data.emptyState.todaysEntries) : '—', icon: 'truck', href: '/gate', danger: false},
                {id: 'held', label: 'Held at gate', value: gate.data ? nf(gate.data.cards.held.value) : '—', icon: 'warning', href: '/gate', danger: !!gate.data?.cards.held.value},
                {id: 'labels', label: 'Labels ready to print', value: labels.data ? nf(labels.data.readyToPrint) : '—', icon: 'qr', href: '/qr-label', danger: false},
                {id: 'putaway', label: 'Put-away exceptions', value: putaway.data ? nf(putaway.data.exceptions) : '—', icon: 'forklift', href: '/put-away', danger: !!putaway.data?.exceptions},
              ].map(f => (
                <Link key={f.id} href={f.href} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 transition hover:border-line-strong">
                  <Icon name={f.icon} size={30} strokeWidth={1.6} className="text-orange" />
                  <span className="min-w-0">
                    <span className="block truncate text-[0.82rem] text-ink-2">{f.label}</span>
                    <span className={cn('text-[1.5rem] font-semibold', f.danger && 'text-red')}>{f.value}</span>
                  </span>
                </Link>
              ))}
            </div>
            <section className="relative overflow-hidden rounded-[18px] border border-[#f6d7bf] bg-[linear-gradient(120deg,#fff8ef_0%,#fdebd3_55%,#e9f3d7_100%)] p-5 shadow-card">
              <Sprout aria-hidden size={110} strokeWidth={1.2} className="absolute -right-2 -bottom-3 text-[#4d7c0f] opacity-80" />
              <h2 className="relative flex items-center gap-2 text-[1.2rem] font-bold text-[#111318]">
                <TriangleAlert size={18} className="text-orange" /> Stock Refill Alert
              </h2>
              <p className="relative mt-1 text-[0.88rem] text-[#4b5260]">
                {alerts.data ? `${nf((alerts.data.byType.LOW_STOCK ?? 0) + (alerts.data.byType.OUT_OF_STOCK ?? 0))} SKUs are low or out of stock.` : 'Low-stock alerts for this warehouse.'}
              </p>
              <Link href="/in-stock/low-stock" className="brand-gradient relative mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-[0.84rem] font-semibold text-white">
                View &amp; Refill <ChevronRight size={15} />
              </Link>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
