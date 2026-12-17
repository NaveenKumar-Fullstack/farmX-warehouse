'use client';
import Link from 'next/link';
import {useState} from 'react';
import {CircleCheck, PackageCheck, TriangleAlert} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {RTable, RTd} from '@/components/refill/RefillKit';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {HistoryTable, KEY, LinesTable, nf, PickWarehouseNote, StatusTabs, TRANSFER_FLOW, TrfStatus, TrScanner, useTransfers, useTrScope, whText} from '@/components/transfer/TransferFlow';
import {ApiErrorState, Pager} from '@/components/ui/ApiStates';
import {LIABLE_PARTIES, transferRepository as repo, type LiableParty, type Transfer, type TransferStatus} from '@/repositories/transfer.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const TABS = [
  {key: 'IN_TRANSIT', label: 'Arriving'},
  {key: 'PARTIALLY_RECEIVED', label: 'Partially received'},
  {key: 'READY', label: 'Ready (no trip)'},
  {key: 'RECEIVED', label: 'Received'},
] as const;
const ARRIVING: TransferStatus[] = ['IN_TRANSIT', 'PARTIALLY_RECEIVED', 'READY'];
const btn = 'inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 text-[0.8rem] font-semibold shadow-card hover:border-brand disabled:opacity-50';
const primary = 'inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-4 text-[0.8rem] font-semibold text-white disabled:opacity-50';
const num = (v: string) => v.replace(/\D/g, '');

