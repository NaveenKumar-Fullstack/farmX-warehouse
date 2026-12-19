'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Fragment, Suspense, useEffect, useState} from 'react';
import {ArrowRight} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {nf, useDashScope} from '@/components/dashboard/useDash';
import {Chips, dayText, ListState, monthText, orangeBtn, PoPdfButton, RefillCard, RefillHeader, RefillTabs, RequestDialog, RequestTag, RTable, RTd, rupees, SearchBox, SmallBtn, useDebounced, warehouseText} from '@/components/refill/RefillKit';
import {Pager, PageSkeleton, Skeleton} from '@/components/ui/ApiStates';
import {refillRepository as repo, type RefillRequest, type RefillRow, type RequestStatus} from '@/repositories/refill.repository';

const TABS: {key: RequestStatus | ''; label: string}[] = [
  {key: '', label: 'All'},
  {key: 'PENDING_APPROVAL', label: 'Awaiting approval'},
  {key: 'APPROVED', label: 'PO issued'},
  {key: 'PARTIALLY_RECEIVED', label: 'Partially received'},
  {key: 'RECEIVED', label: 'Received'},
  {key: 'CLOSED', label: 'Closed'},
  {key: 'CANCELLED', label: 'Cancelled'},
];
const SIZES = [10, 20];

/** Received share of the approved quantity. */
function Progress({r}: {r: RefillRequest | undefined}) {
  if (!r) return <span className="text-ink-3">—</span>;
  const ordered = r.lines.reduce((s, l) => s + (l.approvedQty ?? l.requestedQty), 0);
  const got = r.lines.reduce((s, l) => s + l.receivedQty, 0);
  return (
    <div className="w-28">
      <p className="text-[0.76rem] tabular-nums">
        <b>{nf(got)}</b> <span className="text-ink-3">/ {nf(ordered)}</span>
      </p>
      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-green" style={{width: `${ordered ? Math.min(100, (got / ordered) * 100) : 0}%`}} />
      </span>
    </div>
  );
}

/** W4.11 Procurement Status / PO Tracking: procurement requests and the POs they became. `?request=` searches a number. */
function PoTracking() {
  const sp = useSearchParams();
  const {warehouseId} = useDashScope();
  const [status, setStatus] = useState<RequestStatus | ''>('');
  const [text, setText] = useState((sp.get('request') ?? sp.get('q') ?? '').slice(0, 20));
  const typed = useDebounced(text.trim());
  const q = typed.length >= 2 ? typed : undefined;
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [open, setOpen] = useState<RefillRow | null>(null);
  useEffect(() => setPage(1), [status, q, warehouseId]);

  const kpis = useLoad(signal => repo.kpis({warehouseId}, {signal}), [warehouseId]);
  const list = useLoad(signal => repo.requests({warehouseId, type: 'PROCUREMENT', status: status || undefined, q}, page, limit, {signal}), [warehouseId, status, q, page, limit]);
  const rows = list.data?.items ?? [];
  // The list row has no vendor or received figures: read them from the detail of the rows on this page.
  const details = useLoad(
    async signal => {
      const got = await Promise.allSettled(rows.map(r => repo.request(r.id, {signal})));
      return new Map(got.flatMap(x => (x.status === 'fulfilled' ? [[x.value.id, x.value] as const] : [])));
    },
    [rows.map(r => `${r.id}:${r.status}`).join(',')],
  );
  const k = kpis.data;
  const steps = [
    {label: 'Requests raised', value: k?.requests.total},
    {label: 'Under review', value: k?.requests.underReview},
    {label: 'PO issued', value: k?.pos.created},
    {label: 'Partially received', value: k?.pos.inTransit},
    {label: 'Received', value: k?.pos.received},
  ];

  return (
    <div className="rise space-y-5">
      <RefillHeader
        title="Procurement Status / PO Tracking"
        subtitle="Where each purchase order stands, from approval to goods received."
        actions={
          <Link href="/in-stock/restock/expected" className={orangeBtn}>
            View expected inbound
          </Link>
        }
      />
      <RefillTabs />
      <RefillCard title={`PO pipeline${k ? ` · ${monthText(k.month)}` : ''}`}>
        <ol className="grid grid-cols-2 gap-2 md:flex md:items-center">
          {steps.map((s, i) => (
            <Fragment key={s.label}>
              {i ? (
                <li aria-hidden className="hidden shrink-0 text-brand md:block">
                  <ArrowRight size={14} />
                </li>
              ) : null}
              <li className="min-w-0 rounded-xl border border-line px-3 py-3 text-center md:flex-1">
                {s.value === undefined && kpis.status === 'loading' ? <Skeleton className="mx-auto h-7 w-10" /> : <p className="text-[1.25rem] leading-7 font-bold tabular-nums">{nf(s.value)}</p>}
                <p className="mt-0.5 text-[0.76rem] text-ink-2">{s.label}</p>
              </li>
            </Fragment>
          ))}
        </ol>
      </RefillCard>
      <RefillCard title="Purchase orders">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Chips tabs={TABS} value={status} onChange={setStatus} label="PO status" />
          <SearchBox value={text} onChange={setText} placeholder="PO or request number" maxLength={20} />
        </div>
        <ListState res={list} rows={rows.length} empty={q || status ? {title: 'No matching purchase order', body: 'Change the search or the status.'} : {title: 'No purchase order yet', body: 'A refill request becomes a purchase order once an admin approves it.'}}>
          <RTable head={['PO / request', 'Vendor', 'Receiving warehouse', 'Received / ordered', 'Total incl. GST', 'Expected', 'Status', 'Action']} minW={1020}>
            {rows.map(r => {
              const d = details.data?.get(r.id);
              return (
                <tr key={r.id} className="transition hover:bg-muted/40">
                  <RTd>
                    <p className="font-semibold whitespace-nowrap">{r.poNo ?? 'Not issued yet'}</p>
                    <p className="text-[0.72rem] whitespace-nowrap text-ink-3">{r.requestNo}</p>
                  </RTd>
                  <RTd>
                    <p className="max-w-[180px] truncate" title={d?.vendor?.name ?? undefined}>
                      {d?.vendor?.name ?? (details.status === 'loading' ? '…' : '—')}
                    </p>
                  </RTd>
                  <RTd>
                    <p className="max-w-[160px] truncate" title={warehouseText(r.destination)}>
                      {warehouseText(r.destination)}
                    </p>
                  </RTd>
                  <RTd>
                    <Progress r={d} />
                  </RTd>
                  <RTd className="whitespace-nowrap tabular-nums">{rupees(r.total)}</RTd>
                  <RTd className="whitespace-nowrap">{dayText(r.expectedAt)}</RTd>
                  <RTd>
                    <RequestTag r={r} />
                  </RTd>
                  <RTd>
                    <span className="flex gap-1.5">
                      <SmallBtn onClick={() => setOpen(r)}>Track</SmallBtn>
                      {r.poNo ? <PoPdfButton id={r.id} poNo={r.poNo} /> : null}
                    </span>
                  </RTd>
                </tr>
              );
            })}
          </RTable>
        </ListState>
        {list.data && list.status !== 'error' && rows.length ? <Pager meta={list.data.meta} page={page} limit={limit} rowsShown={rows.length} sizes={SIZES} loading={list.status === 'loading'} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} /> : null}
        <p className="mt-2 text-[0.76rem] text-ink-3">Approving and short-closing a purchase order is done by an admin in the FarmX Admin panel.</p>
      </RefillCard>
      <RequestDialog
        row={open}
        onClose={() => setOpen(null)}
        onChanged={() => {
          list.retry();
          kpis.retry();
        }}
      />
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
