'use client';
import {Building2, LineChart, MoreVertical, Warehouse as WarehouseIcon} from 'lucide-react';
import {Donut, LineArea} from '@/components/charts';
import {DashHero, DashTabs, HeroBadge} from '@/components/dashboard/Hero';
import {KpiCard} from '@/components/dashboard/KpiCard';
import {Card, CardHeader, ErrorState, PageSkeleton, Progress, Table, Td, Th, TONE_BG} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';

const utilTone = (u: number) => (u >= 85 ? 'var(--brand)' : u >= 65 ? 'var(--brand-deep)' : 'var(--green)');

export default function StockPage() {
  const res = useResource(warehouseRepository.stock);
  const d = res.data;
  const total = d?.category.reduce((s, x) => s + x.value, 0) ?? 0;
  const inflow = d?.nodes.reduce((s, n) => s + n.inToday, 0) ?? 0;
  const outflow = d?.nodes.reduce((s, n) => s + n.outToday, 0) ?? 0;

  return (
    <>
      <DashHero badge={<HeroBadge>Inventory intelligence</HeroBadge>} title="Real-time Stock Dashboard" onRefresh={res.retry} />
      <DashTabs />
      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !d ? <PageSkeleton /> : (
        <div className="rise space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {d.kpis.map(k => (
              <KpiCard key={k.id} k={k} inline />
            ))}
          </div>

          <Card pad={false} className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-3 card-pad">
              <h3 className="text-[1.15rem] font-semibold">Node Distribution & Flow</h3>
              <span className="rounded-md bg-blue-soft px-2 py-0.5 text-[0.76rem] font-semibold text-blue">{d.nodes.length} Warehouses active</span>
            </div>
            <Table
              head={
                <tr>
                  <Th>Warehouse / Facility node</Th>
                  <Th className="text-right">Total stock</Th>
                  <Th className="text-right">Physical stock</Th>
                  <Th className="text-right">Accounting stock</Th>
                  <Th className="text-right text-green">In (Today)</Th>
                  <Th className="text-right text-blue">Out (Today)</Th>
                  <Th className="w-56">Storage utilization</Th>
                </tr>
              }>
              {d.nodes.map(n => (
                <tr key={n.id} className="hover:bg-surface-2">
                  <Td>
                    <div className="flex items-center gap-3">
                      <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', n.kind === 'mother' ? 'bg-brand-soft text-brand' : 'bg-blue-soft text-blue')}>
                        {n.kind === 'mother' ? <Building2 size={18} /> : <WarehouseIcon size={18} />}
                      </span>
                      <div>
                        <p className="text-[0.98rem] font-medium">{n.name}</p>
                        <p className="text-[0.78rem] text-ink-3">
                          {n.location} • {n.zone}
                        </p>
                      </div>
                    </div>
                  </Td>
                  <Td className="text-right text-[0.98rem] font-semibold">{fmt(n.totalStock)}</Td>
                  <Td className="text-right font-medium text-green">{fmt(n.available)}</Td>
                  <Td className="text-right text-ink-2">{fmt(n.reserved)}</Td>
                  <Td className="text-right font-semibold text-green">{fmt(n.inToday)}</Td>
                  <Td className="text-right font-semibold text-blue">{fmt(n.outToday)}</Td>
                  <Td>
                    <div className="flex items-center gap-3">
                      <Progress value={n.utilization} color={utilTone(n.utilization)} className="flex-1" />
                      <span className="w-9 text-right text-[0.82rem] font-semibold">{n.utilization}%</span>
                    </div>
                  </Td>
                </tr>
              ))}
            </Table>
            <div className="flex flex-wrap items-center justify-between gap-2 bg-table-head px-5 py-3 text-[0.82rem] text-ink-2">
              <span>
                Showing <b>{d.nodes.length} of {d.nodes.length}</b> storage installations • Automated live sync every 30s
              </span>
              <span>
                Active Inflow: <b className="text-green">{fmt(inflow)}</b> • Active Outflow: <b className="text-blue">{fmt(outflow)}</b> • Net Accumulation: <b className="text-brand">+{fmt(inflow - outflow)}</b>
              </span>
            </div>
          </Card>

          <div className="grid gap-5 xl:grid-cols-2">
            <Card>
              <CardHeader title="Stock by Category" subtitle="Breakdown across 4 operational verticals" action={<MoreVertical size={18} className="text-ink-3" />} />
              <div className="flex flex-col items-center gap-6 sm:flex-row">
                <Donut slices={d.category} center={fmt(total)} sub="TOTAL UNITS" size={176} thickness={26} />
                <ul className="w-full space-y-4">
                  {d.category.map(c => (
                    <li key={c.label} className="flex items-center gap-3">
                      <span className={cn('size-3 rounded-full', TONE_BG[c.tone])} />
                      <span className="flex-1 font-medium">{c.label}</span>
                      <span className="text-right">
                        <b className="block">{Math.round((c.value / total) * 100)}%</b>
                        <span className="text-[0.76rem] text-ink-3">{fmt(c.value)} u</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-5 flex items-center justify-between rounded-xl bg-blue-soft px-4 py-2.5 text-[0.84rem]">
                <span className="text-ink-2">Controlled Cold-Storage: 44% (Vaccine + Med)</span>
                <span className="font-semibold text-blue">Sensors Normal</span>
              </div>
            </Card>
            <Card>
              <CardHeader
                title="Stock Trend (Units)"
                subtitle="Daily warehouse aggregation reaching peak 1.24L units"
                icon={<span className="grid size-8 place-items-center rounded-lg bg-orange-soft text-orange"><LineChart size={16} /></span>}
                action={
                  <span className="flex items-center gap-1.5 text-[0.8rem] font-medium">
                    <span className="size-2.5 rounded-full bg-green" /> Aggregated Stock
                  </span>
                }
              />
              <LineArea data={d.trend} yTicks={[0.8, 1.0, 1.2, 1.4]} format={v => (v < 1 ? `${Math.round(v * 100)}K` : `${v.toFixed(1)}L`)} area={false} height={250} />
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
