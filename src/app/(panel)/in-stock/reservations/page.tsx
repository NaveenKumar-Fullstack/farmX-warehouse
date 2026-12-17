'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {Search} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {PageNav} from '@/components/stock/PageNav';
import {OutlineBtn, StatTile, StockHeader, StockTabs, productHref, recordHref} from '@/components/stock/StockShell';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {Button, PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {stockRepository as S, type Reservation, type ResTab} from '@/repositories/stock.repository';
import {useCan} from '@/store/shell';

const TABS: {id: ResTab; label: string}[] = [
  {id: 'active', label: 'Active reservations'},
  {id: 'picked', label: 'Picked'},
  {id: 'released', label: 'Released history'},
];
const STATE_TONE: Record<string, string> = {RESERVED: 'bg-blue-soft text-blue', ALLOCATED: 'bg-blue-soft text-blue', PICKED: 'bg-green-soft text-green', PACKED: 'bg-green-soft text-green', RELEASED: 'bg-muted text-ink-2', CANCELLED: 'bg-muted text-ink-2'};
const th = 'px-3 py-3.5';

/** W4.05 Reserved Stock: stock held for customer orders (stock/reservations, read-only; release lives in Order fulfilment). */
function ReservationsView() {
  const sp = useSearchParams();
  const can = useCan();
  const {warehouseId} = useDashScope();
  const [tab, setTab] = useState<ResTab>((['active', 'picked', 'released'] as const).find(t => t === sp.get('tab')) ?? 'active');
  const [q, setQ] = useState(sp.get('q') ?? '');
  const [query, setQuery] = useState(q);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [view, setView] = useState<Reservation | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => setPage(1), [tab, query, warehouseId]);
  const kpis = useLoad(sig => S.reservationKpis(warehouseId, {signal: sig}), [warehouseId]);
  const res = useLoad(sig => S.reservations({tab, warehouseId, q: query || undefined}, page, limit, {signal: sig}), [tab, warehouseId, query, page, limit]);
  const k = kpis.data;
  const v = (n: number | undefined) => (kpis.status === 'loading' ? '…' : nf(n));

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Reserved Stock" title="Reserved Stock" badge="W4.05" subtitle="Review stock reserved for FarmX customer orders." action={<OutlineBtn href="/in-stock/overview">Stock overview</OutlineBtn>} />
      <StockTabs />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatTile label="Reserved packs" value={v(k?.reservedPacks)} hint="Allocated + picked, not yet shipped" color="green" />
        <StatTile label="Allocated" value={v(k?.allocatedPacks)} hint="Waiting to be picked" color="blue" />
        <StatTile label="Picked" value={v(k?.pickedPacks)} hint="Left the bin" color="green" />
        <StatTile label="Not allocated" value={v(k?.notAllocatedPacks)} hint="Order lines with no stock held" color="orange" />
        <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
          <p className="text-[0.84rem] text-ink-2">Stock release</p>
          <p className="mt-1 text-[1.75rem] leading-tight font-bold tracking-tight text-[#5f6b66] dark:text-ink-2">{k ? (k.releasePolicy === 'AUTO' ? 'Automatic' : 'Controlled') : '—'}</p>
          <p className="text-[0.78rem] text-ink-3">{k ? `${nf(k.reservedBatches)} batches held` : ''}</p>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
          <div role="tablist" className="no-scrollbar flex flex-1 gap-1 overflow-x-auto">
            {TABS.map(t => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cn('shrink-0 rounded-lg px-3.5 py-2 text-[0.88rem] font-medium', tab === t.id ? 'brand-gradient text-white' : 'text-ink-2 hover:bg-muted')}>
                {t.label}
              </button>
            ))}
          </div>
          <label className="flex h-10 min-w-[220px] items-center gap-2 rounded-lg border border-line px-3">
            <Search size={15} className="text-ink-3" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Order, shipment, SKU" aria-label="Search reservations" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
          </label>
          <OutlineBtn href="/in-stock/all">Back to stock</OutlineBtn>
        </div>
        <Block s={res} h="h-64" className="m-4">
          {d => (
            <>
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[960px] text-left text-[0.9rem]">
                  <thead className="bg-surface-2 text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2 uppercase">
                    <tr>
                      <th className={`${th} pl-5`}>Order / Shipment</th>
                      <th className={th}>Product</th>
                      <th className={th}>Warehouse</th>
                      <th className={th}>Batch / Bin</th>
                      <th className={`${th} text-center`}>Qty</th>
                      <th className={`${th} text-center`}>Status</th>
                      <th className={th}>{tab === 'released' ? 'Released' : 'Reserved'}</th>
                      <th className={`${th} pr-5 text-right`}>Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {d.items.map(r => (
                      <tr key={r.allocationId} className="hover:bg-surface-2">
                        <td className={`${th} pl-5`}>
                          <p className="font-medium">{r.orderNo}</p>
                          <p className="font-mono text-[0.74rem] text-ink-3">
                            {r.shipmentNo}
                            {r.customer ? ` · ${r.customer}` : ''}
                          </p>
                        </td>
                        <td className={th}>
                          <Link href={productHref(r.variantId)} className="hover:text-brand">
                            {r.productName ?? '—'}
                          </Link>
                          <p className="font-mono text-[0.74rem] text-ink-3">{r.sku ?? ''}</p>
                        </td>
                        <td className={th}>{r.warehouse.name ?? '—'}</td>
                        <td className={th}>
                          {r.batch ? (
                            <Link href={recordHref(r.batch.id)} className="hover:text-brand">
                              {r.batch.batchNo}
                            </Link>
                          ) : (
                            '—'
                          )}{' '}
                          / {r.bin?.code ?? '—'}
                          {r.isFefo ? null : <span className="ml-1 rounded bg-amber-soft px-1 text-[0.7rem] text-amber">FEFO override</span>}
                        </td>
                        <td className={`${th} text-center font-bold`}>
                          {nf(r.qty)}
                          {r.pickedQty ? <span className="block text-[0.74rem] font-normal text-ink-3">{nf(r.pickedQty)} picked</span> : null}
                        </td>
                        <td className={`${th} text-center`}>
                          <span className={cn('rounded-md px-2 py-0.5 text-[0.76rem] font-semibold', STATE_TONE[r.status] ?? 'bg-muted text-ink-2')}>{label(r.status)}</span>
                          {r.heldOrder ? <span className="ml-1 text-[0.72rem] text-red">order held</span> : null}
                        </td>
                        <td className={`${th} text-[0.84rem]`}>
                          {timeText(r.releasedAt ?? r.reservedAt)}
                          {r.releaseReason ? <span className="block text-ink-3">{r.releaseReason}</span> : null}
                        </td>
                        <td className={`${th} pr-5 text-right`}>
                          {can('fulfilment.view') ? (
                            <Button size="sm" onClick={() => setView(r)}>
                              View reservation
                            </Button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                    {!d.items.length ? (
                      <tr>
                        <td colSpan={8} className="py-14 text-center text-ink-2">
                          No reservations here.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
              <div className="px-1">
                <PageNav meta={d.meta} page={page} limit={limit} rows={d.items.length} onPage={setPage} onLimit={setLimit} />
              </div>
              {tab === 'active' && d.meta.notAllocated?.length ? (
                <div className="mt-2 rounded-xl border border-amber/30 bg-amber-soft/50 p-4">
                  <h2 className="mb-2 text-[0.95rem] font-semibold">Order lines with no stock reserved ({d.meta.notAllocated.length})</h2>
                  <ul className="space-y-1 text-[0.86rem]">
                    {d.meta.notAllocated.map(n => (
                      <li key={`${n.shipmentId}${n.variantId}`}>
                        <span className="font-medium">{n.orderNo}</span> · {n.productName ?? n.sku ?? '—'} · {nf(n.qty)} · <span className="text-amber">{n.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          )}
        </Block>
      </section>
      <ReservationModal row={view} onClose={() => setView(null)} />
    </div>
  );
}

function ReservationModal({row, onClose}: {row: Reservation | null; onClose: () => void}) {
  return (
    <Modal open={!!row} onClose={onClose} label="Reservation" className="max-w-lg p-6">
      {row ? <ResBody row={row} onClose={onClose} /> : null}
    </Modal>
  );
}
function ResBody({row, onClose}: {row: Reservation; onClose: () => void}) {
  const res = useLoad(sig => S.reservation(row.allocationId, {signal: sig}), [row.allocationId]);
  return (
    <>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[1.2rem] font-semibold">{row.orderNo}</p>
          <p className="text-[0.86rem] text-ink-2">
            {row.productName ?? '—'} · {nf(row.qty)} packs
          </p>
        </div>
        <ModalClose onClick={onClose} />
      </div>
      <Block s={res} h="h-48" className="mt-4">
        {r => (
          <dl className="mt-4 space-y-2 text-[0.88rem]">
            {(
              [
                ['Shipment', r.shipment ? `${r.shipment.shipmentNo} · ${label(r.shipment.status)}` : '—'],
                ['SLA due', r.shipment?.slaDueAt ? timeText(r.shipment.slaDueAt) : '—'],
                ['Line', `#${r.lineNo}`],
                ['Status', `${label(r.status)}${r.soft ? ' (soft hold)' : ''}`],
                ['Picked / pack-scanned', `${nf(r.pickedQty)} / ${nf(r.packScannedQty)}`],
                ['Bin', r.bin ? `${r.bin.binCode} · ${r.bin.zoneCode} ${r.bin.zoneName} · rack ${r.bin.rackCode}` : '—'],
                ['FEFO', r.isFefo ? 'Yes' : `Override${r.overrideReason ? `: ${r.overrideReason}` : ''}`],
                ['Reserved at', timeText(r.createdAt)],
                ['Released', r.releasedAt ? `${timeText(r.releasedAt)}${r.releaseReason ? ` · ${r.releaseReason}` : ''}` : '—'],
              ] as const
            ).map(([kk, v]) => (
              <div key={kk} className="flex justify-between gap-3 border-b border-line pb-1.5">
                <dt className="text-ink-2">{kk}</dt>
                <dd className="text-right font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </Block>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="outline" href={recordHref(row.batch?.id ?? '')} disabled={!row.batch}>
          Open batch
        </Button>
        <Button href={`/fulfilment?q=${encodeURIComponent(row.shipmentNo)}`}>Open in fulfilment</Button>
      </div>
    </>
  );
}

export default function ReservationsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReservationsView />
    </Suspense>
  );
}
