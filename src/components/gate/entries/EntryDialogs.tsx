'use client';
/** PROMPT 02A gate-entry dialogs shared by the documents / approval pages and GateFlow. */
import {useState} from 'react';
import {isApiError} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {ApiErrorState} from '@/components/ui/ApiStates';
import {BLOCK_REASONS, gateEntriesRepository as repo, VENDOR_DOC_OF, VENDOR_DOC_TYPES, type BlockReason, type DocType, type DocView, type VendorDocType} from '@/repositories/gate-entries.repository';
import {gateShipmentsRepository as shipmentsRepo, type DocType as ShipmentDocType} from '@/repositories/gate-shipments.repository';
import {toast} from '@/store';
import {dtText, firstError, human} from './EntryKit';

const HOLD_LOCATIONS = ['Security holding area', 'Yard parking', 'Outside gate'];

/** POST gate/entries/{id}/block (gate.operate). */
export function BlockDialog({entryId, title, onClose, onDone}: {entryId: string; title: string; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [reason, setReason] = useState<BlockReason>('MISSING_DOCUMENT');
  const [hold, setHold] = useState<string>('Security holding area');
  const [remarks, setRemarks] = useState('');
  const go = () => w.run(k => repo.block(entryId, {reason, holdLocation: hold || null, remarks: remarks.trim()}, k), {success: 'Entry blocked', reload: onDone}).then(r => r && (onDone(), onClose()));
  return (
    <FieldModal open title="Block gate entry" sub={`${title} · the vehicle cannot proceed until this is resolved.`} primary="Confirm block" tone="red" onPrimary={go} onClose={onClose} busy={w.busy} error={firstError(w.fieldErrors)} disabled={remarks.trim().length < 5}>
      <FlowField label="Reason" required>
        <select value={reason} onChange={e => setReason(e.target.value as BlockReason)} className={fieldCls} aria-label="Reason">
          {BLOCK_REASONS.map(r => (
            <option key={r} value={r}>
              {human(r)}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Hold location">
        <select value={hold} onChange={e => setHold(e.target.value)} className={fieldCls} aria-label="Hold location">
          {HOLD_LOCATIONS.map(r => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Remarks" required>
        <input value={remarks} onChange={e => setRemarks(e.target.value)} maxLength={500} placeholder="At least 5 characters" className={fieldCls} aria-label="Remarks" />
      </FlowField>
    </FieldModal>
  );
}

/** POST gate/entries/{id}/unblock (gate.approve): resumes where the entry paused. */
export function UnblockDialog({entryId, title, onClose, onDone}: {entryId: string; title: string; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [remarks, setRemarks] = useState('');
  const go = () => w.run(k => repo.unblock(entryId, remarks.trim(), k), {success: 'Entry unblocked', reload: onDone}).then(r => r && (onDone(), onClose()));
  return (
    <FieldModal open title="Unblock gate entry" sub={title} primary="Unblock" onPrimary={go} onClose={onClose} busy={w.busy} error={firstError(w.fieldErrors)} disabled={remarks.trim().length < 5}>
      <FlowField label="Remarks" required>
        <input value={remarks} onChange={e => setRemarks(e.target.value)} maxLength={500} placeholder="What was resolved (5+ characters)" className={fieldCls} aria-label="Remarks" />
      </FlowField>
    </FieldModal>
  );
}

/** POST gate/documents/{docId}/verify (gate.operate). */
export function VerifyDocDialog({doc, onClose, onDone}: {doc: DocView; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [decision, setDecision] = useState<'VERIFIED' | 'REJECTED' | 'EXEMPTED'>('VERIFIED');
  const [refNo, setRefNo] = useState(doc.refNo ?? '');
  const [validUntil, setValidUntil] = useState(doc.validUntil ?? '');
  const [note, setNote] = useState('');
  const eway = doc.docType === 'EWAY_BILL';
  const needNote = decision !== 'VERIFIED' && note.trim().length < 5;
  const needDate = decision === 'VERIFIED' && eway && !validUntil;
  const go = () =>
    w
      .run(k => repo.verifyDocument(doc.id, {decision, ...(refNo.trim() !== (doc.refNo ?? '') ? {refNo: refNo.trim() || null} : {}), ...(validUntil !== (doc.validUntil ?? '') ? {validUntil: validUntil || null} : {}), note: note.trim() || null}, k), {success: `${doc.label}: ${human(decision)}`, reload: onDone})
      .then(r => r && (onDone(), onClose()));
  return (
    <FieldModal open title={`Check ${doc.label}`} sub={doc.fileName ? `${doc.fileName}${doc.sizeLabel ? ` · ${doc.sizeLabel}` : ''}` : 'No file attached'} primary="Save decision" tone={decision === 'REJECTED' ? 'red' : 'brand'} onPrimary={go} onClose={onClose} busy={w.busy} error={firstError(w.fieldErrors)} disabled={needNote || needDate}>
      <FlowField label="Decision" required>
        <select value={decision} onChange={e => setDecision(e.target.value as typeof decision)} className={fieldCls} aria-label="Decision">
          <option value="VERIFIED">Verified</option>
          <option value="REJECTED">Rejected</option>
          <option value="EXEMPTED">Exemption recorded</option>
        </select>
      </FlowField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FlowField label="Reference no.">
          <input value={refNo} onChange={e => setRefNo(e.target.value)} maxLength={60} className={fieldCls} aria-label="Reference number" />
        </FlowField>
        <FlowField label="Valid until" required={eway && decision === 'VERIFIED'}>
          <input type="date" value={validUntil} onChange={e => setValidUntil(e.target.value)} className={fieldCls} aria-label="Valid until" />
        </FlowField>
      </div>
      <FlowField label="Note" required={decision !== 'VERIFIED'}>
        <input value={note} onChange={e => setNote(e.target.value)} maxLength={500} placeholder={decision === 'VERIFIED' ? 'Optional' : 'Reason (5+ characters)'} className={fieldCls} aria-label="Note" />
      </FlowField>
    </FieldModal>
  );
}

/**
 * POST gate/shipments/{id}/documents (gate.operate): attach a missing paper to the entry's shipment,
 * by reference number and/or a scanned file (media receipt). It then shows up for verification.
 */
export function AttachDocDialog({shipmentId, docType, onClose, onDone}: {shipmentId: string; docType: DocType; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [refNo, setRefNo] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const eway = docType === 'EWAY_BILL';
  const go = async () => {
    let receipt: string | null = null;
    if (file) {
      setUploading(true);
      try {
        receipt = (await shipmentsRepo.upload(file)).receipt;
      } catch (e) {
        toast.error('Upload failed', isApiError(e) ? e.message : undefined);
        return;
      } finally {
        setUploading(false);
      }
    }
    const body = {docType: docType as ShipmentDocType, refNo: refNo.trim() || null, validUntil: validUntil || null, receipt};
    const r = await w.run(k => shipmentsRepo.attachDocument(shipmentId, body, k), {success: `${human(docType)} attached`, reload: onDone});
    if (r) {
      onDone();
      onClose();
    }
  };
  return (
    <FieldModal open title={`Attach ${human(docType)}`} sub="Reference number, a scanned copy, or both. Verify it next." primary="Attach" onPrimary={go} onClose={onClose} busy={w.busy || uploading} error={firstError(w.fieldErrors)} disabled={!refNo.trim() && !file}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FlowField label="Reference no.">
          <input value={refNo} onChange={e => setRefNo(e.target.value)} maxLength={60} className={fieldCls} aria-label="Reference number" />
        </FlowField>
        <FlowField label="Valid until" required={eway}>
          <input type="date" value={validUntil} onChange={e => setValidUntil(e.target.value)} className={fieldCls} aria-label="Valid until" />
        </FlowField>
      </div>
      <FlowField label="Scanned copy">
        <input type="file" accept="application/pdf,image/jpeg,image/png,image/tiff" onChange={e => setFile(e.target.files?.[0] ?? null)} className={fieldCls} aria-label="Scanned copy" />
      </FlowField>
    </FieldModal>
  );
}

/** GET gate/documents/{docId}/preview: signed link (5 min). */
export function DocPreviewDialog({docId, onClose}: {docId: string; onClose: () => void}) {
  const res = useLoad(sig => repo.previewDocument(docId, {signal: sig}), [docId]);
  const d = res.data;
  return (
    <FieldModal open title="Document preview" sub={d ? `${d.label}${d.fileName ? ` · ${d.fileName}` : ''}${d.sizeLabel ? ` · ${d.sizeLabel}` : ''}` : 'Loading…'} primary={d?.url ? 'Open file' : 'Close'} onPrimary={() => (d?.url ? window.open(d.url, '_blank', 'noopener') : onClose())} onClose={onClose} disabled={!d}>
      {res.status === 'error' && !d ? <ApiErrorState error={res.error} onRetry={res.retry} /> : null}
      {d ? (
        <>
          <FlowField label="Document reference">{d.refNo ?? '—'}</FlowField>
          <FlowField label="Vendor">{d.vendor.name ?? '—'}</FlowField>
          <FlowField label="Document status">{d.statusText}</FlowField>
          <FlowField label="Valid until">{d.validUntil ?? '—'}</FlowField>
          <FlowField label="Uploaded">{dtText(d.uploadedAt)}</FlowField>
          {d.mediaPurged ? <p className="text-[0.86rem] text-ink-2">The scan was removed by the retention policy.</p> : !d.url ? <p className="text-[0.86rem] text-ink-2">No file attached to this document.</p> : null}
        </>
      ) : null}
    </FieldModal>
  );
}

/** POST gate/entries/{id}/notify-vendor: recorded; vendor delivery is NOT_AVAILABLE yet. */
export function NotifyVendorDialog({entryId, missing, title, onClose}: {entryId: string; missing: readonly DocType[]; title: string; onClose: () => void}) {
  const w = useWrite();
  const initial = [...new Set(missing.flatMap(t => VENDOR_DOC_OF[t] ?? []))];
  const [types, setTypes] = useState<VendorDocType[]>(initial.length ? initial : ['CHALLAN']);
  const [note, setNote] = useState('');
  const toggle = (t: VendorDocType) => setTypes(s => (s.includes(t) ? s.filter(x => x !== t) : [...s, t]));
  const go = () =>
    w
      .run(k => repo.notifyVendor(entryId, {docTypes: types, note: note.trim()}, k), {
        success: 'Recorded — not sent to the vendor yet',
        onError: e => {
          if (isApiError(e) && e.code === 'NOT_PORTAL_DISPATCH') {
            toast.error('Not a vendor-portal dispatch', 'Call the vendor for the missing papers.');
            return true;
          }
          return false;
        },
      })
      .then(r => r && onClose());
  return (
    <FieldModal open title="Request missing documents" sub={title} primary="Record request" onPrimary={go} onClose={onClose} busy={w.busy} error={firstError(w.fieldErrors)} disabled={!types.length || note.trim().length < 5}>
      <FlowField label="Documents" required>
        <div className="flex flex-wrap gap-3">
          {VENDOR_DOC_TYPES.map(t => (
            <label key={t} className="flex items-center gap-2 text-[0.92rem]">
              <input type="checkbox" checked={types.includes(t)} onChange={() => toggle(t)} /> {human(t)}
            </label>
          ))}
        </div>
      </FlowField>
      <FlowField label="Message" required>
        <input value={note} onChange={e => setNote(e.target.value)} maxLength={500} placeholder="What the vendor should send (5+ characters)" className={fieldCls} aria-label="Message" />
      </FlowField>
      <p className="text-[0.84rem] text-ink-2">The request is recorded on the ASN. Delivery to the vendor is not available yet.</p>
    </FieldModal>
  );
}
