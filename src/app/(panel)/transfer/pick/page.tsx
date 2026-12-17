'use client';
import {useState} from 'react';
import {Package, Plus, Trash2, Truck, X} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {RTable, RTd} from '@/components/refill/RefillKit';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {Empty, HistoryTable, KEY, LinesTable, nf, PickWarehouseNote, StatusTabs, TRANSFER_FLOW, TrfStatus, TrScanner, useTransfers, useTrScope, whText} from '@/components/transfer/TransferFlow';
import {ApiErrorState, Pager} from '@/components/ui/ApiStates';
import {PACKAGE_TYPES, transferRepository as repo, type PackageInput, type Transfer, type TransferRequestRow, type TransferStatus} from '@/repositories/transfer.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const TABS = [
  {key: 'PICKING', label: 'Picking'},
  {key: 'READY', label: 'Ready to ship'},
] as const;
const btn = 'inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 text-[0.8rem] font-semibold shadow-card hover:border-brand disabled:opacity-50';
const primary = 'inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-4 text-[0.8rem] font-semibold text-white disabled:opacity-50';

/** FEFO dispatch of an approved request: optional ETA and per-SKU quantity (default the approved qty). */
function DispatchModal({req, onClose, onDone}: {req: TransferRequestRow | null; onClose: () => void; onDone: (t: Transfer) => void}) {
  const detail = useLoad(sig => (req ? repo.request(req.id, {signal: sig}) : Promise.resolve(null)), [req?.id]);
  const w = useWrite();
  const [eta, setEta] = useState('');
  const [qty, setQty] = useState<Record<string, string>>({});
  const r = detail.data;
  const lines = r?.lines.map(l => ({...l, want: qty[l.variantId] ?? String(l.approvedQty ?? l.requestedQty)})) ?? [];
  const go = async () => {
    if (!req) return;
    const t = await w.run(
      k =>
        repo.dispatch(
          req.id,
          {
            etaAt: eta ? new Date(eta).toISOString() : undefined,
            lines: lines.map(l => ({variantId: l.variantId, qty: Number(l.want || 0)})),
          },
          k,
        ),
      {success: `${req.requestNo} dispatched: pick list created (FEFO)`, reload: detail.retry},
    );
    if (t) onDone(t);
  };
  return (
    <FieldModal open={!!req} title="Dispatch transfer" sub={req ? `${req.requestNo} · ${whText(req.source)} → ${whText(req.destination)}` : undefined} primary="Dispatch (FEFO)" onPrimary={go} onClose={onClose} busy={w.busy} error={Object.values(w.fieldErrors)[0]} disabled={!r}>
      <div className="space-y-3">
        <FlowField label="Expected arrival (optional)">
          <input type="datetime-local" value={eta} onChange={e => setEta(e.target.value)} className={fieldCls} />
        </FlowField>
        {r ? (
          <RTable head={['Product', 'Approved', 'Dispatch qty']} minW={480}>
            {lines.map(l => (
              <tr key={l.variantId}>
                <RTd>
                  <p className="font-semibold">{l.name ?? '—'}</p>
                  <p className="text-[0.7rem] text-ink-3">{l.sku ?? '—'}</p>
                </RTd>
                <RTd>{nf(l.approvedQty)}</RTd>
                <RTd>
                  <input aria-label={`Dispatch quantity for ${l.name}`} value={l.want} inputMode="numeric" onChange={e => setQty(s => ({...s, [l.variantId]: e.target.value.replace(/\D/g, '')}))} className="h-9 w-24 rounded-lg border border-line bg-surface px-2.5 text-[0.82rem] outline-none focus:border-brand" />
                </RTd>
              </tr>
            ))}
          </RTable>
        ) : (
          <p className="text-[0.8rem] text-ink-2">Loading request…</p>
        )}
        <p className="text-[0.74rem] text-ink-2">Lots are reserved first-expiry-first-out at the source; the transfer opens in Picking.</p>
      </div>
    </FieldModal>
  );
}

