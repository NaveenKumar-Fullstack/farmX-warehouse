'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowRight, ChevronDown, ChevronRight, TrendingUp, Warehouse} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {ColorDonut, GroupedBars, Ring} from '@/components/charts';
import {DashHero, DashTabs} from '@/components/dashboard/Hero';
import {OrdersTable} from '@/components/dashboard/OrdersTable';
import {Block, DeltaText, minutesText, nf, pctText, useDashScope} from '@/components/dashboard/useDash';
import {ComingSoon} from '@/components/ui/ApiStates';
import {Card, CardHeader, TONE_HEX, TONE_SOFT, TONE_TEXT} from '@/components/ui/primitives';
import {Icon} from '@/components/ui/Icon';
import {cn} from '@/lib/hooks';
import {dashboardRepository as R, type WarehousePerf} from '@/repositories/dashboard.repository';
import type {StatusTone} from '@/types';

const STAGE_TONE: StatusTone[] = ['blue', 'purple', 'amber', 'orange', 'sky', 'green', 'red', 'grey'];
const MIX_COLORS = ['#16a34a', '#2563eb', '#f59e0b', '#ff5a14', '#7c3aed', '#0ea5e9', '#dc2626', '#a3a3a3'];
const ticks = (max: number) => {
  const step = Math.max(5, Math.ceil(max / 6 / 5) * 5);
  return [1, 2, 3, 4, 5, 6].map(i => i * step);
};

