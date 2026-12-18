'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {Download, Loader2} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useKeyset} from '@/api/useKeyset';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {InfoBox, Panel, RecvHeader, outlineBtn} from '@/components/inbound/InboundParts';
import {RcvPicker, useSetParams} from '@/components/receiving/qc/RcvPicker';
import {ApiErrorState, EmptyState, Pager} from '@/components/ui/ApiStates';
import {Badge, PageSkeleton, Skeleton} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {DN_STATUSES, QC_KEY, dateTime, humanize, lastDays, receivingQcRepository as repo, rupees, type DebitNote, type DnLineInput, type DnStatus, type RcvLine} from '@/repositories/receiving-qc.repository';
import {scopeQuery, toast, useScope} from '@/store';
import {useCan} from '@/store/shell';

const HEADER = {code: 'W6.12', title: 'Vendor Debit Note', subtitle: 'Prepare a financial adjustment against verified inbound discrepancies.'};
const STATUS_TONE: Record<DnStatus, 'amber' | 'orange' | 'green' | 'grey'> = {DRAFT: 'amber', PENDING_APPROVAL: 'orange', APPROVED: 'green', CANCELLED: 'grey'};
const numCls = 'w-20 min-w-0 rounded-md border border-transparent bg-transparent px-1.5 py-1 outline-none focus:border-brand enabled:hover:border-line';
const primaryCls = 'brand-gradient inline-flex h-11 items-center gap-2 rounded-lg px-5 text-[0.92rem] font-semibold text-white shadow-[0_8px_20px_-10px_var(--brand)] disabled:opacity-60';
const num = (s: string) => (s.trim() === '' ? null : Number(s));
const productOf = (lines: RcvLine[] | undefined, variantId: string | null) => lines?.find(l => l.variantId === variantId);

type EditLine = {kind: 'ITEM' | 'HANDLING'; variantId: string | null; description: string | null; qty: string; rate: string; gstRate: string};

