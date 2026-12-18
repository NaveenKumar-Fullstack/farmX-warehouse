'use client';
import Link from 'next/link';
import {useParams, useRouter} from 'next/navigation';
import {useState} from 'react';
import {Check, Download, Printer, Send, SendHorizontal} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {FormModal} from '@/components/inbound/GateKit';
import {Box, BoxTabs, Chip, GridTable, PageCard, StagePills, Thumb, grnCrumbs, outlineBtn, primaryBtn} from '@/components/inbound/RecvKit';
import {ApiErrorState, ComingSoon, EmptyState, PageSkeleton} from '@/components/ui/ApiStates';
import {cn, fmt} from '@/lib/hooks';
import {CHECK_LABEL, GRN_LABEL, GRN_TONE, QC_LABEL, QC_TONE, dateOnly, dateTime, receivingGrnRepository as repo, showBackendError, type ReceivingDetail} from '@/repositories/receiving-grn.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

type Tab = 'details' | 'queue' | 'cons' | 'var' | 'hist';
const smallBtn = 'inline-flex h-9 items-center gap-1.5 rounded-sm border border-line bg-surface px-3.5 text-[0.84rem] font-semibold hover:border-line-strong hover:text-brand disabled:opacity-50';
const card = (tone: 'green' | 'amber' | 'red' | 'grey') =>
  cn(
    'rounded-xl border p-3',
    tone === 'green' ? 'border-green/20 bg-[#f4fbf7] dark:bg-green-soft/30' : tone === 'amber' ? 'border-[#fde3c4] bg-[#fffaf3] dark:border-line dark:bg-amber-soft/30' : tone === 'red' ? 'border-[#fbd0cc] bg-[#fff4f3] dark:border-line dark:bg-red-soft/30' : 'border-line',
  );

/** Three-way match tab (PO vs receipt vs proforma); 409 NOT_A_PO_RECEIPT for a receipt without a vendor PO. */
function ThreeWay({id}: {id: string}) {
  const m = useLoad(signal => repo.threeWayMatch(id, {signal}), [id]);
  if (m.status === 'error') return <ApiErrorState error={m.error} onRetry={m.retry} title="Three-way match not available" />;
  if (!m.data) return <div className="h-40 animate-pulse rounded-[20px] bg-muted" />;
  const d = m.data;
  return (
    <Box title={`Three-Way Match · ${d.poNo ?? '—'}`} right={d.invoice === 'NOT_AVAILABLE' ? <ComingSoon label="Invoice data unavailable" /> : d.tolerancePct === null ? null : <Chip tone="blue">Tolerance {d.tolerancePct}%</Chip>}>
      <GridTable head={['Item', 'PO Qty', 'PO Rate', 'GRN Qty', 'Invoice Qty', 'Variance', 'State']} min={640}>
        {d.lines.map(l => (
          <tr key={l.variantId}>
            <td className="max-w-[220px] px-3 py-2.5">
              <span className="block truncate" title={l.item}>
                {l.item}
              </span>
            </td>
            <td className="px-3 py-2.5">{l.poQty === null ? '—' : fmt(l.poQty)}</td>
            <td className="px-3 py-2.5 whitespace-nowrap">{l.poRate === null ? '—' : `₹${l.poRate}`}</td>
            <td className="px-3 py-2.5">{l.grnQty === null ? '—' : fmt(l.grnQty)}</td>
            <td className="px-3 py-2.5">{l.invoiceQty === null ? '—' : fmt(l.invoiceQty)}</td>
            <td className="px-3 py-2.5 whitespace-nowrap">{l.variance === null ? '—' : `₹${l.variance}`}</td>
            <td className="px-3 py-2.5">
              <Chip tone={l.state === 'MATCHED' ? 'green' : l.state === 'VARIANCE' ? 'red' : l.state === 'WITHIN_TOLERANCE' ? 'blue' : 'amber'}>{l.state.replace(/_/g, ' ').toLowerCase()}</Chip>
            </td>
          </tr>
        ))}
        {!d.lines.length ? (
          <tr>
            <td colSpan={7} className="px-3 py-6 text-center text-ink-2">
              No PO lines on this receipt.
            </td>
          </tr>
        ) : null}
      </GridTable>
    </Box>
  );
}

