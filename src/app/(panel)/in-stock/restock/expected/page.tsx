'use client';
import {RefillCard, RefillHeader, RefillTabs, RTable, RTd, SmallBtn, STATUS_TONE, Tag} from '@/components/refill/RefillKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {useResource} from '@/lib/hooks';
import {refillRepository} from '@/repositories/refill.repository';

export default function ExpectedPoDeliveriesPage() {
  const res = useResource(refillRepository.data);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  return (
    <div className="rise space-y-5">
      <RefillHeader title="Expected PO Deliveries" subtitle="Approved purchase orders linked with vendor shipment dates and receiving." />
      <RefillTabs />
      <RefillCard title="Expected PO / ASN">
        <RTable head={['ASN / PO', 'Vendor / Product', 'Quantity', 'Arrival', 'Dock', 'Status', 'Action']}>
          {d.expected.map(e => (
            <tr key={e.asn}>
              <RTd className="font-bold">{e.asn}</RTd>
              <RTd>
                <p>{e.vendor}</p>
                <p className="text-[0.72rem] text-ink-3">{e.product}</p>
              </RTd>
              <RTd>{e.qty}</RTd>
              <RTd>{e.arrival}</RTd>
              <RTd>{e.dock}</RTd>
              <RTd>
                <Tag tone={STATUS_TONE[e.status]}>{e.status}</Tag>
              </RTd>
              <RTd>
                <SmallBtn arrow href="/gate/asn">
                  Verify
                </SmallBtn>
              </RTd>
            </tr>
          ))}
        </RTable>
      </RefillCard>
    </div>
  );
}
