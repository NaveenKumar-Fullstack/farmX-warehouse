'use client';
import {useState} from 'react';
import {ArrowRight, X} from 'lucide-react';
import {GFCard, GFModal, GFPage} from '@/components/flow/GuidedFlowKit';
import {RTable, RTd} from '@/components/refill/RefillKit';
import {qtyText, shortNode, TRANSFER_FLOW, TrfStatus, useTransferFlow} from '@/components/transfer/TransferFlow';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import type {FlowTransfer} from '@/mocks/transfer.mock';
import {transferRepository} from '@/repositories/transfer.repository';
import {toast} from '@/store';

export default function TransferApprovalsPage() {
  const res = useTransferFlow();
  const [cur, setCur] = useState<FlowTransfer | null>(null);
  const [busy, setBusy] = useState(false);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const decide = async (decision: 'Approved' | 'Rejected') => {
    if (!cur) return;
    setBusy(true);
    try {
      await transferRepository.decide(cur.id, decision);
      if (decision === 'Approved') toast.success('Transfer approved', `${cur.id} released to Pick & Scan-out`);
      else toast.info('Transfer rejected', `${cur.id} returned to the requester`);
      setCur(null);
      res.retry();
    } catch (e) {
      toast.error('Could not update', e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <GFPage cfg={TRANSFER_FLOW} slug="approvals" section="Transfer Approvals" sectionSub="Review request rationale, source availability and destination readiness.">
      <GFCard title="Transfer approvals">
        <RTable head={['Transfer', 'From → To', 'Qty', 'Reason', 'Status']} minW={680}>
          {d.approvals.map(t => (
            <tr key={t.id}>
              <RTd>{t.id}</RTd>
              <RTd>
                <span className="inline-flex items-center gap-1.5">
                  {shortNode(t.from)} <ArrowRight size={12} /> {shortNode(t.to)}
                </span>
              </RTd>
              <RTd>{qtyText(t)}</RTd>
              <RTd>{t.reason}</RTd>
              <RTd>
                {t.status === 'Pending' ? (
                  <button type="button" onClick={() => setCur(t)} title="Review and approve or reject" className="rounded-md transition hover:ring-2 hover:ring-brand/40">
                    <TrfStatus status={t.status} />
                  </button>
                ) : (
                  <TrfStatus status={t.status} />
                )}
              </RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
      <GFModal
        open={!!cur}
        title="Transfer Approval"
        onClose={() => setCur(null)}
        onConfirm={() => decide('Approved')}
        busy={busy}
        confirmLabel="Approve transfer"
        note="Approved transfers move to Pick & Scan-out. Rejected requests go back to the requester."
        rows={cur ? [['Transfer', cur.id], ['From → To', `${cur.from} → ${cur.to}`], ['SKU', cur.sku], ['Qty', qtyText(cur)], ['Reason', cur.reason]] : []}>
        <div className="mt-3 flex justify-end">
          <button type="button" disabled={busy} onClick={() => decide('Rejected')} className="inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-surface px-3.5 text-[0.8rem] font-semibold text-red shadow-card hover:border-red disabled:opacity-50">
            <X size={13} /> Reject transfer
          </button>
        </div>
      </GFModal>
    </GFPage>
  );
}
