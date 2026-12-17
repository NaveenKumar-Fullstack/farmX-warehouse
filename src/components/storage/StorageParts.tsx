'use client';
import Link from 'next/link';
import {useState, type ReactNode} from 'react';
import {useLoad} from '@/api/useOp';
import {nf} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {cn} from '@/lib/hooks';
import {binTransferRepository} from '@/repositories/binTransfer.repository';
import {gridBins, storageRepository, type BinException, type BinExceptionType, type BinState, type Grid} from '@/repositories/storage.repository';
import {toast} from '@/store';

export const storageCard = 'rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5';
export const outlineBtn = 'inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-line bg-surface px-5 text-[0.92rem] font-semibold transition hover:border-brand hover:text-brand disabled:pointer-events-none disabled:opacity-50';
export const primaryBtn = 'inline-flex h-11 items-center justify-center gap-2 rounded-lg brand-gradient px-5 text-[0.92rem] font-semibold text-white transition hover:brightness-105 disabled:pointer-events-none disabled:opacity-50';

/** Breadcrumb "Home / Storage Grid / <page>", title, subtitle and the orange W-code tag. */
export function StorageHeader({page, title, sub, code, action}: {page: string; title: string; sub: string; code?: string; action?: ReactNode}) {
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-[0.9rem] text-ink-2">
        <Link href="/dashboard" className="hover:text-brand">
          Home
        </Link>{' '}
        /{' '}
        <Link href="/storage" className="hover:text-brand">
          Storage Grid
        </Link>{' '}
        / <span>{page}</span>
      </nav>
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.6rem,2.8vw,2rem)] font-semibold tracking-tight">{title}</h1>
          <p className="text-[0.92rem] text-ink-2">{sub}</p>
        </div>
        {code ? <span className="rounded-md bg-orange-soft px-4 py-1 text-[0.8rem] font-semibold text-[#c2410c] dark:text-orange">{code}</span> : null}
        {action}
      </div>
    </>
  );
}

export const STATE_CLS: Record<BinState, string> = {
  AVAILABLE: 'border-green/40 bg-green-soft text-green',
  OCCUPIED: 'border-amber/40 bg-amber-soft text-amber',
  FULL: 'border-red/40 bg-red-soft text-red',
  RESERVED: 'border-blue/40 bg-blue-soft text-blue',
  BLOCKED: 'border-ink-3/40 bg-muted text-ink-2',
  FROZEN: 'border-sky/40 bg-sky-soft text-[#0e7490]',
};
export const STATE_DOT: Record<BinState, string> = {AVAILABLE: 'bg-green', OCCUPIED: 'bg-amber', FULL: 'bg-red', RESERVED: 'bg-blue', BLOCKED: 'bg-ink-3', FROZEN: 'bg-sky'};

/**
 * Bin transfer (BT-): pick the source bin, the batches and quantities to move (released stock only),
 * and the destination. The server checks compatibility and capacity (422 / 409 with reasons).
 */
