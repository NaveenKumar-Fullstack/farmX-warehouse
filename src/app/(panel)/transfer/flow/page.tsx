'use client';
import Image from 'next/image';
import {ArrowLeftRight, Check, RectangleHorizontal, RefreshCw, TriangleAlert} from 'lucide-react';
import {GFCard, GFKpi, GFPage, GFTabs} from '@/components/flow/GuidedFlowKit';
import {RTable, RTd} from '@/components/refill/RefillKit';
import {qtyText, TRANSFER_FLOW, TrfStatus, useTransferFlow} from '@/components/transfer/TransferFlow';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';

const pad = (n: number) => String(n).padStart(2, '0');

export default function TransferDashboardFlowPage() {
  const res = useTransferFlow();
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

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
            <span className="rounded-md bg-muted px-2.5 py-1">Mother WH – Eluru</span>
            <span className="rounded-md bg-orange-soft px-2.5 py-1 text-brand">Today</span>
          </div>
        </div>
        <div className="relative hidden min-h-[150px] md:block">
          <Image src="/Warehouse Isometric Exterior.png" alt="" fill sizes="420px" className="object-cover" />
          <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-surface/85 px-2.5 py-1 text-[0.72rem] text-ink-2 backdrop-blur">
            27 Nov 2026, 10:42 AM (2 min ago) <RefreshCw size={11} />
          </span>
        </div>
      </section>
      <GFTabs cfg={TRANSFER_FLOW} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <GFKpi label="Transfer requests" value={d.kpis.requests} hint="This month" icon={<ArrowLeftRight size={16} />} />
        <GFKpi label="In transit" value={d.kpis.inTransit} hint="Between nodes" icon={<RectangleHorizontal size={16} />} />
        <GFKpi label="Received" value={d.kpis.received} hint="Completed" icon={<Check size={16} />} />
        <GFKpi label="Variance" value={pad(d.kpis.variance)} hint="Investigate" icon={<TriangleAlert size={16} fill="currentColor" className="[&>path:nth-child(n+2)]:stroke-white" />} />
      </div>
    </>
  );

  return (
    <GFPage cfg={TRANSFER_FLOW} slug="flow" hero={hero}>
      <GFCard title="Transfer overview">
        <RTable head={['Transfer ID', 'From', 'To', 'SKU', 'Qty', 'Status']} minW={680}>
          {d.overview.map(t => (
            <tr key={t.id}>
              <RTd>{t.id}</RTd>
              <RTd>{t.from}</RTd>
              <RTd>{t.to}</RTd>
              <RTd>{t.sku}</RTd>
              <RTd>{qtyText(t)}</RTd>
              <RTd>
                <TrfStatus status={t.status} />
              </RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
    </GFPage>
  );
}
