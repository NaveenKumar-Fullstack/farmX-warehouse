'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useState} from 'react';
import {useLoad} from '@/api/useOp';
import {nf, useDashScope} from '@/components/dashboard/useDash';
import {dayText, ListState, monthText, orangeBtn, ProductCell, RefillCard, RefillDialog, RefillHeader, RefillModal, RefillRowsTable, RefillTabs, REQUEST_KEY, SearchBox, SmallBtn, useDebounced, useRefillSelection, warehouseText} from '@/components/refill/RefillKit';
import {PageNav} from '@/components/stock/PageNav';
import {ApiErrorState, Skeleton} from '@/components/ui/ApiStates';
import {addDays, istToday} from '@/lib/dateRange';
import {refillRepository as repo} from '@/repositories/refill.repository';
import {stockRepository, type Alert} from '@/repositories/stock.repository';
import {useCan} from '@/store/shell';

/** Plan line review: issues of the last 3 months, inbound, lead time (stock/restock-plan/item). */
function PlanReview({row}: {row: Alert}) {
  const res = useLoad(signal => repo.planItem(row.warehouse.id, row.product.variantId, {signal}), [row]);
  const d = res.data;
  if (res.status === 'error') return <ApiErrorState error={res.error} onRetry={res.retry} className="border-0 shadow-none" />;
  if (!d) return <Skeleton className="h-56 w-full" />;
  const max = Math.max(1, ...d.issuedLast3Months.map(m => m.units));
  return (
    <div className="space-y-5">
      <ProductCell name={row.product.name} sku={row.product.sku} />
      <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {(
          [
            ['Available', nf(d.available)],
            ['Minimum', nf(d.minimum)],
            ['Target', nf(d.target)],
            ['Open inbound', nf(d.inbound)],
            ['Suggested', nf(d.suggested)],
            ['Average monthly issue', nf(d.avgMonthlyIssue)],
            ['Supplier lead time', d.leadTimeDays === null ? '—' : `${d.leadTimeDays} days`],
            ['Preferred vendor', row.vendor?.name ?? '—'],
            ['Arrives if ordered today', d.leadTimeDays === null ? '—' : dayText(addDays(istToday(), d.leadTimeDays))],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="min-w-0 rounded-xl bg-muted px-3 py-2.5">
            <dt className="text-[0.72rem] text-ink-2">{k}</dt>
            <dd className="mt-0.5 text-[0.95rem] font-bold break-words">{v}</dd>
          </div>
        ))}
      </dl>
      <div>
        <p className="mb-2 text-[0.8rem] font-semibold">Units issued, last 3 months</p>
        {d.issuedLast3Months.length ? (
          <ul className="space-y-2">
            {d.issuedLast3Months.map(m => (
              <li key={m.month} className="flex items-center gap-3 text-[0.8rem]">
                <span className="w-20 shrink-0 text-ink-2">{monthText(m.month)}</span>
                <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-brand" style={{width: `${(m.units / max) * 100}%`}} />
                </span>
                <b className="w-16 shrink-0 text-right tabular-nums">{nf(m.units)}</b>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[0.82rem] text-ink-3">Nothing was issued from {warehouseText(row.warehouse)} in the last 3 months.</p>
        )}
      </div>
    </div>
  );
}

/** W4.07 Monthly Restock List: every SKU whose available + inbound stock is under target (stock/restock-plan). */
export default function MonthlyRestockListPage() {
  const router = useRouter();
  const {warehouseId} = useDashScope();
  const allowed = useCan()(REQUEST_KEY);
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const [vendorId, setVendorId] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [row, setRow] = useState<Alert | null>(null);
  const [review, setReview] = useState<Alert | null>(null);
  const selection = useRefillSelection();
  useEffect(() => setPage(1), [q, vendorId, warehouseId]);

  const list = useLoad(signal => repo.plan({warehouseId, vendorId, q}, page, limit, {signal}), [warehouseId, vendorId, q, page, limit]);
  const vendors = useLoad(signal => stockRepository.options('vendor', undefined, warehouseId, {signal}), [warehouseId]);
  const rows = list.data?.items ?? [];
  const meta = list.data?.meta;
  const start = () => {
    const href = selection.start();
    if (href) router.push(href);
  };

  return (
    <div className="rise space-y-5">
      <RefillHeader
        title="Monthly Restock List"
        subtitle={meta?.note ?? 'Suggested = target stock − available − open inbound.'}
        actions={
          allowed ? (
            <button type="button" onClick={start} className={orangeBtn}>
              {selection.picked.size ? `Request refill for ${selection.picked.size} selected` : 'Create refill request'}
            </button>
          ) : null
        }
      />
      <RefillTabs />
      <RefillCard title={`Suggested replenishment${meta?.month ? ` · ${monthText(meta.month)}` : ''}`}>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SearchBox value={text} onChange={setText} placeholder="Search product or SKU" />
          {vendors.data?.length ? (
            <select aria-label="Vendor" value={vendorId} onChange={e => setVendorId(e.target.value)} className="h-10 w-full max-w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-[0.84rem] shadow-card outline-none focus:border-brand sm:w-60">
              <option value="">All vendors</option>
              {vendors.data.map(v => (
                <option key={v.id} value={v.id}>
                  {v.name ?? v.code ?? v.id}
                </option>
              ))}
            </select>
          ) : null}
        </div>
        <ListState res={list} rows={rows.length} empty={q || vendorId ? {title: 'No matching product', body: 'Change the search or the vendor.'} : {title: 'Nothing to restock', body: 'Available and inbound stock cover the target of every product. Targets are set in Reorder Rules.'}}>
          <RefillRowsTable
            rows={rows}
            selection={allowed ? selection : undefined}
            action={r => (
              <span className="flex gap-1.5">
                {allowed ? <SmallBtn onClick={() => setRow(r)}>Request refill</SmallBtn> : null}
                <SmallBtn onClick={() => setReview(r)}>Review</SmallBtn>
              </span>
            )}
          />
        </ListState>
        {meta && list.status !== 'error' ? <PageNav meta={meta} page={page} limit={limit} rows={rows.length} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} /> : null}
      </RefillCard>
      <RefillModal row={row} onClose={() => setRow(null)} onDone={r => router.push(`/in-stock/restock/requests?id=${r.id}`)} />
      <RefillDialog open={!!review} onClose={() => setReview(null)} title="Review demand" sub={review ? warehouseText(review.warehouse) : undefined}>
        {review ? <PlanReview row={review} /> : null}
      </RefillDialog>
    </div>
  );
}