function ReceiveModal({t, open, onClose, onDone}: {t: Transfer; open: boolean; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const open0 = () => Object.fromEntries(t.lines.map(l => [l.lineNo, {rcv: String(Math.max(0, Math.min(l.openQty, l.scannedInQty - l.receivedQty)) || l.openQty), dmg: '0'}]));
  const [rows, setRows] = useState<Record<number, {rcv: string; dmg: string}>>(open0);
  const [close, setClose] = useState(false);
  const [party, setParty] = useState<LiableParty>('CARRIER');
  const [notes, setNotes] = useState('');
  const lines = t.lines.filter(l => l.openQty > 0);
  const over = lines.some(l => Number(rows[l.lineNo]?.rcv || 0) + Number(rows[l.lineNo]?.dmg || 0) > l.openQty);
  const go = async () => {
    const body = {
      lines: lines.map(l => ({lineNo: l.lineNo, receivedQty: Number(rows[l.lineNo]?.rcv || 0), damagedQty: Number(rows[l.lineNo]?.dmg || 0)})).filter(l => l.receivedQty || l.damagedQty),
      notes: notes.trim() || null,
      close,
      liableParty: party,
    };
    const r = await w.run(k => repo.receive(t.id, body, k), {success: `${t.trNo}: receipt recorded`, reload: onDone});
    if (r) onDone();
  };
  return (
    <FieldModal open={open} title="Receive transfer" sub={`${t.trNo} · from ${whText(t.source)}`} primary="Record receipt" onPrimary={go} onClose={onClose} busy={w.busy} error={over ? 'Received + damaged cannot exceed the open quantity.' : Object.values(w.fieldErrors)[0]} disabled={over || !lines.length}>
      <div className="space-y-3">
        <RTable head={['#', 'Product', 'Open', 'Received', 'Damaged']} minW={520}>
          {lines.map(l => (
            <tr key={l.lineNo}>
              <RTd>{l.lineNo}</RTd>
              <RTd>
                <p className="font-semibold">{l.name ?? '—'}</p>
                <p className="text-[0.7rem] text-ink-3">
                  {l.sku ?? '—'} · {l.batchNo ?? '—'} · scanned in {nf(l.scannedInQty)}
                </p>
              </RTd>
              <RTd>{nf(l.openQty)}</RTd>
              <RTd>
                <input aria-label={`Received quantity line ${l.lineNo}`} inputMode="numeric" value={rows[l.lineNo]?.rcv ?? ''} onChange={e => setRows(s => ({...s, [l.lineNo]: {...s[l.lineNo]!, rcv: num(e.target.value)}}))} className="h-9 w-20 rounded-lg border border-line bg-surface px-2 text-[0.82rem]" />
              </RTd>
              <RTd>
                <input aria-label={`Damaged quantity line ${l.lineNo}`} inputMode="numeric" value={rows[l.lineNo]?.dmg ?? ''} onChange={e => setRows(s => ({...s, [l.lineNo]: {...s[l.lineNo]!, dmg: num(e.target.value)}}))} className="h-9 w-20 rounded-lg border border-line bg-surface px-2 text-[0.82rem]" />
              </RTd>
            </tr>
          ))}
        </RTable>
        <div className="grid gap-3 sm:grid-cols-2">
          <FlowField label="Liable for damage / shortage">
            <select value={party} onChange={e => setParty(e.target.value as LiableParty)} className={fieldCls} aria-label="Liable party">
              {LIABLE_PARTIES.map(p => (
                <option key={p} value={p}>
                  {p.charAt(0) + p.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </FlowField>
          <FlowField label="Notes (optional)">
            <input value={notes} maxLength={500} onChange={e => setNotes(e.target.value)} className={fieldCls} />
          </FlowField>
        </div>
        <label className="flex items-start gap-2 text-[0.8rem]">
          <input type="checkbox" checked={close} onChange={e => setClose(e.target.checked)} className="mt-0.5" />
          <span>Close the receipt: units still open are drafted as a shortage claim.</span>
        </label>
      </div>
    </FieldModal>
  );
}

function Selected({id, onChanged}: {id: string; onChanged: () => void}) {
  const {warehouseId} = useTrScope();
  const can = useCan();
  const res = useLoad(sig => repo.get(id, {signal: sig}), [id]);
  const scanW = useWrite();
  const completeW = useWrite();
  const [receiving, setReceiving] = useState(false);
  const t = res.data;
  if (res.status === 'error' && !t) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!t) return <p className="text-[0.82rem] text-ink-2">Loading transfer…</p>;
  const mine = t.destination.id === warehouseId && can(KEY.receive);
  const arriving = t.status === 'IN_TRANSIT' || t.status === 'PARTIALLY_RECEIVED' || (t.status === 'READY' && !t.tripId);
  const open = t.lines.reduce((n, l) => n + l.openQty, 0);
  const reload = () => (res.retry(), onChanged());

  const scan = async (code: string) => {
    const r = await scanW.run(k => repo.scanIn(t.id, {code}, k));
    if (!r) return false;
    toast.success(`Line ${r.lineNo}: +${r.added}`, `${r.scanned} / ${r.qty} scanned in`);
    res.retry();
    return true;
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-[1rem] font-semibold">{t.trNo}</h3>
        <TrfStatus status={t.status} label={t.statusLabel} />
        <span className="text-[0.78rem] text-ink-2">
          from {whText(t.source)} · {nf(t.scannedInUnits)} scanned in · {nf(t.receivedUnits)} received · {nf(open)} open
        </span>
        <span className="flex-1" />
        {mine && arriving ? (
          <>
            <Link href={`/transfer/variances?transfer=${t.id}`} className={btn}>
              <TriangleAlert size={13} /> Raise claim
            </Link>
            <button type="button" className={primary} disabled={!open} onClick={() => setReceiving(true)}>
              <PackageCheck size={13} /> Receive
            </button>
          </>
        ) : null}
        {mine && t.status === 'RECEIVED' ? (
          <button type="button" className={primary} disabled={completeW.busy} onClick={() => completeW.run(k => repo.complete(t.id, t.version, k), {success: `${t.trNo} completed`, reload}).then(r => r && reload())}>
            <CircleCheck size={13} /> {completeW.busy ? 'Completing…' : 'Complete transfer'}
          </button>
        ) : null}
      </div>
      {t.status === 'READY' && t.tripId ? <p className="rounded-lg bg-muted px-3 py-2 text-[0.78rem] text-ink-2">Ready at the source; scanning in opens once the trip departs.</p> : null}
      {mine && arriving ? <TrScanner onScan={scan} busy={scanW.busy} /> : null}
      <LinesTable t={t} stage="IN" />
      {receiving ? <ReceiveModal t={t} open onClose={() => setReceiving(false)} onDone={() => (setReceiving(false), reload())} /> : null}
    </div>
  );
}

export default function DestinationReceivingPage() {
  const {warehouseId, single} = useTrScope();
  const [status, setStatus] = useState<TransferStatus | ''>('IN_TRANSIT');
  const [sel, setSel] = useState<string | null>(null);
  const list = useTransfers({warehouseId, direction: 'in', status: status || undefined});
  return (
    <GFPage cfg={TRANSFER_FLOW} slug="receiving" section="Destination Receiving" sectionSub="Scan arriving units in, record what was received or damaged, then complete the transfer.">
      {!single ? (
        <GFCard title="Inbound transfers">
          <PickWarehouseNote what="receive its inbound transfers" />
        </GFCard>
      ) : (
        <>
          <GFCard title="Inbound transfers">
            <StatusTabs tabs={TABS} value={status} onChange={s => (setStatus(s), setSel(null))} />
            {list.status === 'error' && !list.items.length ? <ApiErrorState error={list.error} onRetry={list.reload} /> : <HistoryTable rows={list.items} selected={sel ?? undefined} onOpen={t => setSel(t.id)} empty={list.status === 'loading' ? 'Loading…' : ARRIVING.includes(status as TransferStatus) ? 'Nothing arriving here right now.' : 'No transfers here.'} />}
            <Pager meta={list.data?.meta} page={1} limit={20} onLoadMore={list.loadMore} loading={list.status === 'loading'} />
          </GFCard>
          {sel ? (
            <GFCard title="Receiving scanner">
              <Selected id={sel} onChanged={list.reload} />
            </GFCard>
          ) : null}
        </>
      )}
    </GFPage>
  );
}
