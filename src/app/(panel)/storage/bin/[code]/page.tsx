'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {FieldModal, FlowField} from '@/components/gate/FieldModal';
import {ExceptionModal, STATE_CLS, StorageHeader, TransferModal, outlineBtn, primaryBtn, storageCard} from '@/components/storage/StorageParts';
import {Pager} from '@/components/ui/ApiStates';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {addDays, istToday} from '@/lib/dateRange';
import {cn} from '@/lib/hooks';
import {qrRepository} from '@/repositories/qr.repository';
import {gridBins, storageRepository as S, type BinDetail, type BinStockRow} from '@/repositories/storage.repository';
import {useCan} from '@/store/shell';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** W8.07 "Bin Details" on storage/bins/:binId (02.92 / 02.94) + history (02.95). Old links by bin code resolve via the grid search. */
export default function BinDetailsPage() {
  const raw = decodeURIComponent(String(useParams<{code: string}>().code ?? ''));
  const {warehouseId} = useDashScope();
  const can = useCan();
  const [tick, setTick] = useState(0);
  const [batch, setBatch] = useState<BinStockRow | null>(null);
  const [history, setHistory] = useState(false);
  const [transfer, setTransfer] = useState(false);
  const [exc, setExc] = useState(false);
  const res = useLoad(
    async sig => {
      let id = raw;
      if (!UUID.test(raw)) {
        if (!warehouseId) throw new Error('Pick a warehouse to open a bin by its code.');
        const g = await S.grid({warehouseId, q: raw}, {signal: sig});
        const hit = gridBins(g).find(b => b.code.toUpperCase() === raw.toUpperCase());
        if (!hit) throw new Error(`Bin ${raw} not found in this warehouse.`);
        id = hit.id;
      }
      return S.bin(id, {signal: sig});
    },
    [raw, warehouseId, tick],
  );
  const grid = useLoad(sig => (transfer && warehouseId ? S.grid({warehouseId}, {signal: sig}) : Promise.resolve(null)), [transfer, warehouseId]);

  return (
    <div className="space-y-5">
      <StorageHeader page="Bin Details" title="Bin Details" sub="The stock, quality state and movements of one bin." code="W8.07" />
      <Block s={res} h="h-80">
        {b => (
          <div className="rise space-y-5">
            <section className={storageCard}>
              <div className="flex flex-wrap items-start gap-3">
                <h2 className="min-w-0 flex-1 text-[clamp(1.4rem,2.6vw,1.75rem)] font-semibold tracking-tight break-all">{b.code}</h2>
                <span className={cn('rounded-md border px-2 py-0.5 text-[0.78rem] font-semibold', STATE_CLS[b.state])}>{label(b.state)}</span>
              </div>
              <p className="mt-2 text-[0.95rem] text-ink-2">
                {b.path} · {label(b.zone.temperatureClass)} · {label(b.binType)}
              </p>
              <p className="mt-1 text-[0.98rem] font-semibold">
                {nf(b.usedUnits)} used / {nf(b.maxUnits)} maximum{b.maxUnits !== null ? ` · ${nf(Math.max(0, b.maxUnits - b.usedUnits - b.incoming))} free` : ''}
                {b.incoming ? <span className="font-normal text-ink-2"> · {nf(b.incoming)} incoming</span> : null}
              </p>
              {b.minQty !== null || b.maxQty !== null ? (
                <p className="mt-1 text-[0.86rem] text-ink-2">
                  Pick face min {nf(b.minQty)} · max {nf(b.maxQty)}
                </p>
              ) : null}
              {b.openException ? <p className="mt-2 rounded-lg bg-red-soft px-3 py-2 text-[0.84rem] text-red">An exception is open on this bin; it takes no new stock until resolved.</p> : null}
            </section>

            <section className={storageCard}>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="min-w-0 flex-1 text-[1.15rem] font-semibold">Stock in this bin</h2>
                <Link href={`/storage/capacity?bin=${b.id}`} className={outlineBtn}>
                  Capacity
                </Link>
                <button onClick={() => setHistory(true)} className={primaryBtn}>
                  Movement history
                </button>
              </div>
              {b.stock.length ? (
                <div className="thin-scroll mt-4 overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left text-[0.9rem]">
                    <thead className="bg-surface-2 text-[0.8rem] font-semibold text-ink-2">
                      <tr>
                        {['Batch', 'Product', 'Expiry', 'Total', 'Available', 'On hold', 'Quality', 'CN / GRN'].map(h => (
                          <th key={h} className="px-4 py-3">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {b.stock.map(x => (
                        <tr key={x.positionId} onClick={() => setBatch(x)} className="cursor-pointer transition hover:bg-surface-2">
                          <td className="px-4 py-3.5 font-mono font-semibold">{x.batch.batchNo ?? '—'}</td>
                          <td className="px-4 py-3.5">
                            {x.product.name ?? '—'}
                            <span className="block font-mono text-[0.76rem] text-ink-2">{x.product.sku ?? ''}</span>
                          </td>
                          <td className="px-4 py-3.5">{x.batch.expiry ?? '—'}</td>
                          <td className="px-4 py-3.5">{nf(x.qty.total)}</td>
                          <td className="px-4 py-3.5">{nf(x.qty.available)}</td>
                          <td className="px-4 py-3.5">{nf(x.qty.qcHold + x.qty.quarantined + x.qty.damaged + x.qty.expired)}</td>
                          <td className={cn('px-4 py-3.5', x.quality.status === 'RELEASED' ? 'text-green' : 'text-amber')}>{x.quality.label}</td>
                          <td className="px-4 py-3.5 font-mono text-[0.8rem]">
                            {x.cnNo ?? '—'}
                            <span className="block text-ink-3">{x.grnNo ?? ''}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="py-10 text-center text-ink-3">This bin is empty. Stock appears here after put-away or a transfer in.</p>
              )}
              <div className="mt-6 flex flex-wrap justify-between gap-3">
                <Link href="/storage" className={outlineBtn}>
                  Back to grid
                </Link>
                <div className="flex flex-wrap gap-3">
                  {can('inventory.exception_raise') ? (
                    <button onClick={() => setExc(true)} className={outlineBtn}>
                      Raise exception
                    </button>
                  ) : null}
                  {can('floor.move') && warehouseId ? (
                    <button onClick={() => setTransfer(true)} disabled={!b.stock.some(s => s.qty.available > 0)} className={primaryBtn}>
                      Transfer stock
                    </button>
                  ) : null}
                </div>
              </div>
            </section>
            {history ? <HistoryModal bin={b} onClose={() => setHistory(false)} /> : null}
            {exc ? <ExceptionModal binId={b.id} code={b.code} onClose={() => setExc(false)} onDone={() => (setExc(false), setTick(t => t + 1))} /> : null}
            {transfer && grid.data ? <TransferModal grid={grid.data} initialBinId={b.id} onClose={() => setTransfer(false)} onDone={() => setTick(t => t + 1)} /> : null}
          </div>
        )}
      </Block>
      {batch ? <BatchModal row={batch} warehouseId={warehouseId} onClose={() => setBatch(null)} /> : null}
    </div>
  );
}

function BatchModal({row, warehouseId, onClose}: {row: BinStockRow; warehouseId?: string; onClose: () => void}) {
  const t = useLoad(sig => qrRepository.traceability(row.batch.id, warehouseId, {signal: sig}), [row.batch.id, warehouseId]);
  return (
    <FieldModal open title="Batch details" sub="Stock in this bin and where the batch came from." primary="Close details" onPrimary={onClose} onClose={onClose}>
      <FlowField label="Batch">{row.batch.batchNo ?? '—'}</FlowField>
      <FlowField label="Product">{row.product.name ?? '—'}</FlowField>
      <FlowField label="Expiry">{row.batch.expiry ?? '—'}</FlowField>
      <FlowField label="In this bin">{`${nf(row.qty.total)} total · ${nf(row.qty.available)} available · ${nf(row.qty.reserved)} reserved`}</FlowField>
      <FlowField label="Received">{`${timeText(row.receivedAt)}${row.cnNo ? ` · ${row.cnNo}` : ''}${row.grnNo ? ` · ${row.grnNo}` : ''}`}</FlowField>
      <FlowField label="Receipts">{t.status === 'success' && t.data ? t.data.receipts.map(r => `${r.cnNo} (${nf(r.qty)})`).join(', ') || '—' : t.status === 'error' ? '—' : '…'}</FlowField>
    </FieldModal>
  );
}

function HistoryModal({bin, onClose}: {bin: BinDetail; onClose: () => void}) {
  const [page, setPage] = useState(1);
  const to = istToday();
  const from = addDays(to, -29);
  const res = useLoad(sig => S.history(bin.id, {from, to, page, limit: 20}, {signal: sig}), [bin.id, page]);
  return (
    <Modal open onClose={onClose} label={`${bin.code} movement history`} className="max-w-[860px]">
      <div className="flex items-center gap-3 border-b border-line px-5 py-4">
        <h2 className="flex-1 text-[1.1rem] font-semibold">
          {bin.code} · movements, last 30 days
        </h2>
        <ModalClose onClick={onClose} />
      </div>
      <div className="thin-scroll max-h-[70vh] overflow-y-auto p-5">
        <Block s={res} h="h-40">
          {d => (
            <>
              <table className="w-full text-left text-[0.86rem]">
                <thead className="bg-surface-2 font-semibold">
                  <tr>
                    {['When', 'Movement', 'From → To', 'SKU / Batch', 'Qty', 'Ref', 'By'].map(h => (
                      <th key={h} className="px-3 py-2.5">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {d.items.map(m => (
                    <tr key={m.id}>
                      <td className="px-3 py-2.5 whitespace-nowrap">{timeText(m.at)}</td>
                      <td className="px-3 py-2.5">{m.movement}</td>
                      <td className="px-3 py-2.5 text-[0.8rem]">
                        {m.source.label ?? '—'} → {m.destination.label ?? '—'}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[0.8rem]">
                        {m.sku ?? '—'} · {m.batchNo ?? '—'}
                      </td>
                      <td className="px-3 py-2.5">{nf(m.quantity)}</td>
                      <td className="px-3 py-2.5 font-mono text-[0.8rem]">{m.refNo ?? m.reference ?? '—'}</td>
                      <td className="px-3 py-2.5">{m.actorName ?? '—'}</td>
                    </tr>
                  ))}
                  {!d.items.length ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-8 text-center text-ink-3">
                        No movements in the last 30 days.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
              <Pager meta={d.meta} page={page} limit={20} onPage={setPage} rowsShown={d.items.length} />
            </>
          )}
        </Block>
      </div>
    </Modal>
  );
}
