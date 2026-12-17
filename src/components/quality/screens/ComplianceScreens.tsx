'use client';
/**
 * 09 / 6–9 Compliance Dashboard, Invoices / E-way bills, Licences & Prescriptions, Registers & Audit (D-77 W20,
 * D-78 C48 / N20 / N21 / N22). Read-only screens: compliance case work lives in Order Fulfilment (Prompt 05A),
 * rule edits and inspectors are admin-only, e-way Part-B / extend are dispatch actions.
 */
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {RTable, RTd} from '@/components/refill/RefillKit';
import {ComingSoon, Pager} from '@/components/ui/ApiStates';
import {qualityRepository as R} from '@/repositories/quality.repository';
import {QUALITY_FLOW, QK, useQScope, QPill, Tabs, Lookup, Facts, Note, CsvButton, nf, pct, rupees, dateText, humanize} from '../QualityFlow';
import {DetailModal, KeyList, Loaded, MiniFilter, useKeyset, shortId, todayYmd, addDaysYmd} from './kit';

/* ═══ 09 / 6 Compliance Dashboard ═══ */
export function ComplianceScreen() {
  const s = useQScope();
  const kpis = useLoad(sig => R.complianceKpis(s.warehouseId, {signal: sig}), [s.warehouseId]);
  const [view, setView] = useState<'registry' | 'rules'>('registry');
  return (
    <GFPage cfg={QUALITY_FLOW} slug="compliance" section="Compliance Dashboard" sectionSub="Mandatory documents, prescriptions, COAs and audit readiness.">
      <GFCard title="Compliance coverage">
        <Loaded res={kpis}>
          {k => (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <Coverage label="COA verified" value={k.coverage.coaVerifiedPct} hint="Batches in stock with a valid certificate" />
                <Coverage label="Licences valid" value={k.coverage.licencesValidPct} hint="All buyer licences (network-wide)" />
                <Coverage label="Prescriptions documented" value={k.coverage.rxDocumentedPct} hint="Vet Rx checks, last 90 days" />
              </div>
              <Facts
                rows={[
                  ...k.tabs.map(t => [t.label, nf(t.count)] as [string, string]),
                  ['Blocked orders', nf(k.blockedOrders)],
                  ['E-way bills to review', nf(k.eWayToReview)],
                  ['Average auto-audit time', k.autoAuditAvgMinutes === null ? '—' : `${nf(k.autoAuditAvgMinutes, 1)} min`],
                  ['State portal sync', <ComingSoon key="p" />],
                  ['OCR / WhatsApp', <ComingSoon key="o" />],
                ]}
              />
              <p className="mt-2 text-[0.72rem] text-ink-3">As of {dateText(k.asOf, true)}. Case review happens in Order Fulfilment → Compliance.</p>
            </>
          )}
        </Loaded>
      </GFCard>
      <GFCard title="Rules">
        <Tabs
          tabs={[
            {key: 'registry', label: 'In force'},
            {key: 'rules', label: 'All versions'},
          ]}
          value={view}
          onChange={setView}
        />
        {view === 'registry' ? <Registry /> : <Rules />}
      </GFCard>
    </GFPage>
  );
}

function Coverage({label, value, hint}: {label: string; value: number | null; hint: string}) {
  return (
    <div className="rounded-xl border border-line bg-surface-2 p-3">
      <p className="text-[0.74rem] text-ink-2">{label}</p>
      <p className="mt-0.5 text-[1.4rem] font-bold">{pct(value)}</p>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-green" style={{width: `${Math.min(100, value ?? 0)}%`}} />
      </div>
      <p className="mt-1 text-[0.7rem] text-ink-3">{hint}</p>
    </div>
  );
}

