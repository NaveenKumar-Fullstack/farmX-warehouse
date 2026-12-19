'use client';
import Link from 'next/link';
import {usePathname, useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {CheckCircle2, ClipboardList, Clock3, FilePenLine} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {nf, useDashScope} from '@/components/dashboard/useDash';
import {Chips, dayText, ListState, orangeBtn, PriorityTag, RefillCard, RefillHeader, RefillTabs, REQUEST_KEY, RequestDialog, RequestTag, RTable, RTd, rupees, SearchBox, SmallBtn, StatCard, useDebounced, warehouseText} from '@/components/refill/RefillKit';
import {Pager, PageSkeleton} from '@/components/ui/ApiStates';
import {refillRepository as repo, type RequestStatus} from '@/repositories/refill.repository';
import {useCan} from '@/store/shell';

const TABS: {key: RequestStatus | ''; label: string}[] = [
  {key: '', label: 'All'},
  {key: 'DRAFT', label: 'Draft'},
  {key: 'PENDING_APPROVAL', label: 'Pending approval'},
  {key: 'APPROVED', label: 'Approved'},
  {key: 'REJECTED', label: 'Rejected'},
  {key: 'PARTIALLY_RECEIVED', label: 'Partially received'},
  {key: 'RECEIVED', label: 'Received'},
  {key: 'CANCELLED', label: 'Cancelled'},
];

/** W4.10 My Refill Requests: restock requests with submit, edit, cancel and PO PDF. `?id=` opens one, `?q=` / `?status=` filter. */
function RefillRequests() {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const {warehouseId} = useDashScope();
  const allowed = useCan()(REQUEST_KEY);
  const openId = sp.get('id');
  const [status, setStatus] = useState<RequestStatus | ''>(() => TABS.find(t => t.key === sp.get('status'))?.key ?? '');
  // A link to one request number must find it whoever raised it.
  const [mine, setMine] = useState(!sp.get('q') && !sp.get('status'));
  const [text, setText] = useState(sp.get('q') ?? '');
  const typed = useDebounced(text.trim());
  const q = typed.length >= 2 ? typed.slice(0, 20) : undefined;
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  useEffect(() => setPage(1), [status, mine, q, warehouseId]);

  const kpis = useLoad(signal => repo.kpis({warehouseId}, {signal}), [warehouseId]);
  const list = useLoad(signal => repo.requests({warehouseId, status: status || undefined, mine, q}, page, limit, {signal}), [warehouseId, status, mine, q, page, limit]);
  const rows = list.data?.items ?? [];
  const k = kpis.data?.requests;
  const failed = kpis.status === 'error';
  const open = rows.find(r => r.id === openId);
  const show = (id: string | null) => router.replace(id ? `${path}?id=${id}` : path, {scroll: false});
  const reload = () => {
    list.retry();
    kpis.retry();
  };

  return (
    <div className="rise space-y-5">
      <RefillHeader
        title="My Refill Requests"
        subtitle="Follow every request from draft to approval, purchase order and receipt."
        actions={
          allowed ? (
            <Link href="/in-stock/restock/request" className={orangeBtn}>
              Create refill request
            </Link>
          ) : null
        }
      />
      <RefillTabs />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={ClipboardList} tone="blue" label="Requests this month" value={k && nf(k.total)} delta={{pct: kpis.data?.delta.requestsPct, vs: 'last month'}} failed={failed} />
        <StatCard icon={FilePenLine} label="Drafts" value={k && nf(k.draft)} hint="Not submitted yet" failed={failed} />
        <StatCard icon={Clock3} tone="orange" label="Under review" value={k && nf(k.underReview)} hint="Waiting for an admin" failed={failed} />
        <StatCard icon={CheckCircle2} tone="green" label="Approved" value={k && nf(k.approved)} hint={k ? `${nf(k.rejected)} rejected` : undefined} failed={failed} />
      </div>
      <RefillCard
        title="Request queue"
        action={
          <label className="inline-flex items-center gap-2 text-[0.84rem] font-medium">
            <input type="checkbox" checked={mine} onChange={e => setMine(e.target.checked)} className="size-4 accent-brand" /> Raised by me
          </label>
        }>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Chips tabs={TABS} value={status} onChange={setStatus} label="Request status" />
          <SearchBox value={text} onChange={setText} placeholder="Request or PO number" maxLength={20} />
        </div>
        <ListState
          res={list}
          rows={rows.length}
          empty={mine ? {title: 'You have no request here', body: 'Untick “Raised by me” to see requests from the rest of the team.'} : {title: 'No refill request found', body: 'Requests raised for this warehouse appear here.'}}>
          <RTable head={['Request', 'Type', 'Receiving warehouse', 'Products', 'Packs', 'Priority', 'Required by', 'Raised by', 'Estimate excl. GST', 'Status', 'Action']} minW={1120}>
            {rows.map(r => (
              <tr key={r.id} className="transition hover:bg-muted/40">
                <RTd>
                  <button type="button" onClick={() => show(r.id)} className="font-semibold whitespace-nowrap hover:text-brand">
                    {r.requestNo}
                  </button>
                  <p className="text-[0.72rem] whitespace-nowrap text-ink-3">{r.poNo ?? dayText(r.createdAt)}</p>
                </RTd>
                <RTd>{r.typeLabel}</RTd>
                <RTd>
                  <p className="max-w-[170px] truncate" title={warehouseText(r.destination)}>
                    {warehouseText(r.destination)}
                  </p>
                </RTd>
                <RTd className="tabular-nums">{nf(r.products)}</RTd>
                <RTd className="font-semibold tabular-nums">{nf(r.requestedPacks)}</RTd>
                <RTd>
                  <PriorityTag p={r.priority} />
                </RTd>
                <RTd className="whitespace-nowrap">{dayText(r.requiredBy)}</RTd>
                <RTd>
                  <p className="max-w-[140px] truncate" title={r.requestedBy?.name ?? undefined}>
                    {r.requestedBy?.name ?? '—'}
                  </p>
                </RTd>
                <RTd className="whitespace-nowrap tabular-nums">{rupees(r.subtotal)}</RTd>
                <RTd>
                  <RequestTag r={r} />
                </RTd>
                <RTd>
                  <SmallBtn onClick={() => show(r.id)}>{r.status === 'DRAFT' && allowed ? 'Review & submit' : 'View'}</SmallBtn>
                </RTd>
              </tr>
            ))}
          </RTable>
        </ListState>
        {list.data && list.status !== 'error' && rows.length ? <Pager meta={list.data.meta} page={page} limit={limit} rowsShown={rows.length} loading={list.status === 'loading'} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} /> : null}
      </RefillCard>
      <RequestDialog row={openId ? {id: openId, requestNo: open?.requestNo, poNo: open?.poNo} : null} onClose={() => show(null)} onChanged={reload} />
    </div>
  );
}

export default function MyRefillRequestsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RefillRequests />
    </Suspense>
  );
}
