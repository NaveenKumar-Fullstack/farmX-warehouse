'use client';
/**
 * Run one floor move (replenishment RP- or bin transfer BT-): scan the source bin, scan the
 * destination bin, then complete / confirm. Every step is a write with its own Idempotency-Key.
 */
import {useState} from 'react';
import {Check, Loader2, ScanLine, X} from 'lucide-react';
import {label, nf, timeText} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {cn} from '@/lib/hooks';
import {binTransferRepository, replenishmentRepository, type MoveDetail, type MoveTask} from '@/repositories/binTransfer.repository';
import {outlineBtn, primaryBtn, storageCard} from './StorageParts';

const OPEN = ['OPEN', 'ASSIGNED', 'IN_PROGRESS'];

export function MoveFlow({kind, t, canMove, reload}: {kind: 'REPLENISH' | 'BIN_TRANSFER'; t: MoveDetail; canMove: boolean; reload: () => void}) {
  const repo = kind === 'REPLENISH' ? replenishmentRepository : binTransferRepository;
  const [scan, setScan] = useState<'source' | 'destination' | null>(null);
  const [code, setCode] = useState('');
  const [cancel, setCancel] = useState(false);
  const [reason, setReason] = useState('');
  const write = useWrite();
  const open = OPEN.includes(t.status);
  const destScanned = t.binVerified;

  const doScan = async () => {
    if (!scan || !code.trim()) return;
    const r = await write.run<MoveTask>(key => (scan === 'source' ? repo.scanSource(t.id, {binCode: code.trim()}, key) : repo.scanDestination(t.id, code.trim(), key)), {reload});
    if (r) {
      setScan(null);
      setCode('');
      reload();
    }
  };
  const finish = async () => {
    const r = await write.run<MoveTask>(key => (kind === 'REPLENISH' ? replenishmentRepository.complete(t.id, undefined, key) : binTransferRepository.confirm(t.id, key)), {
      success: kind === 'REPLENISH' ? 'Replenishment complete' : 'Bin transfer confirmed',
      reload,
    });
    if (r) reload();
  };
  const doCancel = async () => {
    if (reason.trim().length < 3) return write.setFieldErrors({reason: 'Give a reason.'});
    const r = await write.run<MoveTask>(key => repo.cancel(t.id, reason.trim(), key), {success: 'Task cancelled', reload});
    if (r) {
      setCancel(false);
      reload();
    }
  };
  const step = (n: number, title: string, done: boolean, bin: string | null, action?: () => void) => (
    <li className="flex items-center gap-3 rounded-xl border border-line px-4 py-3">
      <span className={cn('grid size-8 shrink-0 place-items-center rounded-full text-[0.84rem] font-semibold', done ? 'bg-green text-white' : 'bg-surface-2 text-ink-2')}>{done ? <Check size={15} /> : n}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="font-mono text-[0.82rem] text-ink-2">{bin ?? '—'}</span>
      </span>
      {action && open && canMove && !done ? (
        <button onClick={action} className={cn(outlineBtn, 'h-9 px-3 text-[0.84rem]')}>
          <ScanLine size={15} /> Scan
        </button>
      ) : (
        <span className={cn('text-[0.82rem] font-semibold', done ? 'text-green' : 'text-ink-3')}>{done ? 'Verified' : 'Pending'}</span>
      )}
    </li>
  );

  return (
    <section className={storageCard}>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="min-w-0 flex-1 text-[1.2rem] font-semibold">
          {t.taskNo} <span className="text-[0.86rem] font-normal text-ink-2">· {t.stepLabel}</span>
        </h2>
        <span className="rounded-md bg-surface-2 px-2 py-0.5 text-[0.8rem] font-semibold">{label(t.status)}</span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-[0.9rem] sm:grid-cols-4">
        {(
          [
            ['Product', `${t.product.name ?? '—'}${t.product.sku ? ` · ${t.product.sku}` : ''}`],
            ['Batch', `${t.batch.batchNo ?? '—'}${t.batch.expiry ? ` · exp ${t.batch.expiry}` : ''}`],
            ['Quantity', nf(t.qty)],
            ['Assignee', t.assignee?.name ?? '—'],
          ] as const
        ).map(([k, v]) => (
          <div key={k}>
            <dt className="text-[0.78rem] text-ink-2">{k}</dt>
            <dd className="font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      {t.card ? (
        <p className="mt-3 rounded-lg bg-surface-2 px-3 py-2 text-[0.86rem]">
          Source has {nf(t.card.sourceAvailable)} · destination {nf(t.card.destCurrent)}
          {t.card.destMax !== null ? ` (min ${nf(t.card.destMin)}, max ${nf(t.card.destMax)})` : ''} → {nf(t.card.afterQty)} after
        </p>
      ) : null}
      <ol className="mt-4 space-y-2">
        {step(1, 'Scan source bin', t.sourceScanned, t.sourceBin?.code ?? null, () => setScan('source'))}
        {step(2, 'Scan destination bin', destScanned, t.destBin?.code ?? null, t.sourceScanned ? () => setScan('destination') : undefined)}
      </ol>
      {t.note ? <p className="mt-3 text-[0.86rem] text-ink-2">Note: {t.note}</p> : null}
      {t.completedAt ? <p className="mt-3 text-[0.86rem] text-green">Moved {nf(t.movedQty)} · {timeText(t.completedAt)}</p> : null}
      {open && canMove ? (
        <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-line pt-4">
          <button onClick={() => (setReason(''), setCancel(true))} className={outlineBtn}>
            <X size={15} /> Cancel task
          </button>
          <button onClick={finish} disabled={write.busy || !t.sourceScanned || !destScanned} className={primaryBtn}>
            {write.busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} {kind === 'REPLENISH' ? 'Complete move' : 'Confirm transfer'}
          </button>
        </div>
      ) : null}

      <FieldModal open={!!scan} title={scan === 'source' ? 'Scan source bin' : 'Scan destination bin'} sub={`Expected ${scan === 'source' ? (t.sourceBin?.code ?? '—') : (t.destBin?.code ?? '—')}`} primary="Verify" onPrimary={doScan} onClose={() => setScan(null)} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')} disabled={!code.trim()}>
        <FlowField label="Bin code" required>
          <input value={code} onChange={e => setCode(e.target.value)} onKeyDown={e => e.key === 'Enter' && doScan()} autoFocus aria-label="Bin code" className={cn(fieldCls, 'font-mono')} />
        </FlowField>
      </FieldModal>
      <FieldModal open={cancel} title={`Cancel ${t.taskNo}?`} sub="The stock stays where it is; claims are released." primary="Cancel task" onPrimary={doCancel} onClose={() => setCancel(false)} busy={write.busy} error={write.fieldErrors.reason} tone="red">
        <FlowField label="Reason" required>
          <input value={reason} onChange={e => setReason(e.target.value)} aria-label="Reason" className={fieldCls} />
        </FlowField>
      </FieldModal>
    </section>
  );
}
