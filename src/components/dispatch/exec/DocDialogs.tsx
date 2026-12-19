'use client';
/** Writes on dispatch documents: enter an e-way bill / LR copy, change its vehicle, extend its validity. */
import {useEffect, useRef, useState} from 'react';
import {Upload} from 'lucide-react';
import {useWrite} from '@/components/dashboard/useWrite';
import {ReasonDialog} from '@/components/fulfilment/FlowScreens';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {pbtn} from '@/components/pickpack/PickKit';
import {dispatchDocsRepository as repo} from '@/repositories/dispatch-docs.repository';
import {fulfilmentFlowRepository} from '@/repositories/fulfilment-flow.repository';
import type {EwayBill} from '@/repositories/quality.repository';
import {toast} from '@/store';
import {dt, refusal} from './ExecKit';

export function AddDocDialog({shipmentId, shipmentNo, type, onClose, onSaved}: {shipmentId: string; shipmentNo: string; type: 'EWAY_BILL' | 'LR_COPY' | null; onClose: () => void; onSaved: () => void}) {
  const w = useWrite();
  const eway = type === 'EWAY_BILL';
  const [no, setNo] = useState('');
  const [valid, setValid] = useState('');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const pick = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!type) return;
    setNo('');
    setValid('');
    setNote('');
    setFile(null);
  }, [type]);
  const okNo = eway ? /^\d{12}$/.test(no) : /^[A-Za-z0-9/-]{3,40}$/.test(no.trim());
  const okDate = !eway || (valid !== '' && new Date(valid).getTime() > Date.now());

  return (
    <FieldModal
      open={type !== null}
      title={eway ? 'Enter e-way bill' : 'Add LR copy'}
      sub={eway ? `Generate the bill on the GST portal, then enter it here for ${shipmentNo}.` : `Transporter receipt of ${shipmentNo}.`}
      primary="Save"
      busy={w.busy}
      disabled={!okNo || !okDate}
      error={Object.values(w.fieldErrors)[0] ?? (valid && !okDate ? 'The validity has to be in the future.' : undefined)}
      onClose={onClose}
      onPrimary={async () => {
        if (!type) return;
        const r = await w.run(
          async k => {
            const receipt = file ? (await fulfilmentFlowRepository.uploadDocument(file)).receipt : undefined;
            return repo.addDocument(shipmentId, {docType: type, refNo: no.trim(), ...(eway ? {validUntil: new Date(valid).toISOString()} : {}), ...(receipt ? {receipt} : {}), ...(note.trim() ? {note: note.trim()} : {})}, k);
          },
          {success: eway ? 'E-way bill saved' : 'LR copy saved', onError: refusal('Could not save the document', onSaved)},
        );
        if (r) {
          onSaved();
          onClose();
        }
      }}>
      <FlowField label={eway ? 'E-way bill number' : 'LR number'} required>
        <input value={no} onChange={e => setNo(eway ? e.target.value.replace(/\D/g, '').slice(0, 12) : e.target.value.slice(0, 40))} inputMode={eway ? 'numeric' : 'text'} placeholder={eway ? '12 digits' : 'Letters, numbers, / and -'} aria-label={eway ? 'E-way bill number' : 'LR number'} className={fieldCls} />
      </FlowField>
      {eway ? (
        <FlowField label="Valid until" required>
          <input type="datetime-local" value={valid} onChange={e => setValid(e.target.value)} aria-label="Valid until" className={fieldCls} />
        </FlowField>
      ) : null}
      <FlowField label="Copy (PDF or photo)">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => pick.current?.click()} className={pbtn('white', 'h-10 text-[0.84rem]')}>
            <Upload size={15} /> Choose file
          </button>
          <span className="min-w-0 flex-1 truncate text-[0.84rem] text-ink-2">{file?.name ?? 'No file chosen'}</span>
          <input
            ref={pick}
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            hidden
            onChange={e => {
              const f = e.target.files?.[0] ?? null;
              e.target.value = '';
              if (f && f.size > 10 * 1024 * 1024) toast.error('The file is larger than 10 MB', f.name);
              else setFile(f);
            }}
          />
        </div>
      </FlowField>
      <FlowField label="Note">
        <input value={note} onChange={e => setNote(e.target.value)} maxLength={300} aria-label="Note" className={fieldCls} />
      </FlowField>
    </FieldModal>
  );
}

/** Part B (vehicle change) or a validity extension of an e-way bill already entered. */
export function EwayDialog({bill, mode, onClose, onSaved}: {bill: EwayBill | null; mode: 'vehicle' | 'extend' | null; onClose: () => void; onSaved: () => void}) {
  const w = useWrite();
  const [vehicle, setVehicle] = useState('');
  const [valid, setValid] = useState('');
  const [km, setKm] = useState('');
  const [place, setPlace] = useState('');
  const open = bill !== null && mode !== null;
  useEffect(() => {
    if (!open) return;
    setVehicle('');
    setValid('');
    setKm('');
    setPlace('');
  }, [open]);
  const ok = mode === 'vehicle' ? /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{1,4}$/.test(vehicle.replace(/[\s-]/g, '')) : valid !== '' && new Date(valid).getTime() > Date.now() && Number(km) >= 1 && Number(km) <= 4000 && place.trim().length >= 2;

  return (
    <ReasonDialog
      open={open}
      title={mode === 'vehicle' ? 'Change the vehicle' : 'Extend the validity'}
      sub={bill ? `E-way bill ${bill.ewbNo}${bill.validUntil ? ` · valid until ${dt(bill.validUntil)}` : ''}. Change it on the GST portal as well.` : undefined}
      primary="Save"
      busy={w.busy}
      disabled={!ok}
      fieldErrors={w.fieldErrors}
      onClose={onClose}
      onSubmit={async reason => {
        if (!bill) return;
        const r = await w.run(
          async k => {
            if (mode === 'vehicle') await repo.changeVehicle(bill.id, {expectedVersion: bill.version, vehicleNo: vehicle.replace(/[\s-]/g, ''), reason}, k);
            else await repo.extendValidity(bill.id, {expectedVersion: bill.version, validUntil: new Date(valid).toISOString(), reason, remainingKm: Number(km), currentPlace: place.trim()}, k);
            return true;
          },
          {success: 'E-way bill updated', onError: refusal('Could not update the e-way bill', onSaved)},
        );
        if (r) {
          onSaved();
          onClose();
        }
      }}>
      {mode === 'vehicle' ? (
        <FlowField label="New vehicle number" required>
          <input value={vehicle} onChange={e => setVehicle(e.target.value.toUpperCase())} maxLength={15} placeholder={bill?.vehicleNo ?? 'AP16TX1234'} aria-label="New vehicle number" className={fieldCls} />
        </FlowField>
      ) : (
        <>
          <FlowField label="New valid until" required>
            <input type="datetime-local" value={valid} onChange={e => setValid(e.target.value)} aria-label="New valid until" className={fieldCls} />
          </FlowField>
          <FlowField label="Remaining distance (km)" required>
            <input value={km} onChange={e => setKm(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" aria-label="Remaining distance in km" className={fieldCls} />
          </FlowField>
          <FlowField label="Current place" required>
            <input value={place} onChange={e => setPlace(e.target.value)} maxLength={120} aria-label="Current place" className={fieldCls} />
          </FlowField>
        </>
      )}
    </ReasonDialog>
  );
}
