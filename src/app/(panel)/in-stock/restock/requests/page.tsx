'use client';
import {RefillCard, RefillHeader, RefillTabs, RTable, RTd, SmallBtn, STATUS_TONE, Tag} from '@/components/refill/RefillKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {useResource} from '@/lib/hooks';
import {refillRepository} from '@/repositories/refill.repository';

export default function MyRefillRequestsPage() {
  const res = useResource(refillRepository.data);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  // Oldest first, as in the Figma request queue.
  const rows = d.requests.slice().sort((a, b) => a.id.localeCompare(b.id));

  return (
    <div className="rise space-y-5">
      <RefillHeader title="My Refill Requests" subtitle="System-configured minimum, reorder quantity, lead time and priority rules." />
      <RefillTabs />
      <RefillCard title="Warehouse Manager request queue">
        <RTable head={['Request', 'Product', 'Qty requested', 'Submitted by', 'Approval', 'Next step']}>
          {rows.map(r => (
            <tr key={r.id}>
              <RTd>{r.id}</RTd>
              <RTd>{r.product}</RTd>
              <RTd>
                {r.qty} {r.unit}
              </RTd>
              <RTd>{r.by}</RTd>
              <RTd>
                <Tag tone={STATUS_TONE[r.approval]}>{r.approval}</Tag>
              </RTd>
              <RTd>
                <SmallBtn href={`/in-stock/restock/po?request=${r.id}`}>PO status</SmallBtn>
              </RTd>
            </tr>
          ))}
        </RTable>
      </RefillCard>
    </div>
  );
}
