'use client';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {HistoryTable, TRANSFER_FLOW, useTransferFlow} from '@/components/transfer/TransferFlow';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';

export default function InTransitTransfersPage() {
  const res = useTransferFlow();
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  return (
    <GFPage cfg={TRANSFER_FLOW} slug="in-transit" section="In-transit Transfers" sectionSub="Track transfer stages and receiving confirmation.">
      <GFCard title="Transfer history">
        <HistoryTable rows={d.overview.filter(t => t.status === 'In transit')} empty="No transfers in transit. Scan out an approved transfer to dispatch it." />
      </GFCard>
    </GFPage>
  );
}
