'use client';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {Archive, ArrowRight} from 'lucide-react';
import {useKeyset} from '@/api/useKeyset';
import {useLoad} from '@/api/useOp';
import {Box, BoxTabs, Chip, GridTable, PageCard, Thumb, ghostBtn, primaryBtn, recvCrumbs, type Tone} from '@/components/inbound/RecvKit';
import {useSetParams} from '@/components/receiving/qc/RcvPicker';
import {ApiErrorState, EmptyState, Pager} from '@/components/ui/ApiStates';
import {PageSkeleton, Skeleton} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {humanize, lastDays, receivingQcRepository as repo, rupees, VARIANCE_TYPES, type RcvDetail, type VarianceStatus, type VarianceType} from '@/repositories/receiving-qc.repository';
import {scopeQuery, useScope} from '@/store';

const TABS = [
  {id: 'queue', label: 'Receiving Queue', href: '/receiving'},
  {id: 'progress', label: 'Receiving In Progress', href: '/receiving/workspace'},
  {id: 'pending', label: 'Pending QC', href: '/receiving/quality'},
  {id: 'passed', label: 'QC Passed', href: '/inbound/grn-queue'},
  {id: 'disc', label: 'QC Discrepancy', href: ''},
  {id: 'received', label: 'Received', href: '/receiving?tab=received'},
] as const;
const STATUS_TABS: {id: VarianceStatus; label: string}[] = [
  {id: 'OPEN', label: 'Open'},
  {id: 'PENDING_APPROVAL', label: 'Pending approval'},
  {id: 'APPROVED', label: 'Approved'},
  {id: 'RESOLVED', label: 'Resolved (90 days)'},
  {id: 'CANCELLED', label: 'Cancelled (90 days)'},
];
const TYPE_TONE: Record<VarianceType, Tone> = {DAMAGED: 'red', SHORT: 'amber', EXCESS: 'blue', UNPLANNED: 'sky', QUALITY: 'grey'};
const STATUS_TONE: Record<VarianceStatus, Tone> = {OPEN: 'orange', PENDING_APPROVAL: 'amber', APPROVED: 'blue', RESOLVED: 'green', CANCELLED: 'grey'};
const SUMMARY: {type: VarianceType; label: string; tint: string; text: string}[] = [
  {type: 'DAMAGED', label: 'Damaged', tint: 'bg-[#fff4f3] dark:bg-red-soft/30', text: 'text-[#b42318]'},
  {type: 'SHORT', label: 'Short', tint: 'bg-[#fffaf0] dark:bg-amber-soft/30', text: 'text-[#b45309] dark:text-amber'},
  {type: 'EXCESS', label: 'Excess', tint: 'bg-[#f3f7fd] dark:bg-blue-soft/30', text: 'text-[#1d4ed8] dark:text-blue'},
  {type: 'UNPLANNED', label: 'Unplanned', tint: 'bg-[#f0f9ff] dark:bg-surface-2/60', text: 'text-[#0369a1] dark:text-sky'},
  {type: 'QUALITY', label: 'Quality hold', tint: 'bg-surface-2/60', text: 'text-ink-2'},
];

function Summary({rows, loading}: {rows: {type: VarianceType; qty: number}[]; loading?: boolean}) {
  const units = (t: VarianceType) => rows.filter(r => r.type === t).reduce((s, r) => s + r.qty, 0);
  return (
    <Box title="Discrepancy Summary">
      <div className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-5', loading && 'opacity-60')}>
        {SUMMARY.map(s => (
          <div key={s.type} className={cn('min-w-0 rounded-xl border border-line p-3', s.tint)}>
            <p className={cn('truncate text-[0.76rem] font-semibold tracking-[0.04em]', s.text)}>{s.label}</p>
            <p className="truncate text-[1.15rem] font-semibold">{fmt(units(s.type))} Units</p>
          </div>
        ))}
      </div>
    </Box>
  );
}

