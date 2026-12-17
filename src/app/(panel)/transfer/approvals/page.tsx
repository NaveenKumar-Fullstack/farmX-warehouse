'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {ArrowRight, Search, X} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {RTable, RTd} from '@/components/refill/RefillKit';
import {dateText, Empty, humanize, KEY, nf, StatusTabs, TRANSFER_FLOW, TrfStatus, useTrScope, whText} from '@/components/transfer/TransferFlow';
import {ApiErrorState, Pager} from '@/components/ui/ApiStates';
import {Modal} from '@/components/ui/Modal';
import {PageSkeleton} from '@/components/ui/primitives';
import {REQUEST_STATUSES, transferRepository as repo, type RequestStatus, type TransferRequestRow} from '@/repositories/transfer.repository';
import {useCan} from '@/store/shell';

const TABS = [
  {key: '', label: 'All'},
  {key: 'DRAFT', label: 'Draft'},
  {key: 'PENDING_APPROVAL', label: 'Pending approval'},
  {key: 'APPROVED', label: 'Approved'},
  {key: 'IN_TRANSIT', label: 'In transit'},
  {key: 'RECEIVED', label: 'Received'},
  {key: 'REJECTED', label: 'Rejected'},
  {key: 'CANCELLED', label: 'Cancelled'},
] as const;

