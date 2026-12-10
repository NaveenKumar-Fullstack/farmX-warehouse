'use client';
import {useState} from 'react';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {StockTable, TRANSFER_FLOW, TrScanner, useTransferFlow} from '@/components/transfer/TransferFlow';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {transferRepository} from '@/repositories/transfer.repository';
import {toast} from '@/store';

export default function TransferPickPage() {
  const res = useTransferFlow();
  const [busy, setBusy] = useState(false);
  const [hit, setHit] = useState('');
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const scan = async (code: string) => {
    setBusy(true);
    try {
      const r = await transferRepository.scanPick(code);
      setHit(r.line.sku);
      if (r.transfer) toast.success('Scanned out', `${r.transfer.id} · ${r.line.name} departed to ${r.transfer.to}`);
      else toast.info(`${r.line.name} scanned`, `${r.line.sku} · ${r.line.batch} verified — no approved transfer waiting for this SKU`);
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
    <GFPage cfg={TRANSFER_FLOW} slug="pick" section="Transfer Pick & Scan-out" sectionSub="Scan each unit from approved pallets and record transfer departure.">
      <GFCard title="Transfer scanner">
        <div className="space-y-3">
          <TrScanner onScan={scan} busy={busy} />
          <StockTable rows={d.stock} hit={hit} />
        </div>
      </GFCard>
    </GFPage>
  );
}
