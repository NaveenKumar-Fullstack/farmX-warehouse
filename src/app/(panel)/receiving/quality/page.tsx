'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {ArrowLeft, ArrowRight, Check, FileText, X} from 'lucide-react';
import {useKeyset} from '@/api/useKeyset';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {Box, BoxTabs, Chip, GridTable, PageCard, StagePills, dangerBtn, ghostBtn, primaryBtn, recvCrumbs, type Tone} from '@/components/inbound/RecvKit';
import {RcvPicker, useSetParams} from '@/components/receiving/qc/RcvPicker';
import {ApiErrorState, ComingSoon, EmptyState, Pager} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {QC_KEY, dateTime, humanize, receivingQcRepository as repo, type CheckCode, type DisposalStatus, type InspectionLine} from '@/repositories/receiving-qc.repository';
import {useCan} from '@/store/shell';

type Tab = 'qc' | 'items' | 'history';
type CheckRow = {code: CheckCode; label: string; spec: string; passed: boolean | null; note: string};
const MAX_NOTE = 500;
const lineKey = (l: {receiptId: string; lineNo: number}) => `${l.receiptId}:${l.lineNo}`;
const DSP_TONE: Record<DisposalStatus, Tone> = {PENDING: 'amber', APPROVED: 'green', REJECTED: 'red'};
const STAGES = ['ASN Verified', 'Gate & Dock Docked', 'Receiving Received', 'QC Inspection', 'GRN Pending', 'QR Pending', 'Put-away Pending'];

