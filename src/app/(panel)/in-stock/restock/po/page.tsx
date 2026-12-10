'use client';
import {Fragment, Suspense} from 'react';
import {useSearchParams} from 'next/navigation';
import Link from 'next/link';
import {ArrowRight} from 'lucide-react';
import {orangeBtn, RefillCard, RefillHeader, RefillTabs, RTable, RTd, STATUS_TONE, Tag} from '@/components/refill/RefillKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {refillRepository} from '@/repositories/refill.repository';

function PoTracking() {
  const res = useResource(refillRepository.data);
  const focus = useSearchParams().get('request');
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  return (
    <div className="rise space-y-5">
      <RefillHeader title="Procurement Status / PO Tracking" subtitle="System-configured minimum, reorder quantity, lead time and priority rules." />
      <RefillTabs />
      <RefillCard title="PO approval & inbound timeline">
        <ol className="mb-4 flex flex-col gap-2 md:flex-row md:items-center">
          {d.poSteps.map((s, i) => (
            <Fragment key={s}>
              {i ? <ArrowRight size={13} className="mx-auto shrink-0 rotate-90 text-brand md:mx-0 md:rotate-0" /> : null}
              <li className="flex-1 rounded-xl border border-line bg-surface px-3 py-3 text-center shadow-card">
                <span className={cn('mx-auto grid size-6 place-items-center rounded-full text-[0.74rem] font-bold', i === 0 ? 'bg-green-soft text-green' : 'bg-orange-soft text-brand')}>{i + 1}</span>
                <p className="mt-1.5 text-[0.76rem] font-semibold">{s}</p>
              </li>
            </Fragment>
          ))}
        </ol>
        <RTable head={['PO reference', 'Vendor', 'Linked request', 'Status', 'Expected']}>
          {d.pos.map(p => (
            <tr key={p.po} className={cn(focus === p.request && 'bg-orange-soft/40')}>
              <RTd>{p.po}</RTd>
              <RTd>{p.vendor}</RTd>
              <RTd>{p.request}</RTd>
              <RTd>
                <Tag tone={STATUS_TONE[p.status]}>{p.status}</Tag>
              </RTd>
              <RTd>{p.expected}</RTd>
            </tr>
          ))}
        </RTable>
        {focus && !d.pos.some(p => p.request === focus) ? <p className="mt-3 text-[0.76rem] text-ink-2">{focus} has no purchase order yet — it is waiting for Super Admin approval.</p> : null}
        <p className="mt-3 rounded-xl border border-[#ffe0c7] bg-[#fff8f2] px-3.5 py-3.5 text-[0.62rem] text-ink-2 dark:border-line dark:bg-muted">Warehouse Manager does not generate or approve a vendor PO; procurement actions remain assigned to the authorized team.</p>
      </RefillCard>
      <Link href="/in-stock/restock/expected" className={cn(orangeBtn, 'px-6')}>
        View expected inbound
      </Link>
    </div>
  );
}

export default function PoTrackingPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PoTracking />
    </Suspense>
  );
}