function PackModal({t, open, onClose, onDone}: {t: Transfer; open: boolean; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [rows, setRows] = useState<PackageInput[]>([{packageType: 'BOX'}]);
  const set = (i: number, p: Partial<PackageInput>) => setRows(rs => rs.map((r, j) => (j === i ? {...r, ...p} : r)));
  const tag = (v: string) => (v.trim() ? v.trim() : null);
  const go = async () => {
    const r = await w.run(k => repo.pack(t.id, rows.map(r => ({...r, shipperTag: tag(r.shipperTag ?? ''), sealNo: tag(r.sealNo ?? ''), loggerSerial: tag(r.loggerSerial ?? '')})), k), {success: `${rows.length} package(s) recorded on ${t.trNo}`, reload: onDone});
    if (r) onDone();
  };
  return (
    <FieldModal open={open} title="Record packages" sub={`${t.trNo} · boxes before the truck leaves`} primary="Save packages" onPrimary={go} onClose={onClose} busy={w.busy} error={Object.values(w.fieldErrors)[0]} disabled={!rows.length}>
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-2">
            <select aria-label="Package type" value={r.packageType} onChange={e => set(i, {packageType: e.target.value as PackageInput['packageType']})} className={fieldCls}>
              {PACKAGE_TYPES.map(p => (
                <option key={p}>{p}</option>
              ))}
            </select>
            <input aria-label="Shipper tag" placeholder="Shipper tag" value={r.shipperTag ?? ''} maxLength={40} onChange={e => set(i, {shipperTag: e.target.value})} className={fieldCls} />
            <input aria-label="Seal number" placeholder="Seal no." value={r.sealNo ?? ''} maxLength={40} onChange={e => set(i, {sealNo: e.target.value})} className={fieldCls} />
            <button type="button" aria-label="Remove package" onClick={() => setRows(rs => rs.filter((_, j) => j !== i))} className="text-ink-3 hover:text-red">
              <Trash2 size={15} />
            </button>
          </div>
        ))}
        <button type="button" onClick={() => setRows(rs => [...rs, {packageType: 'BOX'}])} className={btn}>
          <Plus size={13} /> Add package
        </button>
        <p className="text-[0.72rem] text-ink-3">Tags and seals need at least 3 characters when given.</p>
      </div>
    </FieldModal>
  );
}

function Selected({id, onChanged}: {id: string; onChanged: () => void}) {
  const can = useCan();
  const res = useLoad(sig => repo.get(id, {signal: sig}), [id]);
  const scanW = useWrite();
  const confirmW = useWrite();
  const cancelW = useWrite();
  const [modal, setModal] = useState<'' | 'pack' | 'confirm' | 'cancel'>('');
  const [reason, setReason] = useState('');
  const t = res.data;
  if (res.status === 'error' && !t) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!t) return <p className="text-[0.82rem] text-ink-2">Loading transfer…</p>;
  const mayMove = can(KEY.transfer);
  const short = t.lines.reduce((n, l) => n + Math.max(0, l.qty - l.scannedOutQty), 0);
  const reload = () => (res.retry(), onChanged());
  const close = () => (setModal(''), setReason(''));

  const scan = async (code: string) => {
    const r = await scanW.run(k => repo.scanOut(t.id, {code}, k));
    if (!r) return false;
    toast.success(`Line ${r.lineNo}: +${r.added}`, `${r.scanned} / ${r.qty} scanned out`);
    res.retry();
    return true;
  };
  const confirm = async () => {
    const r = await confirmW.run(k => repo.confirmScanOut(t.id, t.version, short ? reason.trim() : null, k), {success: `${t.trNo} is ready to ship`, reload});
    if (r) {
      close();
      reload();
    }
  };
  const cancel = async () => {
    const r = await cancelW.run(k => repo.cancel(t.id, t.version, reason.trim(), k), {success: `${t.trNo} cancelled; stock back in its bins`, reload});
    if (r) {
      close();
      reload();
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-[1rem] font-semibold">{t.trNo}</h3>
        <TrfStatus status={t.status} label={t.statusLabel} />
        <span className="text-[0.78rem] text-ink-2">
          → {whText(t.destination)} · {nf(t.scannedOutUnits)} / {nf(t.units)} scanned out
        </span>
        <span className="flex-1" />
        {mayMove && (t.status === 'PICKING' || t.status === 'READY') ? (
          <>
            <button type="button" className={btn} onClick={() => setModal('pack')}>
              <Package size={13} /> Packages
            </button>
            <button type="button" className={btn} onClick={() => setModal('cancel')}>
              <X size={13} /> Cancel
            </button>
          </>
        ) : null}
        {mayMove && t.status === 'PICKING' ? (
          <button type="button" className={primary} disabled={!t.scannedOutUnits} onClick={() => setModal('confirm')} title={t.scannedOutUnits ? undefined : 'Scan at least one unit first'}>
            <Truck size={13} /> Confirm scan-out
          </button>
        ) : null}
      </div>
      {t.sorNote ? <p className="rounded-lg bg-blue-soft px-3 py-2 text-[0.76rem] text-blue">{t.sorNote}</p> : null}
      {mayMove && t.status === 'PICKING' ? <TrScanner onScan={scan} busy={scanW.busy} /> : null}
      {t.status === 'READY' ? <p className="rounded-lg bg-green-soft px-3 py-2 text-[0.78rem] text-green">Ready to ship. Issue the challan / invoice and e-way bill on Transfer Documents before the truck leaves.</p> : null}
      <LinesTable t={t} stage="OUT" />
      <PackModal t={t} open={modal === 'pack'} onClose={close} onDone={() => (close(), reload())} />
      <FieldModal
        open={modal === 'confirm'}
        title="Confirm scan-out"
        sub={`${t.trNo} · Picking → Ready`}
        primary="Confirm scan-out"
        onPrimary={confirm}
        onClose={close}
        busy={confirmW.busy}
        error={confirmW.fieldErrors.reason}
        disabled={!!short && reason.trim().length < 5}>
        {short ? (
          <FlowField label={`${nf(short)} unit(s) not scanned go back to their bins. Reason`} required>
            <input value={reason} maxLength={500} onChange={e => setReason(e.target.value)} className={fieldCls} placeholder="At least 5 characters" />
          </FlowField>
        ) : (
          <p className="text-[0.84rem]">Every unit is scanned. The transfer moves to Ready to ship.</p>
        )}
      </FieldModal>
      <FieldModal open={modal === 'cancel'} title="Cancel transfer" sub={`${t.trNo} · stock goes back AVAILABLE to its bins; the request returns to Approved`} primary="Cancel transfer" tone="red" onPrimary={cancel} onClose={close} busy={cancelW.busy} error={cancelW.fieldErrors.reason} disabled={reason.trim().length < 5}>
        <FlowField label="Reason" required>
          <input value={reason} maxLength={500} onChange={e => setReason(e.target.value)} className={fieldCls} placeholder="At least 5 characters" />
        </FlowField>
      </FieldModal>
    </div>
  );
}

