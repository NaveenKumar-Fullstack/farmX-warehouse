'use client';
import Link from 'next/link';
import {useState} from 'react';
import {OutlineBtn, Panel, RestockDialog, StatTile, StockHeader, StockTabs, recordHref} from '@/components/stock/StockShell';
import {EmptyState, ErrorState, PageSkeleton, Progress} from '@/components/ui/primitives';
import {fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import type {StockRecord} from '@/types';

export default function LowStockPage() {
  const res = useResource(warehouseRepository.ledger.all);
  const [plan, setPlan] = useState<StockRecord | null>(null);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const low = d.records.filter(r => r.available < r.minimum).sort((a, b) => a.available / a.minimum - b.available / b.minimum);
  const plans = new Map(d.plans.map(p => [p.recordId, p]));
  const daysLeft = (r: StockRecord) => (r.monthlyUse ? Math.floor((r.available / r.monthlyUse) * 30) : Infinity);

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Low Stock" title="Low Stock" subtitle="Batches below their minimum level, most urgent first." action={<OutlineBtn href="/in-stock/restock">Monthly restock</OutlineBtn>} />
      <StockTabs />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label="Below minimum" value={low.length} hint="Warehouse × batch records" color="red" />
        <StatTile label="Out of stock" value={low.filter(r => r.available <= 0).length} hint="Zero available packs" color="red" />
        <StatTile label="Restock planned" value={low.filter(r => plans.has(r.id)).length} hint="POs raised" color="green" />
      </div>
      <Panel title="Depletion alerts">
        {low.length ? (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                <tr>
                  <th className="px-3 py-3 pl-5">Product</th>
                  <th className="px-3 py-3">Warehouse</th>
                  <th className="px-3 py-3">Available / minimum</th>
                  <th className="px-3 py-3">Cover</th>
                  <th className="px-3 py-3 pr-5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {low.map(r => {
                  const p = plans.get(r.id);
                  return (
                    <tr key={r.id}>
                      <td className="px-3 py-3.5 pl-5">
                        <Link href={recordHref(r.id)} className="font-semibold hover:text-brand">
                          {r.product}
                        </Link>
                        <span className="block text-[0.8rem] text-ink-3">{r.batch}</span>
                      </td>
                      <td className="px-3 py-3.5">{r.warehouse}</td>
                      <td className="w-56 px-3 py-3.5">
                        <span className="text-[0.86rem]">
                          <b className="text-red">{fmt(r.available)}</b> / {fmt(r.minimum)}
                        </span>
                        <Progress value={(r.available / r.minimum) * 100} tone="red" className="mt-1" />
                      </td>
                      <td className="px-3 py-3.5 font-semibold">{r.available <= 0 ? <span className="text-red">Stocked out</span> : `${daysLeft(r)} days`}</td>
                      <td className="px-3 py-3.5 pr-5">{p ? <span className="text-[0.86rem] font-semibold text-green">{p.po} · {fmt(p.qty)} packs</span> : <OutlineBtn onClick={() => setPlan(r)}>Plan restock</OutlineBtn>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="Nothing below minimum" />
        )}
      </Panel>
      <RestockDialog record={plan} onClose={() => setPlan(null)} onDone={() => (setPlan(null), res.retry())} />
    </div>
  );
}
