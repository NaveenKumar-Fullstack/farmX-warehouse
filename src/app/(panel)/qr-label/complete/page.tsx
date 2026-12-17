'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {ArrowRight, Check, CircleAlert, Loader2, PackageCheck, Tag} from 'lucide-react';
import {isApiError} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {QrHeader, qrCard, qrPrimary} from '@/components/qr/QrParts';
import {PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {qrRepository as Q, type Completion} from '@/repositories/qr.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

/** Figma W7 "Label Completion" on consignments/:receiptId/completion (+ POST …/complete). */
function CompletionView() {
  const receiptId = useSearchParams().get('receiptId');
  const can = useCan();
  const [tick, setTick] = useState(0);
  const [after, setAfter] = useState<Completion | null>(null);
  const res = useLoad(sig => (receiptId ? Q.completion(receiptId, {signal: sig}) : Promise.resolve(null)), [receiptId, tick]);
  const write = useWrite();
  if (!receiptId) return <p className={cn(qrCard, 'p-8 text-center text-ink-3')}>Open a consignment from the QR Label Queue.</p>;
  const complete = async () => {
    const r = await write.run(key => Q.complete(receiptId, key), {
      reload: () => setTick(t => t + 1),
      onError: e => {
        if (isApiError(e) && e.code === 'LABELS_INCOMPLETE') {
          toast.error('Labels not finished', e.message);
          setTick(t => t + 1);
          return true;
        }
        return false;
      },
    });
    if (r) {
      setAfter(r);
      toast.success('Labelling complete', `${r.cnNo} is ready for put-away`);
    }
  };
  return (
    <div className="rise space-y-5">
      <QrHeader icon={Tag} title="Label Completion" subtitle="Confirm every label is printed (and verified) and hand the consignment to put-away." />
      <Block s={res} h="h-80">
        {d => {
          const c = after ?? d;
          if (!c) return null;
          const done = !!c.completedAt;
          return (
            <section className="rounded-[18px] border border-line bg-surface px-4 py-8 text-center shadow-card sm:px-8">
              <span className={cn('mx-auto grid size-16 place-items-center rounded-full', done || c.canComplete ? 'bg-green-soft text-green' : 'bg-amber-soft text-amber')}>{done || c.canComplete ? <Check size={30} strokeWidth={3} /> : <CircleAlert size={30} />}</span>
              <h2 className="mt-6 text-[1.5rem] font-semibold tracking-tight">{done ? 'Labelling Completed' : c.canComplete ? 'Ready to complete' : 'Labelling not finished'}</h2>
              <p className="mt-1 text-[0.92rem] text-ink-2">{done ? `Completed ${timeText(c.completedAt)}.` : c.verifyRequired ? 'This warehouse needs every label printed and scan-verified.' : 'Every label must be printed.'}</p>
              <div className="mx-auto mt-6 flex w-fit items-center gap-5 rounded-2xl border border-amber/25 bg-orange-soft/40 px-4 py-4 text-left">
                <span className="grid size-20 place-items-center rounded-xl border border-amber/40 bg-amber-soft text-amber">
                  <PackageCheck size={34} />
                </span>
                <div>
                  <p className="text-[1.1rem] font-semibold">{c.cnNo}</p>
                  <p className="text-[0.88rem] text-ink-2">
                    {nf(c.lines.length)} line(s) · {label(c.status)}
                  </p>
                  <p className="text-[0.92rem] font-semibold text-green">
                    {nf(c.totals.verified)}/{nf(c.totals.labels)} verified
                  </p>
                </div>
              </div>
              <div className="mx-auto mt-8 grid max-w-[512px] grid-cols-3 gap-3 sm:gap-4">
                {(
                  [
                    ['Total labels', c.totals.labels, 'text-brand'],
                    ['Printed', c.totals.printed, 'text-ink'],
                    ['Verified', c.totals.verified, 'text-green'],
                  ] as const
                ).map(([k, v, cls]) => (
                  <div key={k} className="rounded-xl border border-line bg-surface-2/50 py-3">
                    <p className="text-[0.76rem] text-ink-2">{k}</p>
                    <p className={`text-[1.3rem] font-bold ${cls}`}>{nf(v)}</p>
                  </div>
                ))}
              </div>
              {c.blockers.length && !done ? (
                <ul className="mx-auto mt-6 max-w-[560px] space-y-1 rounded-xl bg-red-soft/50 px-4 py-3 text-left text-[0.86rem] text-red">
                  {c.blockers.map(b => (
                    <li key={`${b.code}-${b.lineNo}`}>
                      Line {b.lineNo}: {label(b.code)} — {b.detail}
                    </li>
                  ))}
                </ul>
              ) : null}
              <div className="mt-8 flex flex-wrap justify-center gap-4 border-t border-line pt-6">
                <Link href={`/qr-label/labels?receiptId=${c.receiptId}`} className="inline-flex h-10 items-center rounded-lg border border-line-strong px-5 text-[0.92rem] font-semibold hover:border-brand">
                  View Labels
                </Link>
                {!done && can('labels.manage') ? (
                  <button onClick={complete} disabled={write.busy || !c.canComplete} className={qrPrimary}>
                    {write.busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Complete labelling
                  </button>
                ) : null}
                {done ? (
                  <Link href={`/put-away?receiptId=${c.receiptId}`} className="brand-gradient inline-flex h-10 items-center gap-2 rounded-lg px-6 text-[0.92rem] font-semibold text-white">
                    Proceed to Put-away <ArrowRight size={16} />
                  </Link>
                ) : null}
              </div>
            </section>
          );
        }}
      </Block>
    </div>
  );
}

export default function LabelCompletionPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CompletionView />
    </Suspense>
  );
}
