'use client';
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {label, nf} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {QUALITY_REVIEW_REASONS, batchRepository as B, type ReleaseCheck} from '@/repositories/inventory-batch.repository';
import {lifecycleRepository, vendorRepository} from '@/repositories/ledger.repository';
import {gridBins, storageRepository} from '@/repositories/storage.repository';
import {OWNER_LABEL, OWNER_TYPES, stockRepository as S, type OwnerType, type RecordRow, type StockStatus} from '@/repositories/stock.repository';
import {useCan} from '@/store/shell';

/** Stock positions (warehouse × batch × bin × owner) of a batch at one warehouse, for the position-level writes. */
export function usePositions(batchNo: string, warehouseId: string, tick: number) {
  return useLoad(async sig => (await S.records({batchNo, warehouseId, sort: 'onHand'}, 1, 100, {signal: sig})).items, [batchNo, warehouseId, tick]);
}
const posLabel = (p: RecordRow) => `${p.bin?.code ?? 'Not in a bin'} · ${p.ownership} · ${nf(p.onHand)} on hand`;
const QTY_OF: Partial<Record<StockStatus, (p: RecordRow) => number>> = {AVAILABLE: p => p.available, QC_HOLD: p => p.qcHold, QUARANTINED: p => p.quarantined, DAMAGED: p => p.damaged};

type Base = {warehouseId: string; batchId: string; onClose: () => void; onDone: () => void};

export function HoldModal({warehouseId, batchId, onClose, onDone}: Base) {
  const [to, setTo] = useState<'QC_HOLD' | 'QUARANTINED'>('QC_HOLD');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');
  const write = useWrite();
  const save = async () => {
    if (reason.trim().length < 5) return write.setFieldErrors({reason: 'Give a reason (5+ characters).'});
    const body = {warehouseId, batchId, reason: reason.trim(), ...(qty ? {qty: Number(qty)} : {}), ...(to === 'QUARANTINED' ? {from: 'QC_HOLD' as const, to} : {from: 'AVAILABLE' as const, to})};
    const r = await write.run(key => B.hold(body, key), {success: to === 'QC_HOLD' ? 'Stock put on QC hold' : 'Stock quarantined'});
    if (r) onDone();
  };
  return (
    <FieldModal open title="Quality hold" sub="Available → QC hold, or QC hold → quarantine. Leave quantity empty for all of it." primary="Hold stock" onPrimary={save} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')} tone="red">
      <FlowField label="Move">
        <select value={to} onChange={e => setTo(e.target.value as typeof to)} className={fieldCls} aria-label="Move">
          <option value="QC_HOLD">Available → QC hold</option>
          <option value="QUARANTINED">QC hold → Quarantine</option>
        </select>
      </FlowField>
      <FlowField label="Quantity">
        <input inputMode="numeric" value={qty} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} placeholder="All" className={fieldCls} aria-label="Quantity" />
      </FlowField>
      <FlowField label="Reason" required>
        <input value={reason} onChange={e => setReason(e.target.value.slice(0, 500))} className={fieldCls} aria-label="Reason" />
      </FlowField>
    </FieldModal>
  );
}

export function ReleaseModal({warehouseId, batchId, check, onClose, onDone}: Base & {check: ReleaseCheck}) {
  const [from, setFrom] = useState<'QC_HOLD' | 'QUARANTINED' | 'RETURNED'>('QC_HOLD');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');
  const write = useWrite();
  const save = async () => {
    const r = await write.run(key => B.release({warehouseId, batchId, from, ...(qty ? {qty: Number(qty)} : {}), ...(reason.trim() ? {reason: reason.trim()} : {})}, key), {success: 'Stock released to available'});
    if (r) onDone();
  };
  return (
    <FieldModal open title="Quality release" sub={`Releasable now: ${nf(check.releasableQty)} · on QC hold ${nf(check.qcHold)} · GRN pending ${nf(check.pendingGrnQty)}`} primary="Release" onPrimary={save} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="From">
        <select value={from} onChange={e => setFrom(e.target.value as typeof from)} className={fieldCls} aria-label="From">
          <option value="QC_HOLD">QC hold</option>
          <option value="QUARANTINED">Quarantine</option>
          <option value="RETURNED">Returned</option>
        </select>
      </FlowField>
      <FlowField label="Quantity">
        <input inputMode="numeric" value={qty} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} placeholder="All releasable" className={fieldCls} aria-label="Quantity" />
      </FlowField>
      <FlowField label="Note">
        <input value={reason} onChange={e => setReason(e.target.value.slice(0, 500))} className={fieldCls} aria-label="Note" />
      </FlowField>
    </FieldModal>
  );
}

