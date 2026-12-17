'use client';
/**
 * Gate ASN group (PROMPT 02A) dialogs: record ASN, match PO, create shipment (convert), link shipment,
 * request document, attach document, reminder (ASN / PO), correction, hold / release — plus the N04
 * consignment timeline list. Every dialog is one write intent (useWrite); vendor-facing writes end with
 * "Recorded — not sent to the vendor yet" (the vendor channel is NOT_AVAILABLE).
 */
import {useState, type ReactNode} from 'react';
import {isApiError} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {useWrite} from '@/components/dashboard/useWrite';
import {ApiErrorState, EmptyState, Skeleton} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {
  ASN_HOLD_REASONS,
  CORRECTION_FIELDS,
  DOC_TYPES,
  NOT_SENT,
  TRANSPORT_TYPES,
  dash,
  dateTime,
  gateAsnRepository as repo,
  uploadGateDocument,
  type Asn,
  type AsnHoldReason,
  type AsnTimeline,
  type ConvertResult,
  type CorrectionField,
  type DocType,
  type TransportType,
} from '@/repositories/gate-asn.repository';
import {toast} from '@/store';

/** 409 with a business code (REMINDER_TOO_SOON, ASN_ON_HOLD, CORRECTION_PENDING …): show the server message. */
export const conflictMessage = (title: string, reload?: () => void) => (e: unknown) => {
  if (isApiError(e) && e.status === 409) {
    toast.error(title, e.message);
    reload?.();
    return true;
  }
  return false;
};
const firstError = (f: Record<string, string>) => {
  const [k, v] = Object.entries(f)[0] ?? [];
  return k ? `${k.replace(/^body\./, '')}: ${v}` : undefined;
};
const isoOf = (local: string) => (local ? new Date(local).toISOString() : undefined);
const label = (s: string) => s.replaceAll('_', ' ').toLowerCase().replace(/^./, c => c.toUpperCase());

export type AsnDialogKind = 'match' | 'convert' | 'link' | 'requestDoc' | 'attachDoc' | 'remind' | 'correction' | 'hold' | 'release';
export type AsnDialogState = {kind: AsnDialogKind; asn: Asn} | {kind: 'record' | 'poRemind'; warehouseId: string} | null;

/** One switch for every ASN dialog. `onDone` gets the fresh ASN (or the convert result) to reload the page. */
export function AsnDialog({state, onClose, onDone, onConverted}: {state: AsnDialogState; onClose: () => void; onDone: (a?: Asn) => void; onConverted?: (r: ConvertResult) => void}) {
  if (!state) return null;
  const done = (a?: Asn) => (onClose(), onDone(a));
  switch (state.kind) {
    case 'record':
      return <RecordAsnDialog warehouseId={state.warehouseId} onClose={onClose} onDone={done} />;
    case 'poRemind':
      return <PoReminderDialog warehouseId={state.warehouseId} onClose={onClose} />;
    case 'match':
      return <MatchPoDialog asn={state.asn} onClose={onClose} onDone={done} />;
    case 'convert':
      return <ConvertDialog asn={state.asn} onClose={onClose} onDone={r => (onClose(), onDone(r.asn), onConverted?.(r))} />;
    case 'link':
      return <LinkShipmentDialog asn={state.asn} onClose={onClose} onDone={done} />;
    case 'requestDoc':
      return <RequestDocDialog asn={state.asn} onClose={onClose} onDone={done} />;
    case 'attachDoc':
      return <AttachDocDialog asn={state.asn} onClose={onClose} onDone={() => done()} />;
    case 'remind':
      return <RemindDialog asn={state.asn} onClose={onClose} onDone={done} />;
    case 'correction':
      return <CorrectionDialog asn={state.asn} onClose={onClose} onDone={done} />;
    case 'hold':
      return <HoldDialog asn={state.asn} onClose={onClose} onDone={done} />;
    case 'release':
      return <ReleaseDialog asn={state.asn} onClose={onClose} onDone={done} />;
  }
}

function TextArea({value, onChange, label: l, placeholder}: {value: string; onChange: (v: string) => void; label: string; placeholder?: string}) {
  return <textarea aria-label={l} value={value} placeholder={placeholder} maxLength={500} onChange={e => onChange(e.target.value)} className={cn(fieldCls, 'min-h-24 py-3')} />;
}

