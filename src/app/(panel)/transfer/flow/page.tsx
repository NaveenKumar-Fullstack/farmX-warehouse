'use client';
import Image from 'next/image';
import {useState} from 'react';
import {ArrowLeftRight, Check, RectangleHorizontal, RefreshCw, TriangleAlert} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {GFCard, GFKpi, GFPage, GFTabs} from '@/components/flow/GuidedFlowKit';
import {HistoryTable, nf, StatusTabs, TimelineLoader, TRANSFER_FLOW, useTransfers, useTrScope, whText} from '@/components/transfer/TransferFlow';
import {ApiErrorState, Pager} from '@/components/ui/ApiStates';
import {Modal} from '@/components/ui/Modal';
import {PageSkeleton} from '@/components/ui/primitives';
import {transferRepository, type TransferRow, type TransferStatus} from '@/repositories/transfer.repository';

const TABS = [
  {key: '', label: 'All'},
  {key: 'PICKING', label: 'Picking'},
  {key: 'READY', label: 'Ready'},
  {key: 'IN_TRANSIT', label: 'In transit'},
  {key: 'RECEIVED', label: 'Received'},
  {key: 'COMPLETED', label: 'Completed'},
  {key: 'CANCELLED', label: 'Cancelled'},
] as const;

export default function TransferDashboardFlowPage() {
  const {warehouseId, warehouses, period} = useTrScope();
  const [status, setStatus] = useState<TransferStatus | ''>('');
  const [open, setOpen] = useState<TransferRow | null>(null);
  const kpis = useLoad(sig => transferRepository.kpis({warehouseId, from: period.from, to: period.to}, {signal: sig}), [warehouseId, period.from, period.to]);
  const list = useTransfers({warehouseId, status: status || undefined});
  const k = kpis.data;
  if (kpis.status === 'error' && !k) return <ApiErrorState error={kpis.error} onRetry={kpis.retry} />;
  if (!k) return <PageSkeleton />;
  const wh = warehouses.find(w => w.id === warehouseId);

  const hero = (
    <>
      <section className="grid overflow-hidden rounded-[20px] border border-line bg-surface shadow-card md:grid-cols-[1.75fr_1fr]">
        <div className="p-5">
          <p className="flex items-center gap-1.5 text-[0.7rem] font-semibold text-brand">
            <span className="grid size-3.5 place-items-center rounded-sm bg-green text-[0.5rem] text-white">✓</span> FarmX Warehouse · Warehouse Transfers
          </p>
          <h2 className="mt-1.5 text-[1.7rem] font-bold tracking-tight">Warehouse Transfers</h2>
          <p className="mt-1 text-[0.62rem] text-ink-2">Transfers between Mother Warehouse, C&amp;F centres and regional hubs are tracked as stock movement, not sale.</p>
          <div className="mt-3 flex gap-2 text-[0.72rem] font-semibold">
            <span className="rounded-md bg-muted px-2.5 py-1">{wh ? whText({id: wh.id, code: wh.code, name: wh.name}) : 'All warehouses'}</span>
            <span className="rounded-md bg-orange-soft px-2.5 py-1 text-brand">
              {k.from} – {k.to}
            </span>
          </div>
        </div>
        <div className="relative hidden min-h-[150px] md:block">
          <Image src="/Warehouse Isometric Exterior.png" alt="" fill sizes="420px" className="object-cover" />
          <button type="button" onClick={() => (kpis.retry(), list.reload())} className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-surface/85 px-2.5 py-1 text-[0.72rem] text-ink-2 backdrop-blur hover:text-brand">
            Refresh <RefreshCw size={11} />
          </button>
        </div>
      </section>
      <GFTabs cfg={TRANSFER_FLOW} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <GFKpi label="Pending approval" value={nf(k.pendingApproval)} hint={`${nf(k.picking)} picking · ${nf(k.readyToShip)} ready`} icon={<ArrowLeftRight size={16} />} />
        <GFKpi label="In transit" value={nf(k.inTransit)} hint="Between nodes" icon={<RectangleHorizontal size={16} />} />
        <GFKpi label="Received today" value={nf(k.receivedToday)} hint={`${nf(k.toComplete)} to complete`} icon={<Check size={16} />} />
        <GFKpi label="Open claims" value={nf(k.openClaims)} hint={`${nf(k.exceptions)} raised in range`} icon={<TriangleAlert size={16} fill="currentColor" className="[&>path:nth-child(n+2)]:stroke-white" />} />
      </div>
    </>
  );

  return (
    <GFPage cfg={TRANSFER_FLOW} slug="flow" hero={hero}>
      <GFCard title="Transfer overview">
        <StatusTabs tabs={TABS} value={status} onChange={setStatus} />
        {list.status === 'error' && !list.items.length ? (
          <ApiErrorState error={list.error} onRetry={list.reload} />
        ) : (
          <HistoryTable rows={list.items} empty={list.status === 'loading' ? 'Loading…' : 'No transfers for this filter.'} onOpen={setOpen} />
        )}
        <Pager meta={list.data?.meta} page={1} limit={20} onLoadMore={list.loadMore} loading={list.status === 'loading'} />
      </GFCard>
      <Modal open={!!open} onClose={() => setOpen(null)} label="Transfer timeline" className="max-w-[760px]">
        <div className="thin-scroll max-h-[90vh] overflow-y-auto p-6">
          <h2 className="mb-1 text-[1.2rem] font-semibold">{open?.trNo} timeline</h2>
          <p className="mb-4 text-[0.8rem] text-ink-2">
            {whText(open?.source)} → {whText(open?.destination)}
          </p>
          {open ? <TimelineLoader id={open.id} /> : null}
        </div>
      </Modal>
    </GFPage>
  );
}
