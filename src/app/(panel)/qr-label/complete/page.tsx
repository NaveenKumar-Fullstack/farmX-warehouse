'use client';
import Link from 'next/link';
import {ArrowRight, Check, PackageCheck, Tag} from 'lucide-react';
import {Crumbs} from '@/components/inbound/InboundParts';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {fmt, useResource} from '@/lib/hooks';
import {inboundRepository} from '@/repositories/inbound.repository';

/** Figma W7 "Label Completion". */
export default function LabelCompletionPage() {
  const res = useResource(inboundRepository.completion);
  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  const c = res.data;
  if (!c) return <PageSkeleton />;
  return (
    <div className="rise space-y-5">
      <Crumbs items={[{label: 'Warehouse', href: '/inbound'}, {label: 'QR Labels', href: '/qr-label'}, {label: 'Label Completion'}]} />
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-green text-white">
          <Tag size={20} />
        </span>
        <div>
          <h1 className="text-[1.6rem] leading-tight font-semibold tracking-tight">Label Completion</h1>
          <p className="text-[0.9rem] text-ink-2">Confirm label generation and proceed to warehouse put-away.</p>
        </div>
      </div>
      <section className="rounded-[18px] border border-line bg-surface px-4 py-8 text-center shadow-card sm:px-8">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-green-soft text-green">
          <Check size={30} strokeWidth={3} />
        </span>
        <h2 className="mt-6 text-[1.5rem] font-semibold tracking-tight">Labeling Completed Successfully!</h2>
        <p className="mt-1 text-[0.92rem] text-ink-2">QR labels have been generated and verified for the selected consignment.</p>
        <div className="mx-auto mt-6 flex w-fit items-center gap-5 rounded-2xl border border-amber/25 bg-orange-soft/40 px-4 py-4 text-left">
          <span className="grid size-20 place-items-center rounded-xl border border-amber/40 bg-amber-soft text-amber">
            <PackageCheck size={34} />
          </span>
          <div>
            <p className="text-[1.1rem] font-semibold">{c.cn}</p>
            <p className="text-[0.88rem] text-ink-2">
              {c.products} Products · {fmt(c.units)} Bags
            </p>
            <p className="text-[0.92rem] font-semibold text-green">
              {fmt(c.verified)}/{fmt(c.labels)} Verified
            </p>
          </div>
        </div>
        <div className="mx-auto mt-8 grid max-w-[512px] grid-cols-3 gap-3 sm:gap-4">
          {[
            ['Products', c.products, 'text-ink'],
            ['Total Labels', c.labels, 'text-brand'],
            ['Verified', c.verified, 'text-green'],
          ].map(([k, v, cls]) => (
            <div key={String(k)} className="rounded-xl border border-line bg-surface-2/50 py-3">
              <p className="text-[0.76rem] text-ink-2">{k}</p>
              <p className={`text-[1.3rem] font-bold ${cls}`}>{fmt(Number(v))}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-4 border-t border-line pt-6">
          <Link href="/qr-label?tab=generated" className="inline-flex h-10 items-center rounded-lg border border-line-strong px-5 text-[0.92rem] font-semibold hover:border-brand hover:text-brand">
            View Labels
          </Link>
          <Link href="/put-away" className="brand-gradient inline-flex h-10 items-center gap-2 rounded-lg px-6 text-[0.92rem] font-semibold text-white shadow-[0_8px_20px_-10px_var(--brand)]">
            Proceed to Put-away (W8) <ArrowRight size={16} />
          </Link>
        </div>
      </section>
      <p className="text-center text-[0.78rem] font-medium text-ink-2">FarmX · W7 Warehouse QR Labeling prototype · Illustrative data · Warehouse selection is a visual context; no live stock or backend operations.</p>
    </div>
  );
}