const checksText = (c: string[]) => c.map(humanize).join(', ') || '—';
const appliesText = (a: {drugSchedules?: string[]; antimicrobial?: boolean; vetConsult?: boolean; hazardous?: boolean; hazardClasses?: string[]}) =>
  [
    a.drugSchedules?.length ? `Schedules ${a.drugSchedules.join('/')}` : null,
    a.antimicrobial ? 'Antimicrobial' : null,
    a.vetConsult ? 'Vet consult' : null,
    a.hazardous ? 'Hazardous' : null,
    a.hazardClasses?.length ? `Hazard ${a.hazardClasses.join('/')}` : null,
  ]
    .filter(Boolean)
    .join(' · ') || '—';

function Registry() {
  const res = useLoad(sig => R.registry({signal: sig}), []);
  return (
    <Loaded res={res}>
      {rows =>
        rows.length === 0 ? (
          <Note>No rules in force.</Note>
        ) : (
          <RTable head={['Rule', 'Applies when', 'Required checks', 'Period limit', 'Effective', 'Active']}>
            {rows.map(r => (
              <tr key={r.id}>
                <RTd className="font-semibold">
                  {r.name}{' '}
                  <span className="text-ink-3">
                    {r.ruleKey} v{r.versionNo}
                  </span>
                </RTd>
                <RTd>{appliesText(r.appliesWhen)}</RTd>
                <RTd>{checksText(r.requiredChecks)}</RTd>
                <RTd>{r.periodLimitQty === null ? '—' : nf(r.periodLimitQty)}</RTd>
                <RTd>{dateText(r.effectiveFrom)}</RTd>
                <RTd>{r.isActive ? <QPill status="ACTIVE" /> : <QPill status="RETIRED" label="Switched off" />}</RTd>
              </tr>
            ))}
          </RTable>
        )
      }
    </Loaded>
  );
}

