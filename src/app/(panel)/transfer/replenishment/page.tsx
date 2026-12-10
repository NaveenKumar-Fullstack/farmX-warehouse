'use client';
import {useRouter} from 'next/navigation';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {RTable, RTd} from '@/components/refill/RefillKit';
import {qtyText, TRANSFER_FLOW, useTransferFlow} from '@/components/transfer/TransferFlow';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import type {TrReplenishment} from '@/mocks/transfer.mock';

const createHref = (r: TrReplenishment) => `/transfer/create?${new URLSearchParams({from: r.from, to: r.to, sku: r.sku, qty: String(r.qty), purpose: r.purpose})}`;

export default function ReplenishmentTransfersPage() {
  const router = useRouter();
  const res = useTransferFlow();
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  return (
    <GFPage cfg={TRANSFER_FLOW} slug="replenishment" section="Replenishment Transfers" sectionSub="Suggest transfer from Mother Warehouse to C&F when a location is below its stocking rule." sectionSmall>
      <GFCard title="Node replenishment suggestions">
        <RTable head={['SKU', 'From', 'To', 'Qty', 'Purpose']} minW={640}>
          {d.replenishment.map(r => (
            <tr
              key={`${r.sku}-${r.to}`}
              tabIndex={0}
              title="Create a transfer from this suggestion"
              onClick={() => router.push(createHref(r))}
              onKeyDown={e => e.key === 'Enter' && router.push(createHref(r))}
              className="cursor-pointer outline-none hover:bg-orange-soft/40 focus-visible:bg-orange-soft/40">
              <RTd>{r.sku}</RTd>
              <RTd>{r.from}</RTd>
              <RTd>{r.to}</RTd>
              <RTd>{qtyText(r)}</RTd>
              <RTd>{r.purpose}</RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
    </GFPage>
  );
}