export default function TransferPickPage() {
  const {warehouseId, single} = useTrScope();
  const can = useCan();
  const [status, setStatus] = useState<TransferStatus | ''>('PICKING');
  const [sel, setSel] = useState<string | null>(null);
  const [dispatching, setDispatching] = useState<TransferRequestRow | null>(null);
  const approved = useLoad(sig => (warehouseId ? repo.requests({warehouseId, status: 'APPROVED'}, 1, 50, {signal: sig}) : Promise.resolve(null)), [warehouseId]);
  const list = useTransfers({warehouseId, direction: 'out', status: status || undefined});
  const toDispatch = (approved.data?.items ?? []).filter(r => r.source?.id === warehouseId);

  return (
    <GFPage cfg={TRANSFER_FLOW} slug="pick" section="Transfer Pick & Scan-out" sectionSub="Dispatch approved requests (FEFO), scan each unit out and confirm before the truck leaves.">
      {!single ? (
        <GFCard title="Transfer scanner">
          <PickWarehouseNote what="pick and scan out its transfers" />
        </GFCard>
      ) : (
        <>
          <GFCard title="Approved requests to dispatch">
            {approved.status === 'error' && !approved.data ? (
              <ApiErrorState error={approved.error} onRetry={approved.retry} />
            ) : (
              <>
                <RTable head={['Request', 'To', 'Products', 'Packs', 'Required by', '']} minW={640}>
                  {toDispatch.map(r => (
                    <tr key={r.id}>
                      <RTd>
                        <b>{r.requestNo}</b>
                      </RTd>
                      <RTd>{whText(r.destination)}</RTd>
                      <RTd>{nf(r.products)}</RTd>
                      <RTd>{nf(r.requestedPacks)}</RTd>
                      <RTd>{r.requiredBy ?? '—'}</RTd>
                      <RTd>
                        {can(KEY.transfer) ? (
                          <button type="button" className={primary} onClick={() => setDispatching(r)}>
                            Dispatch
                          </button>
                        ) : null}
                      </RTd>
                    </tr>
                  ))}
                </RTable>
                {!toDispatch.length ? <Empty>{approved.data ? 'No approved transfer requests from this warehouse.' : 'Loading…'}</Empty> : null}
              </>
            )}
          </GFCard>
          <GFCard title="Outbound transfers">
            <StatusTabs tabs={TABS} value={status} onChange={s => (setStatus(s), setSel(null))} />
            {list.status === 'error' && !list.items.length ? <ApiErrorState error={list.error} onRetry={list.reload} /> : <HistoryTable rows={list.items} selected={sel ?? undefined} onOpen={t => setSel(t.id)} empty={list.status === 'loading' ? 'Loading…' : 'No outbound transfers here.'} />}
            <Pager meta={list.data?.meta} page={1} limit={20} onLoadMore={list.loadMore} loading={list.status === 'loading'} />
          </GFCard>
          {sel ? (
            <GFCard title="Transfer scanner">
              <Selected id={sel} onChanged={list.reload} />
            </GFCard>
          ) : null}
        </>
      )}
      <DispatchModal
        req={dispatching}
        onClose={() => setDispatching(null)}
        onDone={t => {
          setDispatching(null);
          approved.retry();
          setStatus('PICKING');
          list.reload();
          setSel(t.id);
        }}
      />
    </GFPage>
  );
}