// ── record ASN (staff entry from an open PO) ──
function RecordAsnDialog({warehouseId, onClose, onDone}: {warehouseId: string; onClose: () => void; onDone: (a: Asn) => void}) {
  const pos = useLoad(signal => repo.purchaseOrders({warehouseId}, {signal}), [warehouseId]);
  const w = useWrite();
  const [poId, setPoId] = useState('');
  const [ref, setRef] = useState('');
  const [eta, setEta] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [transport, setTransport] = useState<TransportType | ''>('');
  const [carrier, setCarrier] = useState('');
  const [is3pl, setIs3pl] = useState(false);
  const [driver, setDriver] = useState('');
  const [mobile, setMobile] = useState('');
  const [qty, setQty] = useState<Record<string, number>>({});
  const list = (pos.data ?? []).filter(p => p.vendor !== null);
  const po = list.find(p => p.id === poId);
  const lines = (po?.lines ?? []).filter(l => l.remainingQty > 0);
  const chosen = lines.map(l => ({variantId: l.variantId, qty: qty[l.variantId] ?? l.remainingQty})).filter(l => l.qty > 0);
  const ok = !!po?.vendor && ref.trim().length > 0 && !!eta && chosen.length > 0;

  return (
    <FieldModal
      open
      title="Record vendor ASN"
      sub="Enter the advance shipping notice the vendor sent for an open purchase order. It is matched to the PO at once."
      primary="Record ASN"
      busy={w.busy}
      disabled={!ok}
      error={firstError(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        if (!po?.vendor) return;
        const r = await w.run(
          key =>
            repo.create(
              {
                warehouseId,
                vendorId: po.vendor?.id ?? '',
                vendorAsnRef: ref.trim(),
                restockRequestId: po.id,
                etaAt: isoOf(eta) ?? '',
                vehicleRegNo: vehicle.trim() || null,
                transportType: transport || null,
                carrierName: carrier.trim() || null,
                is3pl,
                driverName: driver.trim() || null,
                driverMobile: mobile.trim() || null,
                lines: chosen,
              },
              key,
            ),
          {success: 'ASN recorded', onError: conflictMessage('Could not record the ASN')},
        );
        if (r) onDone(r);
      }}>
      {pos.status === 'error' ? (
        <ApiErrorState error={pos.error} onRetry={pos.retry} />
      ) : (
        <>
          <FlowField label="Purchase order" required>
            <select value={poId} onChange={e => (setPoId(e.target.value), setQty({}))} aria-label="Purchase order" className={fieldCls} disabled={pos.status === 'loading'}>
              <option value="">{pos.status === 'loading' ? 'Loading open POs…' : list.length ? 'Select an open PO' : 'No open PO with a vendor'}</option>
              {list.map(p => (
                <option key={p.id} value={p.id}>
                  {p.poNo ?? p.requestNo} · {dash(p.vendor?.name)} · {p.remainingQty} open
                </option>
              ))}
            </select>
          </FlowField>
          <FlowField label="Vendor ASN reference" required>
            <input value={ref} onChange={e => setRef(e.target.value)} maxLength={40} placeholder="e.g. ASN-2026-081" aria-label="Vendor ASN reference" className={fieldCls} />
          </FlowField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FlowField label="Expected arrival" required>
              <input type="datetime-local" value={eta} onChange={e => setEta(e.target.value)} aria-label="Expected arrival" className={fieldCls} />
            </FlowField>
            <FlowField label="Vehicle">
              <input value={vehicle} onChange={e => setVehicle(e.target.value)} maxLength={16} placeholder="AP 37 BC 2210" aria-label="Vehicle" className={fieldCls} />
            </FlowField>
            <FlowField label="Transport type">
              <select value={transport} onChange={e => setTransport(e.target.value as TransportType | '')} aria-label="Transport type" className={fieldCls}>
                <option value="">—</option>
                {TRANSPORT_TYPES.map(t => (
                  <option key={t} value={t}>
                    {label(t)}
                  </option>
                ))}
              </select>
            </FlowField>
            <FlowField label="Carrier">
              <input value={carrier} onChange={e => setCarrier(e.target.value)} maxLength={120} aria-label="Carrier" className={fieldCls} />
            </FlowField>
            <FlowField label="Driver name">
              <input value={driver} onChange={e => setDriver(e.target.value)} maxLength={120} aria-label="Driver name" className={fieldCls} />
            </FlowField>
            <FlowField label="Driver mobile">
              <input value={mobile} onChange={e => setMobile(e.target.value)} inputMode="tel" aria-label="Driver mobile" className={fieldCls} />
            </FlowField>
          </div>
          <label className="flex items-center gap-2 text-[0.92rem] font-medium">
            <input type="checkbox" checked={is3pl} onChange={e => setIs3pl(e.target.checked)} /> Third-party carrier (3PL · LR copy needed)
          </label>
          {po ? (
            <FlowField label="Lines (quantity from the PO's open quantity)" required>
              <LineQtyTable rows={lines.map(l => ({key: l.variantId, name: `${dash(l.sku)} · ${dash(l.name)}`, max: l.remainingQty, value: qty[l.variantId] ?? l.remainingQty}))} onChange={(k, n) => setQty(s => ({...s, [k]: n}))} />
            </FlowField>
          ) : null}
        </>
      )}
    </FieldModal>
  );
}

