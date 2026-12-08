'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useState, type ReactNode} from 'react';
import {Loader2} from 'lucide-react';
import {FieldModal, FlowField, fieldCls} from './FieldModal';
import {cn, fmt, useResource} from '@/lib/hooks';
import {inboundRepository} from '@/repositories/inbound.repository';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {GateShipment} from '@/types';

export type FlowStep = 'preview' | 'approve' | 'block' | 'blocked' | 'inwardPass' | 'handover' | 'reconcile' | 'outwardPass' | 'exitDone';
export type FlowDoc = {name: string; size: string};

/**
 * Figma gate modals over the Gate & weighbridge dashboard:
 * document preview, final approval / block, inward pass, receiving handover,
 * net reconciliation, outward pass and gate exit. One step is shown at a time.
 */
export function GateFlow({step, onStep, shipment, doc, onChanged}: {step: FlowStep | null; onStep: (s: FlowStep | null) => void; shipment?: GateShipment | null; doc?: FlowDoc | null; onChanged?: () => void}) {
  const router = useRouter();
  const flow = useResource(inboundRepository.gateFlow);
  const wb = useResource(inboundRepository.weighbridge, [step === 'reconcile']);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [hold, setHold] = useState('');
  const [remarks, setRemarks] = useState('');
  const f = flow.data;

  useEffect(() => {
    setError('');
    if (step === 'block' && f) {
      setReason(f.block.reasons[0]!);
      setHold(f.block.holds[0]!);
      setRemarks(f.block.remarks);
    }
  }, [step, f]);

  const close = () => !busy && onStep(null);
  const vehicle = shipment?.vehicle.replace(/\s+/g, '-') ?? f?.vehicle ?? '';
  const shipmentId = shipment?.id ?? 'SHP-2026-001';

  /** Runs a repository step; moves on only when it succeeds. */
  const run = async (fn: () => Promise<unknown>, next: FlowStep | null, after?: () => void) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      flow.retry();
      onChanged?.();
      onStep(next);
      after?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const setStatus = (s: Parameters<typeof warehouseRepository.gate.setStatus>[1]) => (shipment ? warehouseRepository.gate.setStatus(shipment.id, s).then(() => undefined) : Promise.resolve());

  if (!step) return null;

  let title = '';
  let sub = '';
  let body: ReactNode = null;
  let primary = '';
  let onPrimary: () => void = close;

  if (f) {
    const gross = wb.data?.state.grossKg ?? f.inwardPass.grossKg;
    const tare = wb.data?.state.tareKg ?? 0;
    const declared = wb.data?.declaredKg ?? 0;
    const net = gross - tare;
    switch (step) {
      case 'preview':
        title = 'Document preview';
        sub = `${doc?.name ?? `${shipment?.ref ?? 'PO-2026-1234'}.pdf`} · ${doc?.size ?? '1.4 MB'}`;
        body = (
          <>
            <FlowField label="Document reference">{shipment?.po ?? shipment?.ref ?? 'PO-2026-1234'}</FlowField>
            <FlowField label="Vendor">{shipment?.recipient ?? 'ABC Feeds Ltd.'}</FlowField>
            <FlowField label="Document status">{f.preview.status}</FlowField>
            <FlowField label="Preview note">{f.preview.note}</FlowField>
          </>
        );
        primary = 'Close';
        break;
      case 'approve':
        title = 'Final document approval';
        sub = 'Verify remaining applicable documents before entry.';
        body = (
          <>
            <FlowField label="E-way bill">{f.approval.eway}</FlowField>
            <FlowField label="Validity">{f.approval.validity}</FlowField>
            <FlowField label="Driver / vehicle">{f.approval.driver}</FlowField>
            <FlowField label="Decision remarks">{f.approval.remarks}</FlowField>
          </>
        );
        primary = 'Approve entry';
        onPrimary = () => run(() => inboundRepository.gateFlowAction('approve', {shipment: shipmentId}).then(() => setStatus('In Progress')), 'inwardPass');
        break;
      case 'block':
        title = 'Block gate entry';
        sub = 'This vehicle cannot proceed until the issue is resolved.';
        body = (
          <>
            <FlowField label="Shipment">{shipmentId}</FlowField>
            <FlowField label="Reason" required>
              <select value={reason} onChange={e => setReason(e.target.value)} aria-label="Reason" className={cn(fieldCls, 'outline-none focus:border-brand')}>
                {f.block.reasons.map(r => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </FlowField>
            <FlowField label="Hold location">
              <select value={hold} onChange={e => setHold(e.target.value)} aria-label="Hold location" className={cn(fieldCls, 'outline-none focus:border-brand')}>
                {f.block.holds.map(r => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </FlowField>
            <FlowField label="Remarks" required>
              <input value={remarks} onChange={e => setRemarks(e.target.value)} aria-label="Remarks" aria-invalid={!remarks.trim()} className={cn(fieldCls, 'outline-none focus:border-brand', !remarks.trim() && 'border-red')} />
            </FlowField>
          </>
        );
        primary = 'Confirm block';
        onPrimary = () => run(() => inboundRepository.gateFlowAction('block', {shipment: shipmentId, reason, hold, remarks}).then(() => setStatus('Blocked')), 'blocked');
        break;
      case 'blocked':
        title = 'Entry blocked';
        sub = 'Gate access is denied and the exception is recorded.';
        body = (
          <>
            <FlowField label="Gate entry">{f.gateEntry}</FlowField>
            <FlowField label="Vehicle">{vehicle}</FlowField>
            <FlowField label="Status">{f.block.status}</FlowField>
            <FlowField label="Next action">{f.block.next}</FlowField>
          </>
        );
        primary = 'Return to dashboard';
        onPrimary = () => (onStep(null), router.push('/gate'));
        break;
      case 'inwardPass':
        title = 'Inward gate pass';
        sub = `${f.inwardPass.id} · ${f.inwardPass.site}`;
        body = (
          <>
            <FlowField label="Vehicle">{vehicle}</FlowField>
            <FlowField label="Driver">{shipment?.driver ?? f.driver}</FlowField>
            <FlowField label="Gross weight">{`${fmt(f.inwardPass.grossKg)} kg`}</FlowField>
            <FlowField label="Receiving bay">{f.inwardPass.bay}</FlowField>
          </>
        );
        primary = 'Done';
        onPrimary = () => run(() => inboundRepository.gateFlowAction('inwardDone'), 'handover');
        break;
      case 'handover':
        title = 'Receiving handover';
        sub = 'Inward gate pass accepted by receiving desk.';
        body = (
          <>
            <FlowField label="Receiving reference">{f.handover.ref}</FlowField>
            <FlowField label="Shipment">{shipmentId}</FlowField>
            <FlowField label="Status">{f.handover.status}</FlowField>
            <FlowField label="Next step">{f.handover.next}</FlowField>
          </>
        );
        primary = 'Proceed to exit tare';
        onPrimary = () => run(() => inboundRepository.gateFlowAction('handover'), null, () => router.push('/gate/weighbridge'));
        break;
      case 'reconcile': {
        const variance = net - declared;
        title = 'Net weight reconciliation';
        sub = 'Inbound load: gross on arrival, tare after unloading.';
        body = wb.data ? (
          <>
            <FlowField label="Gross weight">{`${fmt(gross)} kg`}</FlowField>
            <FlowField label="Tare weight">{`${fmt(tare)} kg`}</FlowField>
            <FlowField label="Measured net cargo">{`${fmt(net)} kg`}</FlowField>
            <FlowField label="Invoice net weight">{`${fmt(declared)} kg · variance ${variance > 0 ? '+' : ''}${fmt(variance)} kg`}</FlowField>
          </>
        ) : (
          <p className="py-10 text-center text-ink-2">Loading scale readings…</p>
        );
        primary = 'Issue outward gate pass';
        onPrimary = () => run(() => inboundRepository.gateFlowAction('issueOutward'), 'outwardPass');
        break;
      }
      case 'outwardPass':
        title = 'Outward gate pass';
        sub = `${f.outward.id} · Exit authorized`;
        body = (
          <>
            <FlowField label="Vehicle">{vehicle}</FlowField>
            <FlowField label="Receiving reference">{f.handover.ref}</FlowField>
            <FlowField label="Net cargo">{`${fmt(net)} kg`}</FlowField>
            <FlowField label="Exit clearance">{f.outward.clearance}</FlowField>
          </>
        );
        primary = 'Confirm exit';
        onPrimary = () => run(() => inboundRepository.gateFlowAction('exit').then(() => setStatus('Completed')), 'exitDone', () => toast.success('Gate exit recorded', `${vehicle} · ${f.outward.id}`));
        break;
      case 'exitDone':
        title = 'Gate exit successful';
        sub = 'Vehicle exit and weighment recorded.';
        body = (
          <>
            <FlowField label="Outward pass">{f.outward.id}</FlowField>
            <FlowField label="Vehicle">{vehicle}</FlowField>
            <FlowField label="Final status">{f.exit.status}</FlowField>
            <FlowField label="Audit record">{f.exit.audit}</FlowField>
          </>
        );
        primary = 'Back to dashboard';
        onPrimary = () => (onStep(null), router.push('/gate'));
        break;
    }
  }

  if (!f)
    return (
      <FieldModal open title="Gate" sub={flow.status === 'error' ? flow.error?.message : 'Loading gate details…'} primary={flow.status === 'error' ? 'Retry' : 'Loading'} onPrimary={flow.retry} onClose={close} disabled={flow.status !== 'error'}>
        <div className="grid h-40 place-items-center text-ink-3">{flow.status === 'error' ? null : <Loader2 className="animate-spin" />}</div>
      </FieldModal>
    );

  return (
    <FieldModal
      open
      title={title}
      sub={sub}
      primary={primary}
      onPrimary={onPrimary}
      onClose={() => onStep(null)}
      busy={busy}
      error={error}
      disabled={(step === 'reconcile' && !wb.data) || (step === 'block' && (!reason || !remarks.trim()))}>
      {body}
    </FieldModal>
  );
}
