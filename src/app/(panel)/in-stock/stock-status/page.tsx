'use client';
import Link from 'next/link';
import {OutlineBtn, Panel, StatTile, StockHeader, StockTabs} from '@/components/stock/StockShell';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {fmt, useResource} from '@/lib/hooks';
import {ledgerTotals} from '@/repositories/ledger.repository';
import {warehouseRepository} from '@/repositories/warehouse.repository';

const COLS = [
  {k: 'available', label: 'Available', color: '#0f8a5f'},
  {k: 'reserved', label: 'Reserved', color: '#2563eb'},
  {k: 'qcHold', label: 'QC hold', color: '#f59e0b'},
  {k: 'damaged', label: 'Damaged', color: '#dc2626'},
  {k: 'quarantined', label: 'Quarantined', color: '#b91c1c'},
] as const;

export default function StockStatusPage() {
  const res = useResource(warehouseRepository.ledger.all);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const all = ledgerTotals(d.records);
  const rows = d.warehouses.map(w => ({w, ...ledgerTotals(d.records.filter(r => r.warehouse === w))}));

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Stock Status" title="Stock Status" subtitle="How every pack on hand is allocated, by warehouse." action={<OutlineBtn href="/in-stock/all">All stock</OutlineBtn>} />
      <StockTabs />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {COLS.map(c => (
          <StatTile key={c.k} label={c.label} value={all[c.k]} hint={`${((all[c.k] / all.onHand) * 100).toFixed(1)}% of on-hand`} color={c.k === 'available' ? 'green' : c.k === 'reserved' ? 'blue' : c.k === 'qcHold' ? 'orange' : 'red'} />
        ))}
      </div>
      <Panel title="Status by warehouse">
        <div className="space-y-5 px-5 pb-5">
          {rows.map(r => (
            <div key={r.w}>
              <div className="mb-1.5 flex items-center justify-between text-[0.9rem]">
                <Link href={`/in-stock/all?warehouse=${encodeURIComponent(r.w)}`} className="font-semibold hover:text-brand">
                  {r.w}
                </Link>
                <span className="text-ink-2">{fmt(r.onHand)} on hand</span>
              </div>
              <div className="flex h-4 overflow-hidden rounded-full bg-muted">
                {COLS.map(c => (r[c.k] ? <div key={c.k} title={`${c.label}: ${r[c.k]}`} style={{width: `${(r[c.k] / r.onHand) * 100}%`, background: c.color}} /> : null))}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[0.78rem] text-ink-2">
                {COLS.filter(c => r[c.k]).map(c => (
                  <span key={c.k} className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full" style={{background: c.color}} /> {c.label} {fmt(r[c.k])}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