export function ReviewModal({warehouseId, batchId, onClose, onDone}: Base) {
  const [reasonCode, setCode] = useState<(typeof QUALITY_REVIEW_REASONS)[number]>('AWAITING_COA');
  const [note, setNote] = useState('');
  const [raise, setRaise] = useState(false);
  const write = useWrite();
  const save = async () => {
    if (note.trim().length < 5) return write.setFieldErrors({note: 'Add a note (5+ characters).'});
    const r = await write.run(key => B.review({warehouseId, batchId, reasonCode, note: note.trim(), raiseException: raise}, key));
    if (r) onDone();
  };
  return (
    <FieldModal open title="Keep on quality hold" sub="Records why the batch stays held (02.86)." primary="Save review" onPrimary={save} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Reason" required>
        <select value={reasonCode} onChange={e => setCode(e.target.value as typeof reasonCode)} className={fieldCls} aria-label="Reason">
          {QUALITY_REVIEW_REASONS.map(r => (
            <option key={r} value={r}>
              {label(r)}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Note" required>
        <input value={note} onChange={e => setNote(e.target.value.slice(0, 500))} className={fieldCls} aria-label="Note" />
      </FlowField>
      <label className="flex items-center gap-2 text-[0.88rem]">
        <input type="checkbox" checked={raise} onChange={e => setRaise(e.target.checked)} className="size-4 accent-[var(--brand)]" /> Also raise a quality exception
      </label>
    </FieldModal>
  );
}

/** Lifecycle move of one position (POST stock/status-changes). Offers only active, non-system transitions whose key /me grants. */
export function StatusModal({positions, onClose, onDone}: {positions: RecordRow[]; onClose: () => void; onDone: () => void}) {
  const can = useCan();
  const tr = useLoad(sig => lifecycleRepository.transitions({signal: sig}), []);
  const [pid, setPid] = useState(positions[0]?.positionId ?? '');
  const [key, setKey] = useState('');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');
  const write = useWrite();
  const pos = positions.find(p => p.positionId === pid);
  const allowed = (tr.data ?? []).filter(t => t.isActive && !t.systemOnly && t.permissionKey && can(t.permissionKey) && pos && (QTY_OF[t.from]?.(pos) ?? 0) > 0);
  const pick = allowed.find(t => `${t.from}>${t.to}` === key) ?? null;
  const max = pick && pos ? (QTY_OF[pick.from]?.(pos) ?? 0) : 0;
  const save = async () => {
    const n = Number(qty);
    const errs: Record<string, string> = {};
    if (!pick) errs.key = 'Pick a status change.';
    if (!Number.isInteger(n) || n < 1 || n > max) errs.qty = `Quantity 1–${nf(max)}.`;
    if (reason.trim().length < 5) errs.reason = 'Give a reason (5+ characters).';
    if (Object.keys(errs).length) return write.setFieldErrors(errs);
    const r = await write.run(k => B.statusChange({positionId: pid, from: pick!.from, to: pick!.to, qty: n, reason: reason.trim()}, k), {success: 'Status changed'});
    if (r) onDone();
  };
  return (
    <FieldModal open title="Change stock status" sub="Only the moves the lifecycle allows for your role are listed." primary="Change status" onPrimary={save} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Stock position" required>
        <select value={pid} onChange={e => (setPid(e.target.value), setKey(''))} className={fieldCls} aria-label="Stock position">
          {positions.map(p => (
            <option key={p.positionId} value={p.positionId}>
              {posLabel(p)}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Change" required>
        <select value={key} onChange={e => setKey(e.target.value)} className={fieldCls} aria-label="Change">
          <option value="">{tr.status === 'loading' ? 'Loading…' : allowed.length ? 'Pick…' : 'No change allowed for your role here'}</option>
          {allowed.map(t => (
            <option key={`${t.from}>${t.to}`} value={`${t.from}>${t.to}`}>
              {label(t.from)} → {label(t.to)} · {t.requiredEvent}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label={`Quantity${max ? ` (max ${nf(max)})` : ''}`} required>
        <input inputMode="numeric" value={qty} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} className={fieldCls} aria-label="Quantity" />
      </FlowField>
      <FlowField label="Reason" required>
        <input value={reason} onChange={e => setReason(e.target.value.slice(0, 500))} className={fieldCls} aria-label="Reason" />
      </FlowField>
    </FieldModal>
  );
}

/** Move one position to another bin (POST stock/moves, inventory.receive). */
export function MoveModal({positions, warehouseId, onClose, onDone}: {positions: RecordRow[]; warehouseId: string; onClose: () => void; onDone: () => void}) {
  const grid = useLoad(sig => storageRepository.grid({warehouseId}, {signal: sig}), [warehouseId]);
  const [pid, setPid] = useState(positions.find(p => p.available > 0)?.positionId ?? positions[0]?.positionId ?? '');
  const [toBinId, setTo] = useState('');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');
  const write = useWrite();
  const pos = positions.find(p => p.positionId === pid);
  const bins = grid.data ? gridBins(grid.data).filter(b => b.id !== pos?.bin?.id && b.state !== 'BLOCKED' && b.state !== 'FROZEN') : [];
  const save = async () => {
    const n = Number(qty);
    const errs: Record<string, string> = {};
    if (!toBinId) errs.toBinId = 'Pick the destination bin.';
    if (!pos || !Number.isInteger(n) || n < 1 || n > pos.available) errs.qty = `Quantity 1–${nf(pos?.available ?? 0)} (available only).`;
    if (reason && reason.trim().length < 5) errs.reason = 'Reason: 5+ characters or leave empty.';
    if (Object.keys(errs).length) return write.setFieldErrors(errs);
    const r = await write.run(k => B.move({positionId: pid, toBinId, qty: n, ...(reason.trim() ? {reason: reason.trim()} : {})}, k), {success: 'Stock moved'});
    if (r) onDone();
  };
  return (
    <FieldModal open title="Move to another bin" sub="Direct move of available stock. Use Bin Transfer for a scan-confirmed move." primary="Move stock" onPrimary={save} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="From position" required>
        <select value={pid} onChange={e => setPid(e.target.value)} className={fieldCls} aria-label="From position">
          {positions.map(p => (
            <option key={p.positionId} value={p.positionId}>
              {posLabel(p)} · {nf(p.available)} available
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="To bin" required>
        <select value={toBinId} onChange={e => setTo(e.target.value)} className={fieldCls} aria-label="To bin">
          <option value="">{grid.status === 'loading' ? 'Loading bins…' : 'Pick…'}</option>
          {bins.map(b => (
            <option key={b.id} value={b.id}>
              {b.code} · {b.zone.code} · {label(b.state)}
              {b.maxUnits !== null ? ` · ${nf(b.usedUnits)}/${nf(b.maxUnits)}` : ''}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Quantity" required>
        <input inputMode="numeric" value={qty} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} className={fieldCls} aria-label="Quantity" />
      </FlowField>
      <FlowField label="Reason">
        <input value={reason} onChange={e => setReason(e.target.value.slice(0, 500))} className={fieldCls} aria-label="Reason" />
      </FlowField>
    </FieldModal>
  );
}

/** Correct the owner of one position (POST stock/positions/{id}/owner, inventory.adjust). */
export function OwnerModal({positions, onClose, onDone}: {positions: RecordRow[]; onClose: () => void; onDone: () => void}) {
  const vendors = useLoad(sig => vendorRepository.list({status: 'ACTIVE'}, undefined, {signal: sig}), []);
  const [pid, setPid] = useState(positions[0]?.positionId ?? '');
  const [ownerType, setOwner] = useState<OwnerType>('FARMX');
  const [vendorId, setVendor] = useState('');
  const [reason, setReason] = useState('');
  const write = useWrite();
  const save = async () => {
    const errs: Record<string, string> = {};
    if (ownerType !== 'FARMX' && !vendorId) errs.vendorId = 'SOR and JIT stock needs its vendor.';
    if (reason.trim().length < 5) errs.reason = 'Give a reason (5+ characters).';
    if (Object.keys(errs).length) return write.setFieldErrors(errs);
    const r = await write.run(k => B.fixOwner(pid, {ownerType, vendorId: ownerType === 'FARMX' ? null : vendorId, reason: reason.trim()}, k), {success: 'Owner corrected'});
    if (r) onDone();
  };
  return (
    <FieldModal open title="Fix stock owner" sub="Corrects who owns this stock (FarmX, vendor SOR or vendor-title JIT). Recorded in the ledger." primary="Save owner" onPrimary={save} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Stock position" required>
        <select value={pid} onChange={e => setPid(e.target.value)} className={fieldCls} aria-label="Stock position">
          {positions.map(p => (
            <option key={p.positionId} value={p.positionId}>
              {posLabel(p)}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Owner" required>
        <select value={ownerType} onChange={e => setOwner(e.target.value as OwnerType)} className={fieldCls} aria-label="Owner">
          {OWNER_TYPES.map(o => (
            <option key={o} value={o}>
              {OWNER_LABEL[o]}
            </option>
          ))}
        </select>
      </FlowField>
      {ownerType !== 'FARMX' ? (
        <FlowField label="Vendor" required>
          <select value={vendorId} onChange={e => setVendor(e.target.value)} className={fieldCls} aria-label="Vendor">
            <option value="">Pick…</option>
            {(vendors.data?.items ?? []).map(v => (
              <option key={v.id} value={v.id}>
                {v.name} ({v.code})
              </option>
            ))}
          </select>
        </FlowField>
      ) : null}
      <FlowField label="Reason" required>
        <input value={reason} onChange={e => setReason(e.target.value.slice(0, 500))} className={fieldCls} aria-label="Reason" />
      </FlowField>
    </FieldModal>
  );
}

/** Split an opening-balance position into real batches (POST stock/opening/{positionId}/relabel, inventory.receive). */
export function RelabelModal({positions, warehouseId, onClose, onDone}: {positions: RecordRow[]; warehouseId: string; onClose: () => void; onDone: () => void}) {
  const grid = useLoad(sig => storageRepository.grid({warehouseId}, {signal: sig}), [warehouseId]);
  const [pid, setPid] = useState(positions.find(p => p.available > 0)?.positionId ?? '');
  const [reason, setReason] = useState('');
  const [rows, setRows] = useState([{batchNo: '', mfgDate: '', expiryDate: '', binId: '', qty: ''}]);
  const write = useWrite();
  const pos = positions.find(p => p.positionId === pid);
  const bins = grid.data ? gridBins(grid.data).filter(b => b.state !== 'BLOCKED' && b.state !== 'FROZEN') : [];
  const total = rows.reduce((s, r) => s + Number(r.qty || 0), 0);
  const edit = (i: number, k: keyof (typeof rows)[number], v: string) => setRows(rs => rs.map((r, j) => (j === i ? {...r, [k]: v} : r)));
  const save = async () => {
    const errs: Record<string, string> = {};
    if (!pos) errs.pid = 'Pick the opening-stock position.';
    if (rows.some(r => !r.batchNo.trim() || !Number(r.qty))) errs.rows = 'Each split needs a batch no. and a quantity.';
    if (rows.some(r => r.mfgDate && r.expiryDate && r.expiryDate <= r.mfgDate)) errs.dates = 'Expiry must be after the mfg. date.';
    if (pos && total > pos.available) errs.qty = `Splits total ${nf(total)}; only ${nf(pos.available)} available.`;
    if (reason.trim().length < 5) errs.reason = 'Give a reason (5+ characters).';
    if (Object.keys(errs).length) return write.setFieldErrors(errs);
    const splits = rows.map(r => ({batchNo: r.batchNo.trim(), mfgDate: r.mfgDate || null, expiryDate: r.expiryDate || null, binId: r.binId || null, qty: Number(r.qty)}));
    const r = await write.run(k => B.relabelOpening(pid, {reason: reason.trim(), splits}, k), {success: 'Opening stock relabelled'});
    if (r) onDone();
  };
  return (
    <FieldModal open title="Relabel opening stock" sub="Give opening-balance units their real batch, dates and bin so FEFO treats them normally (up to 20 splits)." primary="Relabel" onPrimary={save} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Opening position" required>
        <select value={pid} onChange={e => setPid(e.target.value)} className={fieldCls} aria-label="Opening position">
          {positions.map(p => (
            <option key={p.positionId} value={p.positionId}>
              {posLabel(p)} · {nf(p.available)} available
            </option>
          ))}
        </select>
      </FlowField>
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-2 gap-2 rounded-lg border border-line p-2.5 sm:grid-cols-5">
          <input value={r.batchNo} onChange={e => edit(i, 'batchNo', e.target.value)} placeholder="Batch no." aria-label={`Split ${i + 1} batch no.`} className={fieldCls} />
          <input type="date" value={r.mfgDate} onChange={e => edit(i, 'mfgDate', e.target.value)} aria-label={`Split ${i + 1} mfg. date`} className={fieldCls} />
          <input type="date" value={r.expiryDate} onChange={e => edit(i, 'expiryDate', e.target.value)} aria-label={`Split ${i + 1} expiry`} className={fieldCls} />
          <select value={r.binId} onChange={e => edit(i, 'binId', e.target.value)} aria-label={`Split ${i + 1} bin`} className={fieldCls}>
            <option value="">Same bin</option>
            {bins.map(b => (
              <option key={b.id} value={b.id}>
                {b.code}
              </option>
            ))}
          </select>
          <input inputMode="numeric" value={r.qty} onChange={e => edit(i, 'qty', e.target.value.replace(/\D/g, ''))} placeholder="Qty" aria-label={`Split ${i + 1} quantity`} className={fieldCls} />
        </div>
      ))}
      <div className="flex items-center justify-between text-[0.84rem]">
        <span className="text-ink-2">
          Total {nf(total)} of {nf(pos?.available ?? 0)}
        </span>
        <span className="flex gap-3">
          {rows.length > 1 ? (
            <button type="button" onClick={() => setRows(rs => rs.slice(0, -1))} className="font-semibold text-ink-2">
              Remove last
            </button>
          ) : null}
          {rows.length < 20 ? (
            <button type="button" onClick={() => setRows(rs => [...rs, {batchNo: '', mfgDate: '', expiryDate: '', binId: '', qty: ''}])} className="font-semibold text-brand">
              + Add split
            </button>
          ) : null}
        </span>
      </div>
      <FlowField label="Reason" required>
        <input value={reason} onChange={e => setReason(e.target.value.slice(0, 500))} className={fieldCls} aria-label="Reason" />
      </FlowField>
    </FieldModal>
  );
}