export default function FulfilmentPage() {
  const {warehouseId, period} = useDashScope();
  const [tick, setTick] = useState(0);
  const range = {warehouseId, from: period.from, to: period.to};
  const strip = useLoad(sig => R.statusStrip({warehouseId}, {signal: sig}), [warehouseId, tick]);
  const kpis = useLoad(sig => R.fulfilmentKpis({warehouseId}, {signal: sig}), [warehouseId, tick]);
  const trend = useLoad(sig => R.fulfilmentTrend(range, {signal: sig}), [warehouseId, period.from, period.to, tick]);
  const rate = useLoad(sig => R.fulfilmentRate(range, {signal: sig}), [warehouseId, period.from, period.to, tick]);
  const recent = useLoad(sig => R.recentOrders({warehouseId, limit: 8}, {signal: sig}), [warehouseId, tick]);
  const mix = useLoad(sig => R.statusMix(range, {signal: sig}), [warehouseId, period.from, period.to, tick]);
  const perf = useLoad(sig => R.warehousePerformance({from: period.from, to: period.to}, {signal: sig}), [period.from, period.to, tick]);
  return (
    <>
      <DashHero title="Order Fulfilment Dashboard" onRefresh={() => setTick(t => t + 1)} />
      <DashTabs />
      <div className="rise space-y-5">
        <Block s={strip} h="h-28">
          {d => (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
              {d.buckets.map((s, i) => {
                const tone = STAGE_TONE[i % STAGE_TONE.length]!;
                return (
                  <div key={s.key} className={cn('rounded-2xl p-4 text-ink', TONE_SOFT[tone])}>
                    <p className={cn('text-[0.74rem] font-bold tracking-wider uppercase', TONE_TEXT[tone])}>{s.label}</p>
                    <p className="mt-4 text-[1.8rem] leading-none font-bold">{nf(s.count)}</p>
                    <p className={cn('mt-2 text-[0.8rem]', TONE_TEXT[tone])}>{pctText(s.pct)}</p>
                  </div>
                );
              })}
            </div>
          )}
        </Block>

        <div className="grid gap-5 xl:grid-cols-[1.75fr_1fr]">
          <Card>
            <CardHeader
              title="Order Fulfilment Trend"
              subtitle="Daily orders received vs fulfilled"
              action={
                <span className="flex items-center gap-3 rounded-lg bg-surface-2 px-3 py-1.5 text-[0.78rem]">
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-sm bg-green" />
                    Orders
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-sm bg-sky" />
                    Fulfilled
                  </span>
                </span>
              }
            />
            <Block s={trend} h="h-64">
              {d => {
                const data = d.series.map(x => ({label: x.day.slice(5), a: x.orders, b: x.fulfilled}));
                return (
                  <>
                    {data.length ? <GroupedBars data={data} toneA="green" toneB="sky" yTicks={ticks(Math.max(1, ...data.map(x => Math.max(x.a, x.b))))} height={250} /> : <p className="py-10 text-center text-ink-3">No orders in this period.</p>}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-2 px-4 py-2.5 text-[0.84rem]">
                      <span className="flex items-center gap-2">
                        <TrendingUp size={16} className="text-brand" /> {nf(d.totals.orders)} orders · {nf(d.totals.fulfilled)} fulfilled
                        {d.changePct === null ? '' : ` · ${d.changePct >= 0 ? '+' : ''}${d.changePct}% vs previous period`}
                      </span>
                      <span className="text-ink-2">Mean turn-around: {minutesText(d.meanTurnaroundMinutes)}</span>
                    </div>
                  </>
                );
              }}
            </Block>
          </Card>
          <Card>
            <CardHeader title="Fulfilment Rate" subtitle="Due orders dispatched on time" />
            <Block s={rate} h="h-64">
              {r => (
                <>
                  <div className="flex justify-center py-3">
                    <Ring pct={Math.round(r.ratePct ?? 0)} size={190} stroke={18} tone="green" label={pctText(r.ratePct)} sub={`(${nf(r.onTime)} / ${nf(r.due)})`} />
                  </div>
                  <ul className="mt-3 space-y-2 rounded-xl bg-surface-2 p-4 text-[0.86rem]">
                    {(
                      [
                        [`Within ${r.windowHours} h window`, r.segments.withinWindow, 'green'],
                        ['Buffer / pick delay', r.segments.bufferPickDelay, 'amber'],
                        ['Critical', r.segments.critical, 'orange'],
                        ['Late', r.segments.late, 'red'],
                      ] as const
                    ).map(([l, v, tone]) => (
                      <li key={l} className="flex items-center gap-2">
                        <span className="size-2 rounded-full" style={{background: TONE_HEX[tone]}} />
                        <span className="flex-1 text-ink-2">{l}</span>
                        <b className={tone === 'red' ? 'text-red' : ''}>{nf(v)}</b>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Block>
          </Card>
        </div>

        <Card pad={false} className="overflow-hidden">
          <div className="flex items-center gap-3 card-pad">
            <h3 className="text-[1.15rem] font-semibold">Recent Orders</h3>
            {recent.data ? <span className="rounded-md bg-muted px-2 py-0.5 text-[0.78rem] font-medium text-ink-2">{nf(recent.data.activeCount)} Active</span> : null}
            <Link href="/dashboard/order-status" className="ml-auto inline-flex items-center gap-1 text-[0.88rem] font-semibold text-brand-deep hover:underline dark:text-brand">
              View All Orders <ArrowRight size={15} />
            </Link>
          </div>
          <Block s={recent} h="h-48">
            {d => <OrdersTable orders={d.items} />}
          </Block>
        </Card>

        <Block s={kpis} h="h-28">
          {k => (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
              {[
                {id: 'received', label: 'Orders received today', value: nf(k.ordersReceived.today), change: k.ordersReceived.change, icon: 'cart', tone: 'blue' as const, href: '/orders', vs: 'yesterday'},
                {id: 'dispatched', label: 'Dispatched today', value: nf(k.dispatched.today), change: k.dispatched.change, icon: 'truck', tone: 'green' as const, href: '/dispatch', vs: 'yesterday'},
                {id: 'ontime', label: 'On-time dispatch', value: pctText(k.onTimeDispatchPct.today), change: k.onTimeDispatchPct.change, icon: 'clock', tone: 'sky' as const, href: '/dashboard/sla', vs: 'yesterday'},
                {id: 'cycle', label: 'Avg cycle (7 days)', value: minutesText(k.avgCycleMinutes.last7Days), change: k.avgCycleMinutes.change, icon: 'timer', tone: 'purple' as const, href: '/dashboard/sla', vs: 'previous 7 days'},
                {id: 'exceptions', label: 'Open exceptions', value: nf(k.openExceptions.now), change: null, icon: 'warning', tone: 'red' as const, href: '/fulfilment/exceptions', vs: ''},
              ].map(c => (
                <Link key={c.id} href={c.href} className="group rounded-2xl border border-line bg-surface card-pad shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
                  <div className="flex items-center gap-2.5">
                    <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', TONE_SOFT[c.tone])}>
                      <Icon name={c.icon} size={18} />
                    </span>
                    <p className="min-w-0 flex-1 text-[0.9rem] leading-tight font-medium">{c.label}</p>
                    <span className="grid size-6 place-items-center rounded-full bg-surface-2 text-ink-3 transition group-hover:text-brand">
                      <ChevronRight size={14} />
                    </span>
                  </div>
                  <p className="mt-3 text-[1.9rem] leading-none font-bold tracking-tight">{c.value}</p>
                  <div className="mt-2 text-[0.78rem] text-ink-3">{c.id === 'exceptions' ? `${nf(k.openExceptions.openedToday)} opened today` : <DeltaText pct={c.change} vs={c.vs} />}</div>
                </Link>
              ))}
            </div>
          )}
        </Block>

        <div className="grid gap-5 xl:grid-cols-[1fr_1.9fr]">
          <Block s={mix} h="h-72">
            {m => <StatusMix parts={m.slices.map((x, i) => ({label: x.label, value: x.count, color: MIX_COLORS[i % MIX_COLORS.length]!}))} />}
          </Block>
          <Block s={perf} h="h-72">
            {p => <Performance rows={p.items} />}
          </Block>
        </div>
      </div>
    </>
  );
}

function StatusMix({parts}: {parts: {label: string; value: number; color: string}[]}) {
  const total = parts.reduce((t, p) => t + p.value, 0);
  return (
    <Card>
      <CardHeader title="Order Status Overview" />
      <div className="flex justify-center">
        <ColorDonut parts={parts} center={nf(total)} sub="Total Orders" size={190} thickness={28} />
      </div>
      <ul className="mt-4 space-y-2 rounded-xl bg-surface-2 p-4 text-[0.86rem]">
        {parts.map(p => (
          <li key={p.label} className="flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{background: p.color}} />
            <span className="flex-1 text-ink-2">{p.label}</span>
            <b>{nf(p.value)} Orders</b>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Warehouse Performance (warehouse-performance), by warehouse or grouped by type. */
function Performance({rows}: {rows: WarehousePerf[]}) {
  const [view, setView] = useState<'warehouse' | 'type'>('warehouse');
  type Row = {key: string; name: string; type: string; received: number; fulfilled: number; active: number; onTimePct: number | null; otifPct: number | null; cycleHours: number | null};
  const base: Row[] = rows.map(r => ({key: r.warehouseId, name: r.name ?? r.code ?? '—', type: r.type ?? '—', received: r.received, fulfilled: r.fulfilled, active: r.activeOrders, onTimePct: r.onTimePct, otifPct: r.otifPct, cycleHours: r.cycleHours}));
  const shown: Row[] =
    view === 'warehouse'
      ? base
      : [...new Set(base.map(r => r.type))].map(t => {
          const g = base.filter(r => r.type === t);
          return {key: t, name: t, type: t, received: g.reduce((s, r) => s + r.received, 0), fulfilled: g.reduce((s, r) => s + r.fulfilled, 0), active: g.reduce((s, r) => s + r.active, 0), onTimePct: null, otifPct: null, cycleHours: null};
        });
  return (
    <Card pad={false} className="overflow-hidden">
      <div className="flex flex-wrap items-start gap-3 card-pad">
        <div className="flex-1">
          <h3 className="text-[1.15rem] font-semibold">Warehouse Performance</h3>
          <p className="text-[0.84rem] text-ink-3">Throughput and service level across warehouses in scope</p>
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
        <table className="w-full min-w-[900px] text-left text-[0.9rem]">
          <thead className="bg-table-head text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
            <tr>
              <th className="px-4 py-3.5">Warehouse</th>
              <th className="px-3 py-3.5">Type</th>
              <th className="px-3 py-3.5 text-right">Received</th>
              <th className="px-3 py-3.5 text-right">Fulfilled</th>
              <th className="px-3 py-3.5 text-right">Active</th>
              <th className="px-3 py-3.5 text-right">Cycle</th>
              <th className="px-3 py-3.5 text-right">On-time</th>
              <th className="px-3 py-3.5 text-right">OTIF</th>
              <th className="px-3 py-3.5">Order accuracy</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {shown.map(r => (
              <tr key={r.key}>
                <td className="px-4 py-4">
                  <span className="flex items-center gap-2.5 font-semibold">
                    <Warehouse size={17} className="shrink-0 text-ink-3" /> {r.name}
                  </span>
                </td>
                <td className="px-3 py-4">
                  <span className="rounded-md bg-muted px-2 py-0.5 text-[0.76rem] font-semibold">{r.type}</span>
                </td>
                <td className="px-3 py-4 text-right">{nf(r.received)}</td>
                <td className="px-3 py-4 text-right font-semibold text-green">{nf(r.fulfilled)}</td>
                <td className="px-3 py-4 text-right">{nf(r.active)}</td>
                <td className="px-3 py-4 text-right">{r.cycleHours === null ? '—' : `${nf(r.cycleHours, 1)} h`}</td>
                <td className="px-3 py-4 text-right font-bold">{pctText(r.onTimePct)}</td>
                <td className="px-3 py-4 text-right">{pctText(r.otifPct)}</td>
                <td className="px-3 py-4">
                  <ComingSoon />
                </td>
              </tr>
            ))}
            {!shown.length ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-ink-3">
                  No warehouses in scope.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <p className="px-5 py-4 text-[0.84rem] text-ink-2">
        Showing {shown.length} {view === 'type' ? 'groups' : 'warehouses'}
      </p>
    </Card>
  );
}