function LineQtyTable({rows, onChange}: {rows: {key: string; name: string; max: number; value: number}[]; onChange: (key: string, n: number) => void}) {
  if (!rows.length) return <p className="text-[0.9rem] text-ink-2">No open quantity left.</p>;
  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <table className="w-full text-left text-[0.88rem]">
        <thead className="bg-surface-2 text-[0.8rem] text-ink-2">
          <tr>
            <th className="px-3 py-2">Product</th>
            <th className="px-3 py-2">Open</th>
            <th className="px-3 py-2">Qty</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(r => (
            <tr key={r.key}>
              <td className="px-3 py-2">{r.name}</td>
              <td className="px-3 py-2">{r.max}</td>
              <td className="px-3 py-2">
                <input type="number" min={0} max={r.max} value={r.value} onChange={e => onChange(r.key, Math.max(0, Math.min(r.max, Math.floor(Number(e.target.value) || 0))))} aria-label={`Quantity ${r.name}`} className="h-9 w-24 rounded-md border border-line bg-surface-2 px-2" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── match PO ──
function MatchPoDialog({asn, onClose, onDone}: {asn: Asn; onClose: () => void; onDone: (a: Asn) => void}) {
  const pos = useLoad(signal => repo.purchaseOrders({warehouseId: asn.warehouseId, vendorId: asn.vendor.id}, {signal}), [asn.id]);
  const w = useWrite();
  const [poId, setPoId] = useState(asn.restockRequestId ?? '');
  const list = pos.data ?? [];
  return (
    <FieldModal
      open
      title="Match ASN to purchase order"
      sub="The PO is locked while vendor, products and open quantity are checked."
      primary="Match PO"
      busy={w.busy}
      disabled={!poId}
      error={firstError(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(key => repo.match(asn.id, poId, key), {onError: conflictMessage('Could not match the ASN')});
        if (!r) return;
        if (r.status === 'MATCHED') toast.success('PO matched', `${r.asnRef} · ${dash(r.poRef)}`);
        else toast.error('PO match failed', r.matchIssues.map(i => i.message).join(' · '));
        onDone(r);
      }}>
      <FlowField label="ASN">{asn.asnRef}</FlowField>
      <FlowField label="Vendor">{dash(asn.vendor.name)}</FlowField>
      <FlowField label="Linked PO" required>
        {pos.status === 'error' ? (
          <ApiErrorState error={pos.error} onRetry={pos.retry} />
        ) : (
          <select value={poId} onChange={e => setPoId(e.target.value)} aria-label="Linked PO" className={fieldCls} disabled={pos.status === 'loading'}>
            <option value="">{pos.status === 'loading' ? 'Loading open POs…' : list.length ? 'Select an open PO' : 'No open PO for this vendor'}</option>
            {asn.restockRequestId && !list.some(p => p.id === asn.restockRequestId) ? <option value={asn.restockRequestId}>{dash(asn.poRef)} (current)</option> : null}
            {list.map(p => (
              <option key={p.id} value={p.id}>
                {p.poNo ?? p.requestNo} · {p.remainingQty} open · due {p.requiredBy}
              </option>
            ))}
          </select>
        )}
      </FlowField>
      <FlowField label="Expected quantity">{asn.expectedUnitsLabel}</FlowField>
    </FieldModal>
  );
}

// ── convert (one shipment per truck; some or all lines) ──
function ConvertDialog({asn, onClose, onDone}: {asn: Asn; onClose: () => void; onDone: (r: ConvertResult) => void}) {
  const w = useWrite();
  const open = asn.lines.filter(l => l.remainingQty > 0);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [vehicle, setVehicle] = useState(asn.vehicleRegNo ?? '');
  const [transport, setTransport] = useState<TransportType | ''>((TRANSPORT_TYPES as readonly string[]).includes(asn.transportType ?? '') ? (asn.transportType as TransportType) : '');
  const [eta, setEta] = useState('');
  const [driver, setDriver] = useState(asn.driverName ?? '');
  const [mobile, setMobile] = useState('');
  const lines = open.map(l => ({lineNo: l.lineNo, qty: qty[String(l.lineNo)] ?? l.remainingQty})).filter(l => l.qty > 0);
  return (
    <FieldModal
      open
      title="Create inbound shipment"
      sub="One shipment per truck: take some lines (or part quantities) for this truck and create the rest later."
      primary="Create shipment"
      busy={w.busy}
      disabled={!lines.length}
      error={firstError(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(
          key =>
            repo.convert(
              asn.id,
              {
                lines,
                vehicleRegNo: vehicle.trim() || null,
                ...(transport ? {transportType: transport} : {}),
                ...(eta ? {etaAt: isoOf(eta)} : {}),
                plannedDriverName: driver.trim() || null,
                plannedDriverMobile: mobile.trim() || null,
              },
              key,
            ),
          {onError: conflictMessage('Could not create the shipment')},
        );
        if (r) {
          toast.success('Shipment created', `${r.shipment.shipmentNo} from ${r.asn.asnRef}`);
          onDone(r);
        }
      }}>
      <FlowField label="ASN">{`${asn.asnRef} · ${dash(asn.vendor.name)} · PO ${dash(asn.poRef)}`}</FlowField>
      <FlowField label="Lines for this truck" required>
        <LineQtyTable rows={open.map(l => ({key: String(l.lineNo), name: `${dash(l.sku)} · ${dash(l.name)}`, max: l.remainingQty, value: qty[String(l.lineNo)] ?? l.remainingQty}))} onChange={(k, n) => setQty(s => ({...s, [k]: n}))} />
      </FlowField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FlowField label="Vehicle">
          <input value={vehicle} onChange={e => setVehicle(e.target.value)} maxLength={16} aria-label="Vehicle" className={fieldCls} />
        </FlowField>
        <FlowField label="Transport type">
          <select value={transport} onChange={e => setTransport(e.target.value as TransportType | '')} aria-label="Transport type" className={fieldCls}>
            <option value="">Truck (default)</option>
            {TRANSPORT_TYPES.map(t => (
              <option key={t} value={t}>
                {label(t)}
              </option>
            ))}
          </select>
        </FlowField>
        <FlowField label="ETA (blank = ASN ETA)">
          <input type="datetime-local" value={eta} onChange={e => setEta(e.target.value)} aria-label="ETA" className={fieldCls} />
        </FlowField>
        <FlowField label="Driver name">
          <input value={driver} onChange={e => setDriver(e.target.value)} maxLength={120} aria-label="Driver name" className={fieldCls} />
        </FlowField>
        <FlowField label="Driver mobile">
          <input value={mobile} onChange={e => setMobile(e.target.value)} inputMode="tel" aria-label="Driver mobile" className={fieldCls} />
        </FlowField>
      </div>
    </FieldModal>
  );
}

// ── link to an existing open shipment ──
function LinkShipmentDialog({asn, onClose, onDone}: {asn: Asn; onClose: () => void; onDone: (a: Asn) => void}) {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const res = useLoad(signal => repo.shipments({warehouseId: asn.warehouseId, q: term || undefined}, {signal}), [asn.id, term]);
  const w = useWrite();
  const [sid, setSid] = useState('');
  // The server checks vendor / warehouse / open state; the list only shows this vendor's expected shipments.
  const rows = (res.data?.items ?? []).filter(s => !s.vendor || s.vendor.id === asn.vendor.id);
  return (
    <FieldModal
      open
      title="Link ASN to a shipment"
      sub="Use this when the shipment was already created at the gate. Matching quantities count as converted and the ASN documents move to the shipment."
      primary="Link shipment"
      busy={w.busy}
      disabled={!sid}
      error={firstError(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(key => repo.linkShipment(asn.id, sid, key), {success: 'ASN linked to the shipment', onError: conflictMessage('Could not link the shipment')});
        if (r) onDone(r);
      }}>
      <FlowField label="Search shipments">
        <form className="flex gap-2" onSubmit={e => (e.preventDefault(), setTerm(search.trim()))}>
          <input value={search} onChange={e => setSearch(e.target.value)} maxLength={60} placeholder="Shipment no. or vehicle" aria-label="Search shipments" className={fieldCls} />
          <button className="h-11 rounded-lg bg-surface-2 px-4 font-semibold hover:bg-muted">Search</button>
        </form>
      </FlowField>
      {res.status === 'error' ? (
        <ApiErrorState error={res.error} onRetry={res.retry} />
      ) : !res.data ? (
        <Skeleton className="h-24" />
      ) : rows.length === 0 ? (
        <EmptyState title="No expected shipment of this vendor" />
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {rows.map(s => (
            <li key={s.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-[0.9rem]">
                <input type="radio" name="shipment" checked={sid === s.id} onChange={() => setSid(s.id)} />
                <span className="min-w-0 flex-1">
                  <b>{s.shipmentNo}</b> · {dash(s.vehicleDisplay)} · ETA {dateTime(s.etaAt)}
                </span>
                <span className="text-ink-2">{s.stageLabel}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </FieldModal>
  );
}

// ── vendor-facing: request document / reminder / correction ──
export function RequestDocDialog({asn, onClose, onDone, initial = 'LR_RECEIPT'}: {asn: Asn; onClose: () => void; onDone: (a: Asn) => void; initial?: DocType}) {
  const w = useWrite();
  const [docType, setDocType] = useState<DocType>(initial);
  const [note, setNote] = useState('');
  return (
    <FieldModal
      open
      title="Request missing documents"
      sub="Records the request on the ASN (documents pending). Sending it to the vendor is not available yet."
      primary="Record request"
      busy={w.busy}
      error={firstError(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(key => repo.requestDocument(asn.id, {docType, note: note.trim() || null}, key), {onError: conflictMessage('Could not record the request')});
        if (r) {
          toast.success('Document request recorded', NOT_SENT);
          onDone(r);
        }
      }}>
      <FlowField label="ASN">{`${asn.asnRef} · ${dash(asn.vendor.name)}`}</FlowField>
      <FlowField label="Missing document" required>
        <select value={docType} onChange={e => setDocType(e.target.value as DocType)} aria-label="Missing document" className={fieldCls}>
          {DOC_TYPES.map(d => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Vendor message">
        <TextArea label="Vendor message" value={note} onChange={setNote} placeholder={`Upload the document against ${dash(asn.poRef)} before gate entry.`} />
      </FlowField>
    </FieldModal>
  );
}

function RemindDialog({asn, onClose, onDone}: {asn: Asn; onClose: () => void; onDone: (a: Asn) => void}) {
  const w = useWrite();
  const [msg, setMsg] = useState('');
  return (
    <FieldModal
      open
      title="Remind the vendor"
      sub={`At most one reminder per 30 minutes.${asn.reminder.lastAt ? ` Last: ${dateTime(asn.reminder.lastAt)} (${asn.reminder.count} so far).` : ''} Delivery to the vendor is not available yet.`}
      primary="Record reminder"
      busy={w.busy}
      error={firstError(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(key => repo.remind(asn.id, msg.trim() || null, key), {onError: conflictMessage('Reminder not recorded')});
        if (r) {
          toast.success('Reminder recorded', NOT_SENT);
          onDone(r);
        }
      }}>
      <FlowField label="ASN">{`${asn.asnRef} · ${dash(asn.vendor.name)}`}</FlowField>
      <FlowField label="Message">
        <TextArea label="Message" value={msg} onChange={setMsg} />
      </FlowField>
    </FieldModal>
  );
}

function PoReminderDialog({warehouseId, onClose}: {warehouseId: string; onClose: () => void}) {
  const pos = useLoad(signal => repo.purchaseOrders({warehouseId}, {signal}), [warehouseId]);
  const w = useWrite();
  const [poId, setPoId] = useState('');
  const [msg, setMsg] = useState('');
  return (
    <FieldModal
      open
      title="Remind vendor to submit the ASN"
      sub="For an open PO of this warehouse that has no ASN yet. At most one per 30 minutes. Delivery to the vendor is not available yet."
      primary="Record reminder"
      busy={w.busy}
      disabled={!poId}
      error={firstError(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(key => repo.remindPurchaseOrder({warehouseId, restockRequestId: poId, message: msg.trim() || null}, key), {onError: conflictMessage('Reminder not recorded')});
        if (r) {
          toast.success(`Reminder for ${r.poNo} recorded`, NOT_SENT);
          onClose();
        }
      }}>
      <FlowField label="Purchase order" required>
        {pos.status === 'error' ? (
          <ApiErrorState error={pos.error} onRetry={pos.retry} />
        ) : (
          <select value={poId} onChange={e => setPoId(e.target.value)} aria-label="Purchase order" className={fieldCls} disabled={pos.status === 'loading'}>
            <option value="">{pos.status === 'loading' ? 'Loading open POs…' : 'Select an open PO'}</option>
            {(pos.data ?? []).map(p => (
              <option key={p.id} value={p.id}>
                {p.poNo ?? p.requestNo} · {dash(p.vendor?.name)} · due {p.requiredBy}
              </option>
            ))}
          </select>
        )}
      </FlowField>
      <FlowField label="Message">
        <TextArea label="Message" value={msg} onChange={setMsg} />
      </FlowField>
    </FieldModal>
  );
}

export function CorrectionDialog({asn, onClose, onDone}: {asn: Asn; onClose: () => void; onDone: (a: Asn) => void}) {
  const w = useWrite();
  const [note, setNote] = useState('');
  const [fields, setFields] = useState<CorrectionField[]>([]);
  return (
    <FieldModal
      open
      title="Request ASN correction"
      sub="Only the vendor can edit the ASN. The shipment cannot be created until the ASN is matched to its PO again. Sending to the vendor is not available yet."
      primary="Record request"
      busy={w.busy}
      disabled={note.trim().length < 3}
      error={firstError(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(key => repo.requestCorrection(asn.id, {note: note.trim(), ...(fields.length ? {fields} : {})}, key), {onError: conflictMessage('Could not record the request')});
        if (r) {
          toast.success('Correction request recorded', NOT_SENT);
          onDone(r);
        }
      }}>
      <FlowField label="ASN">{`${asn.asnRef} · ${dash(asn.vendor.name)}`}</FlowField>
      <FlowField label="What needs correcting">
        <div className="flex flex-wrap gap-2">
          {CORRECTION_FIELDS.map(f => (
            <label key={f.value} className={cn('inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[0.88rem]', fields.includes(f.value) ? 'border-brand text-brand' : 'border-line')}>
              <input type="checkbox" className="sr-only" checked={fields.includes(f.value)} onChange={e => setFields(s => (e.target.checked ? [...s, f.value] : s.filter(x => x !== f.value)))} />
              {f.label}
            </label>
          ))}
        </div>
      </FlowField>
      <FlowField label="Correction needed" required>
        <TextArea label="Correction needed" value={note} onChange={setNote} />
      </FlowField>
    </FieldModal>
  );
}

// ── hold / release (gate.approve) ──
function HoldDialog({asn, onClose, onDone}: {asn: Asn; onClose: () => void; onDone: (a: Asn) => void}) {
  const w = useWrite();
  const [reason, setReason] = useState<AsnHoldReason>('DOCUMENTS_MISSING');
  const [note, setNote] = useState('');
  return (
    <FieldModal
      open
      tone="red"
      title="Place ASN on hold"
      sub="While on hold no shipment can be created from or linked to this ASN."
      primary="Place on hold"
      busy={w.busy}
      disabled={reason === 'OTHER' && note.trim().length < 3}
      error={firstError(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(key => repo.hold(asn.id, {reasonCode: reason, note: note.trim() || null}, key), {success: 'ASN placed on hold', onError: conflictMessage('Could not hold the ASN')});
        if (r) onDone(r);
      }}>
      <FlowField label="Reason" required>
        <select value={reason} onChange={e => setReason(e.target.value as AsnHoldReason)} aria-label="Reason" className={fieldCls}>
          {ASN_HOLD_REASONS.map(h => (
            <option key={h.value} value={h.value}>
              {h.label}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Note" required={reason === 'OTHER'}>
        <TextArea label="Note" value={note} onChange={setNote} />
      </FlowField>
    </FieldModal>
  );
}

function ReleaseDialog({asn, onClose, onDone}: {asn: Asn; onClose: () => void; onDone: (a: Asn) => void}) {
  const w = useWrite();
  const [note, setNote] = useState('');
  return (
    <FieldModal
      open
      title="Release hold"
      sub={`On hold: ${dash(asn.hold.reasonLabel)}${asn.hold.note ? ` · ${asn.hold.note}` : ''} (since ${dateTime(asn.hold.at)}).`}
      primary="Release hold"
      busy={w.busy}
      error={firstError(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(key => repo.releaseHold(asn.id, note.trim() || null, key), {success: 'Hold released', onError: conflictMessage('Could not release the hold')});
        if (r) onDone(r);
      }}>
      <FlowField label="Note">
        <TextArea label="Note" value={note} onChange={setNote} />
      </FlowField>
    </FieldModal>
  );
}

// ── attach a document (upload → receipt) ──
function AttachDocDialog({asn, onClose, onDone}: {asn: Asn; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [docType, setDocType] = useState<DocType>('LR_RECEIPT');
  const [file, setFile] = useState<File | null>(null);
  const [refNo, setRefNo] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [note, setNote] = useState('');
  return (
    <FieldModal
      open
      title="Attach document"
      sub="Upload a scan (PDF / JPG / PNG / TIFF, up to 25 MB) or record the reference number. Documents move to the shipment on convert / link."
      primary="Attach"
      busy={w.busy}
      disabled={!file && !refNo.trim()}
      error={firstError(w.fieldErrors)}
      onClose={onClose}
      onPrimary={async () => {
        const r = await w.run(
          async key => {
            const receipt = file ? await uploadGateDocument(file) : null;
            return repo.attachDocument(asn.id, {docType, receipt, refNo: refNo.trim() || null, validUntil: validUntil || null, note: note.trim() || null}, key);
          },
          {success: 'Document attached', onError: conflictMessage('Could not attach the document')},
        );
        if (r) onDone();
      }}>
      <FlowField label="Document type" required>
        <select value={docType} onChange={e => setDocType(e.target.value as DocType)} aria-label="Document type" className={fieldCls}>
          {DOC_TYPES.map(d => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="File">
        <input type="file" accept="application/pdf,image/jpeg,image/png,image/tiff" onChange={e => setFile(e.target.files?.[0] ?? null)} aria-label="File" className="text-[0.9rem]" />
      </FlowField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FlowField label="Reference no.">
          <input value={refNo} onChange={e => setRefNo(e.target.value)} maxLength={60} aria-label="Reference no." className={fieldCls} />
        </FlowField>
        <FlowField label="Valid until">
          <input type="date" value={validUntil} onChange={e => setValidUntil(e.target.value)} aria-label="Valid until" className={fieldCls} />
        </FlowField>
      </div>
      <FlowField label="Note">
        <TextArea label="Note" value={note} onChange={setNote} />
      </FlowField>
    </FieldModal>
  );
}

// ── N04 consignment timeline ──
export function TimelineList({t, footer}: {t: AsnTimeline; footer?: ReactNode}) {
  return (
    <div>
      {t.items.length === 0 ? (
        <p className="text-[0.9rem] text-ink-2">No events recorded yet.</p>
      ) : (
        <ol className="relative space-y-4 border-l-2 border-line pl-5">
          {t.items.map(i => (
            <li key={i.id} className="relative">
              <span className="absolute top-1.5 -left-[27px] size-3 rounded-full border-2 border-surface bg-brand" />
              <p className="text-[0.95rem] font-semibold">{i.label}</p>
              <p className="text-[0.82rem] text-ink-2">
                {dateTime(i.at)} · {i.by ? dash(i.by.name) : 'Vendor / system'}
              </p>
              {i.note ? <p className="mt-0.5 text-[0.86rem]">{i.note}</p> : null}
            </li>
          ))}
        </ol>
      )}
      <p className="mt-4 rounded-lg bg-surface-2 px-3 py-2.5 text-[0.9rem]">
        <b>Next action:</b> {t.next ? t.next.label : 'None — the consignment is closed.'}
      </p>
      {footer}
    </div>
  );
}

/** Loads and shows the timeline of one ASN (used in modals). */
export function AsnTimelineView({id}: {id: string}) {
  const res = useLoad(signal => repo.timeline(id, {signal}), [id]);
  if (res.status === 'error') return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <Skeleton className="h-40" />;
  return <TimelineList t={res.data} />;
}
