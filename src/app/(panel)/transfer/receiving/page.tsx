'use client';
import {useState} from 'react';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {StockTable, TRANSFER_FLOW, TrScanner, useTransferFlow} from '@/components/transfer/TransferFlow';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {transferRepository} from '@/repositories/transfer.repository';
import {toast} from '@/store';

export default function DestinationReceivingPage() {
  const res = useTransferFlow();
  const [busy, setBusy] = useState(false);
  const [hit, setHit] = useState('');
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const scan = async (code: string) => {
    setBusy(true);
    try {
      const r = await transferRepository.scanReceive(code);
      setHit(r.line?.sku ?? '');
      if (r.transfer) toast.success('Receipt posted', `${r.transfer.id} received at ${r.transfer.to} · moved to Completed Transfers`);
      else toast.info(`${r.line?.name ?? 'Item'} verified`, 'No in-transit transfer is waiting for this SKU');
      res.retry();
      return true;
    } catch (e) {
      setHit('');
      toast.error('Scan not matched', e instanceof Error ? e.message : undefined);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <GFPage cfg={TRANSFER_FLOW} slug="receiving" section="Destination Receiving" sectionSub="Scan transfer seal, units and location; report variance before posting receipt.">
      <GFCard title="Receiving transfer">
        <div className="space-y-3">
          <TrScanner onScan={scan} busy={busy} />
          <StockTable rows={d.stock} hit={hit} />
        </div>
      </GFCard>
    </GFPage>
  );
}