export function TransferModal({grid, initialBinId, onClose, onDone}: {grid: Grid; initialBinId?: string; onClose: () => void; onDone: () => void}) {
  const bins = gridBins(grid);
  const [from, setFrom] = useState(initialBinId && bins.some(b => b.id === initialBinId && b.usedUnits > 0) ? initialBinId : '');
  const [to, setTo] = useState('');
  const [qty, setQty] = useState<Record<string, string>>({});
  const [remarks, setRemarks] = useState('');
  const write = useWrite();
  const src = useLoad(sig => (from ? storageRepository.bin(from, {signal: sig}) : Promise.resolve(null)), [from]);
  const batches = (src.data?.stock ?? []).filter(r => r.qty.available > 0);
  const lines = batches.map(r => ({batchId: r.batch.id, qty: Number(qty[r.batch.id] || 0), max: r.qty.available})).filter(l => l.qty > 0);
  const over = lines.find(l => l.qty > l.max);
  const submit = async () => {
    if (!from || !to || !lines.length || over) return;
    const body = lines.length === 1 ? {batchId: lines[0]!.batchId, qty: lines[0]!.qty} : {lines: lines.map(({batchId, qty: q}) => ({batchId, qty: q}))};
    const r = await write.run(key => binTransferRepository.create({warehouseId: grid.warehouseId, sourceBinId: from, destBinId: to, ...body, ...(remarks.trim() ? {remarks: remarks.trim()} : {})}, key));
    if (!r) return;
    const tasks = 'lines' in r ? r.lines : [r];
    toast.success(`${tasks.map(t => t.taskNo).join(', ')} created`, 'Scan the source and destination bins on the transfer page to finish.');
    onDone();
    onClose();
  };
  const err = Object.values(write.fieldErrors).join(' · ');
  return (
    <FieldModal open title="Bin transfer" sub="Move released stock from one bin to another compatible bin." primary="Create transfer" onPrimary={submit} onClose={onClose} busy={write.busy} error={err || (over ? 'A quantity is above what is available.' : '')} disabled={!from || !to || !lines.length || !!over}>
      <FlowField label="From bin" required>
        <select value={from} onChange={e => (setFrom(e.target.value), setTo(''), setQty({}))} className={fieldCls} aria-label="From bin">
          <option value="">Select source bin</option>
          {bins
            .filter(b => b.usedUnits > 0)
            .map(b => (
              <option key={b.id} value={b.id}>
                {b.code} · {b.zone.name} · {nf(b.usedUnits)} units
              </option>
            ))}
        </select>
      </FlowField>
      {from ? (
        <FlowField label="Batches to move" required>
          <div className="w-full space-y-2">
            {src.status === 'loading' ? <p className="text-[0.86rem] text-ink-3">Loading bin stock…</p> : null}
            {src.status === 'success' && !batches.length ? <p className="text-[0.86rem] text-ink-3">No released stock in this bin.</p> : null}
            {batches.slice(0, 20).map(r => (
              <label key={r.batch.id} className="flex items-center gap-3 text-[0.88rem]">
                <span className="min-w-0 flex-1">
                  {r.product.name ?? r.product.sku ?? '—'} <span className="font-mono text-[0.76rem] text-ink-2">{r.batch.batchNo ?? ''}</span>
                  <span className="block text-[0.76rem] text-ink-3">{nf(r.qty.available)} available</span>
                </span>
                <input value={qty[r.batch.id] ?? ''} onChange={e => setQty(x => ({...x, [r.batch.id]: e.target.value.replace(/\D/g, '')}))} inputMode="numeric" placeholder="0" aria-label={`Quantity of ${r.batch.batchNo ?? 'batch'}`} className={cn('h-9 w-24 rounded-md border bg-surface text-center', Number(qty[r.batch.id] || 0) > r.qty.available ? 'border-red' : 'border-line')} />
              </label>
            ))}
          </div>
        </FlowField>
      ) : null}
      <FlowField label="To bin" required>
        <select value={to} onChange={e => setTo(e.target.value)} disabled={!from} className={fieldCls} aria-label="To bin">
          <option value="">{from ? 'Select destination bin' : 'Choose a source bin first'}</option>
          {bins
            .filter(b => b.id !== from && b.state !== 'BLOCKED' && b.state !== 'FROZEN' && b.state !== 'FULL')
            .map(b => (
              <option key={b.id} value={b.id}>
                {b.code} · {b.zone.name} · {b.maxUnits === null ? 'no unit limit' : `${nf(Math.max(0, b.maxUnits - b.usedUnits))} free`}
              </option>
            ))}
        </select>
      </FlowField>
      <FlowField label="Remarks">
        <input value={remarks} onChange={e => setRemarks(e.target.value.slice(0, 500))} placeholder="Optional" aria-label="Remarks" className={fieldCls} />
      </FlowField>
    </FieldModal>
  );
}

const EXC_TYPES: {value: BinExceptionType; label: string}[] = [
  {value: 'CAPACITY', label: 'Capacity (bin over-full / wrong size)'},
  {value: 'TEMPERATURE', label: 'Temperature out of range'},
  {value: 'LOCATION', label: 'Location (bin missing / mislabelled)'},
];


/** Raise a bin exception (EX-): the bin is blocked for allocation while it is open. */
export function ExceptionModal({binId, code, onClose, onDone}: {binId: string; code: string; onClose: () => void; onDone: (t: BinException) => void}) {
  const [type, setType] = useState<BinExceptionType | ''>('');
  const [note, setNote] = useState('');
  const write = useWrite();
  const submit = async () => {
    if (!type || note.trim().length < 3) return;
    const t = await write.run(key => storageRepository.raiseException(binId, {type, note: note.trim()}, key));
    if (t) {
      toast.success(`${t.exNo} raised`, `Bin ${t.binCode} is blocked until it is resolved`);
      onDone(t);
    }
  };
  return (
    <FieldModal open title="Raise bin exception" sub="Record a capacity, temperature or location problem. One open exception per bin and type." primary="Submit exception" onPrimary={submit} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')} disabled={!type || note.trim().length < 3}>
      <FlowField label="Bin">{code}</FlowField>
      <FlowField label="Exception type" required>
        <select value={type} onChange={e => setType(e.target.value as BinExceptionType)} className={fieldCls} aria-label="Exception type">
          <option value="">Select exception type</option>
          {EXC_TYPES.map(t => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Note" required>
        <input value={note} onChange={e => setNote(e.target.value)} placeholder="What did you find?" aria-label="Note" className={fieldCls} />
      </FlowField>
    </FieldModal>
  );
}
