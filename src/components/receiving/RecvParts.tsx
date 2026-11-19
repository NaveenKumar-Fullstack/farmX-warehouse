'use client';
import Link from 'next/link';
import {ArrowRight, CheckCircle2, Copy, Gauge, History, Hash, Package, ScanQrCode, ShieldCheck, User, FileText} from 'lucide-react';
import {DamagePhotoArt, EmptyBoxArt} from '@/components/illustrations/scenes';
import {Icon} from '@/components/ui/Icon';
import {Modal} from '@/components/ui/Modal';
import {Button} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import type {ConfirmResult} from '@/repositories/receiving.repository';
import {toast} from '@/store';
import type {RecvPhoto, VarianceKind} from '@/types';

export type RecvTab = 'pending' | 'received' | 'variances';

export function RecvTabs({tab, counts, onChange}: {tab: RecvTab; counts: Record<RecvTab, number>; onChange: (t: RecvTab) => void}) {
  const items: [RecvTab, string][] = [
    ['pending', 'Pending Receiving'],
    ['received', 'Received'],
    ['variances', 'Variances'],
  ];
  return (
    <div role="tablist" className="no-scrollbar flex gap-2 overflow-x-auto">
      {items.map(([id, label]) => {
        const on = tab === id;
        return (
          <button
            key={id}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(id)}
            className={cn('inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[0.88rem] font-semibold transition', on ? 'brand-gradient text-white shadow-[0_8px_18px_-10px_var(--brand)]' : 'bg-blue-soft/70 text-ink-2 hover:text-ink')}>
            {on ? <span className="size-1.5 rounded-full bg-white" /> : null}
            {label} ({counts[id]})
          </button>
        );
      })}
    </div>
  );
}

const VAR_STYLE: Record<VarianceKind, string> = {damaged: 'bg-red-soft text-red', short: 'bg-amber-soft text-[#b45309] dark:text-amber', excess: 'bg-red-soft/60 text-red', matched: 'bg-green-soft text-green'};
export function VarianceChip({kind, qty}: {kind: VarianceKind; qty: number}) {
  const label = kind === 'damaged' ? `${qty} damaged` : kind === 'short' ? `Short ${qty}` : kind === 'excess' ? `Excess ${qty}` : 'Matched';
  return <span className={cn('inline-flex rounded-lg px-2.5 py-1 text-[0.82rem] font-semibold whitespace-nowrap', VAR_STYLE[kind])}>{label}</span>;
}

export function RecvStatusChip({status}: {status: 'Approved' | 'Received'}) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[0.82rem] font-semibold', status === 'Approved' ? 'bg-green-soft text-green' : 'bg-sky-soft text-[#0e7490] dark:text-sky')}>
      <span className={cn('size-1.5 rounded-full', status === 'Approved' ? 'bg-green' : 'bg-[#0e7490]')} /> {status}
    </span>
  );
}

