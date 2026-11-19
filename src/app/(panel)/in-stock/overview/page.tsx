'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ColorDonut} from '@/components/charts';
import {OutlineBtn, Panel, RestockDialog, StatTile, StockHeader, StockTabs} from '@/components/stock/StockShell';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {fmt, useResource} from '@/lib/hooks';
import {ledgerTotals} from '@/repositories/ledger.repository';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import type {StockRecord} from '@/types';

export default function StockOverviewPage() {
  const res = useResource(warehouseRepository.ledger.all);
  const [plan, setPlan] = useState<StockRecord | null>(null);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const t = ledgerTotals(d.records);
  const blocked = t.damaged + t.quarantined;
  const byWh = d.warehouses
    .map(w => ({w, ...ledgerTotals(d.records.filter(r => r.warehouse === w))}))
    .sort((a, b) => b.onHand - a.onHand);
  const alerts = d.records.filter(r => r.available < r.minimum);
  const planned = new Set(d.plans.map(p => p.recordId));
  const parts = [
    {label: 'Available', value: t.available, color: '#0f8a5f'},
    {label: 'Reserved', value: t.reserved, color: '#2563eb'},
    {label: 'QC hold', value: t.qcHold, color: '#f59e0b'},
    {label: 'Blocked', value: blocked, color: '#dc2626'},
  ];

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Stock Overview" title="Stock Overview" badge="W4.01" subtitle="View stock by warehouse and stock status." action={<Button href="/in-stock/all">View all stock</Button>} />
      <StockTabs />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <StatTile label="On-hand stock" value={t.onHand} hint="Total physical packs" color="green" />
        <StatTile label="Available" value={t.available} hint="Ready for orders" color="green" />
        <StatTile label="Reserved" value={t.reserved} hint="Customer orders" color="blue" />
        <StatTile label="QC hold" value={t.qcHold} hint="Awaiting release" color="orange" />
        <StatTile label="Damaged" value={t.damaged} hint="Not sellable" color="red" />
        <StatTile label="Quarantined" value={t.quarantined} hint="Blocked stock" color="red" />
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.75fr_1fr]">
        <Panel title="Warehouse stock" action={<OutlineBtn href="/in-stock/all">View all stock</OutlineBtn>}>
          <div className="thin-scroll overflow-x-auto px-5 pb-5">
            <table className="w-full min-w-[560px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                <tr>
                  <th className="px-3 py-3">Warehouse</th>
                  <th className="px-3 py-3">On hand</th>
                  <th className="px-3 py-3">Available</th>
                  <th className="px-3 py-3">Reserved</th>
                  <th className="w-[30%] px-3 py-3">Share of stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {byWh.map(w => (
                  <tr key={w.w}>
                    <td className="px-3 py-3">
                      <Link href={`/in-stock/all?warehouse=${encodeURIComponent(w.w)}`} className="font-semibold text-[#0f8a5f] hover:underline dark:text-green">
                        {w.w}
                      </Link>
                    </td>
                    <td className="px-3 py-3">{fmt(w.onHand)}</td>
                    <td className="px-3 py-3">{fmt(w.available)}</td>
                    <td className="px-3 py-3">{fmt(w.reserved)}</td>
                    <td className="px-3 py-3">
                      <div className="h-2 rounded-full bg-muted" title={`${((w.onHand / t.onHand) * 100).toFixed(1)}%`}>
                        <div className="h-full min-w-1.5 rounded-full bg-[#0f8a5f]" style={{width: `${(w.onHand / t.onHand) * 100}%`}} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel title="Stock status">
          <div className="flex justify-center px-5">
            <ColorDonut parts={parts} center={fmt(t.onHand)} sub="On hand" size={170} thickness={22} />
          </div>
          <ul className="mx-5 mt-4 mb-5 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-line pt-3 text-[0.86rem]">
            {parts.map(p => (
              <li key={p.label} className="flex items-center gap-2">
                <span className="size-2.5 rounded-full" style={{background: p.color}} />
                {p.label} {fmt(p.value)}
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel title="Stock alerts and next actions" action={<OutlineBtn href="/in-stock/low-stock">View depletion alerts</OutlineBtn>}>
        <div className="thin-scroll overflow-x-auto px-5 pb-5">
          <table className="w-full min-w-[620px] text-left text-[0.9rem]">
            <thead className="bg-surface-2 text-[0.86rem] font-semibold">
              <tr>
                <th className="px-3 py-3">Product</th>
                <th className="px-3 py-3">Warehouse</th>
                <th className="px-3 py-3">Available</th>
                <th className="px-3 py-3">Minimum</th>
                <th className="px-3 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {alerts.length ? (
                alerts.map(r => (
                  <tr key={r.id}>
                    <td className="px-3 py-3">{r.product}</td>
                    <td className="px-3 py-3">{r.warehouse}</td>
                    <td className="px-3 py-3 font-semibold text-red">{fmt(r.available)}</td>
                    <td className="px-3 py-3">{fmt(r.minimum)}</td>
                    <td className="px-3 py-3">{planned.has(r.id) ? <span className="text-[0.86rem] font-semibold text-green">Restock planned ✓</span> : <OutlineBtn onClick={() => setPlan(r)}>Plan restock</OutlineBtn>}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-ink-2">
                    Every warehouse is above its minimum stock.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
      <RestockDialog record={plan} onClose={() => setPlan(null)} onDone={() => (setPlan(null), res.retry())} />
    </div>
  );
}
