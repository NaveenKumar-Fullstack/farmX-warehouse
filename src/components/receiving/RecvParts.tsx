'use client';
import Link from 'next/link';
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {ApiErrorState, EmptyState, Pager, Skeleton} from '@/components/ui/ApiStates';
import {receivingCore, type ConfirmResult, type QueueStage, type ReceivingRow} from '@/repositories/receiving-core.repository';
import {scopeQuery, toast, useScope} from '@/store';
import {ArrowRight, CheckCircle2, Copy, Gauge, History, Hash, MapPin, Package, ScanQrCode, ShieldCheck, FileText} from 'lucide-react';
import {DamagePhotoArt, EmptyBoxArt} from '@/components/illustrations/scenes';
import {Icon} from '@/components/ui/Icon';
import {Modal} from '@/components/ui/Modal';
import {Button} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import type {RecvPhoto, VarianceKind} from '@/types';

export type RecvTab = 'pending' | 'received' | 'variances';

export function RecvTabs({tab, counts, onChange}: {tab: RecvTab; counts: Record<RecvTab, number | null>; onChange: (t: RecvTab) => void}) {
  const items: [RecvTab, string][] = [
    ['pending', 'Pending Receiving'],
    ['received', 'Received'],
    ['variances', 'Variances'],
  ];
  return (
    <div role="tablist" className="no-scrollbar flex max-w-full gap-2 overflow-x-auto">
      {items.map(([id, label]) => {
        const on = tab === id;
        const n = counts[id];
        return (
          <button
            key={id}
            role="tab"
            aria-selected={on}
            onClick={() => onChange(id)}
            className={cn('inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[0.88rem] font-semibold transition', on ? 'brand-gradient text-white shadow-[0_8px_18px_-10px_var(--brand)]' : 'bg-blue-soft/70 text-ink-2 hover:text-ink')}>
            {on ? <span className="size-1.5 rounded-full bg-white" /> : null}
            {label}
            {n === null ? null : ` (${n.toLocaleString('en-IN')})`}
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

const STATUS_STYLE: Record<string, [string, string]> = {
  GRN_POSTED: ['bg-green-soft text-green', 'bg-green'],
  INSPECTED: ['bg-green-soft text-green', 'bg-green'],
  RECEIVED: ['bg-sky-soft text-[#0e7490] dark:text-sky', 'bg-[#0e7490]'],
  CANCELLED: ['bg-muted text-ink-2', 'bg-ink-3'],
  VOID: ['bg-muted text-ink-2', 'bg-ink-3'],
};
/** Receiving status chip: server label, colour by status code. */
export function RecvStatusChip({status, label}: {status: string; label: string}) {
  const [cls, dot] = STATUS_STYLE[status] ?? ['bg-amber-soft text-[#b45309] dark:text-amber', 'bg-amber'];
  return (
    <span title={label} className={cn('inline-flex max-w-full items-center gap-1.5 rounded-lg px-2.5 py-1 text-left text-[0.8rem] font-semibold', cls)}>
      <span className={cn('size-1.5 shrink-0 rounded-full', dot)} /> <span className="min-w-0 break-words">{label}</span>
    </span>
  );
}

/** "Physical Receiving Next Steps" strip under the queue. */
export function NextSteps({steps, active = 0}: {steps: readonly string[]; active?: number}) {
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-blue-soft/60 p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface text-brand shadow-card">
        <ScanQrCode size={20} />
      </span>
      <div className="min-w-0 flex-[1_1_220px]">
        <p className="font-semibold">Physical Receiving Next Steps</p>
        <p className="text-[0.84rem] text-ink-2">Clicking “Start” opens the challan capture, then the count and the CN.</p>
      </div>
      <ol className="flex min-w-0 flex-wrap items-center gap-2 text-[0.8rem]">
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

export function RecvEmpty({received, onGate, onHistory}: {received: number | null; onGate: () => void; onHistory: () => void}) {
  return (
    <div className="rise flex flex-col items-center px-4 py-16 text-center">
      <EmptyBoxArt className="w-40" />
      <h2 className="mt-5 text-[1.4rem] font-semibold tracking-tight">No Pending Receiving</h2>
      <p className="mt-1 text-ink-2">There are no consignments waiting to be received right now.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button onClick={onGate} className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-soft px-5 font-semibold hover:brightness-95">
          <Gauge size={17} /> Check Gate &amp; Weighbridge
        </button>
        <button onClick={onHistory} className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-soft px-5 font-semibold hover:brightness-95">
          <History size={17} /> View Received History{received === null ? '' : ` (${received})`}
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

/** "Receipt Confirmed!" with the consignment number(s) the server generated (POST confirm). */
export function ReceiptConfirmed({result, vendor, onClose, onView, onLabels}: {result: ConfirmResult | null; vendor?: string | null; onClose: () => void; onView: () => void; onLabels: () => void}) {
  const first = result?.cns[0];
  const accepted = result?.cns.reduce((t, c) => t + c.accepted, 0) ?? 0;
  const damaged = result?.cns.reduce((t, c) => t + c.damaged, 0) ?? 0;
  const pos = [...new Set(result?.cns.map(c => c.poNo).filter((x): x is string => !!x) ?? [])];
  return (
    <Modal open={!!result} onClose={onClose} label="Receipt confirmed" className="max-w-[580px]">
      {result ? (
        <div className="thin-scroll max-h-[94vh] overflow-y-auto p-6 sm:p-8">
          <span className="pop-in mx-auto grid size-16 place-items-center rounded-full bg-green text-white shadow-[0_12px_28px_-10px_var(--green)]">
            <CheckCircle2 size={32} />
          </span>
          <p className="mt-4 text-center text-[1.5rem] font-semibold tracking-tight">Receipt Confirmed!</p>
          <p className="text-center text-[0.86rem] text-ink-2">Consignment Number{result.cns.length > 1 ? 's' : ''} (CN) Generated</p>
          {result.cns.map(c => (
            <div key={c.receiptId} className="mt-3 flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-green/30 bg-green-soft px-5 py-4 first:mt-6">
              <span className="min-w-0 font-mono text-[clamp(1.05rem,4vw,1.45rem)] font-semibold tracking-[0.08em] break-all">{c.cnNo}</span>
              <button onClick={() => (navigator.clipboard?.writeText(c.cnNo), toast.success('CN copied'))} aria-label={`Copy ${c.cnNo}`} className="shrink-0 text-green hover:brightness-90">
                <Copy size={19} />
              </button>
            </div>
          ))}
          {!first ? <p className="mt-6 text-center text-[0.9rem] text-ink-2">No CN was returned.</p> : null}
          <dl className="mt-6 space-y-3 rounded-2xl border border-line bg-surface-2 p-4 text-[0.9rem] sm:p-5">
            {(
              [
                [<Package key="i" size={15} />, 'Receiving', result.rcvNo],
                [<FileText key="p" size={15} />, 'PO Number', pos.join(', ') || '—'],
                [<ShieldCheck key="v" size={15} />, 'Vendor', vendor || '—'],
                [<Hash key="q" size={15} />, 'Accepted Quantity', fmt(accepted)],
              ] as const
            ).map(([icon, k, v]) => (
              <div key={k} className="grid grid-cols-[20px_minmax(0,1fr)_minmax(0,1.3fr)] items-start gap-2">
                <span className="pt-0.5 text-ink-3">{icon}</span>
                <dt className="min-w-0 text-ink-2">{k}</dt>
                <dd className="min-w-0 font-semibold break-words">{v}</dd>
              </div>
            ))}
            <div className="grid grid-cols-[20px_minmax(0,1fr)_minmax(0,1.3fr)] items-start gap-2">
              <MapPin size={15} className="mt-0.5 text-amber" />
              <dt className="min-w-0 font-medium text-amber">Damaged</dt>
              <dd className="min-w-0 font-semibold break-words">{damaged ? <span className="text-amber">{fmt(damaged)} → {result.quarantineBin?.code ? `Quarantine ${result.quarantineBin.code}` : 'Quarantine'}</span> : <span className="text-green">None</span>}</dd>
            </div>
          </dl>
          {result.warnings?.length ? (
            <ul className="mt-3 space-y-1 rounded-xl bg-amber-soft px-4 py-3 text-[0.84rem] text-[#b45309] dark:text-amber">
              {result.warnings.map(w => (
                <li key={w.code} className="break-words">
                  {w.reason}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="mt-3 text-center text-[0.82rem] text-ink-2">Next: quality inspection, then the GRN.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Button variant="outline" size="lg" onClick={onView}>
              View Receipt
            </Button>
            <Button size="lg" onClick={onLabels}>
              Go to Inspection <ArrowRight size={16} />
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

/**
 * Picker of real receivings (GET /v1/wms/receiving with a queue stage) for screens opened without `?id=`.
 * `hrefOf` builds the link of a row.
 */
export function ReceivingPicker({title, body, stages, hrefOf}: {title: string; body: string; stages: readonly QueueStage[]; hrefOf: (r: ReceivingRow) => string}) {
  const warehouse = useScope(s => s.warehouse);
  const [stage, setStage] = useState<QueueStage>(stages[0]!);
  const [page, setPage] = useState(1);
  const res = useLoad(signal => receivingCore.list({...scopeQuery(), stage}, {page, limit: 10}, {signal}), [warehouse, stage, page]);
  return (
    <section className="rise min-w-0 rounded-[20px] border border-line bg-surface p-4 shadow-card sm:p-5">
      <h2 className="text-[1.12rem] font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 text-[0.88rem] text-ink-2">{body}</p>
      {stages.length > 1 ? (
        <div role="tablist" className="no-scrollbar mt-4 flex gap-2 overflow-x-auto">
          {stages.map(s => (
            <button key={s} role="tab" aria-selected={stage === s} onClick={() => (setStage(s), setPage(1))} className={cn('h-9 shrink-0 rounded-full px-4 text-[0.84rem] font-semibold transition', stage === s ? 'brand-gradient text-white' : 'bg-blue-soft/70 text-ink-2 hover:text-ink')}>
              {STAGE_LABEL[s]}
            </button>
          ))}
        </div>
      ) : null}
      <div className="mt-4">
        {res.status === 'error' && !res.data ? (
          <ApiErrorState error={res.error} onRetry={res.retry} />
        ) : !res.data ? (
          <div className="space-y-2">
            {[0, 1, 2].map(i => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : !res.data.items.length ? (
          <EmptyState title="Nothing here" body="No receivings are at this stage for the selected warehouse." />
        ) : (
          <ul className="grid gap-2 md:grid-cols-2">
            {res.data.items.map(r => (
              <li key={r.id} className="min-w-0">
                <Link href={hrefOf(r)} className="flex min-w-0 items-center gap-3 rounded-xl border border-line px-4 py-3 transition hover:border-brand">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-orange-soft text-brand">
                    <Package size={16} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate" title={r.rcvNo}>
                      {r.rcvNo}
                    </b>
                    <span className="block truncate text-[0.8rem] text-ink-2" title={`${r.vendor?.name ?? 'No vendor'} · ${r.poNo ?? 'No PO'}`}>
                      {r.vendor?.name ?? 'No vendor'} · {r.poNo ?? 'No PO'} · {r.lineCount} lines
                    </span>
                  </span>
                  <ArrowRight size={15} className="shrink-0 text-ink-3" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Pager meta={res.data?.meta} page={page} limit={10} onPage={setPage} loading={res.status === 'loading'} rowsShown={res.data?.items.length} />
      </div>
    </section>
  );
}

export const STAGE_LABEL: Record<QueueStage, string> = {
  YET_TO_RECEIVE: 'Yet to receive',
  IN_PROGRESS: 'Receiving in progress',
  PENDING_QC: 'Pending QC',
  QC_PASSED: 'QC passed',
  QC_HOLD: 'QC hold / failed',
};

export const BackLink = ({href, label}: {href: string; label: string}) => (
  <Link href={href} className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold tracking-[0.14em] text-ink-3 uppercase hover:text-brand">
    ← {label}
  </Link>
);