/** "Physical Receiving Next Steps" strip under the queue. */
export function NextSteps({steps, active = 0}: {steps: string[]; active?: number}) {
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-blue-soft/60 p-4">
      <span className="grid size-10 place-items-center rounded-xl bg-surface text-brand shadow-card">
        <ScanQrCode size={20} />
      </span>
      <div className="min-w-[220px] flex-1">
        <p className="font-semibold">Physical Receiving Next Steps</p>
        <p className="text-[0.84rem] text-ink-2">Clicking “Start” moves the consignment into Step 2: Challan Scan &amp; PO Matching.</p>
      </div>
      <ol className="flex flex-wrap items-center gap-2 text-[0.8rem]">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <span className={cn('rounded-md px-3 py-1.5 font-medium', i === active ? 'bg-surface font-semibold text-ink shadow-card' : 'bg-blue-soft text-ink-2')}>{s}</span>
            {i < steps.length - 1 ? <ArrowRight size={14} className="text-ink-3" /> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function RecvEmpty({received, onGate, onHistory}: {received: number; onGate: () => void; onHistory: () => void}) {
  return (
    <div className="rise flex flex-col items-center px-4 py-16 text-center">
      <EmptyBoxArt className="w-40" />
      <h2 className="mt-5 text-[1.4rem] font-semibold tracking-tight">No Pending Receiving</h2>
      <p className="mt-1 text-ink-2">There are no approved shipments to receive right now.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button onClick={onGate} className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-soft px-5 font-semibold hover:brightness-95">
          <Gauge size={17} /> Check Gate &amp; Weighbridge
        </button>
        <button onClick={onHistory} className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-soft px-5 font-semibold hover:brightness-95">
          <History size={17} /> View Received History ({received})
        </button>
      </div>
    </div>
  );
}

export function PhotoThumb({p, className}: {p: RecvPhoto; className?: string}) {
  if (p.url)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={p.url} alt={p.name} className={cn('object-cover', className)} />;
  return <DamagePhotoArt kind={p.art ?? 'carton'} className={className} />;
}

/** "Receipt Confirmed!" with the generated consignment number. */
export function ReceiptConfirmed({result, onClose, onView, onLabels}: {result: ConfirmResult | null; onClose: () => void; onView: () => void; onLabels: () => void}) {
  const r = result?.receipt;
  return (
    <Modal open={!!result} onClose={onClose} label="Receipt confirmed" className="max-w-[580px]">
      {result && r ? (
        <div className="p-6 sm:p-8">
          <span className="pop-in mx-auto grid size-16 place-items-center rounded-full bg-green text-white shadow-[0_12px_28px_-10px_var(--green)]">
            <CheckCircle2 size={32} />
          </span>
          <p className="mt-4 text-center text-[1.5rem] font-semibold tracking-tight">Receipt Confirmed!</p>
          <p className="text-center text-[0.86rem] text-ink-2">Consignment Number (CN) Generated</p>
          <div className="mt-6 flex items-center justify-between rounded-2xl border border-green/30 bg-green-soft px-5 py-4">
            <span className="font-mono text-[1.45rem] font-semibold tracking-[0.12em]">{r.cn}</span>
            <button onClick={() => (navigator.clipboard?.writeText(r.cn ?? ''), toast.success('CN copied'))} aria-label="Copy consignment number" className="text-green hover:brightness-90">
              <Copy size={19} />
            </button>
          </div>
          <dl className="mt-6 space-y-3 rounded-2xl border border-line bg-surface-2 p-5 text-[0.9rem]">
            {(
              [
                [<Package key="i" size={15} />, 'Shipment ID', r.id],
                [<FileText key="p" size={15} />, 'PO Number', r.po],
                [<User key="v" size={15} />, 'Vendor', r.vendor],
                [<Hash key="q" size={15} />, 'Accepted Quantity', fmt(result.accepted)],
              ] as const
            ).map(([icon, k, v]) => (
              <div key={k} className="grid grid-cols-[20px_1fr_auto_1.3fr] items-center gap-2">
                <span className="text-ink-3">{icon}</span>
                <dt className="text-ink-2">{k}</dt>
                <span className="text-ink-3">:</span>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
            <div className="grid grid-cols-[20px_1fr_auto_1.3fr] items-center gap-2">
              <ShieldCheck size={15} className="text-amber" />
              <dt className="font-medium text-amber">Variances</dt>
              <span className="text-ink-3">:</span>
              <dd className="font-semibold">
                {result.shortage || result.damaged || result.excess ? (
                  <>
                    {result.shortage ? <span className="text-red">Shortage: {result.shortage}</span> : null}
                    {result.excess ? <span className="text-red"> Excess: {result.excess}</span> : null}
                    {result.damaged ? (
                      <>
                        <span className="mx-2 text-ink-3">|</span>
                        <span className="text-amber">Damaged: {result.damaged}</span>
                      </>
                    ) : null}
                  </>
                ) : (
                  <span className="text-green">None — matched</span>
                )}
              </dd>
            </div>
          </dl>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Button variant="outline" size="lg" onClick={onView}>
              View Receipt
            </Button>
            <Button size="lg" onClick={onLabels}>
              Proceed to QR Label <ArrowRight size={16} />
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

export const ItemIcon = ({name}: {name: string}) => (
  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-orange-soft text-brand">
    <Icon name={name} size={17} />
  </span>
);

export const BackLink = ({href, label}: {href: string; label: string}) => (
  <Link href={href} className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold tracking-[0.14em] text-ink-3 uppercase hover:text-brand">
    ← {label}
  </Link>
);
