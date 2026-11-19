'use client';
import Link from 'next/link';
import {ChevronRight, Info, TriangleAlert} from 'lucide-react';
import {ColorDonut} from '@/components/charts';
import {PageHead, TopKpi} from '@/components/ui/PageHead';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {skuStatus} from '@/repositories/inventory.repository';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';

export default function InStockPage() {
  const res = useResource(warehouseRepository.inventory.summary);
  const skus = useResource(warehouseRepository.inventory.skus);
  const d = res.data;
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const total = d.kpis.find(k => k.id === 'total')?.value ?? 0;
  const catTotal = d.categories.reduce((t, c) => t + c.value, 0);
  const watch = (skus.data?.skus ?? []).filter(s => skuStatus(s) !== 'In-stock');

  return (
    <div className="rise space-y-5">
      <PageHead title="In Stock Managment" subtitle="Comprehensive SKU ledger, real-time availability, reserved buffers, and hold allocations.">
        <Button size="lg" href="/in-stock/products" className="min-w-40">
          Product list
        </Button>
      </PageHead>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {d.kpis.map(k => (
          <TopKpi key={k.id} label={k.label} value={k.value} unit="Qty" icon={k.icon} tone={k.tone} colorValue={k.id !== 'total'} />
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-surface card-pad shadow-card">
          <div className="mb-5 flex flex-wrap items-start gap-3">
            <div className="flex-1">
              <h2 className="text-[1.3rem] font-semibold tracking-tight">Stock by Category</h2>
              <p className="text-[0.86rem] text-ink-2">Physical distribution across active farm production classes</p>
            </div>
            <span className="rounded-md bg-blue-soft px-2 py-1 text-[0.78rem] font-semibold text-ink-2">{d.categories.length} Active Segments</span>
          </div>
          <ul className="space-y-4">
            {d.categories.map(c => {
              const pct = (c.value / catTotal) * 100;
              return (
                <li key={c.label}>
                  <Link href={`/in-stock/products?category=${encodeURIComponent(c.label)}`} className="group block">
                    <div className="flex items-center gap-2">
                      <span className="size-2.5 rounded-full" style={{background: c.color}} />
                      <span className="flex-1 font-semibold group-hover:text-brand">{c.label}</span>
                      <span className="font-bold">
                        {fmt(c.value)} <span className={cn('text-[0.8rem] font-normal', c.highlight ? 'text-purple' : 'text-ink-2')}>Qty</span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-blue-soft">
                      <div className="h-full rounded-full transition-[width] duration-700" style={{width: `${pct}%`, background: c.color}} />
                    </div>
                    <div className={cn('mt-1 flex justify-between text-[0.74rem]', c.highlight ? 'text-purple' : 'text-ink-2')}>
                      <span>{c.note}</span>
                      <span>{pct.toFixed(1)}%</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-2 px-4 py-3 text-[0.86rem]">
            <span>Top Mover: {d.insights.topMover}</span>
            <Link href="/in-stock/products?category=Feed" className="inline-flex items-center gap-0.5 font-semibold text-brand">
              Inspect Matrix <ChevronRight size={15} />
            </Link>
          </div>
        </section>

        <section className="flex flex-col rounded-2xl border border-line bg-surface card-pad shadow-card">
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <h2 className="text-[1.3rem] font-semibold tracking-tight">Stock by Status</h2>
              <p className="text-[0.86rem] text-ink-2">Current fulfillment read-state and allocation reserve ratio</p>
            </div>
            <button onClick={() => toast.info('Stock by status', 'Available = free to pick · Reserved = held for sales orders · On hold = QC / quarantine.')} aria-label="About this chart" className="text-ink-2 hover:text-ink">
              <Info size={19} />
            </button>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center gap-8 py-6 sm:flex-row">
            <ColorDonut parts={d.status} center={fmt(total)} sub="Total Qty" />
            <ul className="w-full max-w-[220px] space-y-4">
              {d.status.map(s => (
                <li key={s.label} className="flex items-center gap-3">
                  <span className="size-3 rounded-full" style={{background: s.color}} />
                  <span className="flex-1 font-medium">{s.label}</span>
                  <span className="text-[1.1rem] font-semibold">{s.value}%</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-surface-2 px-4 py-3 text-[0.86rem]">
            <span className="font-medium">Fulfillment readiness score</span>
            <span className="text-[1rem] font-semibold text-blue">{d.insights.readiness}</span>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-line bg-surface card-pad shadow-card">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <TriangleAlert size={18} className="text-amber" />
          <h2 className="flex-1 text-[1.1rem] font-semibold">Low stock watchlist</h2>
          <Link href="/in-stock/reserved" className="text-[0.86rem] font-semibold text-brand hover:underline">
            Reserved stock →
          </Link>
        </div>
        {watch.length ? (
          <ul className="divide-y divide-line">
            {watch.map(s => (
              <li key={s.sku}>
                <Link href={`/in-stock/products/${encodeURIComponent(s.sku)}`} className="flex flex-wrap items-center gap-3 py-3 hover:text-brand">
                  <b className="w-28">{s.sku}</b>
                  <span className="flex-1 text-ink-2">{s.name}</span>
                  <span className="text-[0.86rem]">
                    Available <b>{fmt(s.available)}</b> / {fmt(s.total)}
                  </span>
                  <span className={cn('rounded-md px-2 py-0.5 text-[0.76rem] font-semibold', s.available ? 'bg-amber-soft text-[#b45309] dark:text-amber' : 'bg-red-soft text-red')}>{skuStatus(s)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-4 text-[0.9rem] text-ink-2">Every SKU is above its re-order level.</p>
        )}
      </section>
    </div>
  );
}