function RequestDetail({id, onChanged}: {id: string; onChanged: () => void}) {
  const res = useLoad(sig => repo.request(id, {signal: sig}), [id]);
  const can = useCan();
  const submitW = useWrite();
  const cancelW = useWrite();
  const [note, setNote] = useState('');
  const r = res.data;
  if (res.status === 'error' && !r) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!r) return <p className="text-[0.82rem] text-ink-2">Loading…</p>;
  const mayRequest = can(KEY.request);
  const reload = () => (res.retry(), onChanged());
  return (
    <div className="space-y-4">
      <dl className="grid gap-x-8 text-[0.82rem] sm:grid-cols-2">
        {(
          [
            ['Status', <TrfStatus key="s" status={r.status} label={r.statusLabel} />],
            ['Route', `${whText(r.source)} → ${whText(r.destination)}`],
            ['Required by', r.requiredBy ?? '—'],
            ['Priority', humanize(r.priority)],
            ['Submitted', dateText(r.submittedAt, true)],
            ['Decided', dateText(r.decidedAt, true)],
            ['Notes', r.notes || '—'],
            ['Decision note', r.decisionNote || '—'],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 border-b border-line py-2.5">
            <dt className="text-ink-2">{k}</dt>
            <dd className="text-right font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <RTable head={['Product & SKU', 'Available', 'Suggested', 'Requested', 'Approved', 'Dispatched', 'Received']} minW={680}>
        {r.lines.map(l => (
          <tr key={l.variantId}>
            <RTd>
              <p className="font-semibold">{l.name ?? '—'}</p>
              <p className="text-[0.7rem] text-ink-3">{l.sku ?? '—'}</p>
            </RTd>
            <RTd>{nf(l.available)}</RTd>
            <RTd>{nf(l.suggestedQty)}</RTd>
            <RTd>
              <b>{nf(l.requestedQty)}</b>
            </RTd>
            <RTd>{nf(l.approvedQty)}</RTd>
            <RTd>{nf(l.dispatchedQty)}</RTd>
            <RTd>{nf(l.receivedQty)}</RTd>
          </tr>
        ))}
      </RTable>
      {r.status === 'PENDING_APPROVAL' ? <p className="rounded-lg bg-muted px-3 py-2 text-[0.78rem] text-ink-2">Approval, rejection and send-back are done by an admin. This page shows the status only.</p> : null}
      {r.status === 'APPROVED' ? (
        <p className="rounded-lg bg-green-soft px-3 py-2 text-[0.78rem] text-green">
          Approved. The source warehouse dispatches it from{' '}
          <Link href="/transfer/pick" className="font-semibold underline">
            Pick &amp; Scan-out
          </Link>
          .
        </p>
      ) : null}
      {mayRequest && ['DRAFT', 'PENDING_APPROVAL', 'APPROVED'].includes(r.status) ? (
        <div className="space-y-2 border-t border-line pt-3">
          <label className="block text-[0.74rem] font-semibold">
            Cancel note (optional)
            <input value={note} maxLength={500} onChange={e => setNote(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-line bg-surface px-3 text-[0.82rem] outline-none focus:border-brand" />
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              disabled={cancelW.busy}
              onClick={() => cancelW.run(k => repo.cancelRequest(r.id, note.trim() || null, k), {success: `${r.requestNo} cancelled`, reload}).then(x => x && reload())}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-surface px-3.5 text-[0.8rem] font-semibold text-red shadow-card hover:border-red disabled:opacity-50">
              <X size={13} /> Cancel request
            </button>
            {r.status === 'DRAFT' ? (
              <>
                <Link href={`/transfer/create?edit=${r.id}`} className="inline-flex h-9 items-center rounded-lg border border-line bg-surface px-3.5 text-[0.8rem] font-semibold shadow-card hover:border-brand">
                  Edit draft
                </Link>
                <button
                  type="button"
                  disabled={submitW.busy}
                  onClick={() => submitW.run(k => repo.submitRequest(r.id, k), {success: `${r.requestNo} submitted for approval`, reload}).then(x => x && reload())}
                  className="inline-flex h-9 items-center rounded-lg bg-brand px-4 text-[0.8rem] font-semibold text-white disabled:opacity-50">
                  {submitW.busy ? 'Submitting…' : 'Submit for approval'}
                </button>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Approvals() {
  const q = useSearchParams();
  const initial = REQUEST_STATUSES.find(s => s === q.get('status')) ?? '';
  const {warehouseId} = useTrScope();
  const [status, setStatus] = useState<RequestStatus | ''>(initial);
  const [mine, setMine] = useState(false);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [open, setOpen] = useState<TransferRequestRow | null>(null);
  const res = useLoad(sig => repo.requests({warehouseId, status: status || undefined, mine: mine || undefined, q: search || undefined}, page, limit, {signal: sig}), [warehouseId, status, mine, search, page, limit]);
  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <PageSkeleton />;
  const rows = res.data.items;

  return (
    <GFPage cfg={TRANSFER_FLOW} slug="approvals" section="Transfer Approvals" sectionSub="Track transfer requests from draft to approval. Admins approve or reject; this page shows where each request stands.">
      <GFCard
        title="Transfer requests"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-[0.76rem]">
              <input type="checkbox" checked={mine} onChange={e => (setMine(e.target.checked), setPage(1))} /> Raised by me
            </label>
            <form
              onSubmit={e => {
                e.preventDefault();
                setSearch(text.trim().length >= 2 ? text.trim() : '');
                setPage(1);
              }}
              className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2">
              <Search size={13} className="text-ink-3" />
              <input value={text} maxLength={20} onChange={e => setText(e.target.value)} placeholder="Request no." aria-label="Search request number" className="h-8 w-32 bg-transparent text-[0.78rem] outline-none" />
            </form>
          </div>
        }>
        <StatusTabs
          tabs={TABS}
          value={status}
          onChange={s => {
            setStatus(s);
            setPage(1);
          }}
        />
        <RTable head={['Request', 'From → To', 'Products', 'Packs', 'Required by', 'Priority', 'Status']} minW={760}>
          {rows.map(t => (
            <tr key={t.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setOpen(t)}>
              <RTd>
                <b>{t.requestNo}</b>
                <p className="text-[0.68rem] text-ink-3">{dateText(t.createdAt)}</p>
              </RTd>
              <RTd>
                <span className="inline-flex items-center gap-1.5">
                  {whText(t.source)} <ArrowRight size={12} /> {whText(t.destination)}
                </span>
              </RTd>
              <RTd>{nf(t.products)}</RTd>
              <RTd>{nf(t.requestedPacks)}</RTd>
              <RTd>{t.requiredBy ?? '—'}</RTd>
              <RTd>{humanize(t.priority)}</RTd>
              <RTd>
                <TrfStatus status={t.status} label={t.statusLabel} />
              </RTd>
            </tr>
          ))}
        </RTable>
        {!rows.length ? <Empty>No transfer requests for this filter.</Empty> : null}
        <Pager meta={res.data.meta} page={page} limit={limit} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} rowsShown={rows.length} />
      </GFCard>
      <Modal open={!!open} onClose={() => setOpen(null)} label="Transfer request" className="max-w-[820px]">
        <div className="thin-scroll max-h-[92vh] overflow-y-auto p-6">
          <h2 className="mb-4 text-[1.25rem] font-semibold">{open?.requestNo}</h2>
          {open ? <RequestDetail id={open.id} onChanged={res.retry} /> : null}
        </div>
      </Modal>
    </GFPage>
  );
}

export default function TransferApprovalsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Approvals />
    </Suspense>
  );
}
