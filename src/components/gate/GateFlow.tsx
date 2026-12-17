'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useState, type ReactNode} from 'react';
import {Loader2} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from './FieldModal';
import {entryHref, firstError, human, kgText, signedKg} from './entries/EntryKit';
import {cn} from '@/lib/hooks';
import {BLOCK_REASONS, gateEntriesRepository as repo, type BlockReason} from '@/repositories/gate-entries.repository';
import {toast} from '@/store';

export type FlowStep = 'preview' | 'approve' | 'block' | 'blocked' | 'inwardPass' | 'handover' | 'reconcile' | 'outwardPass' | 'exitDone';

const HOLDS = ['Security holding area', 'Yard parking', 'Outside gate'];

/**
 * Figma gate modals for one gate entry: document preview, final approval / block, inward pass,
 * receiving handover, net reconciliation, outward pass and gate exit. One step is shown at a time;
 * every write is state-guarded by the backend.
 */
export function GateFlow({step, onStep, entryId, docId, onChanged}: {step: FlowStep | null; onStep: (s: FlowStep | null) => void; entryId: string | null; docId?: string | null; onChanged?: () => void}) {
  const router = useRouter();
  const entry = useLoad(sig => (entryId && step ? repo.entry(entryId, {signal: sig}) : Promise.resolve(null)), [entryId, step]);
  const passes = useLoad(sig => (entryId && (step === 'inwardPass' || step === 'outwardPass' || step === 'exitDone') ? repo.passes(entryId, {signal: sig}) : Promise.resolve(null)), [entryId, step]);
  const rec = useLoad(sig => (entryId && step === 'reconcile' ? repo.reconciliation(entryId, {signal: sig}) : Promise.resolve(null)), [entryId, step]);
  const doc = useLoad(sig => (docId && step === 'preview' ? repo.previewDocument(docId, {signal: sig}) : Promise.resolve(null)), [docId, step]);
  const w = useWrite();
  const [reason, setReason] = useState<BlockReason>('MISSING_DOCUMENT');
  const [hold, setHold] = useState('Security holding area');
  const [remarks, setRemarks] = useState('');
  const [empty, setEmpty] = useState(false);
  const [rcv, setRcv] = useState<{ref: string | null; status: string; next: string} | null>(null);
  const e = entry.data;

  useEffect(() => {
    if (step === 'block') setRemarks('');
  }, [step]);

  if (!step || !entryId) return null;
  const close = () => !w.busy && onStep(null);
  const reload = () => (entry.retry(), onChanged?.());
  /** Runs a write; moves on only when it succeeds. */
  const run = <T,>(fn: (k: string) => Promise<T>, next: FlowStep | null, success: string, after?: (r: T) => void) =>
    void w.run(fn, {success, reload}).then(r => {
      if (r === undefined) return;
      reload();
      after?.(r);
      onStep(next);
    });

  if (!e)
    return (
      <FieldModal open title="Gate" sub={entry.status === 'error' ? 'Could not load the gate entry.' : 'Loading gate details…'} primary={entry.status === 'error' ? 'Retry' : 'Loading'} onPrimary={entry.retry} onClose={close} disabled={entry.status !== 'error'}>
        <div className="grid h-40 place-items-center text-ink-3">{entry.status === 'error' ? null : <Loader2 className="animate-spin" />}</div>
      </FieldModal>
    );

  const inward = passes.data?.items.find(p => p.type === 'INWARD' && p.status !== 'VOID') ?? null;
  const outward = passes.data?.items.find(p => p.type === 'OUTWARD' && p.status !== 'VOID') ?? null;
  let title = '';
  let sub: ReactNode = '';
  let body: ReactNode = null;
  let primary = 'Close';
  let onPrimary: () => void = close;
  let disabled = false;
  let tone: 'brand' | 'red' = 'brand';

  switch (step) {
    case 'preview': {
      const d = doc.data;
      title = 'Document preview';
      sub = d ? `${d.label}${d.fileName ? ` · ${d.fileName}` : ''}${d.sizeLabel ? ` · ${d.sizeLabel}` : ''}` : docId ? 'Loading…' : 'No document picked';
      body = d ? (
        <>
          <FlowField label="Document reference">{d.refNo ?? '—'}</FlowField>
          <FlowField label="Vendor">{d.vendor.name ?? '—'}</FlowField>
          <FlowField label="Document status">{d.statusText}</FlowField>
          <FlowField label="Valid until">{d.validUntil ?? '—'}</FlowField>
        </>
      ) : null;
      primary = d?.url ? 'Open file' : 'Close';
      onPrimary = () => (d?.url ? window.open(d.url, '_blank', 'noopener') : close());
      break;
    }
    case 'approve':
      title = 'Final document approval';
      sub = 'Verify remaining applicable documents before entry.';
      body = (
        <>
          <FlowField label="Vehicle">{`${e.vehicleDisplay} · ${e.entryNo}`}</FlowField>
          <FlowField label="Driver / vehicle">{`${e.driver.name}${e.driver.verified ? ' (verified)' : ''} · ${e.vehicleTypeLabel}`}</FlowField>
          <FlowField label="Gross weight">{kgText(e.weights.grossKg)}</FlowField>
          <FlowField label="Decision remarks">
            <input value={remarks} onChange={x => setRemarks(x.target.value)} maxLength={500} aria-label="Remarks" className={cn(fieldCls, 'outline-none focus:border-brand')} />
          </FlowField>
        </>
      );
      primary = 'Approve entry';
      disabled = !['ARRIVED', 'WEIGHED_IN'].includes(e.status);
      onPrimary = () => run(k => repo.approve(entryId, {remarks: remarks.trim() || null}, k), 'inwardPass', 'Gate entry approved');
      break;
    case 'block':
      title = 'Block gate entry';
      sub = 'This vehicle cannot proceed until the issue is resolved.';
      tone = 'red';
      body = (
        <>
          <FlowField label="Gate entry">{`${e.entryNo} · ${e.vehicleDisplay}`}</FlowField>
          <FlowField label="Reason" required>
            <select value={reason} onChange={x => setReason(x.target.value as BlockReason)} aria-label="Reason" className={cn(fieldCls, 'outline-none focus:border-brand')}>
              {BLOCK_REASONS.map(r => (
                <option key={r} value={r}>
                  {human(r)}
                </option>
              ))}
            </select>
          </FlowField>
          <FlowField label="Hold location">
            <select value={hold} onChange={x => setHold(x.target.value)} aria-label="Hold location" className={cn(fieldCls, 'outline-none focus:border-brand')}>
              {HOLDS.map(r => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </FlowField>
          <FlowField label="Remarks" required>
            <input value={remarks} onChange={x => setRemarks(x.target.value)} maxLength={500} aria-label="Remarks" className={cn(fieldCls, 'outline-none focus:border-brand', remarks.trim().length < 5 && 'border-red')} />
          </FlowField>
        </>
      );
      primary = 'Confirm block';
      disabled = remarks.trim().length < 5;
      onPrimary = () => run(k => repo.block(entryId, {reason, holdLocation: hold, remarks: remarks.trim()}, k), 'blocked', 'Entry blocked');
      break;
    case 'blocked':
      title = 'Entry blocked';
      sub = 'Gate access is denied and the exception is recorded.';
      body = (
        <>
          <FlowField label="Gate entry">{e.entryNo}</FlowField>
          <FlowField label="Vehicle">{e.vehicleDisplay}</FlowField>
          <FlowField label="Status">{e.block?.statusDetail ?? e.statusLabel}</FlowField>
          <FlowField label="Next action">{e.block?.nextAction ?? '—'}</FlowField>
        </>
      );
      primary = 'Return to dashboard';
      onPrimary = () => (onStep(null), router.push('/gate'));
      break;
    case 'inwardPass':
      title = 'Inward gate pass';
      sub = inward ? `${inward.passNo} · ${inward.display.chip}` : 'Not issued yet';
      body = (
        <>
          <FlowField label="Vehicle">{e.vehicleDisplay}</FlowField>
          <FlowField label="Driver">{e.driver.name}</FlowField>
          <FlowField label="Gross weight">{kgText(e.weights.grossKg)}</FlowField>
          <FlowField label="Receiving bay">{e.bay.code ?? '—'}</FlowField>
        </>
      );
      primary = 'Hand over to receiving';
      disabled = e.status !== 'APPROVED';
      onPrimary = () => run(k => repo.handover(entryId, k), 'handover', 'Handed over to receiving', r => setRcv({ref: r.handover.receivingReference, status: r.handover.status, next: r.handover.nextStep}));
      break;
    case 'handover':
      title = 'Receiving handover';
      sub = 'Inward gate pass accepted by receiving desk.';
      body = (
        <>
          <FlowField label="Receiving reference">{rcv?.ref ?? e.receiving.rcvNo ?? '—'}</FlowField>
          <FlowField label="Shipment">{e.shipmentNo || '—'}</FlowField>
          <FlowField label="Status">{rcv?.status ?? e.statusLabel}</FlowField>
          <FlowField label="Next step">{rcv?.next ?? 'Post the goods receipt (CN) or mark unloading complete'}</FlowField>
        </>
      );
      primary = 'Go to weighbridge';
      onPrimary = () => (onStep(null), router.push(entryHref('/gate/weighbridge', entryId)));
      break;
    case 'reconcile': {
      const r = rec.data;
      title = 'Net weight reconciliation';
      sub = 'Inbound load: gross on arrival, tare after unloading.';
      body = r ? (
        <>
          <FlowField label="Gross weight">{kgText(r.grossKg)}</FlowField>
          <FlowField label="Tare weight">{kgText(r.tareKg)}</FlowField>
          <FlowField label="Measured net cargo">{kgText(r.measuredNetKg)}</FlowField>
          <FlowField label="Invoice net weight">{`${kgText(r.invoiceNetKg)} · variance ${signedKg(r.varianceVsInvoiceKg)}`}</FlowField>
          <FlowField label="Tolerance check">{r.resultLabel}</FlowField>
          {e.status === 'WEIGHED_OUT' ? (
            <label className="flex items-center gap-2 font-semibold">
              <input type="checkbox" checked={empty} onChange={x => setEmpty(x.target.checked)} /> Truck checked empty
            </label>
          ) : null}
        </>
      ) : (
        <p className="py-10 text-center text-ink-2">Loading scale readings…</p>
      );
      primary = 'Issue outward gate pass';
      disabled = !r || !(e.status === 'REJECTED' || (e.status === 'WEIGHED_OUT' && empty));
      onPrimary = () => run(k => repo.outwardPass(entryId, {emptyTruckVerified: e.status === 'REJECTED' ? undefined : empty}, k), 'outwardPass', 'Outward gate pass issued');
      break;
    }
    case 'outwardPass':
      title = 'Outward gate pass';
      sub = outward ? `${outward.passNo} · Exit authorized` : 'Not issued yet';
      body = (
        <>
          <FlowField label="Vehicle">{e.vehicleDisplay}</FlowField>
          <FlowField label="Receiving reference">{e.receiving.rcvNo ?? '—'}</FlowField>
          <FlowField label="Net cargo">{kgText(e.weights.netKg)}</FlowField>
          <FlowField label="Outcome">{e.outcome === 'REJECTED' || e.rejection ? 'Rejected · loaded truck returned' : 'Approved · empty truck verified'}</FlowField>
        </>
      );
      primary = 'Confirm exit';
      disabled = e.status !== 'PASS_OUT';
      onPrimary = () => run(k => repo.exit(entryId, k), 'exitDone', 'Gate exit recorded', r => toast.info(r.exit.finalStatus, `${r.exit.vehicle} · ${r.exit.outwardPass ?? '—'}`));
      break;
    case 'exitDone':
      title = 'Gate exit successful';
      sub = 'Vehicle exit and weighment recorded.';
      body = (
        <>
          <FlowField label="Outward pass">{outward?.passNo ?? '—'}</FlowField>
          <FlowField label="Vehicle">{e.vehicleDisplay}</FlowField>
          <FlowField label="Final status">{e.statusLabel}</FlowField>
          <FlowField label="Audit record">Entry / gross / receiving / tare / exit retained</FlowField>
        </>
      );
      primary = 'Back to dashboard';
      onPrimary = () => (onStep(null), router.push('/gate'));
      break;
  }

  return (
    <FieldModal open title={title} sub={sub} primary={primary} onPrimary={onPrimary} onClose={close} busy={w.busy} error={firstError(w.fieldErrors)} disabled={disabled} tone={tone}>
      {body}
    </FieldModal>
  );
}
