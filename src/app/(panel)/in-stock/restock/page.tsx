'use client';
import {useState} from 'react';
import {OutlineBtn, Panel, RestockDialog, StatTile, StockHeader, StockTabs} from '@/components/stock/StockShell';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import type {StockRecord} from '@/types';

/** Suggested order = one month of use + minimum buffer − what is available now. */
const suggestion = (r: StockRecord) => Math.max(r.monthlyUse + r.minimum - r.available, 0);

export default function MonthlyRestockPage() {
  const res = useResource(warehouseRepository.ledger.all);
  const [plan, setPlan] = useState<StockRecord | null>(null);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const month = new Date(Date.now() + 15 * 864e5).toLocaleDateString('en-IN', {month: 'long', year: 'numeric'});
  const rows = d.records.map(r => ({r, need: suggestion(r), plan: d.plans.find(p => p.recordId === r.id)})).sort((a, b) => b.need - a.need);
  const total = rows.reduce((t, x) => t + x.need, 0);
  const planned = rows.reduce((t, x) => t + (x.plan?.qty ?? 0), 0);

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Monthly Restock" title="Monthly Restock" subtitle={`Suggested replenishment for ${month}, from average monthly use and minimum levels.`} action={<OutlineBtn href="/in-stock/low-stock">Low stock</OutlineBtn>} />
      <StockTabs />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label="Suggested packs" value={total} hint="Across all warehouses" color="orange" />
        <StatTile label="Planned on POs" value={planned} hint={`${d.plans.length} restock POs`} color="green" />
        <StatTile label="Still to plan" value={Math.max(total - planned, 0)} hint="Packs without a PO" color="red" />
      </div>
      <Panel title="Restock plan">
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-[0.9rem]">
            <thead className="bg-surface-2 text-[0.86rem] font-semibold">
              <tr>
                <th className="px-3 py-3 pl-5">Product</th>
                <th className="px-3 py-3">Warehouse</th>
                <th className="px-3 py-3 text-right">Monthly use</th>
                <th className="px-3 py-3 text-right">Available</th>
                <th className="px-3 py-3 text-right">Minimum</th>
                <th className="px-3 py-3 text-right">Suggested</th>
                <th className="px-3 py-3 pr-5">PO</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map(({r, need, plan: p}) => (
                <tr key={r.id}>
                  <td className="px-3 py-3.5 pl-5 font-semibold">{r.product}</td>
                  <td className="px-3 py-3.5">{r.warehouse}</td>
                  <td className="px-3 py-3.5 text-right">{fmt(r.monthlyUse)}</td>
                  <td className="px-3 py-3.5 text-right">{fmt(r.available)}</td>
                  <td className="px-3 py-3.5 text-right">{fmt(r.minimum)}</td>
                  <td className={cn('px-3 py-3.5 text-right font-bold', need ? 'text-[#ea6a0c]' : 'text-ink-3')}>{fmt(need)}</td>
                  <td className="px-3 py-3.5 pr-5">{p ? <span className="text-[0.86rem] font-semibold text-green">{p.po} · {fmt(p.qty)}</span> : need ? <OutlineBtn onClick={() => setPlan(r)}>Create PO</OutlineBtn> : <span className="text-[0.84rem] text-ink-3">Covered</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <RestockDialog record={plan} onClose={() => setPlan(null)} onDone={() => (setPlan(null), res.retry())} />
    </div>
  );
}
