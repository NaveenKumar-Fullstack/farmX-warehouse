'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ChevronDown} from 'lucide-react';
import {OutlineBtn, Panel, StatTile, StockHeader, StockTabs, recordHref} from '@/components/stock/StockShell';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import type {Ownership} from '@/types';

const MODELS: Ownership[] = ['Vendor-owned (SOR)', 'FarmX-owned', 'Vendor-title (JIT)'];

export default function OwnershipPage() {
  const res = useResource(warehouseRepository.ledger.all);
  const [model, setModel] = useState<'all' | Ownership>('all');
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const sum = (m: Ownership) => d.records.filter(r => r.ownership === m).reduce((t, r) => t + r.onHand, 0);
  const rows = d.records.filter(r => model === 'all' || r.ownership === model);

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Stock by Ownership" title="Stock by Ownership" badge="W4.10" subtitle="Review stock by ownership model." action={<OutlineBtn href="/in-stock/overview">Stock overview</OutlineBtn>} />
      <StockTabs />
      <div className="grid gap-3 sm:grid-cols-3">
        {MODELS.map(m => (
          <button key={m} onClick={() => setModel(model === m ? 'all' : m)} aria-pressed={model === m} className="text-left">
            <StatTile label={m} value={sum(m)} hint="On-hand packs" color="green" />
          </button>
        ))}
      </div>
      <Panel title="Stock by ownership">
        <div className="px-5 pb-5">
          <label className="mb-4 block">
            <span className="mb-1.5 block text-[0.88rem] font-semibold">Ownership model</span>
            <span className="relative inline-block">
              <select value={model} onChange={e => setModel(e.target.value as typeof model)} className="h-10 w-48 appearance-none rounded-lg border border-line-strong bg-surface pr-8 pl-3 text-[0.9rem] outline-none focus:border-brand">
                <option value="all">All</option>
                {MODELS.map(m => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2" />
            </span>
          </label>
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                <tr>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3">Vendor</th>
                  <th className="px-3 py-3">Warehouse</th>
                  <th className="px-3 py-3">Ownership</th>
                  <th className="px-3 py-3">On hand</th>
                  <th className="px-3 py-3">Available</th>
                  <th className="px-3 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(r => (
                  <tr key={r.id}>
                    <td className="px-3 py-3">{r.product}</td>
                    <td className="px-3 py-3">{r.vendor}</td>
                    <td className="px-3 py-3">{r.warehouse}</td>
                    <td className="px-3 py-3">{r.ownership}</td>
                    <td className="px-3 py-3">{fmt(r.onHand)}</td>
                    <td className="px-3 py-3">{fmt(r.available)}</td>
                    <td className="px-3 py-3">
                      <Link href={recordHref(r.id)} className="font-semibold text-[#0f6b47] hover:underline dark:text-green">
                        View batch
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-5 rounded-xl border border-green/30 bg-green-soft px-4 py-3 text-[0.88rem] text-[#166534] dark:text-green">{d.notes.ownership}</p>
        </div>
      </Panel>
    </div>
  );
}
