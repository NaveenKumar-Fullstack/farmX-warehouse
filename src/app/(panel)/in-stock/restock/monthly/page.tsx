'use client';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {ProductCell, RefillCard, RefillHeader, RefillModal, RefillTabs, RTable, RTd, SmallBtn} from '@/components/refill/RefillKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {useResource} from '@/lib/hooks';
import {refillRepository} from '@/repositories/refill.repository';

export default function MonthlyRestockListPage() {
  const router = useRouter();
  const res = useResource(refillRepository.data);
  const [sku, setSku] = useState<string | null>(null);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const rows = d.items.filter(i => i.stock < i.minimum);

  return (
    <div className="rise space-y-5">
      <RefillHeader title="Monthly Restock List" subtitle="Forecast- and inventory-logic-driven demand by warehouse; quantity is editable only in the request." />
      <RefillTabs />
      <RefillCard title="Suggested replenishment">
        <RTable head={['Product', 'On hand', 'Minimum', 'Suggested', 'Preferred vendor', 'Action']}>
          {rows.map(r => (
            <tr key={r.sku}>
              <RTd>
                <ProductCell name={r.name} sku={r.sku} emoji={r.emoji} />
              </RTd>
              <RTd>{r.stock}</RTd>
              <RTd>{r.minimum}</RTd>
              <RTd>{r.suggested}</RTd>
              <RTd>{r.vendor}</RTd>
              <RTd>
                <SmallBtn onClick={() => setSku(r.sku)}>Request refill</SmallBtn>
              </RTd>
            </tr>
          ))}
        </RTable>
      </RefillCard>
      <RefillModal
        open={!!sku}
        data={d}
        sku={sku ?? undefined}
        onClose={() => setSku(null)}
        onDone={() => {
          setSku(null);
          router.push('/in-stock/restock/requests');
        }}
      />
    </div>
  );
}
