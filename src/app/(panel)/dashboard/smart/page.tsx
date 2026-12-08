'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowDown, ArrowUp, BarChart3, Box, ChevronRight, Sprout, TriangleAlert, Warehouse as WarehouseIcon} from 'lucide-react';
import {LineArea, Ring} from '@/components/charts';
import {DashboardHeading, TopNav} from '@/components/dashboard/TopNav';
import {AssetImage} from '@/components/ui/AssetImage';
import {Icon} from '@/components/ui/Icon';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {ProductArt} from '@/components/illustrations/scenes';
import {cn, fmt, useResource} from '@/lib/hooks';
import type {DayId} from '@/mocks/dashboards.mock';
import {dashboardRepository} from '@/repositories/dashboard.repository';

type InvTab = 'category' | 'brand' | 'warehouse';
const INV_TABS: {id: InvTab; label: string}[] = [
  {id: 'category', label: 'By Category'},
  {id: 'brand', label: 'By Brand'},
  {id: 'warehouse', label: 'By Warehouse'},
];

const card = 'rounded-[18px] border border-line bg-surface shadow-[0_6px_24px_-16px_rgba(16,24,40,.35)]';

/** Figma "Warehouse Dashboard" (Smart Warehouse banner version). */
export default function SmartWarehousePage() {
  const [day, setDay] = useState<DayId>('today');
  const res = useResource(dashboardRepository.smart, [day]);
  const [inv, setInv] = useState<InvTab>('category');
  const d = res.data;

  return (
    <>
      <TopNav />
      <DashboardHeading subtitle="Real-time inventory, operations and fulfillment for FarmX." day={day} onDay={setDay} />
      {res.status === 'error' ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : !d ? (
        <PageSkeleton />
      ) : (
        <div className="rise space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">
            {d.kpis.map(k => (
              <Link key={k.id} href={k.href} className={cn(card, 'group flex gap-3 p-4 transition hover:-translate-y-0.5')}>
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-orange-soft text-orange">
                  <Icon name={k.icon} size={21} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.88rem] text-ink-2">{k.label}</p>
                  <p className="mt-1 text-[1.75rem] leading-none font-semibold tracking-tight">{k.value}</p>
                  <p className={cn('mt-2 flex items-center justify-end gap-0.5 text-[0.78rem] font-semibold', k.up ? 'text-green' : 'text-red')}>
                    {k.up ? <ArrowUp size={13} /> : <ArrowDown size={13} />}
                    {k.delta}
                  </p>
                </div>
              </Link>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[2.25fr_1fr] [&>*]:min-w-0">
            <div className={cn(card, 'overflow-hidden')}>
              <AssetImage name="smartHero" priority sizes="(max-width: 1280px) 100vw, 820px" className="h-full min-h-[200px] w-full object-cover object-left" />
            </div>
            <section className={cn(card, 'p-5')}>
              <h2 className="flex items-center gap-2.5 text-[1.1rem] font-semibold">
                <WarehouseIcon size={20} /> Warehouse Status
              </h2>
              <div className="mt-4 flex flex-wrap items-center justify-around gap-5">
                <div className="relative">
                  <Ring pct={Math.round((d.capacity.used / d.capacity.total) * 100)} size={160} stroke={22} gradient={['#ff6a2b', '#e8380d']} />
                  <div className="absolute inset-0 grid place-content-center text-center">
                    <span className="text-[1.9rem] leading-none font-bold">{Math.round((d.capacity.used / d.capacity.total) * 100)}%</span>
                    <span className="mt-1 text-[0.88rem] text-ink-2">Utilization</span>
                  </div>
                </div>
                <dl className="space-y-3">
                  {[
                    ['Total Capacity', d.capacity.total],
                    ['Used Capacity', d.capacity.used],
                    ['Available', d.capacity.total - d.capacity.used],
                  ].map(([l, v]) => (
                    <div key={l}>
                      <dt className="text-[0.82rem] text-ink-2">{l}</dt>
                      <dd className="text-[1.25rem] font-semibold">
                        {fmt(Number(v))} <span className="text-[0.9rem] font-normal text-ink-2">Pallets</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </section>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-[1fr_1.12fr_1.1fr] [&>*]:min-w-0">
            <section className={cn(card, 'p-5')}>
              <h2 className="flex items-center gap-2.5 text-[1.1rem] font-semibold">
                <BarChart3 size={20} /> Inventory Overview
              </h2>
              <div role="tablist" className="mt-4 grid grid-cols-3 gap-1.5">
                {INV_TABS.map(t => (
                  <button key={t.id} role="tab" aria-selected={inv === t.id} onClick={() => setInv(t.id)} className={cn('h-9 rounded-lg px-2 text-[0.82rem] font-medium transition', inv === t.id ? 'brand-gradient text-white' : 'border border-line text-ink hover:border-line-strong')}>
                    {t.label}
                  </button>
                ))}
              </div>
              <ul className="mt-5 space-y-3.5">
                {d.inventory[inv].map((r, i) => (
                  <li key={r.label} className="grid grid-cols-[1.2rem_6.5rem_1fr_2.6rem] items-center gap-2.5 text-[0.86rem]">
                    <Icon name={r.icon} size={16} className="text-orange" />
                    <span className="truncate">{r.label}</span>
                    <span className="h-2.5 overflow-hidden rounded-full bg-track">
                      <span className="block h-full rounded-full" style={{width: `${(r.value / 40) * 100}%`, background: `color-mix(in srgb, var(--brand) ${100 - i * 18}%, #ffd9c2)`}} />
                    </span>
                    <span className="text-right font-semibold">{r.value}%</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className={cn(card, 'p-5')}>
              <h2 className="flex items-center gap-2.5 text-[1.1rem] font-semibold">
                <Box size={20} /> Fulfilment Activity
              </h2>
              <div className="mt-2">
                <LineArea data={d.activity.map(a => ({label: a.label, a: a.value}))} yTicks={[0, 375, 750, 1125, 1500]} tone="orange" height={250} width={420} peak={v => `${fmt(v)} Orders`} />
              </div>
            </section>

            <section className={cn(card, 'p-5 lg:col-span-2 xl:col-span-1')}>
              <h2 className="flex items-center gap-2.5 text-[1.1rem] font-semibold">
                <BarChart3 size={20} /> Top Movement (Last 7 Days)
              </h2>
              <ul className="mt-4 space-y-3">
                {d.movement.map(m => (
                  <li key={m.sku}>
                    <Link href="/in-stock/all" title={`${m.name} · ${m.sku}`} className="flex items-center gap-3 rounded-xl p-1.5 transition hover:bg-surface-2">
                      <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-surface-2">
                        <ProductArt tone={m.tone} className="size-11" />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[0.86rem]">{m.name}</span>
                      <span className="text-[0.88rem] font-semibold whitespace-nowrap">{fmt(m.units)} Units</span>
                      <span className="flex items-center text-[0.76rem] font-semibold text-green">
                        <ArrowUp size={12} />
                        {m.delta}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[2.25fr_1fr] [&>*]:min-w-0">
            <div className={cn(card, 'grid grid-cols-2 gap-3 p-4 md:grid-cols-4')}>
              {d.footer.map(f => (
                <Link key={f.id} href={f.href} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 transition hover:border-line-strong">
                  <Icon name={f.icon} size={30} strokeWidth={1.6} className={f.danger ? 'text-orange' : 'text-orange'} />
                  <span className="min-w-0">
                    <span className="block truncate text-[0.82rem] text-ink-2">{f.label}</span>
                    <span className="flex items-baseline gap-2">
                      <span className={cn('text-[1.5rem] font-semibold', f.danger && 'text-red')}>{f.value}</span>
                      {f.delta ? (
                        <span className={cn('flex items-center text-[0.72rem] font-semibold', f.up ? 'text-green' : 'text-red')}>
                          {f.up ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
                          {f.delta}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
            <section className="relative overflow-hidden rounded-[18px] border border-[#f6d7bf] bg-[linear-gradient(120deg,#fff8ef_0%,#fdebd3_55%,#e9f3d7_100%)] p-5 shadow-card">
              <Sprout aria-hidden size={110} strokeWidth={1.2} className="absolute -right-2 -bottom-3 text-[#4d7c0f] opacity-80" />
              <h2 className="relative flex items-center gap-2 text-[1.2rem] font-bold text-[#111318]">
                <TriangleAlert size={18} className="text-orange" /> Stock Refill Alert
              </h2>
              <p className="relative mt-1 text-[0.88rem] text-[#4b5260]">{d.refill.skus} SKUs are below reorder level.</p>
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
