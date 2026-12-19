'use client';
/** Staff side of a delivery: code, receiver, quantities, photos and signature, plus failed / no-code delivery. */
import {useEffect, useRef, useState} from 'react';
import {AlertTriangle, Box, Camera, CircleCheck, PenLine, Plus, Send, ShieldCheck, User, X} from 'lucide-react';
import {useWrite} from '@/components/dashboard/useWrite';
import {ReasonDialog} from '@/components/fulfilment/FlowScreens';
import {FlowField, fieldCls} from '@/components/gate/FieldModal';
import {PCheck, pbtn} from '@/components/pickpack/PickKit';
import {cn} from '@/lib/hooks';
import {dispatchExecRepository as repo, type DeliverInput} from '@/repositories/dispatch-exec.repository';
import {fulfilmentFlowRepository} from '@/repositories/fulfilment-flow.repository';
import type {ShipmentLine, ShipmentStatus} from '@/repositories/fulfilment-flow.types';
import {toast} from '@/store';
import {useCan} from '@/store/shell';
import {ECard, ETitle, Notice, num, refusal} from './ExecKit';
import {SignaturePad, signatureFile} from './SignaturePad';

const MAX = 10 * 1024 * 1024;
const FAIL_REASONS = ['Customer not available', 'Customer refused the delivery', 'Address not found', 'Road or weather problem', 'Vehicle breakdown', 'Goods damaged'];
const box = 'h-10 w-full rounded-lg border border-line bg-surface px-3 text-[0.88rem] outline-none focus:border-brand';

