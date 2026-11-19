'use client';
import Link from 'next/link';
import {ArrowRight, TrendingUp} from 'lucide-react';
import {GroupedBars, Ring} from '@/components/charts';
import {DashHero, DashTabs, HeroBadge} from '@/components/dashboard/Hero';
import {OrdersTable} from '@/components/dashboard/OrdersTable';
import {Card, CardHeader, ErrorState, PageSkeleton, TONE_HEX, TONE_SOFT, TONE_TEXT} from '@/components/ui/primitives';
import {Icon} from '@/components/ui/Icon';
import {cn, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';

export default function FulfilmentPage() {
  const res = useResource(warehouseRepository.fulfilment);
  const d = res.data;
  return (
    <>
      <DashHero badge={<HeroBadge>Inventory intelligence</HeroBadge>} title="Order Fulfilment Dashboard" onRefresh={res.retry} />
      <DashTabs />
      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !d ? <PageSkeleton /> : (
        <div className="rise space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
            {d.stages.map(s => (
              <div key={s.label} className={cn('rounded-2xl p-4', TONE_SOFT[s.tone], 'text-ink')}>
                <div className="flex items-center justify-between gap-2">
                  <p className={cn('text-[0.74rem] font-bold tracking-wider uppercase', TONE_TEXT[s.tone])}>{s.label}</p>
                  <span className={cn('grid size-7 place-items-center rounded-lg bg-surface/70', TONE_TEXT[s.tone])}>
                    <Icon name={s.icon} size={15} />
                  </span>
                </div>
                <p className={cn('mt-4 text-[1.8rem] leading-none font-bold', s.tone === 'red' ? 'text-red' : 'text-ink')}>{s.value}</p>
                <p className={cn('mt-2 text-[0.8rem]', TONE_TEXT[s.tone])}>{s.hint}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.8fr_1fr]">
            <Card>
              <CardHeader
                title="Order Fulfilment Trend"
                subtitle="Daily comparison of demand orders generated vs. volume fulfilled"
                action={
                  <span className="flex items-center gap-3 rounded-lg bg-surface-2 px-3 py-1.5 text-[0.78rem]">
                    <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-green" />Orders</span>
                    <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-sky" />Fulfilled</span>
                  </span>
                }
              />
              <GroupedBars data={d.trend} toneA="green" toneB="sky" yTicks={[25, 50, 75, 100, 125, 150]} height={250} />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-2 px-4 py-2.5 text-[0.84rem]">
                <span className="flex items-center gap-2">
                  <TrendingUp size={16} className="text-brand" /> Weekly volume expanded by <b className="text-brand">+14.2%</b> across 4 hub hubs
                </span>
                <span className="text-ink-2">Mean turn-around: 3.4 hrs</span>
              </div>
            </Card>
            <Card>
              <CardHeader title="Fulfilment Rate" subtitle="Live conversion of scheduled vs fulfilled dispatches" action={<span className="rounded-md bg-green-soft px-2 py-0.5 text-[0.76rem] font-semibold text-green">Optimal SLA</span>} />
              <div className="flex justify-center py-3">
                <Ring pct={d.rate.pct} size={190} stroke={18} tone="green" label={`${d.rate.pct}%`} sub={`(${d.rate.done} / ${d.rate.total})`} />
              </div>
              <ul className="mt-3 space-y-2 rounded-xl bg-surface-2 p-4 text-[0.86rem]">
                {d.rate.rows.map(r => (
                  <li key={r.label} className="flex items-center gap-2">
                    <span className="size-2 rounded-full" style={{background: TONE_HEX[r.tone]}} />
                    <span className="flex-1 text-ink-2">{r.label}</span>
                    <b className={r.tone === 'red' ? 'text-red' : ''}>{r.value}</b>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <Card pad={false} className="overflow-hidden">
            <div className="flex items-center gap-3 card-pad">
              <h3 className="text-[1.15rem] font-semibold">Recent Orders</h3>
              <span className="rounded-md bg-muted px-2 py-0.5 text-[0.78rem] font-medium text-ink-2">24 Active</span>
              <Link href="/alerts/orders" className="ml-auto inline-flex items-center gap-1 text-[0.88rem] font-semibold text-brand-deep hover:underline dark:text-brand">
                View All Orders <ArrowRight size={15} />
              </Link>
            </div>
            <OrdersTable orders={d.orders} note={d.note} />
          </Card>
        </div>
      )}
    </>
  );
}
