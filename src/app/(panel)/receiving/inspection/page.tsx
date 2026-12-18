'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {Loader2} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {InfoBox, Panel, RecvHeader, StatTile, outlineBtn} from '@/components/inbound/InboundParts';
import {RcvPicker, useSetParams} from '@/components/receiving/qc/RcvPicker';
import {ApiErrorState, EmptyState} from '@/components/ui/ApiStates';
import {Badge, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {QC_KEY, dateTime, humanize, receivingQcRepository as repo, type CheckCode, type DecideLine, type InspectionLine} from '@/repositories/receiving-qc.repository';
import {useCan} from '@/store/shell';

type CheckState = Record<CheckCode, {passed: boolean | null; note: string}>;
const lineKey = (l: {receiptId: string; lineNo: number}) => `${l.receiptId}:${l.lineNo}`;
const RESULT_TONE: Record<string, 'green' | 'amber' | 'red'> = {ACCEPT: 'green', PARTIAL: 'amber', REJECT: 'red'};

/** Figma W6.10 "Inbound Quality Inspection" with its "QC hold / quarantine" dialog. */
function Inspection({id}: {id: string}) {
  const setParams = useSetParams();
  const can = useCan();
  const mayInspect = can(QC_KEY.inspect);
  const head = useLoad(sig => repo.receiving(id, {signal: sig}), [id]);
  const res = useLoad(sig => repo.inspection(id, {signal: sig}), [id]);
  const checksW = useWrite();
  const decideW = useWrite();
  const [checks, setChecks] = useState<CheckState | null>(null);
  const [holds, setHolds] = useState<Record<string, {qty: number; reason: string}>>({});
  const [recordVariance, setRecordVariance] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [hold, setHold] = useState<{key: string; qty: string; reason: string; err: string} | null>(null);
  const d = res.data;
  const r = head.data;

  useEffect(() => {
    if (!d) return;
    setChecks(Object.fromEntries(d.checks.map(c => [c.code, {passed: c.passed, note: c.note ?? ''}])) as CheckState);
    setRemarks(d.remarks ?? '');
    setHolds({});
  }, [d]);

  if ((res.status === 'error' && !d) || (head.status === 'error' && !r)) return <ApiErrorState error={res.error ?? head.error} onRetry={() => (res.retry(), head.retry())} />;
  if (!d || !r || !checks) return <PageSkeleton />;
  const reload = () => (res.retry(), head.retry());
  const open = d.status === 'RECEIVED';
  const canEdit = open && mayInspect;
  const pending = d.lines.filter(l => l.qcHoldQty > 0);
  const received = d.lines.reduce((s, l) => s + l.qcHoldQty + l.rejectedQty, 0);
  const sample = d.lines.reduce((s, l) => s + l.sampleSize, 0);
  const heldNow = Object.values(holds).reduce((s, h) => s + h.qty, 0);
  const onHold = open ? heldNow : d.lines.reduce((s, l) => s + l.rejectedQty, 0);
  const accepted = open ? pending.reduce((s, l) => s + l.qcHoldQty, 0) - heldNow : d.lines.reduce((s, l) => s + l.qcHoldQty, 0);
  const status = open ? {label: 'In progress', tone: 'amber' as const} : d.result ? {label: humanize(d.result), tone: RESULT_TONE[d.result] ?? ('amber' as const)} : {label: humanize(d.status), tone: 'amber' as const};

  const cycle = (code: CheckCode) =>
    setChecks(c => (c ? {...c, [code]: {...c[code], passed: c[code].passed === null ? true : c[code].passed ? false : null}} : c));
  const saveChecks = () => {
    const list = d.checks.filter(c => checks[c.code].passed !== null).map(c => ({code: c.code, passed: checks[c.code].passed === true, note: checks[c.code].note.trim() || null}));
    void checksW.run(key => repo.saveChecks(id, {checks: list, remarks: remarks.trim() || null}, key), {success: 'Inspection checks saved', reload});
  };
  const decide = () => {
    const lines: DecideLine[] = pending.map(l => {
      const h = holds[lineKey(l)];
      return {receiptId: l.receiptId, lineNo: l.lineNo, acceptedQty: l.qcHoldQty - (h?.qty ?? 0), holdQty: h?.qty ?? 0, reasonCode: h ? h.reason : null};
    });
    void decideW.run(key => repo.decide(id, {lines, remarks: remarks.trim() || null, recordVariance}, key), {success: heldNow > 0 ? `Inspection recorded · ${fmt(heldNow)} units held` : `${fmt(accepted)} units accepted`, reload});
  };
  const saveHold = () => {
    if (!hold) return;
    const line = pending.find(l => lineKey(l) === hold.key);
    const qty = Number(hold.qty);
    if (!line) return setHold({...hold, err: 'Choose a line.'});
    if (!Number.isInteger(qty) || qty < 0 || qty > line.qcHoldQty) return setHold({...hold, err: `Enter 0 to ${line.qcHoldQty}.`});
    if (qty > 0 && hold.reason.trim().length < 2) return setHold({...hold, err: 'Give a reason code for the held units.'});
    setHolds(h => {
      const next = {...h};
      if (qty === 0) delete next[hold.key];
      else next[hold.key] = {qty, reason: hold.reason.trim().slice(0, 30)};
      return next;
    });
    setHold(null);
  };

  return (
    <div className="rise space-y-5">
      <RecvHeader code="W6.10" title="Inbound Quality Inspection" subtitle="Inspect received batches before acceptance and release." />

      <div className="grid gap-3 sm:grid-cols-3 xl:pr-[3%]">
        <InfoBox label="Receiving">
          <span title={r.rcvNo}>{r.rcvNo}</span>
        </InfoBox>
        <InfoBox label="Purchase order">
          <span title={r.poNo ?? undefined}>{r.poNo ?? '—'}</span>
        </InfoBox>
        <InfoBox label="Vendor">
          <span title={r.vendor?.name ?? undefined}>{r.vendor?.name ?? '—'}</span>
        </InfoBox>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4 [&>*]:min-w-0">
        <StatTile upper={false} label="Received" value={fmt(received)} hint="Units on CN lines" />
        <StatTile upper={false} label="Sample size" value={fmt(sample)} hint="QA sampling plan" />
        <StatTile upper={false} label="Accepted" value={fmt(Math.max(0, accepted))} hint={open ? 'If decided now' : 'Pending GRN'} />
        <StatTile upper={false} label="On hold" value={fmt(onHold)} hint={open ? 'Marked to hold' : 'Quarantined'} />
      </div>

      <Panel>
        <div className="mb-2 flex flex-wrap items-center gap-3">
          <h2 className="min-w-0 flex-1 text-[1.3rem] font-semibold tracking-tight">Inspection checklist</h2>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
        <ul className="divide-y divide-line">
          {d.checks.map(c => {
            const s = checks[c.code];
            const label = s.passed === null ? 'Not checked' : s.passed ? 'Pass' : 'Fail';
            return (
              <li key={c.code} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto]">
                <span className="min-w-0 text-[1rem] font-medium break-words">{c.label}</span>
                <span className="col-span-2 row-start-2 min-w-0 text-[0.92rem] break-words text-ink-2 sm:col-span-1 sm:row-start-auto sm:text-center">{c.spec}</span>
                <button
                  type="button"
                  onClick={() => cycle(c.code)}
                  disabled={!canEdit}
                  title={canEdit ? 'Click to change' : 'Inspection closed'}
                  aria-label={`${c.label}: ${label}. Click to change`}
                  className="col-start-2 row-start-1 justify-self-end disabled:cursor-default sm:col-start-auto sm:row-start-auto">
                  <Badge tone={s.passed === null ? 'grey' : s.passed ? 'green' : 'red'} className={cn(canEdit && 'cursor-pointer hover:brightness-95')}>
                    {label}
                  </Badge>
                </button>
              </li>
            );
          })}
        </ul>
        <label className="mt-3 block rounded-lg border border-line px-4 py-2.5 focus-within:border-brand">
          <span className="block text-[0.84rem] text-ink-2">Remarks</span>
          <input value={remarks} onChange={e => setRemarks(e.target.value.slice(0, 500))} disabled={!canEdit} aria-label="Inspection remarks" className="w-full min-w-0 bg-transparent text-[1rem] outline-none" />
        </label>
        {canEdit ? (
          <div className="mt-3 flex justify-end">
            <button type="button" onClick={saveChecks} disabled={checksW.busy} className={outlineBtn}>
              {checksW.busy ? <Loader2 size={15} className="animate-spin" /> : null} Save checks
            </button>
          </div>
        ) : null}
      </Panel>

      <Panel>
        <h2 className="text-[1.3rem] font-semibold tracking-tight">CN lines</h2>
        {d.lines.length === 0 ? (
          <EmptyState title="No CN lines yet" body="Lines appear after the receiving is confirmed (CN)." />
        ) : (
          <div className="thin-scroll mt-3 overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[640px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.86rem] font-semibold text-ink-2">
                <tr>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3">Batch / expiry</th>
                  <th className="px-3 py-3">QC hold</th>
                  <th className="px-3 py-3">Sample</th>
                  <th className="px-3 py-3">Rejected</th>
                  <th className="px-3 py-3 text-right">Hold</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {d.lines.map((l: InspectionLine) => {
                  const h = holds[lineKey(l)];
                  return (
                    <tr key={lineKey(l)}>
                      <td className="max-w-[240px] px-3 py-2.5">
                        <p className="truncate font-medium" title={l.name ?? undefined}>
                          {l.name ?? '—'}
                        </p>
                        <p className="truncate text-[0.78rem] text-ink-3">
                          {l.sku ?? '—'} · {l.cnNo ?? '—'}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        {l.batchNo ?? '—'}
                        <span className="block text-[0.78rem] text-ink-3">{l.expiryDate ?? '—'}</span>
                      </td>
                      <td className="px-3 py-2.5">{fmt(l.qcHoldQty)}</td>
                      <td className="px-3 py-2.5">{fmt(l.sampleSize)}</td>
                      <td className="px-3 py-2.5">{fmt(l.rejectedQty)}</td>
                      <td className="px-3 py-2.5 text-right">
                        {canEdit && l.qcHoldQty > 0 ? (
                          <button type="button" onClick={() => setHold({key: lineKey(l), qty: String(h?.qty ?? l.qcHoldQty), reason: h?.reason ?? '', err: ''})} className="text-[0.84rem] font-semibold text-brand hover:underline">
                            {h ? `${fmt(h.qty)} held · edit` : 'Hold units'}
                          </button>
                        ) : (
                          <span className="text-ink-3">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="px-1 sm:px-4">
        <p className="font-semibold text-ink-2">{open ? 'Hold damaged units' : d.inspectionNo ? `Inspection ${d.inspectionNo}` : 'Inspection closed'}</p>
        <p className="mt-0.5 text-[0.92rem] break-words text-ink-2">
          {open
            ? 'Held units move to quarantine (rejected, unposted); accepted units stay on QC hold until the GRN.'
            : `Inspected ${dateTime(d.inspectedAt)}${d.inspectedBy?.name ? ` by ${d.inspectedBy.name}` : ''}.`}
        </p>
        {canEdit ? (
          <label className="mt-2 inline-flex items-center gap-2 text-[0.92rem]">
            <input type="checkbox" checked={recordVariance} onChange={e => setRecordVariance(e.target.checked)} className="size-4 accent-[var(--brand)]" />
            Record a quality variance for held units
          </label>
        ) : null}
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" onClick={() => setParams({id: null})} className={outlineBtn}>
          Change receiving
        </button>
        <Link href={`/receiving/quality?id=${id}`} className={outlineBtn}>
          QC details
        </Link>
        <Link href="/receiving/variances" className={outlineBtn}>
          Variances
        </Link>
        {canEdit && pending.length > 0 ? (
          <>
            <button type="button" onClick={() => setHold({key: lineKey(pending[0]), qty: String(pending[0].qcHoldQty), reason: '', err: ''})} disabled={decideW.busy} className={outlineBtn}>
              Reject &amp; hold
            </button>
            <button
              type="button"
              onClick={decide}
              disabled={decideW.busy}
              className="brand-gradient inline-flex h-11 items-center gap-2 rounded-lg px-5 text-[0.95rem] font-semibold text-white shadow-[0_8px_20px_-10px_var(--brand)] disabled:opacity-60">
              {decideW.busy ? <Loader2 size={15} className="animate-spin" /> : null}
              {heldNow > 0 ? `Accept ${fmt(Math.max(0, accepted))} · hold ${fmt(heldNow)}` : `Accept ${fmt(accepted)} units`}
            </button>
          </>
        ) : !open && d.status === 'INSPECTED' ? (
          <Link href="/inbound/grn-queue" className="brand-gradient inline-flex h-11 items-center gap-2 rounded-lg px-5 text-[0.95rem] font-semibold text-white">
            Continue to GRN
          </Link>
        ) : null}
      </div>

      <FieldModal open={!!hold} title="QC hold / quarantine" sub="Keep affected stock in quarantine. Held units need a reason code." primary="Hold units" onPrimary={saveHold} onClose={() => setHold(null)} error={hold?.err}>
        {hold ? (
          <>
            <FlowField label="Line" required>
              <select value={hold.key} onChange={e => setHold({...hold, key: e.target.value, err: ''})} aria-label="Line" className={fieldCls}>
                {pending.map(l => (
                  <option key={lineKey(l)} value={lineKey(l)}>
                    {l.sku ?? l.name ?? `Line ${l.lineNo}`} · {l.batchNo ?? '—'} · {l.qcHoldQty} on hold
                  </option>
                ))}
              </select>
            </FlowField>
            <FlowField label="Hold quantity" required>
              <input inputMode="numeric" value={hold.qty} onChange={e => setHold({...hold, qty: e.target.value.replace(/\D/g, ''), err: ''})} aria-label="Hold quantity" className={fieldCls} />
            </FlowField>
            <FlowField label="Reason code" required>
              <input value={hold.reason} onChange={e => setHold({...hold, reason: e.target.value, err: ''})} maxLength={30} placeholder="e.g. DAMAGED_PACKAGING" aria-label="Reason code" className={fieldCls} />
            </FlowField>
          </>
        ) : null}
      </FieldModal>
    </div>
  );
}

function InspectionPage() {
  const id = useSearchParams().get('id');
  if (id) return <Inspection id={id} />;
  return (
    <div className="rise space-y-5">
      <RecvHeader code="W6.10" title="Inbound Quality Inspection" subtitle="Inspect received batches before acceptance and release." />
      <RcvPicker title="Choose a receiving to inspect" hint="Receivings with a confirmed CN waiting for quality inspection." stage="PENDING_QC" />
    </div>
  );
}

export default function InboundInspectionPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <InspectionPage />
    </Suspense>
  );
}