/** GRN history tab: consignment timeline (gate events + receiving steps). */
function History({id}: {id: string}) {
  const t = useLoad(signal => repo.timeline(id, {signal}), [id]);
  if (t.status === 'error') return <ApiErrorState error={t.error} onRetry={t.retry} />;
  if (!t.data) return <div className="h-40 animate-pulse rounded-[20px] bg-muted" />;
  return (
    <Box title="GRN History" right={t.data.next ? <Chip tone="amber">Next: {t.data.next.label}</Chip> : null}>
      {t.data.items.length ? (
        <ol className="relative space-y-4 border-l border-line pl-5">
          {t.data.items.map(i => (
            <li key={i.id} className="relative min-w-0 text-[0.88rem]">
              <span className={cn('absolute top-1.5 -left-[25px] size-2.5 rounded-full', i.source === 'GATE' ? 'bg-[#2563eb]' : 'bg-[#ea580c]')} />
              <b className="break-words">{i.label}</b>
              <p className="text-[0.8rem] break-words text-ink-2">
                {dateTime(i.at)}
                {i.by?.name ? ` · ${i.by.name}` : ''}
                {i.note ? ` · ${i.note}` : ''}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState title="No events yet" />
      )}
    </Box>
  );
}

function Comments({id}: {id: string}) {
  const can = useCan();
  const w = useWrite();
  const list = useLoad(signal => repo.comments(id, {signal}), [id]);
  const [draft, setDraft] = useState('');
  const items = list.data?.items ?? [];
  return (
    <Box title={`Comments (${list.data ? items.length : '…'})`}>
      {list.status === 'error' && !list.data ? (
        <ApiErrorState error={list.error} onRetry={list.retry} className="border-0 py-6 shadow-none" />
      ) : (
        <ul className="thin-scroll max-h-[320px] space-y-2 overflow-y-auto">
          {items.map(c => (
            <li key={c.id} className="min-w-0 rounded-xl border border-line p-3">
              <p className="flex flex-wrap justify-between gap-x-2 text-[0.76rem] font-semibold tracking-[0.04em]">
                <span className="min-w-0 truncate">{c.mine ? 'You' : (c.by.name ?? '—')}</span>
                <span className="text-ink-2">{dateTime(c.at)}</span>
              </p>
              <p className="mt-1 text-[0.8rem] font-semibold tracking-[0.02em] break-words whitespace-pre-wrap">{c.body}</p>
            </li>
          ))}
          {list.data && !items.length ? <li className="text-[0.84rem] text-ink-2">No comments yet.</li> : null}
        </ul>
      )}
      {can('inventory.view') ? (
        <form
          className="mt-3 flex"
          onSubmit={async e => {
            e.preventDefault();
            const body = draft.trim();
            if (!body) return;
            const ok = await w.run(key => repo.addComment(id, body, key), {reload: list.retry, onError: showBackendError('Comment not added')});
            if (ok) {
              setDraft('');
              list.retry();
            }
          }}>
          <input value={draft} maxLength={1000} onChange={e => setDraft(e.target.value)} placeholder="Add a comment..." aria-label="Add a comment" className="h-9 min-w-0 flex-1 rounded-l-sm border border-line px-3 text-[0.84rem] outline-none focus:border-brand" />
          <button type="submit" disabled={!draft.trim() || w.busy} aria-label="Post comment" className="grid h-9 w-10 shrink-0 place-items-center rounded-r-sm bg-[#ea580c] text-white disabled:opacity-50">
            <SendHorizontal size={15} />
          </button>
        </form>
      ) : null}
    </Box>
  );
}

function Approval({d}: {d: ReceivingDetail}) {
  const a = d.grn.approval;
  const s = d.grn.status;
  const inspected = d.inspection?.at ?? null;
  return (
    <Box title="Approval Workflow">
      <ol className="space-y-2.5">
        <li className={card(inspected ? 'green' : 'grey')}>
          <b className="text-[0.88rem]">Receiving &amp; QC {inspected ? 'Completed' : 'In progress'}</b>
          <p className="text-[0.74rem] font-semibold tracking-[0.04em] break-words text-ink-2">{inspected ? `${dateTime(inspected)}${d.inspection?.by?.name ? ` by ${d.inspection.by.name}` : ''}` : d.statusLabel}</p>
        </li>
        <li className={card(s === 'GENERATED' ? 'green' : s === 'PENDING_APPROVAL' ? 'amber' : a?.rejectedAt ? 'red' : 'grey')}>
          <b className={cn('text-[0.88rem]', s === 'PENDING_APPROVAL' && 'text-[#b45309] dark:text-amber', a?.rejectedAt && s !== 'PENDING_APPROVAL' && 'text-[#b42318]')}>
            GRN Approval ({s === 'PENDING_APPROVAL' ? 'Pending' : s === 'GENERATED' ? 'Done' : a?.rejectedAt ? 'Sent back' : 'Not submitted'})
          </b>
          <p className="text-[0.74rem] font-semibold tracking-[0.04em] break-words text-ink-2">
            {s === 'PENDING_APPROVAL' && a
              ? `Submitted ${dateTime(a.submittedAt)}${a.submittedBy?.name ? ` by ${a.submittedBy.name}` : ''} · waiting for an admin approver${a.tier !== null ? ` (tier ${a.tier})` : ''}`
              : a?.rejectedAt
                ? `Sent back ${dateTime(a.rejectedAt)}${a.rejectedBy?.name ? ` by ${a.rejectedBy.name}` : ''}${a.rejectionNote ? `: ${a.rejectionNote}` : ''}`
                : s === 'GENERATED'
                  ? 'Approved or posted directly'
                  : 'Submit when inspection, documents and variances are clear'}
          </p>
        </li>
        <li className={cn(card(s === 'GENERATED' ? 'green' : 'grey'), 'text-[0.88rem]', s === 'GENERATED' ? 'font-semibold' : 'text-ink-2')}>
          GRN Generated
          {d.grn.postedAt ? (
            <span className="block text-[0.74rem] font-semibold tracking-[0.04em] break-words text-ink-2">
              {d.grn.nos.join(', ') || '—'} · {dateTime(d.grn.postedAt)}
              {d.grn.postedBy?.name ? ` by ${d.grn.postedBy.name}` : ''}
            </span>
          ) : null}
          {s === 'GENERATED' ? (
            <Link href="/qr-label" className="mt-1 block text-[0.8rem] text-[#c2410c] dark:text-orange">
              Next: generate QR labels →
            </Link>
          ) : null}
        </li>
      </ol>
    </Box>
  );
}

/** Figma "GRN & Consignments — GRN Detail" for one receiving (GET receiving/{id}, verification, comments). */
export default function GrnDetailPage() {
  const router = useRouter();
  const can = useCan();
  const {id: raw} = useParams<{id: string}>();
  const id = decodeURIComponent(raw);
  const res = useLoad(signal => repo.detail(id, {signal}), [id]);
  const ver = useLoad(signal => repo.verification(id, {signal}), [id]);
  const w = useWrite();
  const [tab, setTab] = useState<Tab>('details');
  const [submitOpen, setSubmitOpen] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  const d = res.data;
  if (!d) return <PageSkeleton />;

  const reload = () => (res.retry(), ver.retry());
  const blind = d.lines.some(l => l.expectedQty === null);
  const ordered = blind ? null : d.lines.reduce((t, i) => t + (i.expectedQty ?? 0), 0);
  const received = d.lines.reduce((t, i) => t + i.countedQty, 0);
  const diff = ordered === null ? null : received - ordered;
  const pct = diff === null || !ordered ? null : ((Math.abs(diff) / ordered) * 100).toFixed(2);
  const s = d.grn.status;
  const title = d.grn.no ?? d.rcvNo;
  const status = s ? <Chip tone={GRN_TONE[s]}>{GRN_LABEL[s]}</Chip> : <Chip tone="grey">{d.statusLabel}</Chip>;
  const canAct = s === 'READY' && can('receiving.grn');
  const tabs: {id: Tab; label: string}[] = [
    {id: 'queue', label: 'GRN Queue'},
    {id: 'details', label: 'GRN Details'},
    {id: 'cons', label: 'Consignment'},
    {id: 'var', label: 'Three-Way Match'},
    {id: 'hist', label: 'GRN History'},
  ];
  const go: Partial<Record<Tab, string>> = {queue: '/inbound/grn', cons: `/inbound/consignments/${d.id}`};

  const download = async () => {
    setPdfBusy(true);
    try {
      saveFile(await repo.grnPdf(d.id), `${title}.pdf`);
    } catch (e) {
      toast.error('Download failed', errorMessage(e));
    } finally {
      setPdfBusy(false);
    }
  };
  const generate = async () => {
    const r = await w.run(key => repo.generateGrn(d.id, key), {onError: showBackendError('GRN not posted'), reload});
    if (r) {
      toast.success('GRN generated', r.grns.map(g => g.grnNo).join(', ') || d.rcvNo);
      reload();
    }
  };

  return (
    <div className="rise space-y-4">
      <PageCard crumbs={grnCrumbs('GRN Detail').map((c, i) => (i === 1 ? {...c, href: '/inbound/grn'} : c))} title="GRN & Consignments" subtitle="Generate and approve Goods Received Note (GRN) for verified and QC-passed stock." right={<StagePills labels={['ASN', 'Gate', 'Receiving & QC', '4 · GRN', '5 · QR', '6 · Put-away']} current={3} className="max-w-[400px]" />}>
        <div className="mt-4 border-t border-line pt-4">
          <BoxTabs outline tabs={tabs} value={tab} onChange={t => (go[t] ? router.push(go[t]!) : setTab(t))} />
        </div>
      </PageCard>

      <div className="grid items-start gap-4 xl:grid-cols-[1.75fr_1fr]">
        <div className="min-w-0 space-y-4">
          {tab === 'hist' ? (
            <History id={d.id} />
          ) : tab === 'var' ? (
            <ThreeWay id={d.id} />
          ) : (
            <>
              <Box>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="min-w-0 text-[1.5rem] font-bold tracking-tight break-all">{title}</h2>
                  {status}
                  <span className="flex-1" />
                  <button onClick={() => window.print()} className={smallBtn}>
                    <Printer size={14} /> Print GRN
                  </button>
                  <button onClick={download} disabled={s !== 'GENERATED' || pdfBusy} title={s !== 'GENERATED' ? 'Available once the GRN is posted' : undefined} className={smallBtn}>
                    <Download size={14} /> {pdfBusy ? 'Preparing…' : 'Download'}
                  </button>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-line p-3 text-[0.84rem] sm:grid-cols-3 lg:grid-cols-6">
                  {[
                    ['Supplier', d.vendor?.name ?? '—'],
                    ['Challan No.', d.challan.no ?? '—'],
                    ['PO No.', d.poNo ?? '—'],
                    ['CN No.', d.cns.map(c => c.cnNo).join(', ') || '—'],
                    ['Gate Entry', d.gateEntry?.entryNo ?? '—'],
                    ['Receiving', d.rcvNo],
                  ].map(([k, v]) => (
                    <div key={k} className="min-w-0">
                      <dt className="text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2">{k}</dt>
                      <dd className="break-words">{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  {[
                    ['Receipt Date', dateOnly(d.confirmedAt ?? d.createdAt)],
                    ['Vehicle No.', d.gateEntry?.vehicleRegNo ?? '—'],
                    ['Total Items', String(d.lines.length)],
                    ['Total Ordered', ordered === null ? '— (blind)' : `${fmt(ordered)} Units`],
                    ['Total Received', `${fmt(received)} Units`],
                  ].map(([k, v]) => (
                    <div key={k} className="min-w-0 rounded-lg border border-line px-3 py-2">
                      <p className="truncate text-[0.72rem] font-semibold tracking-[0.04em] text-ink-2">{k}</p>
                      <p className="text-[0.8rem] font-bold tracking-[0.02em] break-words">{v}</p>
                    </div>
                  ))}
                  <div className={cn('min-w-0 rounded-lg border px-3 py-2', diff ? 'border-[#fbd0cc] bg-[#fff4f3] text-[#9f1d14] dark:border-line dark:bg-red-soft/30 dark:text-red' : 'border-line')}>
                    <p className="text-[0.72rem] font-semibold tracking-[0.04em]">Variance</p>
                    <p className="text-[0.8rem] font-bold tracking-[0.02em] break-words">{diff === null ? '—' : `${diff} Units${pct === null ? '' : ` (${pct}%)`}`}</p>
                  </div>
                </div>
              </Box>
              <Box title="Received Items">
                <GridTable head={['#', 'Product / SKU', 'Ordered Qty', 'Received Qty', 'Accepted', 'Variance', 'Batch']} min={640}>
                  {d.lines.map(i => {
                    const v = i.expectedQty === null ? null : i.countedQty - i.expectedQty;
                    return (
                      <tr key={i.lineNo} className={cn(v ? 'bg-[#fffaf6] dark:bg-orange-soft/15' : null)}>
                        <td className="px-3 py-2.5">{i.lineNo}</td>
                        <td className="max-w-[240px] px-3 py-2.5">
                          <span className="flex min-w-0 items-center gap-3">
                            <Thumb className="hidden size-9 shrink-0 2xl:grid" />
                            <span className="min-w-0">
                              <span className="block truncate" title={i.name ?? undefined}>
                                {i.name ?? '—'}
                                {i.packLabel ? ` · ${i.packLabel}` : ''}
                              </span>
                              <span className="block truncate text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2">{i.sku ?? '—'}</span>
                            </span>
                          </span>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{i.expectedQty === null ? '—' : `${fmt(i.expectedQty)} Units`}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{fmt(i.countedQty)} Units</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {fmt(i.acceptedQty)}
                          {i.damagedQty ? <span className="block text-[0.74rem] text-[#b42318]">{fmt(i.damagedQty)} damaged</span> : null}
                        </td>
                        <td className={cn('px-3 py-2.5 whitespace-nowrap', v ? 'font-medium text-[#b42318]' : null)}>{v ? `${v > 0 ? '+' : ''}${v} Units${i.expectedQty ? ` (${((Math.abs(v) / i.expectedQty) * 100).toFixed(2)}%)` : ''}` : '—'}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">{i.batchNo ?? '—'}</td>
                      </tr>
                    );
                  })}
                  {!d.lines.length ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-6 text-center text-ink-2">
                        No lines counted yet.
                      </td>
                    </tr>
                  ) : null}
                </GridTable>
                <p className="mt-3 rounded-xl border border-[#fde3c4] bg-[#fffaf3] px-4 py-2.5 text-[0.86rem] break-words dark:border-line dark:bg-amber-soft/30">
                  <b>Inspection Remarks:</b> {d.inspection?.remarks || '—'}
                </p>
              </Box>
              {ver.data ? (
                <Box title="GRN Prerequisites" right={ver.data.canGenerateGrn ? <Chip tone="green" check>Clear</Chip> : <Chip tone="amber">{ver.data.blockers.length ? `${ver.data.blockers.length} pending` : d.statusLabel}</Chip>}>
                  <ul className="grid gap-2 sm:grid-cols-3">
                    {ver.data.prerequisites.map(p => (
                      <li key={p.key} className={cn(card(p.done ? 'green' : 'amber'), 'min-w-0')}>
                        <b className="block text-[0.86rem]">{p.label}</b>
                        <span className="block text-[0.76rem] break-words text-ink-2">
                          {p.detail}
                          {p.ref ? ` · ${p.ref}` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Box>
              ) : ver.status === 'error' ? (
                <ApiErrorState error={ver.error} onRetry={ver.retry} title="Couldn’t load the GRN checks" />
              ) : null}
            </>
          )}
        </div>

        <aside className="min-w-0 space-y-4">
          <Box title="QC Summary" right={d.qcStatus ? <Chip tone={QC_TONE[d.qcStatus]} check={d.qcStatus === 'PASSED'}>QC {QC_LABEL[d.qcStatus]}</Chip> : <Chip tone="grey">Not inspected</Chip>}>
            <dl className="space-y-1.5 text-[0.86rem]">
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-ink-2">Inspection No.</dt>
                <dd className="min-w-0 text-right break-words">{d.inspection?.inspectionNo ?? '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-ink-2">Inspected By</dt>
                <dd className="min-w-0 text-right break-words">{d.inspection?.by?.name ?? '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-ink-2">Inspection Date</dt>
                <dd className="min-w-0 text-right break-words">{dateTime(d.inspection?.at)}</dd>
              </div>
            </dl>
            {d.inspection?.checks?.length ? (
              <ul className="mt-2 space-y-1 text-[0.82rem]">
                {d.inspection.checks.map(c => (
                  <li key={c.code} className="flex items-start gap-2">
                    <span className={cn('shrink-0 font-bold', c.passed ? 'text-[#0f6b4f] dark:text-green' : 'text-[#b42318]')}>{c.passed ? '✓' : '✕'}</span>
                    <span className="min-w-0 break-words">
                      {CHECK_LABEL[c.code] ?? c.code}
                      {c.note ? <span className="text-ink-2"> · {c.note}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </Box>
          <Approval d={d} />
          <Comments id={d.id} />
          {canAct ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button onClick={() => setSubmitOpen(true)} disabled={w.busy || ver.data?.canGenerateGrn === false} className={cn(outlineBtn, 'min-w-0 px-3')}>
                <Send size={14} /> Submit for Approval
              </button>
              <button onClick={generate} disabled={w.busy || ver.data?.canGenerateGrn === false} className={cn(primaryBtn, 'min-w-0 !rounded-sm px-3')}>
                <Check size={15} /> {w.busy ? 'Posting…' : 'Generate GRN'}
              </button>
            </div>
          ) : s === 'PENDING_APPROVAL' ? (
            <p className="rounded-xl border border-line bg-surface-2/60 px-4 py-3 text-center text-[0.84rem] text-ink-2">Approve or send back is done by an admin approver (admin panel).</p>
          ) : null}
        </aside>
      </div>

      <FormModal
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        title="Submit GRN for approval"
        desc={`${d.rcvNo} goes to an approver; the GRN is generated when it is approved. The note is added to the comments.`}
        primary="Submit"
        fields={[{label: 'Note (optional)', value: '', edit: true}]}
        onPrimary={async values => {
          const note = (values[0] ?? '').trim();
          const r = await w.run(key => repo.submitGrn(d.id, note || null, key), {success: 'Submitted for approval', onError: showBackendError('Could not submit'), reload});
          if (r) {
            setSubmitOpen(false);
            reload();
          }
        }}
      />
    </div>
  );
}