export function PodForm({shipmentId, status, lines, customer, reload}: {shipmentId: string; status: ShipmentStatus; lines: ShipmentLine[]; customer: string | null; reload: () => void}) {
  const can = useCan();
  const mayDeliver = can('logistics.delivery_confirm');
  const mayOverride = can('logistics.delivery_override');
  const maySend = can('logistics.dispatch_assign');
  const w = useWrite();

  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [qty, setQty] = useState<Record<number, string>>({});
  const [boxes, setBoxes] = useState('');
  const [seals, setSeals] = useState(false);
  const [photos, setPhotos] = useState<{file: File; url: string}[]>([]);
  const [drawn, setDrawn] = useState(false);
  const [dialog, setDialog] = useState<'override' | 'failed' | null>(null);
  const [why, setWhy] = useState(FAIL_REASONS[0]);
  const pad = useRef<HTMLCanvasElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach(u => URL.revokeObjectURL(u)), []);

  const out = status === 'OUT_FOR_DELIVERY';
  const onRoad = out || status === 'DISPATCHED';
  const bad = lines.some(l => {
    const v = qty[l.lineNo];
    return v !== undefined && (v === '' || !Number.isInteger(Number(v)) || Number(v) < 0 || Number(v) > l.packed);
  });
  const issues = Object.entries(w.fieldErrors).map(([k, v]) => [k.replace(/^body\./, ''), v] as const);
  const named = name.trim().length >= 2;

  const add = (files: FileList | null) => {
    const next: typeof photos = [];
    for (const f of Array.from(files ?? [])) {
      if (!/^image\/(jpeg|png)$/.test(f.type)) toast.error('Use a JPG or PNG photo', f.name);
      else if (f.size > MAX) toast.error('The photo is larger than 10 MB', f.name);
      else if (photos.length + next.length >= 10) toast.error('At most 10 photos');
      else {
        const url = URL.createObjectURL(f);
        urls.current.push(url);
        next.push({file: f, url});
      }
    }
    if (next.length) setPhotos(p => [...p, ...next]);
  };

  /** Uploads the evidence first; the receipts go with the delivery. */
  const evidence = async (): Promise<DeliverInput> => {
    const podReceipts: string[] = [];
    for (const p of photos) podReceipts.push((await fulfilmentFlowRepository.uploadDocument(p.file)).receipt);
    const sign = drawn ? await signatureFile(pad.current) : null;
    const changed = lines.filter(l => qty[l.lineNo] !== undefined && Number(qty[l.lineNo]) !== l.packed).map(l => ({lineNo: l.lineNo, qty: Number(qty[l.lineNo])}));
    return {
      receiverName: name.trim(),
      ...(podReceipts.length ? {podReceipts} : {}),
      ...(sign ? {signatureReceipt: (await fulfilmentFlowRepository.uploadDocument(sign)).receipt} : {}),
      ...(changed.length ? {receivedLines: changed} : {}),
      ...(seals ? {sealsIntact: true} : {}),
      ...(boxes !== '' ? {receivedPackages: Number(boxes)} : {}),
    };
  };

  const finish = (ok: unknown) => {
    if (!ok) return;
    setDialog(null);
    reload();
  };

  if (!onRoad && status !== 'DELIVERY_FAILED')
    return (
      <Notice tone="grey">
        {status === 'RETURNED_TO_WAREHOUSE' ? 'This shipment came back to the warehouse.' : 'This shipment has not left the warehouse yet. Delivery can be recorded after the trip departs.'}
      </Notice>
    );

  return (
    <div className="space-y-5">
      {!out ? (
        <Notice>
          <div className="flex flex-wrap items-center gap-3">
            <p className="min-w-0 flex-1 basis-60">{status === 'DELIVERY_FAILED' ? 'The last attempt failed. Send it out again after the re-delivery is planned.' : 'Send the shipment out for delivery. The customer then gets a 6-digit delivery code.'}</p>
            {maySend ? (
              <button type="button" disabled={w.busy} onClick={async () => finish(await w.run(async k => (await repo.outForDelivery(shipmentId, k), true), {success: 'Out for delivery. The customer has the code.', reload, onError: refusal('Could not send it out', reload)}))} className={pbtn('orange', 'h-10 text-[0.84rem]')}>
                <Send size={14} /> Send out for delivery
              </button>
            ) : null}
          </div>
        </Notice>
      ) : null}

      {onRoad && (mayDeliver || mayOverride) ? (
        <>
          <div className="grid items-start gap-5 md:grid-cols-2">
            <ECard>
              <ETitle icon={<ShieldCheck size={17} />}>Delivery Code</ETitle>
              <p className="mt-2 text-[0.8rem] text-ink-2">Ask the receiver for the 6-digit code. It is checked when you complete the delivery.</p>
              <input
                value={otp}
                onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                disabled={!out}
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="------"
                aria-label="6-digit delivery code"
                className={cn('mt-3 h-12 w-full rounded-xl border bg-surface text-center font-mono text-[1.3rem] font-bold tracking-[0.5em] outline-none focus:border-brand disabled:opacity-50', issues.some(([k]) => k === 'otp') ? 'border-red text-red' : 'border-line-strong')}
              />
              {maySend && out ? (
                <button type="button" disabled={w.busy} onClick={() => void w.run(k => repo.resendOtp(shipmentId, k), {success: 'A new code was sent to the customer', onError: refusal('Could not send a new code')})} className="mt-3 text-[0.82rem] font-semibold text-brand hover:underline disabled:opacity-50">
                  Send a new code
                </button>
              ) : null}
            </ECard>

            <ECard>
              <ETitle icon={<User size={17} />}>Receiver</ETitle>
              <label className="mt-3 block text-[0.8rem] font-semibold">
                Received by *
                <input value={name} onChange={e => setName(e.target.value)} maxLength={120} placeholder={customer ?? 'Name of the person'} className={cn(box, 'mt-1.5 font-normal')} />
              </label>
              <label className="mt-3 block text-[0.8rem] font-semibold">
                Boxes received
                <input value={boxes} onChange={e => setBoxes(e.target.value.replace(/\D/g, '').slice(0, 3))} inputMode="numeric" className={cn(box, 'mt-1.5 font-normal')} />
              </label>
              <PCheck checked={seals} onChange={setSeals} className="mt-4 text-[0.84rem]">
                Seals were intact at the door
              </PCheck>
            </ECard>

            <ECard>
              <ETitle icon={<Camera size={17} />} note={`${photos.length} of 10`}>
                Photo Proof
              </ETitle>
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {photos.map(p => (
                  <span key={p.url} className="relative aspect-square overflow-hidden rounded-lg border border-line">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={p.file.name} className="size-full object-cover" />
                    <button type="button" onClick={() => setPhotos(x => x.filter(i => i.url !== p.url))} aria-label={`Remove ${p.file.name}`} className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-black/60 text-white">
                      <X size={12} />
                    </button>
                  </span>
                ))}
                <button type="button" onClick={() => pick.current?.click()} className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line-strong text-[0.72rem] text-ink-2 hover:border-brand hover:text-brand">
                  <Plus size={15} /> Add photo
                </button>
                <input
                  ref={pick}
                  type="file"
                  accept="image/jpeg,image/png"
                  multiple
                  hidden
                  onChange={e => {
                    add(e.target.files);
                    e.target.value = '';
                  }}
                />
              </div>
            </ECard>

            <ECard>
              <ETitle
                icon={<PenLine size={16} />}
                note="(Receiver)"
                action={
                  <button type="button" onClick={() => setDrawn(false)} className="text-[0.82rem] text-ink-2 hover:text-brand">
                    Clear
                  </button>
                }>
                e-Signature
              </ETitle>
              <SignaturePad canvas={pad} drawn={drawn} onDrawn={() => setDrawn(true)} />
            </ECard>
          </div>

          <ECard>
            <ETitle icon={<Box size={17} />} note={`${lines.length} item${lines.length === 1 ? '' : 's'}`}>
              Received Quantities
            </ETitle>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[460px] text-left text-[0.84rem]">
                <thead className="text-[0.7rem] tracking-wide text-ink-2 uppercase">
                  <tr className="border-b border-line">
                    <th className="py-2.5 pr-3 font-semibold">Item</th>
                    <th className="py-2.5 pr-3 text-right font-semibold">Sent</th>
                    <th className="w-32 py-2.5 text-right font-semibold">Received</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map(l => (
                    <tr key={l.lineNo} className="border-b border-line last:border-0">
                      <td className="py-3 pr-3">
                        <p className="font-semibold">{l.name ?? l.sku ?? `Line ${l.lineNo}`}</p>
                        <p className="text-[0.74rem] text-ink-3">{[l.sku, l.packLabel].filter(Boolean).join(' · ')}</p>
                      </td>
                      <td className="py-3 pr-3 text-right">{num(l.packed)}</td>
                      <td className="py-3 text-right">
                        <input value={qty[l.lineNo] ?? String(l.packed)} onChange={e => setQty(q => ({...q, [l.lineNo]: e.target.value.replace(/\D/g, '').slice(0, 7)}))} inputMode="numeric" aria-label={`Received quantity of ${l.name ?? l.sku ?? `line ${l.lineNo}`}`} className={cn(box, 'w-24 text-right')} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {bad ? <p className="mt-2 text-[0.8rem] text-red">The received quantity cannot be more than what was sent.</p> : null}
          </ECard>

          {issues.length && !dialog ? <Notice tone="red">{issues.map(([k, v]) => `${k === 'otp' ? 'The delivery code' : k} ${v}`).join('. ')}</Notice> : null}

          <div className="flex flex-wrap gap-3 rounded-[18px] border border-line bg-surface p-4 shadow-card">
            {mayDeliver ? (
              <button type="button" disabled={w.busy} onClick={() => setDialog('failed')} className={pbtn('outline-red', 'h-11 flex-1 text-[0.86rem]')}>
                <AlertTriangle size={15} /> Delivery failed
              </button>
            ) : null}
            {mayOverride ? (
              <button type="button" disabled={w.busy || !named || bad} title={named ? undefined : 'Enter the receiver first'} onClick={() => setDialog('override')} className={pbtn('white', 'h-11 flex-1 text-[0.86rem]')}>
                Deliver without code
              </button>
            ) : null}
            {mayDeliver ? (
              <button
                type="button"
                disabled={w.busy || !out || otp.length !== 6 || !named || bad}
                onClick={async () => finish(await w.run(async k => (await repo.deliver(shipmentId, {otp, ...(await evidence())}, k), true), {success: 'Delivery completed', reload, onError: refusal('Could not complete the delivery')}))}
                className={pbtn('orange', 'h-11 flex-[2] text-[0.9rem]')}>
                <CircleCheck size={17} /> {w.busy ? 'Completing…' : 'Complete delivery'}
              </button>
            ) : null}
          </div>
        </>
      ) : null}

      <ReasonDialog
        open={dialog === 'override'}
        title="Deliver without the code"
        sub="Use this when the customer cannot give the code. A second person approves it at settlement."
        primary="Deliver"
        busy={w.busy}
        fieldErrors={w.fieldErrors}
        onClose={() => setDialog(null)}
        onSubmit={async reason => finish(await w.run(async k => (await repo.deliverOverride(shipmentId, {reason, ...(await evidence())}, k), true), {success: 'Delivery completed', reload, onError: refusal('Could not complete the delivery')}))}
      />
      <ReasonDialog
        open={dialog === 'failed'}
        title="Delivery failed"
        sub="The team then decides between a new attempt and a return to the warehouse."
        primary="Record failed delivery"
        tone="red"
        required={false}
        min={3}
        busy={w.busy}
        fieldErrors={w.fieldErrors}
        onClose={() => setDialog(null)}
        onSubmit={async note => finish(await w.run(async k => (await repo.deliveryFailed(shipmentId, {reason: why, ...(note ? {note} : {})}, k), true), {success: 'Failed delivery recorded', reload, onError: refusal('Could not record it', reload)}))}>
        <FlowField label="Reason" required>
          <select aria-label="Reason" value={why} onChange={e => setWhy(e.target.value)} className={fieldCls}>
            {FAIL_REASONS.map(r => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </FlowField>
      </ReasonDialog>
    </div>
  );
}
