'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useMemo, useState} from 'react';
import {OutlineBtn, Panel, StockHeader, StockTabs, recordHref} from '@/components/stock/StockShell';
import {EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import type {StockMovement} from '@/types';

const TYPES: StockMovement['type'][] = ['Received', 'Put-away', 'Reserved', 'Picked', 'Released', 'QC hold', 'Quarantined', 'Transfer', 'Adjustment'];

function MovementsView() {
  const params = useSearchParams();
  const res = useResource(warehouseRepository.ledger.all);
  const [batch, setBatch] = useState(params.get('batch') ?? 'all');
  const [type, setType] = useState('all');
  const d = res.data;
  const rows = useMemo(() => (d?.movements ?? []).filter(m => (batch === 'all' || m.batch === batch) && (type === 'all' || m.type === type)).sort((a, b) => b.at.localeCompare(a.at)), [d, batch, type]);
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const batches = [...new Set(d.records.map(r => r.batch))];
  const exportCsv = () => {
    const csv = [['When', 'Type', 'Product', 'Batch', 'Warehouse', 'Qty', 'Reference', 'By'], ...rows.map(m => [m.at, m.type, m.product, m.batch, m.warehouse, m.qty, m.ref, m.by])].map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
    Object.assign(document.createElement('a'), {href: url, download: 'farmx-stock-movements.csv'}).click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Movements" title="Stock Movements" subtitle="Every receipt, put-away, reservation, pick and adjustment, newest first." action={<OutlineBtn onClick={exportCsv}>Export CSV</OutlineBtn>} />
      <StockTabs />
      <Panel
        title={`Movement log (${rows.length})`}
        action={
          <div className="flex flex-wrap gap-2">
            <select value={batch} onChange={e => setBatch(e.target.value)} aria-label="Batch" className="h-9 rounded-lg border border-line-strong bg-surface px-2 text-[0.86rem]">
              <option value="all">All batches</option>
              {batches.map(b => (
                <option key={b}>{b}</option>
              ))}
            </select>
            <select value={type} onChange={e => setType(e.target.value)} aria-label="Movement type" className="h-9 rounded-lg border border-line-strong bg-surface px-2 text-[0.86rem]">
              <option value="all">All types</option>
              {TYPES.map(t => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
        }>
        {rows.length ? (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                <tr>
                  <th className="px-3 py-3 pl-5">When</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3">Product / batch</th>
                  <th className="px-3 py-3">Warehouse</th>
                  <th className="px-3 py-3 text-right">Qty</th>
                  <th className="px-3 py-3">Reference</th>
                  <th className="px-3 py-3 pr-5">By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(m => (
                  <tr key={m.id}>
                    <td className="px-3 py-3 pl-5 whitespace-nowrap text-ink-2">{m.at}</td>
                    <td className="px-3 py-3">
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[0.78rem] font-semibold">{m.type}</span>
                    </td>
                    <td className="px-3 py-3">
                      <Link href={recordHref(m.recordId)} className="font-semibold hover:text-brand">
                        {m.product}
                      </Link>
                      <span className="block text-[0.8rem] text-ink-3">{m.batch}</span>
                    </td>
                    <td className="px-3 py-3">{m.warehouse}</td>
                    <td className={cn('px-3 py-3 text-right font-mono font-semibold', m.qty < 0 ? 'text-red' : 'text-green')}>
                      {m.qty > 0 ? '+' : ''}
                      {fmt(m.qty)}
                    </td>
                    <td className="px-3 py-3 text-ink-2">{m.ref}</td>
                    <td className="px-3 py-3 pr-5 text-ink-2">{m.by}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No movements match" />
        )}
      </Panel>
    </div>
  );
}

export default function MovementsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MovementsView />
    </Suspense>
  );
}
