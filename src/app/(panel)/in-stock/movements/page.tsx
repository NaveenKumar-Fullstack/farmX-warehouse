'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useMemo, useState} from 'react';
import {ChevronDown} from 'lucide-react';
import {MovementDetails, MovementTable} from '@/components/stock/Movements';
import {OutlineBtn, Panel, StockHeader, StockTabs} from '@/components/stock/StockShell';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import type {StockMovement} from '@/types';

function MovementsView() {
  const params = useSearchParams();
  const res = useResource(warehouseRepository.ledger.all);
  const [type, setType] = useState('all');
  const [batch] = useState(params.get('batch') ?? 'all');
  const [detail, setDetail] = useState<StockMovement | null>(null);
  const d = res.data;
  const types = useMemo(() => [...new Set((d?.movements ?? []).map(m => m.type))], [d]);
  const rows = useMemo(() => (d?.movements ?? []).filter(m => (type === 'all' || m.type === type) && (batch === 'all' || m.batch === batch)).sort((a, b) => b.at.localeCompare(a.at)), [d, type, batch]);
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Stock Movement History" title="Stock Movement History" subtitle="Track every inventory receipt, issue, transfer, return and adjustment." action={<OutlineBtn href="/in-stock/overview">Stock overview</OutlineBtn>} />
      <StockTabs />
      <Panel title="Movement ledger" action={<OutlineBtn href="/in-stock/all">View inventory</OutlineBtn>}>
        <div className="flex flex-wrap items-end gap-4 px-6 pb-4">
          <label className="block">
            <span className="mb-1.5 block text-[0.88rem] font-semibold">Movement type</span>
            <span className="relative block">
              <select value={type} onChange={e => setType(e.target.value)} className="h-10 w-36 appearance-none rounded-lg border border-line-strong bg-surface pr-8 pl-3 text-[0.9rem] outline-none focus:border-brand">
                <option value="all">All</option>
                {types.map(t => (
                  <option key={t}>{t}</option>
                ))}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2" />
            </span>
          </label>
          <p className="pb-2 text-[0.86rem] text-ink-3">{d.notes.movement}</p>
          {batch !== 'all' ? (
            <Link href="/in-stock/movements" className="pb-2 text-[0.84rem] font-semibold text-brand">
              Batch {batch} ✕
            </Link>
          ) : null}
        </div>
        <MovementTable rows={rows} onDetails={setDetail} />
      </Panel>
      <MovementDetails m={detail} onClose={() => setDetail(null)} />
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
