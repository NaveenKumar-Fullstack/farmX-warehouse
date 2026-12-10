'use client';
import type {ReactNode} from 'react';
import {MiniSelect, ProductCell, RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {stepHref, type FlowConfig} from '@/components/flow/GuidedFlowKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {useResource} from '@/lib/hooks';
import type {ReturnCase, ReturnStage} from '@/mocks/returns.mock';
import {returnsRepository, type ReturnsData} from '@/repositories/returns.repository';
import type {StatusTone} from '@/types';

/** Shared config + pieces of the Figma "Returns & Reverse Logistics" guided screens (W8.01 – W8.07). */

export const RETURNS_FLOW: FlowConfig = {
  module: 'Returns & Reverse Logistics',
  num: '08',
  base: '/returns',
  steps: [
    {slug: '', label: 'Return Requests', code: 'W8.01'},
    {slug: 'pickup', label: 'RTO & Reverse Pickup', code: 'W8.02'},
    {slug: 'receiving', label: 'Return Receiving', code: 'W8.03'},
    {slug: 'qc', label: 'Return QC', code: 'W8.04'},
    {slug: 'disposition', label: 'Return Disposition', code: 'W8.05'},
    {slug: 'refund', label: 'Refund / Credit Note Status', code: 'W8.06'},
    {slug: 'vendor', label: 'Return to Vendor', code: 'W8.07'},
  ],
  prevOut: {label: 'Dispatch & Delivery', href: '/dispatch'},
  nextOut: {label: 'Vendor Stock', href: '/vendors/stock'},
};
export const returnsHref = (slug: string, id?: string) => stepHref(RETURNS_FLOW, slug, id ? `id=${encodeURIComponent(id)}` : undefined);

export const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

const STAGE_TONE: Record<ReturnStage, StatusTone> = {
  Requested: 'orange',
  'Pickup Scheduled': 'amber',
  'In Transit': 'blue',
  Received: 'sky',
  'QC Passed': 'purple',
  Dispositioned: 'blue',
  Closed: 'green',
};
export const StageTag = ({stage}: {stage: ReturnStage}) => <Tag tone={STAGE_TONE[stage]}>{stage}</Tag>;

const TONE: Record<string, StatusTone> = {
  Intact: 'green',
  'Pending scan': 'grey',
  'Seal broken': 'amber',
  Damaged: 'red',
  'Cold-chain breach': 'red',
  Pending: 'orange',
  Issued: 'blue',
  Refunded: 'green',
  Candidate: 'orange',
  'RTV Created': 'blue',
  Dispatched: 'green',
};
export const StatusTag = ({s}: {s: string}) => <Tag tone={TONE[s] ?? 'grey'}>{s}</Tag>;

/** Loads the module data and renders loading / error states. */
export function WithReturns({children}: {children: (d: ReturnsData, reload: () => void) => ReactNode}) {
  const res = useResource(returnsRepository.data);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  return <>{children(d, res.retry)}</>;
}

/** "Return" chooser shown on single-case screens (QC, disposition). */
export function ReturnPicker({list, value, onChange}: {list: ReturnCase[]; value: string; onChange: (id: string) => void}) {
  const opts = list.map(r => `${r.id} · ${r.product}`);
  const cur = opts.find(o => o.startsWith(value)) ?? opts[0] ?? '';
  return <MiniSelect label="Return" value={cur} options={opts} onChange={v => onChange(v.split(' · ')[0]!)} className="w-[320px] max-w-full" />;
}

/** Product + return summary tiles for the case being worked on. */
export function CaseSummary({r}: {r: ReturnCase}) {
  const tiles: [string, ReactNode][] = [
    ['Order / customer', `${r.order} · ${r.customer}`],
    ['Batch', r.batch],
    ['Quantity', `${r.received} / ${r.qty} ${r.unit}`],
    ['Reason', r.reason],
    ['Condition', <StatusTag key="c" s={r.condition} />],
    ['Stage', <StageTag key="s" stage={r.stage} />],
  ];
  return (
    <div className="grid gap-3 md:grid-cols-[260px_1fr]">
      <div className="rounded-xl border border-line bg-surface p-3 shadow-card">
        <ProductCell name={r.product} sku={r.sku} emoji={r.emoji} />
        <p className="mt-2 text-[0.7rem] text-ink-3">
          {r.id} · {r.type}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {tiles.map(([k, v]) => (
          <div key={k} className="min-w-0 rounded-xl border border-line bg-surface px-3 py-2.5 shadow-card">
            <p className="text-[0.7rem] text-ink-2">{k}</p>
            <div className="mt-0.5 truncate text-[0.84rem] font-bold">{v}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Return requests register (W8.01). */
export function ReturnRegister({list}: {list: ReturnCase[]}) {
  const next = (r: ReturnCase) =>
    r.stage === 'Requested' || r.stage === 'Pickup Scheduled'
      ? 'pickup'
      : r.stage === 'In Transit'
        ? 'receiving'
        : r.stage === 'Received'
          ? 'qc'
          : r.stage === 'QC Passed'
            ? 'disposition'
            : r.rtv?.status === 'Candidate'
              ? 'vendor'
              : 'refund';
  return (
    <RTable head={['Return ID', 'Order', 'Customer / product', 'Reason', 'Status', 'Action']} minW={900}>
      {list.map(r => (
        <tr key={r.id}>
          <RTd className="font-semibold whitespace-nowrap">
            {r.id}
            <p className="text-[0.66rem] font-normal text-ink-3">{r.type}</p>
          </RTd>
          <RTd className="whitespace-nowrap">{r.order}</RTd>
          <RTd>
            <p className="font-semibold">{r.customer}</p>
            <p className="text-[0.7rem] text-ink-2">
              {r.emoji} {r.product} · {r.qty} {r.unit}
            </p>
          </RTd>
          <RTd className="max-w-[220px]">{r.reason}</RTd>
          <RTd>
            <StageTag stage={r.stage} />
          </RTd>
          <RTd>
            <SmallBtn href={returnsHref(next(r), r.id)} arrow>
              Open
            </SmallBtn>
          </RTd>
        </tr>
      ))}
    </RTable>
  );
}
