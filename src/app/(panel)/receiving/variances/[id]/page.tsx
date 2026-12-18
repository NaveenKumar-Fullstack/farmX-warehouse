'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useEffect, useState} from 'react';
import {ArrowLeft, ArrowRight, CheckCircle2, Clock3, ImageIcon, TriangleAlert} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {RelatedActions} from '@/components/inbound/RecvKit';
import {ApiErrorState, ComingSoon} from '@/components/ui/ApiStates';
import {Button, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {QC_KEY, RESOLUTIONS, dateTime, humanize, receivingQcRepository as repo, rupees, type Resolution} from '@/repositories/receiving-qc.repository';
import {useCan} from '@/store/shell';

const RESOLUTION_LABEL: Record<Resolution, string> = {ACCEPT_LOSS: 'Accept the loss', DEBIT_NOTE: 'Raise a vendor debit note', RETURN_TO_VENDOR: 'Return to vendor'};
const inputCls = 'w-full min-w-0 rounded-2xl border border-line bg-surface p-4 text-[0.95rem] shadow-card outline-none focus:border-brand disabled:opacity-70';

export default function VarianceDetailsPage() {
  const {id} = useParams<{id: string}>();
  const can = useCan();
  const mayEdit = can(QC_KEY.receive);
  const res = useLoad(sig => repo.variance(id, {signal: sig}), [id]);
  const v = res.data;
  const rcvId = v?.receivingId ?? '';
  const rcv = useLoad(async sig => (rcvId ? repo.receiving(rcvId, {signal: sig}) : null), [rcvId]);
  const saveW = useWrite();
  const submitW = useWrite();
  const vendorW = useWrite();
  const resolveW = useWrite();
  const [reasonCode, setReasonCode] = useState('');
  const [note, setNote] = useState('');
  const [response, setResponse] = useState('');
  const [resolution, setResolution] = useState<Resolution>('DEBIT_NOTE');
  const [resolveNote, setResolveNote] = useState('');

  useEffect(() => {
    if (v) {
      setReasonCode(v.reasonCode ?? '');
      setNote(v.note ?? '');
      setResponse(v.vendorResponse ?? '');
    }
  }, [v]);

  if (res.status === 'error' && !v) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!v) return <PageSkeleton />;
  const reload = () => res.retry();
  const open = v.status === 'OPEN';
  const canEdit = open && mayEdit;
  const dirty = reasonCode !== (v.reasonCode ?? '') || note !== (v.note ?? '');
  const line = rcv.data?.lines.find(l => l.lineNo === v.lineNo);
  const hot = v.status !== 'RESOLVED' && v.status !== 'CANCELLED';
  const boxes: [string, string, boolean][] = [
    ['Variance Qty', fmt(v.qty), hot],
    ['Value', rupees(v.value), false],
    ['Expected Qty', line?.expectedQty === null || line?.expectedQty === undefined ? '—' : fmt(line.expectedQty), false],
    ['Counted Qty', line ? fmt(line.countedQty) : '—', false],
    ['Approval Tier', v.approval?.tier === null || v.approval?.tier === undefined ? '—' : `Tier ${v.approval.tier}`, false],
  ];

  const save = () => {
    if (reasonCode.trim().length < 1) return;
    void saveW.run(key => repo.patchVariance(v.id, {expectedVersion: v.version, reasonCode: reasonCode.trim().slice(0, 30), note: note.trim() || null}, key), {success: 'Variance updated', reload});
  };

  return (
    <div className="rise space-y-5">
      <Link href={v.receivingId ? `/receiving/variances?id=${v.receivingId}` : '/receiving/variances'} className="inline-flex items-center gap-1.5 text-[0.92rem] font-medium text-ink-2 hover:text-brand">
        <ArrowLeft size={17} /> Back to Variances
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="min-w-0 flex-1 text-[clamp(1.5rem,2.6vw,1.9rem)] font-semibold tracking-tight break-words">Variance {v.varNo}</h1>
        <span className={cn('inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-[0.88rem] font-semibold', hot ? 'border-red/30 bg-red-soft text-red' : 'border-green/30 bg-green-soft text-green')}>
          {hot ? <TriangleAlert size={15} className="shrink-0" /> : <CheckCircle2 size={15} className="shrink-0" />}
          <span className="truncate">
            {v.typeLabel} – {fmt(v.qty)} · {humanize(v.status)}
          </span>
        </span>
      </div>
      <dl className="grid gap-x-10 gap-y-3 rounded-2xl border border-line bg-surface p-5 shadow-card sm:grid-cols-2 sm:p-6">
        {(
          [
            ['Receiving', v.receiving?.rcvNo ?? '—'],
            ['PO Number', v.receiving?.poNo ?? '—'],
            ['Vendor', rcv.data?.vendor?.name ?? '—'],
            ['SKU / Product', v.sku || v.name ? `${v.sku ?? '—'} (${v.name ?? '—'})` : '—'],
            ['Raised', dateTime(v.createdAt)],
            ['Submitted', dateTime(v.submittedAt)],
          ] as const
        ).map(([k, val]) => (
          <div key={k} className="grid min-w-0 grid-cols-[minmax(90px,130px)_12px_minmax(0,1fr)] text-[0.92rem]">
            <dt className="text-ink-2">{k}</dt>
            <span className="text-ink-3">:</span>
            <dd className="min-w-0 font-semibold break-words">{val}</dd>
          </div>
        ))}
      </dl>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {boxes.map(([k, n, h]) => (
          <div key={k} className={cn('min-w-0 rounded-2xl border p-4 text-center shadow-card', h ? 'border-red/30 bg-red-soft' : 'border-line bg-surface')}>
            <p className={cn('truncate text-[0.86rem]', h ? 'font-semibold text-red' : 'text-ink-2')}>{k}</p>
            <p className={cn('mt-1 truncate text-[clamp(1.3rem,2.4vw,1.9rem)] leading-tight font-bold', h && 'text-red')} title={n}>
              {n}
            </p>
          </div>
        ))}
      </div>

      {v.rejectionNote ? (
        <p className="rounded-2xl border border-red/30 bg-red-soft px-4 py-3 text-[0.9rem] break-words text-red">
          <b>Sent back by approver:</b> {v.rejectionNote}
        </p>
      ) : null}

      <section>
        <h2 className="mb-3 flex flex-wrap items-center gap-2 text-[0.86rem] font-bold tracking-wider uppercase">
          Photos (Damage / Other) <ComingSoon label="Upload soon" />
        </h2>
        <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-[0.92rem] text-ink-2 shadow-card">
          <ImageIcon size={18} className="shrink-0 text-ink-3" />
          <span className="min-w-0 break-words">{v.mediaIds.length ? `${v.mediaIds.length} photo${v.mediaIds.length === 1 ? '' : 's'} attached at the count.` : 'No photos attached.'}</span>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-[0.86rem] font-bold tracking-wider uppercase">Reason & Remarks</h2>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
          <label className="block min-w-0">
            <span className="mb-1 block text-[0.84rem] font-semibold text-ink-2">Reason code *</span>
            <input value={reasonCode} onChange={e => setReasonCode(e.target.value.slice(0, 30))} disabled={!canEdit} placeholder="e.g. TRANSIT_DAMAGE" aria-label="Reason code" className={inputCls} />
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-[0.84rem] font-semibold text-ink-2">Remarks</span>
            <textarea value={note} onChange={e => setNote(e.target.value.slice(0, 500))} disabled={!canEdit} rows={3} aria-label="Remarks" className={cn(inputCls, 'resize-none')} />
          </label>
        </div>
        {saveW.fieldErrors['body.reasonCode'] ? <p className="mt-1 text-[0.82rem] text-red">{saveW.fieldErrors['body.reasonCode']}</p> : null}
        {canEdit ? (
          <div className={cn('mt-3 flex flex-wrap justify-end gap-3', !dirty && 'hidden')}>
            <Button variant="outline" disabled={saveW.busy} onClick={() => (setReasonCode(v.reasonCode ?? ''), setNote(v.note ?? ''))}>
              Discard
            </Button>
            <Button disabled={!dirty || !reasonCode.trim()} loading={saveW.busy} onClick={save}>
              Save changes
            </Button>
          </div>
        ) : null}
      </section>

      {(v.status === 'PENDING_APPROVAL' || v.status === 'APPROVED' || v.vendorResponse) && (
        <section>
          <h2 className="mb-3 text-[0.86rem] font-bold tracking-wider uppercase">Vendor response</h2>
          <textarea
            value={response}
            onChange={e => setResponse(e.target.value.slice(0, 500))}
            disabled={!mayEdit || (v.status !== 'PENDING_APPROVAL' && v.status !== 'APPROVED')}
            rows={3}
            placeholder="What the vendor said about this variance"
            aria-label="Vendor response"
            className={cn(inputCls, 'resize-none')}
          />
          {mayEdit && (v.status === 'PENDING_APPROVAL' || v.status === 'APPROVED') ? (
            <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
              <p className="min-w-0 flex-1 text-[0.82rem] text-ink-3">Recorded — not sent to the vendor yet.</p>
              <Button variant="outline" disabled={response.trim().length < 2 || response === (v.vendorResponse ?? '')} loading={vendorW.busy} onClick={() => void vendorW.run(key => repo.vendorResponse(v.id, response.trim(), key), {success: 'Vendor response recorded', reload})}>
                Record response
              </Button>
            </div>
          ) : null}
        </section>
      )}

      <div className="-mx-4 border-t border-line pt-5 sm:-mx-6 lg:-mx-8">
        <div className="space-y-4 px-4 sm:px-6 lg:px-8">
          {v.status === 'OPEN' ? (
            mayEdit ? (
              <button
                type="button"
                onClick={() => void submitW.run(key => repo.submitVariance(v.id, key), {success: 'Submitted for approval', reload})}
                disabled={dirty || !v.reasonCode || submitW.busy}
                title={dirty ? 'Save your changes first' : !v.reasonCode ? 'Save a reason code first' : undefined}
                className="inline-flex h-12 w-full max-w-[420px] items-center justify-center gap-2 rounded-xl bg-orange px-6 text-[1rem] font-semibold text-white shadow-[0_8px_20px_-10px_var(--orange)] transition hover:brightness-105 disabled:opacity-60">
                Submit for approval <ArrowRight size={17} />
              </button>
            ) : null
          ) : v.status === 'PENDING_APPROVAL' ? (
            <p className="inline-flex max-w-full items-center gap-2 rounded-xl border border-amber/30 bg-amber-soft px-4 py-3 text-[0.92rem] font-semibold text-amber">
              <Clock3 size={17} className="shrink-0" /> <span className="min-w-0 break-words">Waiting for admin approval{v.approval?.permission ? ` (${v.approval.permission})` : ''}</span>
            </p>
          ) : v.status === 'APPROVED' ? (
            v.debitNoteId ? (
              <p className="rounded-xl border border-line bg-surface px-4 py-3 text-[0.92rem] break-words">
                A debit note is raised for this variance; it resolves when the debit note is approved.{' '}
                <Link href={`/receiving/debit-note?dn=${v.debitNoteId}`} className="font-semibold text-brand hover:underline">
                  Open debit note
                </Link>
              </p>
            ) : mayEdit ? (
              <div className="grid max-w-[720px] gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                <label className="block min-w-0">
                  <span className="mb-1 block text-[0.84rem] font-semibold text-ink-2">Resolution</span>
                  <select value={resolution} onChange={e => setResolution(e.target.value as Resolution)} aria-label="Resolution" className="h-11 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-[0.92rem] outline-none focus:border-brand">
                    {RESOLUTIONS.map(x => (
                      <option key={x} value={x}>
                        {RESOLUTION_LABEL[x]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block min-w-0">
                  <span className="mb-1 block text-[0.84rem] font-semibold text-ink-2">Note</span>
                  <input value={resolveNote} onChange={e => setResolveNote(e.target.value.slice(0, 500))} aria-label="Resolution note" className="h-11 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-[0.92rem] outline-none focus:border-brand" />
                </label>
                <Button className="h-11" loading={resolveW.busy} onClick={() => void resolveW.run(key => repo.resolveVariance(v.id, resolution, resolveNote.trim() || null, key), {success: resolution === 'DEBIT_NOTE' ? 'Debit note draft raised' : 'Variance resolved', reload})}>
                  Resolve
                </Button>
              </div>
            ) : null
          ) : (
            <p className="inline-flex max-w-full items-center gap-2 rounded-xl border border-green/30 bg-green-soft px-4 py-3 text-[0.92rem] font-semibold text-green">
              <CheckCircle2 size={17} className="shrink-0" />
              <span className="min-w-0 break-words">
                {humanize(v.status)}
                {v.resolution ? ` · ${RESOLUTION_LABEL[v.resolution]}` : ''}
                {v.resolvedAt ? ` · ${dateTime(v.resolvedAt)}` : ''}
              </span>
            </p>
          )}
          <RelatedActions
            actions={[
              {label: 'Vendor debit note', href: v.debitNoteId ? `/receiving/debit-note?dn=${v.debitNoteId}` : `/receiving/debit-note?id=${v.receivingId}`},
              {label: 'Return rejected goods', href: '/returns'},
            ]}
          />
        </div>
      </div>
    </div>
  );
}