/** Figma "Receiving & QC – QC Inspection". */
function QualityInspection({id}: {id: string}) {
  const setParams = useSetParams();
  const can = useCan();
  const mayInspect = can(QC_KEY.inspect);
  const mayDispose = can(QC_KEY.receive);
  const head = useLoad(sig => repo.receiving(id, {signal: sig}), [id]);
  const res = useLoad(sig => repo.inspection(id, {signal: sig}), [id]);
  const dsp = useKeyset((cursor, sig) => repo.disposals({receivingId: id}, cursor, {signal: sig}), [id]);
  const checksW = useWrite();
  const decideW = useWrite();
  const disposeW = useWrite();
  const [tab, setTab] = useState<Tab>('qc');
  const [checks, setChecks] = useState<CheckRow[]>([]);
  const [notes, setNotes] = useState('');
  const [item, setItem] = useState('');
  const [reject, setReject] = useState<{reason: string; err: string} | null>(null);
  const [dispose, setDispose] = useState<{key: string; qty: string; reason: string; note: string; err: string} | null>(null);
  const d = res.data;
  const r = head.data;

  useEffect(() => {
    if (!d) return;
    setChecks(d.checks.map(c => ({code: c.code, label: c.label, spec: c.spec, passed: c.passed, note: c.note ?? ''})));
    setNotes(d.remarks ?? '');
    setItem(i => (d.lines.some(l => lineKey(l) === i) ? i : d.lines[0] ? lineKey(d.lines[0]) : ''));
  }, [d]);

  if ((res.status === 'error' && !d) || (head.status === 'error' && !r)) return <ApiErrorState error={res.error ?? head.error} onRetry={() => (res.retry(), head.retry())} />;
  if (!d || !r || checks.length === 0) return <PageSkeleton />;
  const reload = () => (res.retry(), head.retry(), dsp.reload());
  const open = d.status === 'RECEIVED';
  const canEdit = open && mayInspect;
  const passed = checks.filter(c => c.passed === true).length;
  const failed = checks.filter(c => c.passed === false).length;
  const unchecked = checks.length - passed - failed;
  const pending = d.lines.filter(l => l.qcHoldQty > 0);
  const rejectedLines = d.lines.filter(l => l.rejectedQty > 0);
  const sel: InspectionLine | undefined = d.lines.find(l => lineKey(l) === item) ?? d.lines[0];
  const stage = r.status === 'GRN_POSTED' ? 5 : r.status === 'INSPECTED' ? 4 : 3;
  const toggle = (i: number) => setChecks(p => p.map((c, j) => (j === i ? {...c, passed: c.passed === null ? true : c.passed ? false : null} : c)));
  const remark = (i: number, v: string) => setChecks(p => p.map((c, j) => (j === i ? {...c, note: v.slice(0, 500)} : c)));
  const tabs: {id: Tab; label: string}[] = [
    {id: 'qc', label: 'QC Inspection'},
    {id: 'items', label: `Received Items (${d.lines.length})`},
    {id: 'history', label: 'Inspection History'},
  ];

  const saveChecks = (quiet = false) =>
    checksW.run(key => repo.saveChecks(id, {checks: checks.filter(c => c.passed !== null).map(c => ({code: c.code, passed: c.passed === true, note: c.note.trim() || null})), remarks: notes.trim() || null}, key), {success: quiet ? undefined : 'QC checks saved', reload});
  const approve = async () => {
    if (failed) return;
    const saved = await saveChecks(true);
    if (!saved) return;
    await decideW.run(key => repo.decide(id, {lines: pending.map(l => ({receiptId: l.receiptId, lineNo: l.lineNo, acceptedQty: l.qcHoldQty, holdQty: 0, reasonCode: null})), remarks: notes.trim() || null}, key), {success: 'QC approved · ready for GRN', reload});
  };
  const rejectAll = async () => {
    if (!reject) return;
    if (reject.reason.trim().length < 2) return setReject({...reject, err: 'Give a reason code.'});
    const out = await decideW.run(
      key => repo.decide(id, {lines: pending.map(l => ({receiptId: l.receiptId, lineNo: l.lineNo, acceptedQty: 0, holdQty: l.qcHoldQty, reasonCode: reject.reason.trim().slice(0, 30)})), remarks: notes.trim() || null, recordVariance: true}, key),
      {success: 'QC rejected · units quarantined and quality variances raised', reload},
    );
    if (out) setReject(null);
  };
  const raiseDisposal = async () => {
    if (!dispose) return;
    const line = rejectedLines.find(l => lineKey(l) === dispose.key);
    const qty = Number(dispose.qty);
    if (!line) return setDispose({...dispose, err: 'Choose a line.'});
    if (!Number.isInteger(qty) || qty < 1 || qty > line.rejectedQty) return setDispose({...dispose, err: `Enter 1 to ${line.rejectedQty}.`});
    if (dispose.reason.trim().length < 2) return setDispose({...dispose, err: 'Give a reason code.'});
    const out = await disposeW.run(key => repo.dispose(id, {lines: [{receiptId: line.receiptId, lineNo: line.lineNo, qty}], reasonCode: dispose.reason.trim().slice(0, 30), note: dispose.note.trim() || null}, key), {
      success: 'Write-off raised · waiting for admin approval',
      reload,
    });
    if (out) setDispose(null);
  };

  return (
    <div className="rise space-y-4">
      <PageCard
        crumbs={recvCrumbs('QC Inspection').map((c, i) => (i === 2 ? {label: c.label} : c))}
        title="Receiving & QC – QC Inspection"
        subtitle="Inspect received items, verify quality, and approve for GRN."
        right={
          <div className="grid w-full min-w-0 grid-cols-1 gap-2 sm:w-auto sm:grid-cols-3">
            {[
              ['QC No.', d.inspectionNo ?? '—'],
              ['PO No.', r.poNo ?? '—'],
              ['Receipt No.', r.rcvNo],
            ].map(([k, v]) => (
              <div key={k} className="min-w-0 rounded-lg border border-line px-3 py-2">
                <p className="truncate text-[0.72rem] font-semibold tracking-[0.04em] text-ink-2">{k}</p>
                <p className="truncate text-[0.9rem] font-bold" title={v}>
                  {v}
                </p>
              </div>
            ))}
          </div>
        }>
        <div className="mt-4 border-t border-line pt-4">
          <StagePills className="max-w-none" labels={STAGES} current={stage} />
        </div>
      </PageCard>

      <BoxTabs tabs={tabs} value={tab} onChange={setTab} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          {tab === 'qc' ? (
            <>
              <Box>
                {sel ? (
                  <>
                    <div className="flex min-w-0 flex-wrap items-center gap-4">
                      <span aria-hidden className="size-16 shrink-0 rounded-xl border border-line" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[1.08rem] font-semibold" title={sel.name ?? undefined}>
                          {sel.name ?? '—'}
                        </p>
                        <p className="truncate text-[0.78rem] font-semibold tracking-[0.04em] text-ink-2">SKU: {sel.sku ?? '—'}</p>
                      </div>
                      {d.lines.length > 1 ? (
                        <select value={lineKey(sel)} onChange={e => setItem(e.target.value)} aria-label="Item" className="h-9 w-full min-w-0 rounded-sm border border-line bg-surface px-2.5 text-[0.86rem] outline-none focus:border-brand sm:w-56">
                          {d.lines.map(l => (
                            <option key={lineKey(l)} value={lineKey(l)}>
                              {l.sku ?? l.name ?? `Line ${l.lineNo}`} · {l.batchNo ?? '—'}
                            </option>
                          ))}
                        </select>
                      ) : null}
                    </div>
                    <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-3">
                      {[
                        ['QC Hold Qty', fmt(sel.qcHoldQty)],
                        ['Sample Qty', fmt(sel.sampleSize)],
                        ['Batch No.', sel.batchNo ?? '—'],
                        ['Expiry Date', sel.expiryDate ?? '—'],
                        ['COA', humanize(sel.coa)],
                      ].map(([k, v]) => (
                        <div key={k} className="min-w-0">
                          <p className="text-[0.84rem] text-ink-2">{k}</p>
                          <p className="truncate font-bold">{v}</p>
                        </div>
                      ))}
                      <Chip tone={open ? 'amber' : 'green'}>{open ? 'In Inspection' : humanize(d.result ?? d.status)}</Chip>
                    </div>
                  </>
                ) : (
                  <EmptyState title="No CN lines yet" body="Items appear after the receiving is confirmed (CN)." />
                )}
              </Box>
              <Box title="QC Checkpoints & Results">
                <GridTable head={['#', 'Quality Parameter', 'Specification / Standard', 'Result', 'Remarks']} min={600}>
                  {checks.map((c, i) => (
                    <tr key={c.code}>
                      <td className="px-3 py-2.5 text-ink-2">{String(i + 1).padStart(2, '0')}</td>
                      <td className="px-3 py-2.5 font-medium">{c.label}</td>
                      <td className="max-w-[220px] px-3 py-2.5 break-words">{c.spec}</td>
                      <td className="px-3 py-2.5">
                        <button type="button" disabled={!canEdit} onClick={() => toggle(i)} aria-label={`${c.label}: ${c.passed === null ? 'not checked' : c.passed ? 'Pass' : 'Fail'}. Click to change`} title={canEdit ? 'Click to toggle Pass / Fail' : undefined}>
                          {c.passed === null ? (
                            <Chip tone="grey">Not checked</Chip>
                          ) : c.passed ? (
                            <Chip tone="green" check>
                              Pass
                            </Chip>
                          ) : (
                            <Chip tone="red">
                              <X size={11} strokeWidth={3} /> Fail
                            </Chip>
                          )}
                        </button>
                      </td>
                      <td className="px-3 py-1.5">
                        <input value={c.note} disabled={!canEdit} onChange={e => remark(i, e.target.value)} aria-label={`Remarks for ${c.label}`} className="h-8 w-full min-w-[130px] rounded-sm border border-transparent bg-transparent px-1.5 outline-none hover:border-line focus:border-brand" />
                      </td>
                    </tr>
                  ))}
                </GridTable>
              </Box>
              <Box title="QC Notes" right={<span className="text-[0.8rem] font-semibold text-ink-2">{notes.length} / {MAX_NOTE}</span>}>
                <textarea value={notes} disabled={!canEdit} maxLength={MAX_NOTE} onChange={e => setNotes(e.target.value)} rows={3} aria-label="QC notes" className="w-full resize-none rounded-sm border border-line px-3 py-2.5 text-[0.88rem] outline-none focus:border-brand" />
                {canEdit ? (
                  <div className="mt-2 flex justify-end">
                    <button type="button" onClick={() => void saveChecks()} disabled={checksW.busy} className={ghostBtn}>
                      Save checks
                    </button>
                  </div>
                ) : null}
              </Box>
            </>
          ) : tab === 'items' ? (
            <Box title="Received Items">
              {d.lines.length === 0 ? (
                <EmptyState title="No CN lines yet" />
              ) : (
                <GridTable head={['Item', 'SKU', 'CN', 'QC hold', 'Rejected', 'Quality']} min={600}>
                  {d.lines.map(l => (
                    <tr key={lineKey(l)}>
                      <td className="max-w-[220px] truncate px-3 py-3 font-semibold" title={l.name ?? undefined}>
                        {l.name ?? '—'}
                      </td>
                      <td className="px-3 py-3">{l.sku ?? '—'}</td>
                      <td className="px-3 py-3">{l.cnNo ?? '—'}</td>
                      <td className="px-3 py-3">{fmt(l.qcHoldQty)}</td>
                      <td className="px-3 py-3">{fmt(l.rejectedQty)}</td>
                      <td className="px-3 py-3">
                        <Chip tone={l.qualityState === 'RELEASED' ? 'green' : l.qcHoldQty > 0 ? 'amber' : 'grey'}>{humanize(l.qualityState ?? (l.qcHoldQty > 0 ? 'QC_HOLD' : 'NONE'))}</Chip>
                      </td>
                    </tr>
                  ))}
                </GridTable>
              )}
            </Box>
          ) : (
            <Box
              title="Inspection History"
              right={
                mayDispose && rejectedLines.length > 0 ? (
                  <button type="button" onClick={() => setDispose({key: lineKey(rejectedLines[0]), qty: String(rejectedLines[0].rejectedQty), reason: '', note: '', err: ''})} className={dangerBtn}>
                    Write off rejected
                  </button>
                ) : null
              }>
              <div className="mb-3 rounded-xl border border-line px-4 py-3 text-[0.88rem]">
                <p className="font-semibold">{d.inspectionNo ? `${d.inspectionNo} · ${humanize(d.result)}` : 'Not decided yet'}</p>
                <p className="mt-0.5 break-words text-ink-2">
                  {d.inspectedAt ? `Inspected ${dateTime(d.inspectedAt)}${d.inspectedBy?.name ? ` by ${d.inspectedBy.name}` : ''}` : 'The decision is recorded when QC is approved or rejected.'}
                </p>
              </div>
              <p className="mb-2 text-[0.86rem] font-semibold">Rejected-stock write-offs</p>
              {dsp.status === 'error' && dsp.items.length === 0 ? (
                <ApiErrorState error={dsp.error} onRetry={dsp.reload} />
              ) : dsp.items.length === 0 ? (
                dsp.status === 'loading' ? <p className="text-[0.86rem] text-ink-3">Loading…</p> : <EmptyState title="No write-offs" body="Rejected units written off for this receiving appear here." />
              ) : (
                <GridTable head={['DSP No.', 'Qty', 'Reason', 'Status', 'Raised']} min={560}>
                  {dsp.items.map(h => (
                    <tr key={h.id}>
                      <td className="px-3 py-3 font-semibold">{h.dspNo}</td>
                      <td className="px-3 py-3">{fmt(h.totalQty)}</td>
                      <td className="max-w-[200px] truncate px-3 py-3" title={h.note ?? h.reasonCode}>
                        {h.reasonCode}
                      </td>
                      <td className="px-3 py-3">
                        <Chip tone={DSP_TONE[h.status]}>{humanize(h.status)}</Chip>
                      </td>
                      <td className="px-3 py-3">{dateTime(h.createdAt)}</td>
                    </tr>
                  ))}
                </GridTable>
              )}
              <Pager meta={dsp.data?.meta} page={1} limit={20} onLoadMore={dsp.loadMore} loading={dsp.status === 'loading'} />
            </Box>
          )}
        </div>

        <aside className="min-w-0 space-y-4">
          <Box title="QC Summary">
            <dl className="space-y-2.5 text-[0.88rem]">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Total Checks</dt>
                <dd className="font-bold">{checks.length}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Passed</dt>
                <dd>
                  <Chip tone="green">{passed}</Chip>
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Failed</dt>
                <dd>
                  <Chip tone="red">{failed}</Chip>
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Not checked</dt>
                <dd>
                  <Chip tone="grey">{unchecked}</Chip>
                </dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-line pt-2.5">
                <dt className="font-medium">Inspection Result</dt>
                <dd>{d.result ? <Chip tone={d.result === 'ACCEPT' ? 'green' : d.result === 'REJECT' ? 'red' : 'amber'}>{humanize(d.result)}</Chip> : <Chip tone={failed ? 'red' : 'grey'}>{failed ? 'Fail' : 'Pending'}</Chip>}</dd>
              </div>
            </dl>
          </Box>
          <Box title="Inspector Details">
            <p className="text-[0.78rem] font-semibold tracking-[0.04em] text-ink-2">Inspected By</p>
            <p className="mt-1 truncate rounded-sm border border-line bg-surface-2/60 px-2.5 py-2 text-[0.86rem]">{d.inspectedBy?.name ?? (d.inspectedBy ? '—' : 'Recorded on decision')}</p>
            <p className="mt-3 text-[0.78rem] font-semibold tracking-[0.04em] text-ink-2">Inspection Date &amp; Time</p>
            <p className="mt-1 rounded-sm border border-line bg-surface-2/60 px-2.5 py-2 text-[0.86rem]">{dateTime(d.inspectedAt)}</p>
          </Box>
          <Box title="Evidence & Documents" right={<ComingSoon label="Upload soon" />}>
            <div className="flex items-center gap-3 rounded-xl border border-line px-3 py-3 text-[0.86rem]">
              <FileText size={16} className="shrink-0 text-ink-3" />
              <span className="min-w-0 break-words text-ink-2">{d.mediaIds.length ? `${d.mediaIds.length} file${d.mediaIds.length === 1 ? '' : 's'} attached` : 'No evidence attached'}</span>
            </div>
          </Box>
        </aside>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link href={`/receiving/inspection?id=${id}`} className={ghostBtn}>
          <ArrowLeft size={14} /> Line decisions
        </Link>
        <button type="button" onClick={() => setParams({id: null})} className={ghostBtn}>
          Change receiving
        </button>
        <span className="hidden flex-1 sm:block" />
        {canEdit && pending.length > 0 ? (
          <>
            <button type="button" onClick={() => setReject({reason: '', err: ''})} disabled={decideW.busy} className={dangerBtn}>
              <span className="h-3.5 w-1 rounded-sm bg-[#b42318]" /> Reject QC
            </button>
            <button type="button" onClick={() => void approve()} disabled={decideW.busy || checksW.busy || failed > 0} title={failed > 0 ? 'A check failed: reject QC or hold units on the line decisions screen' : undefined} className={cn(primaryBtn, 'w-full sm:w-auto sm:min-w-[260px]')}>
              <Check size={15} /> Approve QC &amp; Proceed to GRN <ArrowRight size={14} />
            </button>
          </>
        ) : r.status === 'INSPECTED' ? (
          <Link href="/inbound/grn-queue" className={primaryBtn}>
            Go to GRN Queue <ArrowRight size={14} />
          </Link>
        ) : null}
      </div>

      <FieldModal open={!!reject} title="Reject QC" sub="Every unit on QC hold moves to quarantine and a quality variance is raised for the vendor claim." primary="Reject & raise variance" tone="red" onPrimary={() => void rejectAll()} onClose={() => setReject(null)} busy={decideW.busy} error={reject?.err}>
        {reject ? (
          <FlowField label="Reason code" required>
            <input value={reject.reason} onChange={e => setReject({...reject, reason: e.target.value, err: ''})} maxLength={30} placeholder="e.g. BELOW_SPEC" aria-label="Reason code" className={fieldCls} />
          </FlowField>
        ) : null}
      </FieldModal>

      <FieldModal open={!!dispose} title="Write off rejected stock" sub="Raises a write-off (DSP-). It stays pending until an admin approves it." primary="Raise write-off" tone="red" onPrimary={() => void raiseDisposal()} onClose={() => setDispose(null)} busy={disposeW.busy} error={dispose?.err}>
        {dispose ? (
          <>
            <FlowField label="Line" required>
              <select value={dispose.key} onChange={e => setDispose({...dispose, key: e.target.value, err: ''})} aria-label="Line" className={fieldCls}>
                {rejectedLines.map(l => (
                  <option key={lineKey(l)} value={lineKey(l)}>
                    {l.sku ?? l.name ?? `Line ${l.lineNo}`} · {l.rejectedQty} rejected
                  </option>
                ))}
              </select>
            </FlowField>
            <FlowField label="Quantity" required>
              <input inputMode="numeric" value={dispose.qty} onChange={e => setDispose({...dispose, qty: e.target.value.replace(/\D/g, ''), err: ''})} aria-label="Quantity" className={fieldCls} />
            </FlowField>
            <FlowField label="Reason code" required>
              <input value={dispose.reason} onChange={e => setDispose({...dispose, reason: e.target.value, err: ''})} maxLength={30} placeholder="e.g. DAMAGED_BEYOND_USE" aria-label="Reason code" className={fieldCls} />
            </FlowField>
            <FlowField label="Note">
              <input value={dispose.note} onChange={e => setDispose({...dispose, note: e.target.value.slice(0, 500)})} aria-label="Note" className={fieldCls} />
            </FlowField>
          </>
        ) : null}
      </FieldModal>
    </div>
  );
}

function QualityPage() {
  const id = useSearchParams().get('id');
  if (id) return <QualityInspection id={id} />;
  return (
    <div className="rise space-y-4">
      <PageCard crumbs={recvCrumbs('QC Inspection').map((c, i) => (i === 2 ? {label: c.label} : c))} title="Receiving & QC – QC Inspection" subtitle="Inspect received items, verify quality, and approve for GRN." />
      <RcvPicker title="Choose a receiving for QC" hint="Receivings with a confirmed CN waiting for quality inspection." stage="PENDING_QC" />
      <RcvPicker title="QC on hold" hint="Inspected receivings with held units (write off rejected stock from here)." stage="QC_HOLD" />
    </div>
  );
}

export default function QualityInspectionPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <QualityPage />
    </Suspense>
  );
}
