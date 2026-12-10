'use client';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {HistoryTable, TRANSFER_FLOW, useTransferFlow} from '@/components/transfer/TransferFlow';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';

export default function CompletedTransfersPage() {
  const res = useTransferFlow();
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  return (
    <GFPage cfg={TRANSFER_FLOW} slug="completed" section="Completed Transfers" sectionSub="Track transfer stages and receiving confirmation.">
      <GFCard title="Transfer history">
        <HistoryTable rows={d.completed} empty="No completed transfers yet." />
      </GFCard>
    </GFPage>
  );
}