function ShipmentBox({r}: {r: RcvDetail}) {
  const expected = r.lines.reduce((s, l) => s + (l.expectedQty ?? 0), 0);
  const counted = r.lines.reduce((s, l) => s + l.countedQty, 0);
  return (
    <Box>
      <div className="min-w-0">
        <h2 className="truncate text-[1.12rem] font-semibold" title={r.rcvNo}>
          Receiving – {r.rcvNo}
        </h2>
        <p className="mt-1 text-[0.86rem] break-words text-ink-2">
          PO: {r.poNo ?? '—'} · Vendor: {r.vendor?.name ?? '—'}
        </p>
        <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 text-[0.76rem] font-semibold tracking-[0.04em] text-ink-2 sm:grid-cols-2">
          <div className="min-w-0 truncate">
            Status: <b className="text-ink">{r.statusLabel}</b>
          </div>
          <div className="min-w-0 truncate">
            Dock: <b className="text-ink">{r.staging.dockCode ?? '—'}</b>
          </div>
          <div className="min-w-0 truncate">
            Total Items: <b className="text-ink">{r.lines.length} SKUs</b>
          </div>
          <div className="min-w-0 truncate">
            Expected / Counted: <b className="text-ink">{r.mode === 'BLIND' && r.lines.some(l => l.expectedQty === null) ? '—' : fmt(expected)} / {fmt(counted)} Units</b>
          </div>
        </dl>
      </div>
    </Box>
  );
}

/** Variances of one receiving (?id=): from the receiving detail. */
function ReceivingVariances({id}: {id: string}) {
  const setParams = useSetParams();
  const res = useLoad(sig => repo.receiving(id, {signal: sig}), [id]);
  const r = res.data;
  if (res.status === 'error' && !r) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!r) return <Skeleton className="h-72" />;
  const items = r.variances.items;
  const line = (n: number) => r.lines.find(l => l.lineNo === n);
  return (
    <>
      <div className="grid gap-4 xl:grid-cols-[1fr_1.1fr] [&>*]:min-w-0">
        <ShipmentBox r={r} />
        <Summary rows={items} />
      </div>
      <Box title={`Affected Items (${items.length})`} right={<button type="button" onClick={() => setParams({id: null})} className={ghostBtn}>All variances</button>}>
        {items.length === 0 ? (
          <EmptyState title="No variances" body="The count matched the expected quantities for this receiving." />
        ) : (
          <GridTable head={['SKU / Item', 'Variance', 'Expected', 'Counted', 'Qty', 'Value', 'Type', 'Status']} min={760}>
            {items.map(v => {
              const l = line(v.lineNo);
              return (
                <tr key={v.id}>
                  <td className="max-w-[240px] px-3 py-2.5">
                    <span className="flex min-w-0 items-center gap-3">
                      <Thumb className="hidden size-9 2xl:grid" />
                      <span className="min-w-0">
                        <b className="block truncate">{l?.sku ?? '—'}</b>
                        <span className="block truncate text-[0.76rem] font-semibold tracking-[0.03em] text-ink-2" title={l?.name ?? undefined}>
                          {l?.name ?? `Line ${v.lineNo}`}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <Link href={`/receiving/variances/${v.id}`} className="font-semibold text-brand hover:underline">
                      {v.varNo}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5">{l?.expectedQty === null || l?.expectedQty === undefined ? '—' : fmt(l.expectedQty)}</td>
                  <td className="px-3 py-2.5">{l ? fmt(l.countedQty) : '—'}</td>
                  <td className="px-3 py-2.5 font-semibold">{fmt(v.qty)}</td>
                  <td className="px-3 py-2.5">{rupees(v.value)}</td>
                  <td className="px-3 py-2.5">
                    <Chip tone={TYPE_TONE[v.type]}>{v.typeLabel}</Chip>
                  </td>
                  <td className="px-3 py-2.5">
                    <Chip tone={STATUS_TONE[v.status]}>{humanize(v.status)}</Chip>
                  </td>
                </tr>
              );
            })}
          </GridTable>
        )}
      </Box>
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-0 flex-1 basis-[260px] rounded-xl border border-[#fde3c4] bg-[#fffaf0] px-4 py-2.5 text-[0.86rem] break-words dark:border-line dark:bg-amber-soft/30">
          <b>Next Step:</b> {r.variances.open > 0 ? `${r.variances.open} open variance${r.variances.open === 1 ? '' : 's'} need a reason code and submission for approval before the GRN.` : r.variances.pendingApproval > 0 ? 'Variances are waiting for admin approval.' : 'No open variances block the GRN.'}
        </p>
        <Link href={`/receiving/debit-note?id=${id}`} className={ghostBtn}>
          Vendor debit note
        </Link>
        <Link href="/inbound/grn-queue" className={primaryBtn}>
          Go to GRN Queue <ArrowRight size={14} />
        </Link>
      </div>
    </>
  );
}

