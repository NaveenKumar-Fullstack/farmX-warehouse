'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowRight, ArrowUp, ChevronDown, ChevronRight, TrendingUp, Warehouse} from 'lucide-react';
import {ColorDonut, GroupedBars, Ring} from '@/components/charts';
import {DashHero, DashTabs, HeroBadge} from '@/components/dashboard/Hero';
import {OrdersTable} from '@/components/dashboard/OrdersTable';
import {Card, CardHeader, ErrorState, PageSkeleton, TONE_HEX, TONE_SOFT, TONE_TEXT} from '@/components/ui/primitives';
import {Icon} from '@/components/ui/Icon';
import {cn, fmt, useResource} from '@/lib/hooks';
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

          <div className="grid gap-5 xl:grid-cols-[1.75fr_1fr]">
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

          {/* More fulfilment insight (not in the Figma frame): KPIs, status mix, warehouse performance. */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {d.kpis.map(k => (
              <Link key={k.id} href={k.href} className="group rounded-2xl border border-line bg-surface card-pad shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
                <div className="flex items-center gap-2.5">
                  <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', TONE_SOFT[k.tone])}>
                    <Icon name={k.icon} size={18} />
                  </span>
                  <p className="min-w-0 flex-1 text-[0.9rem] leading-tight font-medium">{k.label}</p>
                  <span className="grid size-6 place-items-center rounded-full bg-surface-2 text-ink-3 transition group-hover:text-brand">
                    <ChevronRight size={14} />
                  </span>
                </div>
                <p className="mt-3 text-[1.9rem] leading-none font-bold tracking-tight">{k.value}</p>
                <p className="mt-2 flex items-center gap-1 text-[0.78rem] text-ink-3">
                  <ArrowUp size={13} className="text-green" /> <b className="font-semibold text-green">{k.delta}</b> {k.hint}
                </p>
              </Link>
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-[1fr_1.9fr]">
            <StatusMix parts={d.statusMix} />
            <Performance rows={d.performance} />
          </div>
        </div>
      )}
    </>
  );
}

function StatusMix({parts}: {parts: {label: string; value: number; color: string}[]}) {
  const total = parts.reduce((t, p) => t + p.value, 0);
  return (
    <Card>
      <CardHeader title="Order Status Overview" />
      <div className="flex justify-center">
        <ColorDonut parts={parts} center={fmt(total)} sub="Total Orders" size={190} thickness={28} />
      </div>
      <ul className="mt-4 space-y-2 rounded-xl bg-surface-2 p-4 text-[0.86rem]">
        {parts.map(p => (
          <li key={p.label} className="flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{background: p.color}} />
            <span className="flex-1 text-ink-2">{p.label}</span>
            <b style={p.label === 'Delivered' ? {color: p.color} : undefined}>{fmt(p.value)} Orders</b>
          </li>
        ))}
      </ul>
    </Card>
  );
}

type PerfRow = {name: string; type: string; total: number; fulfilled: number; pending: number; avgHrs: number};

/** Warehouse Performance, by warehouse or grouped by type. */
function Performance({rows}: {rows: PerfRow[]}) {
  const [view, setView] = useState<'warehouse' | 'type'>('warehouse');
  const shown: PerfRow[] =
    view === 'warehouse'
      ? rows
      : [...new Set(rows.map(r => r.type))].map(t => {
          const g = rows.filter(r => r.type === t);
          const total = g.reduce((s, r) => s + r.total, 0);
          return {
            name: t === 'Central' ? 'Central warehouses' : 'C&F warehouses',
            type: t,
            total,
            fulfilled: g.reduce((s, r) => s + r.fulfilled, 0),
            pending: g.reduce((s, r) => s + r.pending, 0),
            avgHrs: Number((g.reduce((s, r) => s + r.avgHrs * r.total, 0) / total).toFixed(1)),
          };
        });
  return (
    <Card pad={false} className="overflow-hidden">
      <div className="flex flex-wrap items-start gap-3 card-pad">
        <div className="flex-1">
          <h3 className="text-[1.15rem] font-semibold">Warehouse Performance</h3>
          <p className="text-[0.84rem] text-ink-3">Real-time throughput and status across nodal facilities</p>
        </div>
        <label className="flex items-center gap-2 text-[0.86rem] text-ink-2">
          View By :
          <span className="relative">
            <select value={view} onChange={e => setView(e.target.value as typeof view)} className="h-9 appearance-none rounded-lg bg-blue-soft pr-8 pl-3 font-semibold text-ink outline-none">
              <option value="warehouse">Warehouse</option>
              <option value="type">Type</option>
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2" />
          </span>
        </label>
      </div>
      <div className="thin-scroll overflow-x-auto px-3">
        <table className="w-full min-w-[760px] text-left text-[0.9rem]">
          <thead className="bg-table-head text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
            <tr>
              <th className="px-4 py-3.5">Warehouse</th>
              <th className="px-3 py-3.5">Type</th>
              <th className="px-3 py-3.5 text-right">Total Orders</th>
              <th className="px-3 py-3.5 text-right">Fulfilled</th>
              <th className="px-3 py-3.5 text-right">Pending</th>
              <th className="px-3 py-3.5 text-right">Avg. Fulfilment Time</th>
              <th className="px-3 py-3.5 text-right">Fulfilment Rate</th>
              <th className="px-3 py-3.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {shown.map(r => {
              const rate = (r.fulfilled / r.total) * 100;
              const ok = rate >= 95;
              return (
                <tr key={r.name}>
                  <td className="px-4 py-4">
                    <span className="flex items-center gap-2.5 font-semibold">
                      <Warehouse size={17} className="shrink-0 text-ink-3" /> {r.name}
                    </span>
                  </td>
                  <td className="px-3 py-4">
                    <span className={cn('rounded-md px-2 py-0.5 text-[0.76rem] font-semibold', r.type === 'Central' ? 'bg-green-soft text-green' : 'bg-orange-soft text-[#c2410c] dark:text-orange')}>{r.type}</span>
                  </td>
                  <td className="px-3 py-4 text-right">{fmt(r.total)}</td>
                  <td className="px-3 py-4 text-right font-semibold text-green">{fmt(r.fulfilled)}</td>
                  <td className="px-3 py-4 text-right">{fmt(r.pending)}</td>
                  <td className="px-3 py-4 text-right">{r.avgHrs} hrs</td>
                  <td className="px-3 py-4 text-right font-bold">{rate.toFixed(1)}%</td>
                  <td className="px-3 py-4">
                    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.78rem] font-semibold whitespace-nowrap', ok ? 'bg-green-soft text-green' : 'bg-amber-soft text-[#b45309]')}>
                      <span className={cn('size-1.5 rounded-full', ok ? 'bg-green' : 'bg-amber')} /> {ok ? 'On Track' : 'At Risk'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="px-5 py-4 text-[0.84rem] text-ink-2">
        Showing {shown.length} of {shown.length} active fulfillment {view === 'type' ? 'groups' : 'hubs'}
      </p>
    </Card>
  );
}
