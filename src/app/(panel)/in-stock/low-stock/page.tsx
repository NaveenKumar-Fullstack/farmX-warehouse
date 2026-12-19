'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useState} from 'react';
import {AlertTriangle, ClipboardList, PackagePlus, PackageX} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {nf, useDashScope} from '@/components/dashboard/useDash';
import {Chips, ListState, orangeBtn, RefillCard, RefillHeader, RefillModal, RefillRowsTable, RefillTabs, REQUEST_KEY, SearchBox, SmallBtn, StatCard, useDebounced, useRefillSelection} from '@/components/refill/RefillKit';
import {PageNav} from '@/components/stock/PageNav';
import {productHref} from '@/components/stock/StockShell';
import {refillRepository as repo} from '@/repositories/refill.repository';
import {stockRepository, type Alert} from '@/repositories/stock.repository';
import {useCan} from '@/store/shell';

const TYPES = [
  {key: 'all', label: 'All alerts'},
  {key: 'low', label: 'Low stock'},
  {key: 'out', label: 'Out of stock'},
] as const;

/** W4.06 Low Stock Alerts: SKUs at or below their minimum (stock/alerts), with the suggested refill. */
export default function LowStockAlertsPage() {
  const router = useRouter();
  const {warehouseId} = useDashScope();
  const allowed = useCan()(REQUEST_KEY);
  const [type, setType] = useState<(typeof TYPES)[number]['key']>('all');
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [row, setRow] = useState<Alert | null>(null);
  const selection = useRefillSelection();
  useEffect(() => setPage(1), [type, q, warehouseId]);

  const kpis = useLoad(signal => stockRepository.alertKpis(warehouseId, {signal}), [warehouseId]);
  const reqs = useLoad(signal => repo.kpis({warehouseId}, {signal}), [warehouseId]);
  const list = useLoad(signal => stockRepository.alerts({type, warehouseId, q}, page, limit, {signal}), [type, warehouseId, q, page, limit]);
  const rows = list.data?.items ?? [];
  const k = kpis.data;
  const kFail = kpis.status === 'error';
  const start = () => {
    const href = selection.start();
    if (href) router.push(href);
  };

  return (
    <div className="rise space-y-5">
      <RefillHeader
        title="Low Stock Alerts"
        subtitle="Products at or below their minimum level, with the quantity needed to reach target."
        actions={
          allowed ? (
            <button type="button" onClick={start} className={orangeBtn}>
              {selection.picked.size ? `Request refill for ${selection.picked.size} selected` : 'Create refill request'}
            </button>
          ) : null
        }
      />
      <RefillTabs />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={AlertTriangle} tone="amber" label="Low stock" value={k && nf(k.lowStock)} hint={k?.lowStockLabel} failed={kFail} />
        <StatCard icon={PackageX} tone="red" label="Out of stock" value={k && nf(k.outOfStock)} hint={k?.outOfStockLabel} failed={kFail} />
        <StatCard icon={PackagePlus} tone="orange" label="Suggested restock" value={k && nf(k.suggestedRestock)} hint={k?.suggestedLabel} failed={kFail} />
        <StatCard icon={ClipboardList} tone="blue" label="Requests under review" value={reqs.data && nf(reqs.data.requests.underReview)} hint="This month, waiting for approval" failed={reqs.status === 'error'} />
      </div>
      <RefillCard title="Low-stock refill recommendations">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Chips tabs={TYPES} value={type} onChange={setType} label="Alert type" />
          <SearchBox value={text} onChange={setText} placeholder="Search product or SKU" />
        </div>
        <ListState res={list} rows={rows.length} empty={q ? {title: 'No matching alert', body: 'Try another product name or SKU.'} : {title: 'No depletion alert', body: 'Every product with a reorder level is above its minimum. Levels are set in Reorder Rules.'}}>
          <RefillRowsTable rows={rows} selection={allowed ? selection : undefined} action={r => (allowed ? <SmallBtn onClick={() => setRow(r)}>Request refill</SmallBtn> : <SmallBtn arrow href={productHref(r.product.variantId)}>View stock</SmallBtn>)} />
        </ListState>
        {list.data && list.status !== 'error' ? <PageNav meta={list.data.meta} page={page} limit={limit} rows={rows.length} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} /> : null}
      </RefillCard>
      <RefillModal row={row} onClose={() => setRow(null)} onDone={r => router.push(`/in-stock/restock/requests?id=${r.id}`)} />
    </div>
  );
}
