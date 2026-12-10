'use client';
import Image from 'next/image';
import {useRouter} from 'next/navigation';
import {CreditCard, Diamond, Grid3x3, House, RefreshCw} from 'lucide-react';
import {FlowCard, flowHref, FlowPage, FlowTabs, OrderRegister, StepStrip} from '@/components/fulfilment/FlowKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {useResource} from '@/lib/hooks';
import {fulfilmentFlowRepository} from '@/repositories/fulfilment-flow.repository';

const KPI_ICON = {grid: Grid3x3, home: House, diamond: Diamond, card: CreditCard} as const;

export default function NewOrdersPage() {
  const router = useRouter();
  const res = useResource(fulfilmentFlowRepository.data);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const hero = (
    <>
      <section className="grid overflow-hidden rounded-[20px] border border-line bg-surface shadow-card md:grid-cols-[1.75fr_1fr]">
        <div className="p-5">
          <p className="flex items-center gap-1.5 text-[0.7rem] font-semibold text-brand">
            <span className="grid size-3.5 place-items-center rounded-sm bg-green text-[0.5rem] text-white">✓</span> FarmX Warehouse · Order Fulfilment
          </p>
          <h2 className="mt-1.5 text-[1.7rem] font-bold tracking-tight">Order Fulfilment</h2>
          <p className="mt-1 text-[0.72rem] text-ink-2">ERP → prepaid confirmation → PIN-based allocation → automatic FEFO → picker.</p>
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
      <FlowTabs />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {d.kpis.map(k => {
          const Icon = KPI_ICON[k.icon];
          return (
            <div key={k.label} className="flex items-start gap-4 rounded-[20px] border border-line bg-surface p-5 shadow-card">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-orange-soft text-brand">
                <Icon size={16} />
              </span>
              <div>
                <p className="text-[0.74rem] text-ink-2">{k.label}</p>
                <p className="text-[1.45rem] leading-tight font-bold">{k.value}</p>
                <p className="mt-1 text-[0.7rem] font-medium text-green">{k.hint}</p>
              </div>
            </div>
          );
        })}
      </div>
      <FlowCard title="Order journey">
        <StepStrip steps={d.journey} />
      </FlowCard>
    </>
  );

  return (
    <FlowPage slug="new" hero={hero}>
      <FlowCard title="ERP orders">
        <OrderRegister orders={d.orders} onOpen={o => router.push(flowHref('allocation', o.id))} />
      </FlowCard>
    </FlowPage>
  );
}
