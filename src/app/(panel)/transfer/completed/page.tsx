'use client';
import {useWrite} from '@/components/dashboard/useWrite';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {KEY, TRANSFER_FLOW, useTrScope} from '@/components/transfer/TransferFlow';
import {TransferRegister} from '@/components/transfer/TransferRegister';
import {transferRepository as repo, type TransferRow} from '@/repositories/transfer.repository';
import {useCan} from '@/store/shell';

const TABS = [
  {key: 'RECEIVED', label: 'Received'},
  {key: 'COMPLETED', label: 'Completed'},
  {key: 'CANCELLED', label: 'Cancelled'},
] as const;

/** RECEIVED → COMPLETED (destination, inventory.receive); refused while a claim is open or QC is pending. */
function CompleteBtn({t, reload}: {t: TransferRow; reload: () => void}) {
  const w = useWrite();
  return (
    <button
      type="button"
      disabled={w.busy}
      onClick={() => w.run(k => repo.complete(t.id, t.version, k), {success: `${t.trNo} completed`, reload}).then(r => r && reload())}
      className="inline-flex h-8 items-center rounded-lg bg-brand px-3 text-[0.76rem] font-semibold text-white disabled:opacity-50">
      {w.busy ? 'Completing…' : 'Complete'}
    </button>
  );
}

export default function CompletedTransfersPage() {
  const can = useCan();
  const {warehouseId} = useTrScope();
  const mayReceive = can(KEY.receive);
  return (
    <GFPage cfg={TRANSFER_FLOW} slug="completed" section="Completed Transfers" sectionSub="Received transfers close once no claim is open and QC has cleared.">
      <GFCard title="Transfer history">
        <TransferRegister tabs={TABS} empty="No transfers here yet." action={(t, reload) => (mayReceive && t.status === 'RECEIVED' && t.destination.id === warehouseId ? <CompleteBtn t={t} reload={reload} /> : <span className="text-[0.76rem] text-ink-3">{t.completedAt ? new Date(t.completedAt).toLocaleDateString('en-IN') : '—'}</span>)} />
      </GFCard>
    </GFPage>
  );
}