function Rules() {
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const list = useKeyset((cursor, signal) => R.rules({status: status || undefined, cursor}, {signal}), [status]);
  return (
    <>
      <div className="mb-2 flex justify-end">
        <MiniFilter label="Status" value={status} onChange={setStatus} options={[{value: '', label: 'All'}, ...['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED'].map(v => ({value: v, label: humanize(v)}))]} />
      </div>
      <KeyList res={list} empty="No rules.">
        {items => (
          <RTable head={['Rule', 'Version', 'Required checks', 'Effective', 'State']}>
            {items.map(r => (
              <tr key={r.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(r.id)}>
                <RTd className="font-semibold">
                  {r.name} <span className="text-ink-3">{r.ruleKey}</span>
                </RTd>
                <RTd>v{r.versionNo}</RTd>
                <RTd>{checksText(r.requiredChecks)}</RTd>
                <RTd>{dateText(r.effectiveFrom)}</RTd>
                <RTd>
                  <QPill status={r.state === 'IN_FORCE' ? 'ACTIVE' : (r.state ?? r.status)} label={humanize(r.state ?? r.status)} />
                </RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
      {open ? <RuleModal id={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function RuleModal({id, onClose}: {id: string; onClose: () => void}) {
  const res = useLoad(sig => R.rule(id, {signal: sig}), [id]);
  return (
    <DetailModal open title={res.data ? `${res.data.name} v${res.data.versionNo}` : 'Rule'} sub="Rules are edited and approved in the admin panel." onClose={onClose}>
      <Loaded res={res}>
        {r => (
          <Facts
            rows={[
              ['Key', r.ruleKey],
              ['State', humanize(r.state ?? r.status)],
              ['Applies when', appliesText(r.appliesWhen)],
              ['Required checks', checksText(r.requiredChecks)],
              ['Legal basis', r.legalBasis ?? '—'],
              ['Period limit', r.periodLimitQty === null ? '—' : nf(r.periodLimitQty)],
              ['Effective from', dateText(r.effectiveFrom, true)],
              ['Decided', r.decidedAt ? `${dateText(r.decidedAt, true)} · ${r.decisionNote ?? ''}` : '—'],
            ]}
          />
        )}
      </Loaded>
    </DetailModal>
  );
}

/* ═══ 09 / 7 Invoices & E-way bills ═══ */
export function InvoicesScreen() {
  const [view, setView] = useState<'documents' | 'eway'>('documents');
  return (
    <GFPage cfg={QUALITY_FLOW} slug="invoices" section="Invoices & E-way Bills" sectionSub="View automatically generated invoice, delivery challan and applicable e-way bill integration status." sectionSmall>
      <GFCard title="Document register">
        <Tabs
          tabs={[
            {key: 'documents', label: 'All documents'},
            {key: 'eway', label: 'E-way bills'},
          ]}
          value={view}
          onChange={setView}
        />
        {view === 'documents' ? <Documents /> : <EwayBills />}
      </GFCard>
    </GFPage>
  );
}

function Documents() {
  const s = useQScope();
  const [docType, setDocType] = useState('');
  const [status, setStatus] = useState('');
  const [term, setTerm] = useState('');
  const [range, setRange] = useState({
    from: addDaysYmd(todayYmd(), -29),
    to: todayYmd(),
  });
  const list = useKeyset(
    (cursor, signal) =>
      R.documents(
        {
          warehouseId: s.warehouseId,
          docType: docType || undefined,
          status: status || undefined,
          q: term || undefined,
          ...range,
          cursor,
        },
        {signal},
      ),
    [s.warehouseId, docType, status, term, range.from, range.to],
  );
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-end gap-2">
        <MiniFilter
          label="Type"
          value={docType}
          onChange={setDocType}
          options={[
            {value: '', label: 'All types'},
            {value: 'INVOICE', label: 'Invoices'},
            {value: 'CHALLAN', label: 'Delivery challans'},
            {value: 'EWAY_BILL', label: 'E-way bills'},
            {value: 'LR_COPY', label: 'LR copies'},
          ]}
        />
        <MiniFilter
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            {value: '', label: 'Any status'},
            {value: 'ACTIVE', label: 'Active'},
            {value: 'CANCELLED', label: 'Cancelled'},
          ]}
        />
        <input type="date" aria-label="From" value={range.from} onChange={e => setRange(r => ({...r, from: e.target.value}))} className="h-8 rounded-lg border border-line bg-surface px-2 text-[0.76rem]" />
        <input type="date" aria-label="To" value={range.to} onChange={e => setRange(r => ({...r, to: e.target.value}))} className="h-8 rounded-lg border border-line bg-surface px-2 text-[0.76rem]" />
        <Lookup placeholder="Document no." label="Search documents" onSubmit={setTerm} />
      </div>
      <KeyList res={list} empty="No documents in this range.">
        {items => (
          <RTable head={['Document', 'Type', 'Linked to', 'Value', 'Date', 'Status']}>
            {items.map(d => (
              <tr key={`${d.docType}${d.id}`}>
                <RTd className="font-semibold">{d.refNo}</RTd>
                <RTd>{humanize(d.docType)}</RTd>
                <RTd>
                  {humanize(d.link.kind)} {shortId(d.link.id)}
                </RTd>
                <RTd>{rupees(d.value)}</RTd>
                <RTd>{dateText(d.at, true)}</RTd>
                <RTd>
                  <QPill status={d.status} />
                </RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
    </>
  );
}

function EwayBills() {
  const s = useQScope();
  const [status, setStatus] = useState('');
  const [subject, setSubject] = useState('');
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const list = useKeyset(
    (cursor, signal) =>
      R.ewayBills(
        {
          warehouseId: s.warehouseId,
          status: status || undefined,
          subjectType: subject || undefined,
          q: term || undefined,
          cursor,
        },
        {signal},
      ),
    [s.warehouseId, status, subject, term],
  );
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <Tabs
          tabs={[
            {key: '', label: 'All'},
            {key: 'ACTIVE', label: 'Active'},
            {key: 'EXPIRING', label: 'Expiring'},
            {key: 'EXPIRED', label: 'Expired'},
            {key: 'CANCELLED', label: 'Cancelled'},
          ]}
          value={status}
          onChange={setStatus}
        />
        <div className="flex gap-2">
          <MiniFilter
            label="Subject"
            value={subject}
            onChange={setSubject}
            options={[
              {value: '', label: 'All'},
              {value: 'SHIPMENT', label: 'Shipments'},
              {value: 'TRANSFER', label: 'Transfers'},
              {value: 'RTV', label: 'Vendor returns'},
            ]}
          />
          <Lookup placeholder="EWB or document no." label="Search e-way bills" min={2} onSubmit={setTerm} />
        </div>
      </div>
      <KeyList res={list} empty="No e-way bills.">
        {items => (
          <RTable head={['E-way bill', 'For', 'Vehicle', 'Value', 'Valid until', 'Hours left', 'Status']}>
            {items.map(e => (
              <tr key={e.id} className="cursor-pointer hover:bg-muted/40" onClick={() => setOpen(e.id)}>
                <RTd className="font-semibold">{e.ewbNo}</RTd>
                <RTd>
                  {humanize(e.subjectType)} {e.subjectNo}
                </RTd>
                <RTd>{e.vehicleNo ?? '—'}</RTd>
                <RTd>{rupees(e.value)}</RTd>
                <RTd>{dateText(e.validUntil, true)}</RTd>
                <RTd>{e.hoursLeft === null ? '—' : nf(e.hoursLeft, 1)}</RTd>
                <RTd>
                  <QPill status={e.status === 'EXPIRING' ? 'PENDING' : e.status} label={humanize(e.status)} />
                </RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
      {open ? <EwayModal id={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function EwayModal({id, onClose}: {id: string; onClose: () => void}) {
  const res = useLoad(sig => R.ewayBill(id, {signal: sig}), [id]);
  return (
    <DetailModal open title={res.data ? `E-way bill ${res.data.ewbNo}` : 'E-way bill'} sub="Part-B and extensions are recorded at dispatch." onClose={onClose}>
      <Loaded res={res}>
        {e => (
          <>
            <Facts
              rows={[
                ['For', `${humanize(e.subjectType)} ${e.subjectNo}`],
                ['Vehicle', e.vehicleNo ?? '—'],
                ['Value', rupees(e.value)],
                ['Valid until', dateText(e.validUntil, true)],
                ['Status', humanize(e.status)],
                ['Cancel reason', e.cancelReason ?? '—'],
              ]}
            />
            <RTable head={['When', 'Event', 'Vehicle', 'Valid until', 'Place', 'Reason']} minW={620}>
              {(e.history ?? []).map(h => (
                <tr key={h.id}>
                  <RTd>{dateText(h.at, true)}</RTd>
                  <RTd>{humanize(h.kind)}</RTd>
                  <RTd>{h.vehicleNo ?? '—'}</RTd>
                  <RTd>{dateText(h.validUntil, true)}</RTd>
                  <RTd>{h.currentPlace ?? '—'}</RTd>
                  <RTd>{h.reason ?? '—'}</RTd>
                </tr>
              ))}
            </RTable>
          </>
        )}
      </Loaded>
    </DetailModal>
  );
}

/* ═══ 09 / 8 Licences & Prescriptions ═══ */
export function LicencesScreen() {
  const [view, setView] = useState<'rx' | 'licences' | 'ledger'>('rx');
  return (
    <GFPage cfg={QUALITY_FLOW} slug="licences" section="Licences & Prescriptions" sectionSub="Platform-linked veterinarian prescriptions and regulatory validity for dispensed items." sectionSmall>
      <GFCard title="Prescriptions and licences">
        <Tabs
          tabs={[
            {key: 'rx', label: 'Prescriptions'},
            {key: 'licences', label: 'Buyer licences'},
            {key: 'ledger', label: 'Restricted ledger'},
          ]}
          value={view}
          onChange={setView}
        />
        {view === 'rx' ? <Prescriptions /> : view === 'licences' ? <Licences /> : <Ledger />}
      </GFCard>
    </GFPage>
  );
}

function Prescriptions() {
  const s = useQScope();
  const [term, setTerm] = useState('');
  const [validOn, setValidOn] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const res = useLoad(
    sig =>
      R.prescriptions(
        {
          warehouseId: s.warehouseId,
          q: term || undefined,
          validOn: validOn || undefined,
          page,
          limit,
        },
        {signal: sig},
      ),
    [s.warehouseId, term, validOn, page, limit],
  );
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-end gap-2">
        <label className="text-[0.74rem] text-ink-2">
          Valid on <input type="date" value={validOn} onChange={e => (setValidOn(e.target.value), setPage(1))} className="h-8 rounded-lg border border-line bg-surface px-2" />
        </label>
        <Lookup placeholder="Rx no. or doctor" label="Search prescriptions" min={2} onSubmit={v => (setTerm(v), setPage(1))} />
      </div>
      <Loaded res={res}>
        {p =>
          p.items.length === 0 ? (
            <Note>No prescriptions.</Note>
          ) : (
            <>
              <RTable head={['Rx', 'Farm', 'Doctor', 'Product', 'Order / case', 'Valid until', 'Status']}>
                {p.items.map(r => (
                  <tr key={r.id}>
                    <RTd className="font-semibold">{r.rxRef ?? '—'}</RTd>
                    <RTd>{r.farm?.name ?? '—'}</RTd>
                    <RTd>
                      {r.doctorName ?? '—'}
                      {r.doctorRegNo ? <span className="text-ink-3"> · {r.doctorRegNo}</span> : null}
                    </RTd>
                    <RTd>
                      {r.variant?.name ?? '—'}
                      {r.moreLines ? ` +${r.moreLines}` : ''}
                    </RTd>
                    <RTd>
                      {r.orderNo ?? '—'} / {r.caseNo}
                    </RTd>
                    <RTd>{dateText(r.validUntil)}</RTd>
                    <RTd>
                      <QPill status={r.status} />
                    </RTd>
                  </tr>
                ))}
              </RTable>
              <Pager meta={p.meta} page={page} limit={limit} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} loading={res.status === 'loading'} rowsShown={p.items.length} />
            </>
          )
        }
      </Loaded>
    </>
  );
}

function Licences() {
  const s = useQScope();
  const [term, setTerm] = useState('');
  const list = useKeyset((cursor, signal) => R.buyerLicences({q: term || undefined, cursor}, {signal}), [term]);
  if (!s.canGlobal(QK.review)) return <Note tone="orange">Buyer licences need the global compliance review permission.</Note>;
  return (
    <>
      <div className="mb-2 flex justify-end">
        <Lookup placeholder="Licence no." label="Search licences" min={2} onSubmit={setTerm} />
      </div>
      <KeyList res={list} empty="No licences.">
        {items => (
          <RTable head={['Licence', 'Type', 'Issuer', 'Buyer', 'Valid until', 'Verified', 'State']}>
            {items.map(l => (
              <tr key={l.id}>
                <RTd className="font-semibold">{l.licenceNo}</RTd>
                <RTd>{humanize(l.type)}</RTd>
                <RTd>{l.issuerName ?? '—'}</RTd>
                <RTd>{shortId(l.customerUserId)}</RTd>
                <RTd>{dateText(l.validUntil)}</RTd>
                <RTd>{dateText(l.verifiedAt)}</RTd>
                <RTd>
                  <QPill status={l.state} />
                </RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
    </>
  );
}

function Ledger() {
  const s = useQScope();
  const [caseId, setCaseId] = useState('');
  const [term, setTerm] = useState('');
  const cases = useLoad(
    sig =>
      R.cases(
        {
          warehouseId: s.warehouseId,
          q: term || undefined,
          limit: 50,
          page: 1,
        },
        {signal: sig},
      ),
    [s.warehouseId, term],
  );
  const ledger = useLoad(sig => (caseId ? R.restrictedLedger(caseId, {signal: sig}) : Promise.resolve(undefined)), [caseId]);
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-end gap-2">
        <Lookup placeholder="Case no." label="Search cases" onSubmit={setTerm} />
        <MiniFilter
          label="Compliance case"
          value={caseId}
          onChange={setCaseId}
          options={[
            {value: '', label: 'Choose a case'},
            ...(cases.data?.items ?? []).map(c => ({
              value: c.id,
              label: `${c.caseNo} · ${c.orderNo} · ${humanize(c.status)}`,
            })),
          ]}
        />
      </div>
      {!caseId ? (
        <Note>Choose a compliance case to see its restricted lines, proposed lots and the buyer&apos;s 30-day quantity.</Note>
      ) : (
        <Loaded res={ledger}>
          {l => (
            <RTable head={['#', 'Product', 'Schedule', 'Qty', 'Proposed lot', 'Secure zone', `Buyer (${l.periodDays} d)`, 'Status']} minW={900}>
              {l.lines.map(x => (
                <tr key={x.lineNo}>
                  <RTd>{x.lineNo}</RTd>
                  <RTd>
                    {x.name ?? '—'} <span className="text-ink-3">{x.sku}</span>
                  </RTd>
                  <RTd>{[x.drugSchedule, x.antimicrobial ? 'AMR' : null, x.hazardClass].filter(Boolean).join(' · ') || '—'}</RTd>
                  <RTd>{nf(x.qty)}</RTd>
                  <RTd>{x.proposedLot ? `${x.proposedLot.batchNo} · exp ${x.proposedLot.expiryDate ?? '—'}` : '—'}</RTd>
                  <RTd>{x.secureZone ?? '—'}</RTd>
                  <RTd>
                    {nf(x.customerPeriod.qty)} in {nf(x.customerPeriod.orders)} orders
                  </RTd>
                  <RTd>
                    <QPill status={x.status === 'CLEARED' ? 'OK' : 'PENDING'} label={humanize(x.status)} />
                  </RTd>
                </tr>
              ))}
            </RTable>
          )}
        </Loaded>
      )}
    </>
  );
}

/* ═══ 09 / 9 Registers & Audit export ═══ */
export function RegistersScreen() {
  const s = useQScope();
  const [view, setView] = useState<'compliance' | 'quality' | 'registers'>('compliance');
  return (
    <GFPage cfg={QUALITY_FLOW} slug="registers" section="Registers & Audit Export" sectionSub="Read-only track of QC, GRNs, QR generation, operator actions and exceptions." sectionSmall>
      <GFCard
        title="Audit trail"
        action={
          <div className="flex flex-wrap gap-2">
            <CsvButton path={R.complianceCsvPath()} query={{warehouseId: s.warehouseId}} name={`compliance-${todayYmd()}.csv`} label="Compliance cases CSV" />
            {s.warehouseId ? <CsvButton path={R.calibrationRegisterPath()} query={{warehouseId: s.warehouseId}} name={`calibration-register-${todayYmd()}.csv`} label="Calibration register CSV" /> : null}
          </div>
        }>
        <Tabs
          tabs={[
            {key: 'compliance', label: 'Compliance audit'},
            {key: 'quality', label: 'Quality audit'},
            {key: 'registers', label: 'Statutory registers'},
          ]}
          value={view}
          onChange={setView}
        />
        {view === 'compliance' ? (
          <ComplianceAudit />
        ) : view === 'quality' ? (
          <QualityAudit />
        ) : (
          <Note>
            Statutory registers (Form 16 drug register, pesticide stock register) are not available yet. <ComingSoon label="Future" />
          </Note>
        )}
      </GFCard>
    </GFPage>
  );
}

function ComplianceAudit() {
  const s = useQScope();
  const [range, setRange] = useState({
    from: addDaysYmd(todayYmd(), -29),
    to: todayYmd(),
  });
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const res = useLoad(
    sig =>
      R.complianceAudit(
        {
          warehouseId: s.warehouseId,
          ...range,
          entityType: entityType || undefined,
          page,
          limit,
        },
        {signal: sig},
      ),
    [s.warehouseId, range.from, range.to, entityType, page, limit],
  );
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-end gap-2">
        <MiniFilter
          label="Entity"
          value={entityType}
          onChange={v => (setEntityType(v), setPage(1))}
          options={[
            {value: '', label: 'All entities'},
            {value: 'compliance_case', label: 'Cases'},
            {value: 'eway_bill', label: 'E-way bills'},
            {value: 'compliance_rule', label: 'Rules'},
          ]}
        />
        <input type="date" aria-label="From" value={range.from} onChange={e => (setRange(r => ({...r, from: e.target.value})), setPage(1))} className="h-8 rounded-lg border border-line bg-surface px-2 text-[0.76rem]" />
        <input type="date" aria-label="To" value={range.to} onChange={e => (setRange(r => ({...r, to: e.target.value})), setPage(1))} className="h-8 rounded-lg border border-line bg-surface px-2 text-[0.76rem]" />
      </div>
      <Loaded res={res}>
        {p =>
          p.items.length === 0 ? (
            <Note>No audit events in this range.</Note>
          ) : (
            <>
              <RTable head={['When', 'Actor', 'Event', 'Entity', 'Reference', 'Result', 'Reason']}>
                {p.items.map(a => (
                  <tr key={a.id}>
                    <RTd>{dateText(a.at, true)}</RTd>
                    <RTd>{a.actor ? (a.actor.name ?? shortId(a.actor.id)) : 'System'}</RTd>
                    <RTd>{a.event}</RTd>
                    <RTd>{humanize(a.entityType)}</RTd>
                    <RTd>{a.entityRef}</RTd>
                    <RTd>
                      <QPill status={a.result === 'SUCCESS' ? 'OK' : a.result} label={humanize(a.result)} />
                    </RTd>
                    <RTd>{a.reason ?? '—'}</RTd>
                  </tr>
                ))}
              </RTable>
              <Pager meta={p.meta} page={page} limit={limit} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} loading={res.status === 'loading'} rowsShown={p.items.length} />
            </>
          )
        }
      </Loaded>
    </>
  );
}

function QualityAudit() {
  const [targetType, setTargetType] = useState('');
  const list = useKeyset((cursor, signal) => R.qualityAudit({targetType: targetType || undefined, cursor}, {signal}), [targetType]);
  return (
    <>
      <div className="mb-2 flex justify-end">
        <MiniFilter label="Target" value={targetType} onChange={setTargetType} options={[{value: '', label: 'All'}, ...['sample', 'coa', 'batch', 'decision', 'spec', 'lab'].map(v => ({value: v, label: humanize(v)}))]} />
      </div>
      <KeyList res={list} empty="No quality audit events.">
        {items => (
          <RTable head={['When', 'Actor', 'Action', 'Target', 'Reason']}>
            {items.map(a => (
              <tr key={a.id}>
                <RTd>{dateText(a.at, true)}</RTd>
                <RTd>{a.actorUserId ? shortId(a.actorUserId) : humanize(a.actorType)}</RTd>
                <RTd>{a.action}</RTd>
                <RTd>
                  {humanize(a.targetType)} {shortId(a.targetId)}
                </RTd>
                <RTd>{a.reason ?? '—'}</RTd>
              </tr>
            ))}
          </RTable>
        )}
      </KeyList>
    </>
  );
}