/** One debit note (?dn=): view, edit draft, submit, cancel, PDF. */
function DebitNoteView({dnId}: {dnId: string}) {
  const setParams = useSetParams();
  const can = useCan();
  const mayManage = can(QC_KEY.debitNote);
  const res = useLoad(sig => repo.debitNote(dnId, {signal: sig}), [dnId]);
  const d = res.data;
  const rcvId = d?.receivingId ?? '';
  const rcv = useLoad(async sig => (rcvId ? repo.receiving(rcvId, {signal: sig}) : null), [rcvId]);
  const saveW = useWrite();
  const submitW = useWrite();
  const cancelW = useWrite();
  const [lines, setLines] = useState<EditLine[]>([]);
  const [reason, setReason] = useState('');
  const [cancel, setCancel] = useState<{note: string; err: string} | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  const toEdit = (x: DebitNote) =>
    x.lines.map(l => ({kind: l.kind, variantId: l.variantId, description: l.description, qty: String(l.qty), rate: l.rate, gstRate: l.gstRate}));
  useEffect(() => {
    if (d) {
      setLines(toEdit(d));
      setReason(d.reason ?? '');
    }
  }, [d]);

  if (res.status === 'error' && !d) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const reload = () => res.retry();
  const draft = d.status === 'DRAFT';
  const canEdit = draft && mayManage;
  const subtotal = lines.reduce((t, l) => t + (Number(l.qty) || 0) * (Number(l.rate) || 0), 0);
  const dirty = JSON.stringify(lines.map(l => [l.qty, Number(l.rate)])) !== JSON.stringify(d.lines.map(l => [String(l.qty), Number(l.rate)])) || reason !== (d.reason ?? '');
  const setLine = (i: number, k: 'qty' | 'rate', v: string) => setLines(ls => ls.map((l, j) => (j === i ? {...l, [k]: k === 'qty' ? v.replace(/\D/g, '') : v.replace(/[^\d.]/g, '')} : l)));
  const nameOf = (l: EditLine) => {
    if (l.kind === 'HANDLING') return l.description ?? 'Handling charge';
    const p = productOf(rcv.data?.lines, l.variantId);
    return p?.name ?? p?.sku ?? l.description ?? 'Product';
  };
  const badLine = lines.some(l => !Number.isInteger(Number(l.qty)) || Number(l.qty) < 1);

  const save = () => {
    if (badLine) return toast.error('Check the quantities', 'Every line needs a whole quantity of at least 1.');
    const body: DnLineInput[] = lines.map(l => ({kind: l.kind, variantId: l.variantId, description: l.description, qty: Number(l.qty), rate: num(l.rate), gstRate: num(l.gstRate)}));
    void saveW.run(key => repo.patchDebitNote(d.id, {expectedVersion: d.version, reason: reason.trim() || null, lines: body}, key), {success: 'Draft saved', reload});
  };
  const doCancel = async () => {
    if (!cancel) return;
    if (cancel.note.trim().length < 5) return setCancel({...cancel, err: 'Say why (at least 5 characters).'});
    const out = await cancelW.run(key => repo.cancelDebitNote(d.id, cancel.note.trim(), key), {success: 'Debit note cancelled', reload});
    if (out) setCancel(null);
  };
  const pdf = async () => {
    setPdfBusy(true);
    try {
      saveFile(await repo.debitNotePdf(d.id), `${d.dnNo}.pdf`);
    } catch (e) {
      toast.error('Download failed', errorMessage(e));
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3 xl:pr-[3%]">
        <InfoBox label="Vendor">
          <span title={d.vendor.name ?? undefined}>{d.vendor.name ?? '—'}</span>
        </InfoBox>
        <InfoBox label="Receiving / PO">
          <span title={`${rcv.data?.rcvNo ?? '—'} / ${rcv.data?.poNo ?? '—'}`}>
            {rcv.data?.rcvNo ?? (d.receivingId ? '…' : '—')} / {rcv.data?.poNo ?? '—'}
          </span>
        </InfoBox>
        <InfoBox label="Reason">
          <span title={d.reason ?? undefined}>{d.reason ?? '—'}</span>
        </InfoBox>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr] lg:items-start [&>*]:min-w-0">
        <Panel>
          <h2 className="text-[1.3rem] font-semibold tracking-tight">Adjustment details</h2>
          <div className="thin-scroll mt-3 overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[520px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.86rem] font-semibold text-ink-2">
                <tr>
                  <th className="px-3 py-3">Item</th>
                  <th className="px-3 py-3">Qty</th>
                  <th className="px-3 py-3">Rate</th>
                  <th className="px-3 py-3">GST</th>
                  <th className="px-3 py-3">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {lines.map((l, i) => (
                  <tr key={i}>
                    <td className="max-w-[220px] px-3 py-2.5">
                      <p className="truncate" title={nameOf(l)}>
                        {nameOf(l)}
                      </p>
                      <p className="truncate text-[0.76rem] text-ink-3">{l.kind === 'ITEM' ? (productOf(rcv.data?.lines, l.variantId)?.sku ?? '—') : 'Handling'}</p>
                    </td>
                    <td className="px-1.5 py-2.5">
                      <input value={l.qty} onChange={e => setLine(i, 'qty', e.target.value)} disabled={!canEdit} inputMode="numeric" aria-label={`${nameOf(l)} quantity`} className={numCls} />
                    </td>
                    <td className="px-1.5 py-2.5">
                      <span className="inline-flex items-center">
                        ₹<input value={l.rate} onChange={e => setLine(i, 'rate', e.target.value)} disabled={!canEdit} inputMode="decimal" aria-label={`${nameOf(l)} rate`} className={numCls} />
                      </span>
                    </td>
                    <td className="px-3 py-2.5">{l.gstRate}%</td>
                    <td className="px-3 py-2.5">{rupees((Number(l.qty) || 0) * (Number(l.rate) || 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 min-w-0 rounded-lg border border-line px-4 py-3">
            <p className="text-[0.84rem] text-ink-2">Evidence</p>
            {d.receivingId ? (
              <Link href={`/receiving/variances?id=${d.receivingId}`} className="mt-0.5 block truncate text-[1rem] hover:text-brand">
                Variances of {rcv.data?.rcvNo ?? 'this receiving'}
              </Link>
            ) : (
              <p className="mt-0.5 text-[1rem]">—</p>
            )}
          </div>
          <label className="mt-3 block rounded-lg border border-line px-4 py-3 focus-within:border-brand">
            <span className="block text-[0.84rem] text-ink-2">Remarks</span>
            <input value={reason} onChange={e => setReason(e.target.value.slice(0, 500))} disabled={!canEdit} aria-label="Remarks" className="mt-0.5 w-full min-w-0 bg-transparent text-[1rem] outline-none" />
          </label>
        </Panel>

        <Panel>
          <h2 className="text-[1.3rem] font-semibold tracking-tight">Debit note summary</h2>
          <p className="mt-2 flex flex-wrap justify-between gap-2 text-[1.05rem]">
            Subtotal <span>{dirty ? rupees(subtotal) : rupees(d.subtotal)}</span>
          </p>
          <p className="mt-2 flex flex-wrap justify-between gap-2 text-[0.95rem] text-ink-2">
            Tax <span>{dirty ? 'Recalculated on save' : rupees(d.taxTotal)}</span>
          </p>
          <p className="mt-3 truncate text-[clamp(1.9rem,3vw,2.3rem)] font-semibold tracking-tight">{dirty ? rupees(subtotal) : rupees(d.total)}</p>
          <Badge tone={STATUS_TONE[d.status]} className="mt-3">
            {d.status === 'DRAFT' ? 'Draft · approval required' : d.status === 'PENDING_APPROVAL' ? 'Pending admin approval' : humanize(d.status)}
          </Badge>
          <p className="mt-3 truncate text-[1rem]">{d.dnNo}</p>
          <p className="mt-2 text-[0.95rem] text-ink-2">Ledger posting to the vendor payable comes later (not posted yet).</p>
          {d.rejectionNote ? <p className="mt-2 text-[0.86rem] break-words text-red">Sent back: {d.rejectionNote}</p> : null}
          <p className="mt-2 text-[0.82rem] text-ink-3">
            Created {dateTime(d.createdAt)}
            {d.submittedAt ? ` · submitted ${dateTime(d.submittedAt)}` : ''}
          </p>
          <button type="button" onClick={() => void pdf()} disabled={pdfBusy} className={cn(outlineBtn, 'mt-4')}>
            {pdfBusy ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Download PDF
          </button>
        </Panel>
      </div>

      <div className="px-1 sm:px-4">
        <p className="font-semibold text-ink-2">Admin approval required</p>
        <p className="mt-0.5 text-[0.92rem] break-words text-ink-2">A submitted debit note is approved by an admin under the approval matrix. Rates default to the PO price and GST comes from the product.</p>
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" onClick={() => setParams({dn: null})} className={outlineBtn}>
          All debit notes
        </button>
        {mayManage && (d.status === 'DRAFT' || d.status === 'PENDING_APPROVAL') ? (
          <button type="button" onClick={() => setCancel({note: '', err: ''})} disabled={cancelW.busy} className={outlineBtn}>
            Cancel note
          </button>
        ) : null}
        {canEdit ? (
          <>
            <button type="button" onClick={save} disabled={saveW.busy || !dirty} className={outlineBtn}>
              {saveW.busy ? <Loader2 size={15} className="animate-spin" /> : null} Save draft
            </button>
            <button type="button" onClick={() => void submitW.run(key => repo.submitDebitNote(d.id, key), {success: 'Submitted for approval', reload})} disabled={submitW.busy || dirty} title={dirty ? 'Save the draft first' : undefined} className={primaryCls}>
              {submitW.busy ? <Loader2 size={15} className="animate-spin" /> : null}
              Submit for approval
            </button>
          </>
        ) : null}
      </div>

      <FieldModal open={!!cancel} title="Cancel debit note" sub={`${d.dnNo} will be cancelled. This cannot be undone.`} primary="Cancel debit note" tone="red" onPrimary={() => void doCancel()} onClose={() => setCancel(null)} busy={cancelW.busy} error={cancel?.err}>
        {cancel ? (
          <FlowField label="Reason" required>
            <input value={cancel.note} onChange={e => setCancel({note: e.target.value.slice(0, 500), err: ''})} aria-label="Cancel reason" className={fieldCls} />
          </FlowField>
        ) : null}
      </FieldModal>
    </div>
  );
}

/** New debit note from a receiving (?id=): lines prefilled with damaged + short units. */
function CreateFromReceiving({rcvId}: {rcvId: string}) {
  const setParams = useSetParams();
  const can = useCan();
  const mayManage = can(QC_KEY.debitNote);
  const res = useLoad(sig => repo.receiving(rcvId, {signal: sig}), [rcvId]);
  const existing = useKeyset((cursor, sig) => repo.debitNotes({receivingId: rcvId}, cursor, {signal: sig}), [rcvId]);
  const createW = useWrite();
  const [pick, setPick] = useState<Record<number, {on: boolean; qty: string; rate: string}>>({});
  const [reason, setReason] = useState('');
  const r = res.data;

  useEffect(() => {
    if (!r) return;
    setPick(
      Object.fromEntries(
        r.lines.map(l => {
          const claim = l.damagedQty + Math.max(0, (l.expectedQty ?? 0) - l.countedQty);
          return [l.lineNo, {on: claim > 0, qty: String(claim > 0 ? claim : 1), rate: ''}];
        }),
      ),
    );
  }, [r]);

  if (res.status === 'error' && !r) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!r) return <PageSkeleton />;
  const chosen = r.lines.filter(l => pick[l.lineNo]?.on);
  const create = async () => {
    if (!r.vendor) return;
    if (chosen.length === 0) return toast.error('Pick at least one line');
    const bad = chosen.find(l => !Number.isInteger(Number(pick[l.lineNo].qty)) || Number(pick[l.lineNo].qty) < 1);
    if (bad) return toast.error('Check the quantities', `${bad.sku ?? `Line ${bad.lineNo}`} needs a whole quantity of at least 1.`);
    const out = await createW.run(
      key =>
        repo.createDebitNote(
          {
            warehouseId: r.warehouseId,
            vendorId: r.vendor?.id ?? '',
            receivingId: r.id,
            restockRequestId: chosen[0]?.restockRequestId ?? r.restockRequestId,
            reason: reason.trim() || null,
            lines: chosen.map(l => ({kind: 'ITEM', variantId: l.variantId, qty: Number(pick[l.lineNo].qty), rate: num(pick[l.lineNo].rate)})),
          },
          key,
        ),
      {success: 'Debit note draft created'},
    );
    if (out) setParams({dn: out.id, id: null});
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3 xl:pr-[3%]">
        <InfoBox label="Vendor">
          <span title={r.vendor?.name ?? undefined}>{r.vendor?.name ?? '—'}</span>
        </InfoBox>
        <InfoBox label="Receiving / PO">
          <span title={`${r.rcvNo} / ${r.poNo ?? '—'}`}>
            {r.rcvNo} / {r.poNo ?? '—'}
          </span>
        </InfoBox>
        <InfoBox label="Open variances">{fmt(r.variances.open + r.variances.pendingApproval)}</InfoBox>
      </div>

      {existing.items.length > 0 ? (
        <Panel>
          <h2 className="text-[1.1rem] font-semibold tracking-tight">Debit notes for {r.rcvNo}</h2>
          <ul className="mt-3 space-y-2">
            {existing.items.map(n => (
              <li key={n.id}>
                <button type="button" onClick={() => setParams({dn: n.id, id: null})} className="flex w-full min-w-0 flex-wrap items-center gap-3 rounded-lg border border-line px-4 py-2.5 text-left hover:border-brand">
                  <b className="min-w-0 flex-1 truncate">{n.dnNo}</b>
                  <Badge tone={STATUS_TONE[n.status]}>{humanize(n.status)}</Badge>
                  <span className="font-semibold">{rupees(n.total)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      <Panel>
        <h2 className="text-[1.3rem] font-semibold tracking-tight">New debit note</h2>
        {!r.vendor ? (
          <EmptyState title="No vendor on this receiving" body="A debit note needs the vendor of the delivery." />
        ) : (
          <>
            <p className="mt-1 text-[0.9rem] text-ink-2">Quantities start with damaged + short units. Leave the rate blank to use the PO price.</p>
            <div className="thin-scroll mt-3 overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[600px] text-left text-[0.9rem]">
                <thead className="bg-surface-2 text-[0.86rem] font-semibold text-ink-2">
                  <tr>
                    <th className="w-10 px-3 py-3">
                      <span className="sr-only">Include</span>
                    </th>
                    <th className="px-3 py-3">Item</th>
                    <th className="px-3 py-3">Expected / counted / damaged</th>
                    <th className="px-3 py-3">Qty</th>
                    <th className="px-3 py-3">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {r.lines.map(l => {
                    const p = pick[l.lineNo] ?? {on: false, qty: '1', rate: ''};
                    const set = (patch: Partial<typeof p>) => setPick(x => ({...x, [l.lineNo]: {...p, ...patch}}));
                    return (
                      <tr key={l.lineNo}>
                        <td className="px-3 py-2.5">
                          <input type="checkbox" checked={p.on} disabled={!mayManage} onChange={e => set({on: e.target.checked})} aria-label={`Include ${l.sku ?? l.lineNo}`} className="size-4 accent-[var(--brand)]" />
                        </td>
                        <td className="max-w-[220px] px-3 py-2.5">
                          <p className="truncate" title={l.name ?? undefined}>
                            {l.name ?? '—'}
                          </p>
                          <p className="truncate text-[0.76rem] text-ink-3">
                            {l.sku ?? '—'} · {l.batchNo ?? '—'}
                          </p>
                        </td>
                        <td className="px-3 py-2.5">
                          {l.expectedQty === null ? '—' : fmt(l.expectedQty)} / {fmt(l.countedQty)} / {fmt(l.damagedQty)}
                        </td>
                        <td className="px-1.5 py-2.5">
                          <input value={p.qty} disabled={!p.on || !mayManage} onChange={e => set({qty: e.target.value.replace(/\D/g, '')})} inputMode="numeric" aria-label="Quantity" className={numCls} />
                        </td>
                        <td className="px-1.5 py-2.5">
                          <span className="inline-flex items-center">
                            ₹<input value={p.rate} disabled={!p.on || !mayManage} onChange={e => set({rate: e.target.value.replace(/[^\d.]/g, '')})} inputMode="decimal" placeholder="PO" aria-label="Rate" className={numCls} />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <label className="mt-3 block rounded-lg border border-line px-4 py-3 focus-within:border-brand">
              <span className="block text-[0.84rem] text-ink-2">Reason</span>
              <input value={reason} onChange={e => setReason(e.target.value.slice(0, 500))} disabled={!mayManage} placeholder="e.g. Short and damaged units on delivery" aria-label="Reason" className="mt-0.5 w-full min-w-0 bg-transparent text-[1rem] outline-none" />
            </label>
          </>
        )}
      </Panel>

      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" onClick={() => setParams({id: null})} className={outlineBtn}>
          Change receiving
        </button>
        <Link href={`/receiving/variances?id=${rcvId}`} className={outlineBtn}>
          Back to variances
        </Link>
        {mayManage && r.vendor ? (
          <button type="button" onClick={() => void create()} disabled={createW.busy || chosen.length === 0} className={primaryCls}>
            {createW.busy ? <Loader2 size={15} className="animate-spin" /> : null} Create draft
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** All debit notes in scope (status filter, cursor pages). */
function DebitNoteList() {
  const setParams = useSetParams();
  const can = useCan();
  const warehouse = useScope(s => s.warehouse);
  const [status, setStatus] = useState<DnStatus | ''>('DRAFT');
  const [picking, setPicking] = useState(false);
  const closed = status === 'APPROVED' || status === 'CANCELLED';
  const list = useKeyset((cursor, sig) => repo.debitNotes({...scopeQuery(), status: status || undefined, ...(closed ? lastDays(90) : {})}, cursor, {signal: sig}), [warehouse, status]);
  return (
    <div className="space-y-5">
      <Panel>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="min-w-0 flex-1 text-[1.3rem] font-semibold tracking-tight">Debit notes</h2>
          <select value={status} onChange={e => setStatus(e.target.value as DnStatus | '')} aria-label="Status" className="h-10 w-full min-w-0 rounded-lg border border-line bg-surface px-3 text-[0.9rem] outline-none focus:border-brand sm:w-52">
            <option value="">All statuses</option>
            {DN_STATUSES.map(s => (
              <option key={s} value={s}>
                {humanize(s)}
                {s === 'APPROVED' || s === 'CANCELLED' ? ' (90 days)' : ''}
              </option>
            ))}
          </select>
          {can(QC_KEY.debitNote) ? (
            <button type="button" onClick={() => setPicking(p => !p)} className={outlineBtn}>
              {picking ? 'Close' : 'New debit note'}
            </button>
          ) : null}
        </div>
        <div className="mt-3">
          {list.status === 'error' && list.items.length === 0 ? (
            <ApiErrorState error={list.error} onRetry={list.reload} />
          ) : list.items.length === 0 ? (
            list.status === 'loading' ? <Skeleton className="h-40" /> : <EmptyState title="No debit notes" body="Debit notes raised from receiving variances appear here." />
          ) : (
            <div className="thin-scroll overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[560px] text-left text-[0.9rem]">
                <thead className="bg-surface-2 text-[0.86rem] font-semibold text-ink-2">
                  <tr>
                    <th className="px-3 py-3">Debit note</th>
                    <th className="px-3 py-3">Vendor</th>
                    <th className="px-3 py-3">Total</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {list.items.map(n => (
                    <tr key={n.id} className="cursor-pointer hover:bg-surface-2/60" onClick={() => setParams({dn: n.id})}>
                      <td className="px-3 py-2.5 font-semibold text-brand">{n.dnNo}</td>
                      <td className="max-w-[200px] truncate px-3 py-2.5" title={n.vendor.name ?? undefined}>
                        {n.vendor.name ?? '—'}
                      </td>
                      <td className="px-3 py-2.5">{rupees(n.total)}</td>
                      <td className="px-3 py-2.5">
                        <Badge tone={STATUS_TONE[n.status]}>{humanize(n.status)}</Badge>
                      </td>
                      <td className="px-3 py-2.5">{dateTime(n.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager meta={list.data?.meta} page={1} limit={20} onLoadMore={list.loadMore} loading={list.status === 'loading'} />
        </div>
      </Panel>
      {picking ? <RcvPicker title="Raise a debit note for a receiving" hint="Receivings with open variances." tab="variances" /> : null}
    </div>
  );
}

function DebitNoteScreen() {
  const sp = useSearchParams();
  const dn = sp.get('dn');
  const id = sp.get('id');
  return (
    <div className="rise space-y-5">
      <RecvHeader {...HEADER} />
      {dn ? <DebitNoteView dnId={dn} /> : id ? <CreateFromReceiving rcvId={id} /> : <DebitNoteList />}
    </div>
  );
}

export default function DebitNotePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DebitNoteScreen />
    </Suspense>
  );
}