/** All variances in scope (status tabs + type filter, cursor pages). */
function AllVariances() {
  const warehouse = useScope(s => s.warehouse);
  const [status, setStatus] = useState<VarianceStatus>('OPEN');
  const [type, setType] = useState<VarianceType | ''>('');
  const closed = status === 'RESOLVED' || status === 'CANCELLED';
  const list = useKeyset((cursor, sig) => repo.variances({...scopeQuery(), status, type: type || undefined, ...(closed ? lastDays(90) : {})}, cursor, {signal: sig}), [warehouse, status, type]);
  return (
    <>
      <Summary rows={list.items} loading={list.status === 'loading'} />
      <Box
        title="Variances"
        right={
          <select value={type} onChange={e => setType(e.target.value as VarianceType | '')} aria-label="Variance type" className="h-9 w-full min-w-0 rounded-sm border border-line bg-surface px-2.5 text-[0.86rem] outline-none focus:border-brand sm:w-48">
            <option value="">All types</option>
            {VARIANCE_TYPES.map(t => (
              <option key={t} value={t}>
                {humanize(t)}
              </option>
            ))}
          </select>
        }>
        <BoxTabs tabs={STATUS_TABS} value={status} onChange={setStatus} className="mb-3" />
        {list.status === 'error' && list.items.length === 0 ? (
          <ApiErrorState error={list.error} onRetry={list.reload} />
        ) : list.items.length === 0 ? (
          list.status === 'loading' ? <Skeleton className="h-48" /> : <EmptyState title="No variances" body="Nothing matches this filter for the selected warehouse." />
        ) : (
          <GridTable head={['Variance', 'SKU / Item', 'Qty', 'Value', 'Type', 'Status', 'Receiving']} min={760}>
            {list.items.map(v => (
              <tr key={v.id}>
                <td className="px-3 py-2.5">
                  <Link href={`/receiving/variances/${v.id}`} className="font-semibold text-brand hover:underline">
                    {v.varNo}
                  </Link>
                </td>
                <td className="max-w-[240px] px-3 py-2.5">
                  <b className="block truncate">{v.sku ?? '—'}</b>
                  <span className="block truncate text-[0.76rem] text-ink-2" title={v.name ?? undefined}>
                    {v.name ?? '—'}
                  </span>
                </td>
                <td className="px-3 py-2.5 font-semibold">{fmt(v.qty)}</td>
                <td className="px-3 py-2.5">{rupees(v.value)}</td>
                <td className="px-3 py-2.5">
                  <Chip tone={TYPE_TONE[v.type]}>{v.typeLabel}</Chip>
                </td>
                <td className="px-3 py-2.5">
                  <Chip tone={STATUS_TONE[v.status]}>{humanize(v.status)}</Chip>
                </td>
                <td className="px-3 py-2.5">
                  <Link href={`/receiving/variances?id=${v.receivingId}`} className="text-[0.84rem] font-semibold hover:text-brand">
                    Open
                  </Link>
                </td>
              </tr>
            ))}
          </GridTable>
        )}
        <Pager meta={list.data?.meta} page={1} limit={20} onLoadMore={list.loadMore} loading={list.status === 'loading'} />
      </Box>
    </>
  );
}

/** Figma "Receiving & QC – QC Discrepancy Review". */
function DiscrepancyReview() {
  const router = useRouter();
  const id = useSearchParams().get('id');
  return (
    <div className="rise space-y-4">
      <PageCard crumbs={recvCrumbs('QC Discrepancy Review')} icon={<Archive size={22} />} title="Receiving & QC" subtitle="Review and resolve quantity or quality discrepancies found during receiving and QC.">
        <div className="mt-5 border-t border-line pt-4">
          <BoxTabs outline tabs={TABS} value="disc" onChange={tid => tid !== 'disc' && router.push(TABS.find(t => t.id === tid)?.href ?? '/receiving')} />
        </div>
      </PageCard>
      {id ? <ReceivingVariances id={id} /> : <AllVariances />}
    </div>
  );
}

export default function DiscrepancyReviewPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DiscrepancyReview />
    </Suspense>
  );
}
