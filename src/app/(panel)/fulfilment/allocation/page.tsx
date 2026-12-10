'use client';
import {Suspense} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import {FlowCard, flowHref, FlowPage, StepStrip} from '@/components/fulfilment/FlowKit';
import {orangeBtn} from '@/components/refill/RefillKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {useResource} from '@/lib/hooks';
import {fulfilmentFlowRepository} from '@/repositories/fulfilment-flow.repository';

function Allocation() {
  const router = useRouter();
  const want = useSearchParams().get('order');
  const res = useResource(fulfilmentFlowRepository.data);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const o = d.orders.find(x => x.id === want) ?? d.orders[0]!;
  const tiles: [string, string][] = [
    ['Customer PIN', o.pin],
    ['Primary node', o.warehouse],
    ['Available', o.available],
    ['Cold-chain eligible', o.coldChain ? 'Yes' : 'Not required'],
    ['Fallback 1', o.fallback1],
    ['Fallback 2', o.fallback2],
  ];

  return (
    <FlowPage slug="allocation" section="Automatic Warehouse Allocation" sectionSub="Find primary C&F by customer PIN, then try eligible alternates with stock and cold-chain capability." sectionSmall>
      <FlowCard title={`Allocation decision for ${o.id}`}>
        <div className="grid gap-3 sm:grid-cols-3">
          {tiles.map(([k, v]) => (
            <div key={k} className="rounded-xl border border-line bg-surface px-3 py-3 shadow-card">
              <p className="text-[0.7rem] text-ink-2">{k}</p>
              <p className="mt-0.5 text-[0.95rem] font-bold">{v}</p>
            </div>
          ))}
        </div>
        <div className="mt-3">
          <StepStrip steps={d.allocSteps} />
        </div>
        <button type="button" onClick={() => router.push(flowHref('fefo', o.id))} className={`${orangeBtn} mt-3`}>
          Review auto-FEFO result
        </button>
      </FlowCard>
    </FlowPage>
  );
}

export default function WarehouseAllocationPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Allocation />
    </Suspense>
  );
}
