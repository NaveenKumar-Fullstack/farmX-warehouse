'use client';
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {Drawer} from '@/components/dashboard/DashKit';
import {Block, label, minutesText, money, nf, pctText, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {FlowCard, FlowPage, PrepaidTag} from '@/components/fulfilment/FlowKit';
import {CountTabs, Facts, FileButton, KpiRow, ReasonDialog, Rows, SearchBox, useList, useCanGlobal} from '@/components/fulfilment/FlowScreens';
import {InvBtn} from '@/components/inventory/InvKit';
import {RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {ComingSoon} from '@/components/ui/ApiStates';
import {fulfilmentFlowRepository as repo} from '@/repositories/fulfilment-flow.repository';
import type {CaseCheck, CaseDetail, CaseStatus, LedgerTab} from '@/repositories/fulfilment-flow.types';
import {toast} from '@/store';
import {useCan, useMe} from '@/store/shell';

const VIEWS = [
  {key: 'compliance', label: 'Compliance (W3.16)'},
  {key: 'payments', label: 'Payments (W3.18)'},
] as const;
const CASE_TONE = {PENDING: 'orange', FLAGGED: 'red', ON_HOLD: 'amber', APPROVED: 'green', REJECTED: 'red', NOT_REQUIRED: 'grey'} as const;
const CHECK_TONE = {PENDING: 'orange', VERIFIED: 'green', REJECTED: 'red', WAIVED: 'purple'} as const;
const LEDGER_TABS: {key: LedgerTab; label: string}[] = [
  {key: 'all', label: 'All'},
  {key: 'paid', label: 'Paid'},
  {key: 'pending', label: 'Pending'},
  {key: 'refunds', label: 'Refunds'},
  {key: 'failed', label: 'Failed'},
  {key: 'held', label: 'On hold'},
];

export default function CompliancePage() {
  const [view, setView] = useState<(typeof VIEWS)[number]['key']>('compliance');
  return (
    <FlowPage slug="compliance" section="Compliance & Payments" sectionSub="Restricted-product checks before release, and the prepaid payment view. Credit and COD are not offered." sectionSmall>
      <CountTabs tabs={VIEWS} value={view} onChange={setView} />
      {view === 'compliance' ? <Compliance /> : <Payments />}
    </FlowPage>
  );
}

function Compliance() {
  const {warehouseId} = useDashScope();
  const [status, setStatus] = useState<CaseStatus>('PENDING');
  const [q, setQ] = useState('');
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const kpis = useLoad(sig => repo.complianceKpis({warehouseId}, sig), [warehouseId, tick]);
  const cases = useList((p, sig) => repo.cases({status, q: q || undefined, warehouseId}, p, sig), [status, q, warehouseId, tick]);
  const queue = useList((p, sig) => repo.complianceQueue({warehouseId}, p.cursor, sig), [warehouseId, tick], 'cursor');
  return (
    <>
      <Block s={kpis} h="h-24">
        {k => (
          <KpiRow
            items={[
              {label: 'Blocked orders', value: nf(k.blockedOrders), tone: k.blockedOrders ? 'red' : undefined},
              {label: 'Avg decision time', value: minutesText(k.autoAuditAvgMinutes), hint: 'Last 30 days'},
              {label: 'E-way bills to review', value: nf(k.eWayToReview)},
              {label: 'COA verified', value: pctText(k.coverage.coaVerifiedPct)},
              {label: 'Rx documented', value: pctText(k.coverage.rxDocumentedPct)},
              {label: 'State portal sync', value: <ComingSoon />},
            ]}
          />
        )}
      </Block>
      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.6fr]">
        <FlowCard title="Compliance cases" action={<SearchBox value={q} onChange={setQ} placeholder="Case or order no" className="w-[200px]" />}>
          <div className="mb-3">
            <CountTabs tabs={kpis.data?.tabs ?? [{key: 'PENDING', label: 'Pending'}]} value={status as 'PENDING'} onChange={k => setStatus(k)} />
          </div>
          <RTable head={['Case', 'Customer', 'Products', 'Checks', 'Value', 'SLA', 'Status', '']} minW={920}>
            <Rows s={cases} cols={8} empty="No cases in this state.">
              {rows =>
                rows.map(c => (
                  <tr key={c.id}>
                    <RTd>
                      <p className="font-bold">{c.caseNo}</p>
                      <p className="text-[0.72rem] text-ink-3">{c.orderNo}</p>
                    </RTd>
                    <RTd>{c.customer ?? '—'}</RTd>
                    <RTd className="text-[0.78rem]">
                      {c.skuLabel}
                      <p className="text-[0.7rem] text-ink-3">{nf(c.restrictedCount)} restricted</p>
                    </RTd>
                    <RTd>
                      {c.checksDone}/{c.checksTotal}
                    </RTd>
                    <RTd>{money(c.value)}</RTd>
                    <RTd className={c.overdue ? 'text-red' : ''}>{timeText(c.slaDueAt)}</RTd>
                    <RTd>
                      <Tag tone={CASE_TONE[c.status]}>{label(c.status)}</Tag>
                    </RTd>
                    <RTd>
                      <SmallBtn arrow onClick={() => setOpen(c.id)}>
                        Review
                      </SmallBtn>
                    </RTd>
                  </tr>
                ))
              }
            </Rows>
          </RTable>
          {cases.pager}
        </FlowCard>
        <FlowCard title="Review queue">
          <ul className="divide-y divide-line text-[0.8rem]">
            {queue.rows?.map(i => (
              <li key={`${i.type}-${i.id}`} className="flex items-center gap-2 py-2">
                <Tag tone="grey">{i.type}</Tag>
                <span className="flex-1 truncate font-semibold">{i.refNo}</span>
                <span className="text-[0.72rem] text-ink-3">{label(i.status)}</span>
              </li>
            ))}
            {queue.rows?.length === 0 ? <li className="py-3 text-ink-3">Queue is empty.</li> : null}
            {!queue.rows ? <li className="h-8 animate-pulse rounded bg-muted" /> : null}
          </ul>
          {queue.pager}
        </FlowCard>
      </div>
      {open ? <CaseDrawer id={open} onClose={() => setOpen(null)} onChanged={() => setTick(t => t + 1)} /> : null}
    </>
  );
}

type CaseStep = {kind: 'check'; check: CaseCheck; decision: 'VERIFIED' | 'REJECTED'} | {kind: 'case'; decision: 'APPROVE' | 'HOLD' | 'REJECT'} | {kind: 'note'} | {kind: 'upload'; check: CaseCheck} | {kind: 'waiver'};

function CaseDrawer({id, onClose, onChanged}: {id: string; onClose: () => void; onChanged: () => void}) {
  const can = useCan();
  const me = useMe();
  const review = useCanGlobal()('compliance.review');
  const manage = can('fulfilment.manage');
  const [tick, setTick] = useState(0);
  const reload = () => {
    setTick(t => t + 1);
    onChanged();
  };
  const d = useLoad(sig => repo.caseDetail(id, sig), [id, tick]);
  const evidence = useLoad(sig => repo.caseEvidence(id, sig), [id, tick]);
  const ledger = useLoad(sig => repo.restrictedLedger(id, sig), [id]);
  const inspectors = useLoad(sig => (manage ? repo.inspectors(sig) : Promise.resolve([])), [manage]);
  const orderId = d.data?.orderId;
  const order = useLoad(sig => (orderId ? repo.order(orderId, sig) : Promise.resolve(null)), [orderId]);
  const firstShipment = order.data?.shipments.find(s => s.status !== 'CANCELLED')?.id;
  const docs = useLoad(sig => (firstShipment ? repo.shipmentDocuments(firstShipment, sig) : Promise.resolve(null)), [firstShipment, tick]);
  const [step, setStep] = useState<CaseStep | null>(null);
  const w = useWrite();
  const c = d.data;
  const isOpen = c && (c.status === 'PENDING' || c.status === 'FLAGGED' || c.status === 'ON_HOLD');

  const request = async (check: CaseCheck) => {
    const r = await w.run(key => repo.requestDocument(id, check.id, 'SMS', {idempotencyKey: key}), {reload});
    if (r) toast.success('Document requested', `Sent by ${label(r.deliveredVia)}`);
  };
  const setInspector = async (userId: string) => {
    const r = await w.run(key => repo.setInspector(id, userId || null, {idempotencyKey: key}), {reload});
    if (r) {
      toast.success('Inspector updated');
      reload();
    }
  };

  return (
    <Drawer open onClose={onClose} title={c ? `${c.caseNo} · ${c.orderNo}` : 'Compliance case'} label="FarmX · Compliance review">
      <Block s={d} h="h-64">
        {x => (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Tag tone={CASE_TONE[x.status]}>{label(x.status)}</Tag>
              <Tag tone="grey">{x.chip}</Tag>
              {x.overdue ? <Tag tone="red">Overdue</Tag> : null}
            </div>
            <Facts
              rows={[
                ['Customer', x.customer ?? '—'],
                ['Value', money(x.value)],
                ['Gate', x.gateLabel ?? '—'],
                ['Dispatch cut-off', x.dispatchCutoff ?? '—'],
                ['SLA', timeText(x.slaDueAt)],
                ['Decided', x.decidedAt ? timeText(x.decidedAt) : '—'],
              ]}
            />
            <section>
              <h3 className="mb-2 text-[0.9rem] font-bold">Checklist</h3>
              <ul className="space-y-2">
                {x.checklist.map(ch => (
                  <li key={ch.id} className="rounded-xl border border-line bg-surface px-3 py-2 text-[0.8rem]">
                    <div className="flex items-center gap-2">
                      <span className="flex-1 font-semibold">{ch.label}</span>
                      <Tag tone={CHECK_TONE[ch.status]}>{label(ch.status)}</Tag>
                    </div>
                    <p className="text-[0.72rem] text-ink-3">
                      {ch.documentNo ?? 'No document no'} · {ch.issuerName ?? '—'} · valid until {ch.validUntil ?? '—'} · {ch.documents.length} file(s)
                    </p>
                    {isOpen ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {review && ch.status === 'PENDING' && ch.uploadedBy !== me?.user.id ? (
                          <>
                            <InvBtn variant="orange" onClick={() => setStep({kind: 'check', check: ch, decision: 'VERIFIED'})}>
                              Verify
                            </InvBtn>
                            <InvBtn variant="outline-red" onClick={() => setStep({kind: 'check', check: ch, decision: 'REJECTED'})}>
                              Reject
                            </InvBtn>
                          </>
                        ) : null}
                        {manage && ch.status !== 'VERIFIED' ? (
                          <>
                            <InvBtn onClick={() => setStep({kind: 'upload', check: ch})}>Upload document</InvBtn>
                            <InvBtn onClick={() => request(ch)} disabled={w.busy}>
                              Request from customer
                            </InvBtn>
                          </>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
            {isOpen && review ? (
              <div className="flex flex-wrap gap-2">
                <InvBtn variant="orange" onClick={() => setStep({kind: 'case', decision: 'APPROVE'})} disabled={!x.decision.canApprove}>
                  Approve release
                </InvBtn>
                <InvBtn onClick={() => setStep({kind: 'case', decision: 'HOLD'})}>Hold</InvBtn>
                <InvBtn variant="outline-red" onClick={() => setStep({kind: 'case', decision: 'REJECT'})}>
                  Reject order
                </InvBtn>
                <InvBtn onClick={() => setStep({kind: 'waiver'})}>Waiver</InvBtn>
              </div>
            ) : null}
            {manage ? (
              <FlowField label="Inspector">
                <select value={x.inspector?.userId ?? ''} onChange={e => setInspector(e.target.value)} disabled={w.busy} className={fieldCls}>
                  <option value="">None</option>
                  {(inspectors.data ?? []).map(i => (
                    <option key={i.userId} value={i.userId}>
                      {i.displayName}
                      {i.onDuty ? ' · on duty' : ''}
                    </option>
                  ))}
                </select>
              </FlowField>
            ) : null}
            <section>
              <h3 className="mb-2 text-[0.9rem] font-bold">Restricted products</h3>
              <Block s={ledger} h="h-16">
                {l => (
                  <ul className="space-y-1 text-[0.78rem]">
                    {l.lines.map(r => (
                      <li key={r.lineNo}>
                        {r.name ?? r.sku} · {nf(r.qty)} · {r.drugSchedule ?? r.hazardClass ?? '—'} · lot {r.proposedLot?.batchNo ?? '—'} · <b className={r.status === 'CLEARED' ? 'text-green' : 'text-brand'}>{label(r.status)}</b>
                      </li>
                    ))}
                  </ul>
                )}
              </Block>
            </section>
            <section>
              <h3 className="mb-2 text-[0.9rem] font-bold">Evidence</h3>
              <Block s={evidence} h="h-12">
                {ev => (
                  <ul className="space-y-1 text-[0.78rem]">
                    {ev.map(e => (
                      <li key={e.id}>
                        {label(e.docType)} · {timeText(e.createdAt)}{' '}
                        {e.url ? (
                          <a href={e.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand">
                            Open
                          </a>
                        ) : null}
                      </li>
                    ))}
                    {!ev.length ? <li className="text-ink-3">No evidence yet.</li> : null}
                  </ul>
                )}
              </Block>
            </section>
            <section>
              <h3 className="mb-2 text-[0.9rem] font-bold">Shipment documents</h3>
              <Block s={docs} h="h-12">
                {dd =>
                  dd ? (
                    <Facts
                      rows={[
                        ['Payment', <PrepaidTag key="p" paid={dd.payment.verified} />],
                        ['Invoice', `${label(dd.invoice.status)}${dd.invoice.docNo ? ` · ${dd.invoice.docNo}` : ''}`],
                        ['E-way bill', dd.ewayBill.required ? `${label(dd.ewayBill.status)}${dd.ewayBill.refNo ? ` · ${dd.ewayBill.refNo}` : ''}` : 'Not required'],
                        ['Receipt', <ComingSoon key="r" />],
                      ]}
                    />
                  ) : (
                    <p className="text-[0.8rem] text-ink-3">No live shipment.</p>
                  )
                }
              </Block>
            </section>
            <section>
              <div className="mb-2 flex items-center">
                <h3 className="flex-1 text-[0.9rem] font-bold">Notes</h3>
                <InvBtn onClick={() => setStep({kind: 'note'})}>Add note</InvBtn>
              </div>
              <ul className="space-y-1.5 text-[0.78rem]">
                {x.notes.map(n => (
                  <li key={n.id} className="rounded-lg bg-surface px-3 py-2">
                    {n.body}
                    <p className="text-[0.7rem] text-ink-3">{timeText(n.createdAt)}</p>
                  </li>
                ))}
              </ul>
            </section>
            {step ? <CaseStepDialog step={step} c={x} onClose={() => setStep(null)} onDone={reload} /> : null}
          </div>
        )}
      </Block>
    </Drawer>
  );
}

function CaseStepDialog({step, c, onClose, onDone}: {step: CaseStep; c: CaseDetail; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [file, setFile] = useState<File | null>(null);
  const [docNo, setDocNo] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [authNo, setAuthNo] = useState('');
  const [totp, setTotp] = useState('');
  const finish = (msg: string) => {
    toast.success(msg);
    onDone();
    onClose();
  };
  const go = async (text: string) => {
    const k = {reload: onDone};
    if (step.kind === 'check') {
      const r = await w.run(key => repo.checkDecision(c.id, step.check.id, {decision: step.decision, note: text || null}, {idempotencyKey: key}), k);
      if (r) finish(step.decision === 'VERIFIED' ? 'Check verified' : 'Check rejected');
    } else if (step.kind === 'case') {
      const r = await w.run(key => repo.caseDecision(c.id, {decision: step.decision, note: text || null, expectedVersion: c.version}, {idempotencyKey: key}), k);
      if (r) finish(`Case ${label(step.decision)}`);
    } else if (step.kind === 'note') {
      const r = await w.run(key => repo.addNote(c.id, text, {idempotencyKey: key}), k);
      if (r) finish('Note added');
    } else if (step.kind === 'waiver') {
      const r = await w.run(key => repo.waiver(c.id, {authorizationNo: authNo.trim(), totpCode: totp.trim(), note: text || null}, {idempotencyKey: key}), k);
      if (r) finish('Waiver recorded');
    } else if (step.kind === 'upload' && file) {
      const r = await w.run(async key => {
        const {receipt} = await repo.uploadDocument(file);
        return repo.addDocument(c.id, {checkId: step.check.id, receipt, documentNo: docNo.trim() || null, validUntil: validUntil || null, note: text || null}, {idempotencyKey: key});
      }, k);
      if (r) finish('Document added');
    }
  };
  const needsText = (step.kind === 'check' && step.decision === 'REJECTED') || (step.kind === 'case' && step.decision === 'REJECT') || step.kind === 'note';
  const title = step.kind === 'check' ? `${step.decision === 'VERIFIED' ? 'Verify' : 'Reject'} ${step.check.label}` : step.kind === 'case' ? `${label(step.decision)} case` : step.kind === 'note' ? 'Add note' : step.kind === 'waiver' ? 'Record waiver' : `Upload for ${step.check.label}`;
  if (step.kind === 'upload') {
    return (
      <FieldModal open title={title} sub="PDF or image; it becomes evidence on this case." primary="Upload" onPrimary={() => go('')} onClose={onClose} busy={w.busy} disabled={!file} error={Object.values(w.fieldErrors)[0]}>
        <FlowField label="File" required>
          <input type="file" accept="application/pdf,image/*" onChange={e => setFile(e.target.files?.[0] ?? null)} className={fieldCls} />
        </FlowField>
        <FlowField label="Document number">
          <input value={docNo} onChange={e => setDocNo(e.target.value)} maxLength={60} className={fieldCls} />
        </FlowField>
        <FlowField label="Valid until">
          <input type="date" value={validUntil} onChange={e => setValidUntil(e.target.value)} className={fieldCls} />
        </FlowField>
      </FieldModal>
    );
  }
  return (
    <ReasonDialog
      open
      title={title}
      sub={step.kind === 'case' && step.decision === 'APPROVE' ? 'Releases the order for fulfilment.' : step.kind === 'waiver' ? 'Needs the authorisation number and your 6-digit authenticator code.' : undefined}
      primary={step.kind === 'note' ? 'Add' : 'Confirm'}
      tone={step.kind === 'case' && step.decision === 'REJECT' ? 'red' : 'brand'}
      required={needsText}
      min={step.kind === 'note' ? 2 : 5}
      busy={w.busy}
      disabled={step.kind === 'waiver' && (authNo.trim().length < 3 || !/^\d{6}$/.test(totp.trim()))}
      fieldErrors={w.fieldErrors}
      onClose={onClose}
      onSubmit={go}>
      {step.kind === 'waiver' ? (
        <>
          <FlowField label="Authorisation number" required>
            <input value={authNo} onChange={e => setAuthNo(e.target.value)} maxLength={60} className={fieldCls} />
          </FlowField>
          <FlowField label="Authenticator code" required>
            <input value={totp} onChange={e => setTotp(e.target.value)} inputMode="numeric" maxLength={6} autoComplete="one-time-code" className={fieldCls} />
          </FlowField>
        </>
      ) : null}
    </ReasonDialog>
  );
}

function Payments() {
  const {warehouseId, period} = useDashScope();
  const month = period.to.slice(0, 7);
  const [tab, setTab] = useState<LedgerTab>('all');
  const [q, setQ] = useState('');
  const [cust, setCust] = useState<string | null>(null);
  const kpis = useLoad(sig => repo.paymentsKpis({warehouseId, month}, sig), [warehouseId, month]);
  const sla = useLoad(sig => repo.paymentsSla(month, sig), [month]);
  const filter = {tab, q: q || undefined, warehouseId};
  const ledger = useList((p, sig) => repo.ledger(filter, p, sig), [JSON.stringify(filter)]);
  return (
    <>
      <Block s={kpis} h="h-24">
        {k => (
          <KpiRow
            items={[
              {label: 'Prepaid cleared', value: nf(k.prepaidCleared.orders), hint: money(k.prepaidCleared.value)},
              {label: 'Pending payment', value: nf(k.pendingPayment.orders), hint: money(k.pendingPayment.value)},
              {label: 'Failed / expired', value: nf(k.failedOrExpired)},
              {label: 'Refund claims', value: nf(k.refundClaims.total), hint: `${nf(k.refundClaims.open)} open · ${money(k.refundClaims.refunded)} refunded`},
              {label: 'Clearance rate', value: pctText(k.clearanceRatePct), hint: `${nf(k.customers)} customers`},
              {label: 'Credit', value: <ComingSoon label="Not offered" />},
            ]}
          />
        )}
      </Block>
      <FlowCard
        title={`Prepaid ledger · ${month}`}
        action={
          <span className="flex items-center gap-2">
            <SearchBox value={q} onChange={setQ} placeholder="Order, customer, reference" className="w-[220px]" />
            <FileButton load={() => repo.ledgerCsv(filter)} fallbackName="payments.csv">
              Export CSV
            </FileButton>
          </span>
        }>
        <div className="mb-3">
          <CountTabs tabs={LEDGER_TABS} value={tab} onChange={setTab} />
        </div>
        <RTable head={['Order', 'Customer', 'Amount', 'Payment', 'Reference', 'Refund', 'Placed', '']} minW={980}>
          <Rows s={ledger} cols={8} empty="No orders in this tab.">
            {rows =>
              rows.map(r => (
                <tr key={r.orderId}>
                  <RTd className="font-bold">
                    {r.orderNo ?? '—'} {r.onHold ? <Tag tone="amber">Hold</Tag> : null}
                  </RTd>
                  <RTd>
                    {r.farmName ?? r.customerName ?? '—'}
                    <p className="text-[0.7rem] text-ink-3">{r.customerCode ?? ''}</p>
                  </RTd>
                  <RTd className="font-semibold">{money(r.amount)}</RTd>
                  <RTd>
                    <Tag tone={r.paymentStatus === 'PAID' ? 'green' : r.paymentStatus === 'FAILED' ? 'red' : 'amber'}>{label(r.paymentStatus)}</Tag>
                    <p className="text-[0.7rem] text-ink-3">{r.valuation}</p>
                  </RTd>
                  <RTd className="text-[0.76rem]">{r.reference ?? '—'}</RTd>
                  <RTd>{r.refundStatus === 'NONE' ? '—' : `${label(r.refundStatus)} · ${money(r.refunded)}`}</RTd>
                  <RTd className="whitespace-nowrap">{timeText(r.placedAt)}</RTd>
                  <RTd>
                    {r.userId ? (
                      <SmallBtn arrow onClick={() => setCust(r.userId)}>
                        Customer
                      </SmallBtn>
                    ) : null}
                  </RTd>
                </tr>
              ))
            }
          </Rows>
        </RTable>
        {ledger.pager}
      </FlowCard>
      <FlowCard title="Payment capture (network-wide)">
        <Block s={sla}>
          {s =>
            s.stats ? (
              <Facts
                className="sm:grid-cols-4"
                rows={[
                  ['Captured', `${nf(s.stats.captured)} of ${nf(s.stats.created)}`],
                  ['Capture rate', pctText(s.stats.captureRatePct)],
                  ['Within 5 min', pctText(s.stats.within5MinPct)],
                  ['Avg capture', s.stats.avgCaptureSec === null ? '—' : `${nf(s.stats.avgCaptureSec)} s`],
                ]}
              />
            ) : (
              <ComingSoon label="Payment service unavailable" />
            )
          }
        </Block>
      </FlowCard>
      {cust ? <CustomerDrawer userId={cust} onClose={() => setCust(null)} /> : null}
    </>
  );
}

function CustomerDrawer({userId, onClose}: {userId: string; onClose: () => void}) {
  const c = useLoad(sig => repo.paymentsCustomer(userId, sig), [userId]);
  return (
    <Drawer open onClose={onClose} title={c.data?.farmName ?? c.data?.name ?? 'Customer'} label="FarmX · Customer payments">
      <Block s={c}>
        {x => (
          <div className="space-y-4">
            <Facts
              rows={[
                ['Customer code', x.customerCode ?? '—'],
                ['Terms', 'Prepaid'],
                ['Orders', nf(x.orders)],
                ['Paid orders', nf(x.paidOrders)],
                ['Paid value', money(x.paidValue)],
                ['Refunded', money(x.refundedValue)],
                ['First order', timeText(x.firstOrderAt)],
                ['Last order', timeText(x.lastOrderAt)],
              ]}
            />
            <ul className="space-y-1.5 text-[0.8rem]">
              {x.recentOrders.map(o => (
                <li key={o.orderId} className="flex justify-between rounded-lg bg-surface px-3 py-2">
                  <span>{o.orderNo ?? '—'}</span>
                  <span>
                    {money(o.amount)} · {label(o.paymentStatus)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Block>
    </Drawer>
  );
}
