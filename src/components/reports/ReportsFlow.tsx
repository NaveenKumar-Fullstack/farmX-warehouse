'use client';
/**
 * Module 12 Planning & Reports (Prompt 12). Real exports only: each report page lists the panel's CSV exports for
 * its area (filters → server, selected warehouse sent, server filename kept), the async export jobs on Logistics,
 * and a document finder for single-record PDFs on Operational. Forecast / planning / fill rate / OTIF / ETA /
 * schedules have no panel route → Coming-soon chip. No chart is drawn unless a panel route returns the series.
 */
import Link from 'next/link';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {ArrowRight, Download, FileSearch, Loader2} from 'lucide-react';
import {type FlowConfig, GFCard, GFHero, GFPage, GFTabs} from '@/components/flow/GuidedFlowKit';
import {orangeBtn, RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {DashKpis, DashPanel, ModuleDashboard} from '@/components/dashboard/ModuleDashboard';
import {Block, money, nf, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {ApiErrorState, ComingSoon, Pager} from '@/components/ui/ApiStates';
import {saveFile} from '@/api/download';
import {errorMessage, isApiError} from '@/api/errors';
import {useKeyset} from '@/api/useKeyset';
import {useLoad} from '@/api/useOp';
import {cn} from '@/lib/hooks';
import {dashboardRepository} from '@/repositories/dashboard.repository';
import {CSV, DOCS, reportsRepository as repo, type CsvId, type DocId, type ExportJob, type ExportType, type Query} from '@/repositories/reports.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

/** Figma "Planning & Reports" guided flow (12 / 1 – 8). */
export const REPORTS_FLOW: FlowConfig = {
  module: 'Planning & Reports',
  num: '12',
  base: '/reports',
  steps: [
    {slug: '', label: 'Inventory Planning', code: 'W21.01-W21.10'},
    {slug: 'dashboard', label: 'Reports Dashboard', code: 'W24.01'},
    {slug: 'operational', label: 'Operational Reports', code: 'W24.02'},
    {slug: 'inventory', label: 'Inventory Reports', code: 'W24.03'},
    {slug: 'logistics', label: 'Logistics Reports', code: 'W24.04'},
    {slug: 'vendor', label: 'Vendor Reports', code: 'W24.05'},
    {slug: 'finance', label: 'Finance Reports - View', code: 'W24.06'},
    {slug: 'custom', label: 'Custom / Scheduled Reports', code: 'W24.07'},
  ],
  prevOut: {label: 'Vendor Portal Overview', href: '/vendors/portal'},
  nextOut: {label: 'Team & Tasks', href: '/team'},
};

const SUB = 'Filter by warehouse and period, then download the server’s own export. Nothing here is computed in the browser.';
const today = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() + 330 * 60_000 - n * 86_400_000).toISOString().slice(0, 10);
const humanize = (s: string) => (s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ') : s);
const ctl = 'h-9 rounded-lg border border-line bg-surface px-2 text-[0.8rem] outline-none focus:border-brand';

/* ---------------- export registry ---------------- */
type Field = {name: string; label: string; type: 'date' | 'select'; options?: readonly string[]; required?: boolean; init?: () => string};
type Wh = 'optional' | 'required' | 'none';
interface ExportSpec {
  id: CsvId;
  title: string;
  desc: string;
  /** Read key from /me; null = any signed-in user (own activity). */
  perm: string | null;
  wh: Wh;
  fields: Field[];
  file: string;
  limited?: boolean;
}
const FROM: Field = {name: 'from', label: 'From', type: 'date', init: () => daysAgo(29)};
const TO: Field = {name: 'to', label: 'To', type: 'date', init: today};
const req = (f: Field): Field => ({...f, required: true});
const sel = (name: string, label: string, options: readonly string[], init = ''): Field => ({name, label, type: 'select', options, init: () => init});

const EXPORTS: Record<'operational' | 'inventory' | 'logistics' | 'vendor' | 'finance', ExportSpec[]> = {
  operational: [
    {id: 'alerts', title: 'Alerts', desc: 'Warehouse alerts. Resolved alerts need a period of at most 92 days.', perm: 'inventory.view', wh: 'optional', fields: [sel('status', 'Status', ['', 'OPEN', 'ACKNOWLEDGED', 'RESOLVED']), sel('severity', 'Severity', ['', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL']), FROM, TO], file: 'alerts.csv', limited: true},
    {id: 'orders', title: 'Orders in processing', desc: 'Fulfilment orders by stage.', perm: 'fulfilment.view', wh: 'optional', fields: [sel('stage', 'Stage', ['all', 'allocated', 'picking', 'picked', 'packing', 'qc', 'ready'], 'all'), {name: 'date', label: 'Date', type: 'date'}], file: 'orders.csv'},
    {id: 'exceptions', title: 'Fulfilment exceptions', desc: 'Exception register (all statuses when "all").', perm: 'fulfilment.view', wh: 'optional', fields: [sel('status', 'Status', ['all', 'OPEN', 'IN_REVIEW', 'PENDING_APPROVAL', 'RESOLVED', 'CLOSED', 'CANCELLED'], 'all'), FROM, TO], file: 'exceptions.csv'},
    {id: 'exceptionAnalysis', title: 'Exception analysis', desc: 'Exception analysis for a period.', perm: 'fulfilment.view', wh: 'optional', fields: [req(FROM), req(TO)], file: 'exception-analysis.csv', limited: true},
    {id: 'printLog', title: 'Label print log', desc: 'QR / label print and reprint log.', perm: 'inventory.view', wh: 'optional', fields: [req(FROM), req(TO)], file: 'print-log.csv'},
    {id: 'routingRules', title: 'Routing rules', desc: 'Current order-routing rules.', perm: 'fulfilment.view', wh: 'none', fields: [], file: 'routing-rules.csv', limited: true},
    {id: 'complianceCases', title: 'Compliance cases', desc: 'Compliance review cases (this route exports cases, not the audit trail).', perm: 'fulfilment.view', wh: 'optional', fields: [sel('status', 'Status', ['', 'PENDING', 'FLAGGED', 'ON_HOLD', 'APPROVED', 'REJECTED'])], file: 'compliance-cases.csv', limited: true},
    {id: 'myActivity', title: 'My activity log', desc: 'Your own sign-in and action history.', perm: null, wh: 'none', fields: [FROM, TO], file: 'my-activity.csv'},
  ],
  inventory: [
    {id: 'stockRecords', title: 'Stock records', desc: 'Batch-level stock positions.', perm: 'inventory.view', wh: 'optional', fields: [sel('expiry', 'Expiry', ['', 'expired', '30d', '90d', 'later', 'unknown']), sel('ownerType', 'Owner', ['', 'FARMX', 'SOR', 'JIT'])], file: 'stock-records.csv', limited: true},
    {id: 'stockMovements', title: 'Stock movements', desc: 'Every stock movement in the period.', perm: 'inventory.view', wh: 'optional', fields: [sel('direction', 'Direction', ['', 'in', 'out']), FROM, TO], file: 'stock-movements.csv', limited: true},
    {id: 'stockProducts', title: 'Products', desc: 'Product stock summary.', perm: 'inventory.view', wh: 'optional', fields: [sel('tab', 'Stock', ['', 'in', 'low', 'out']), sel('ownerType', 'Owner', ['', 'FARMX', 'SOR', 'JIT'])], file: 'products.csv', limited: true},
    {id: 'atpItems', title: 'Available to promise', desc: 'ATP per item with health.', perm: 'inventory.view', wh: 'optional', fields: [sel('health', 'Health', ['', 'HEALTHY', 'HIGH_DEMAND', 'LOW_BUFFER', 'THROTTLED', 'OUT'])], file: 'atp-items.csv', limited: true},
    {id: 'coldChainReport', title: 'Cold-chain readings report', desc: 'Readings and MKT for one warehouse (at most 92 days).', perm: 'cold_chain.view', wh: 'required', fields: [req(FROM), req(TO)], file: 'coldchain-report.csv'},
    {id: 'calibrationRegister', title: 'Calibration register', desc: 'Sensor calibration register for one warehouse.', perm: 'cold_chain.view', wh: 'required', fields: [], file: 'calibration-register.csv'},
  ],
  logistics: [{id: 'bulkOrders', title: 'Bulk orders manifest', desc: 'Bulk / corridor orders.', perm: 'fulfilment.view', wh: 'optional', fields: [sel('tab', 'Tab', ['all', 'direct', 'ready', 'transit'], 'all')], file: 'bulk-orders.csv', limited: true}],
  vendor: [{id: 'receiving', title: 'Vendor receiving', desc: 'Inbound receivings by vendor for a period.', perm: 'inventory.view', wh: 'optional', fields: [sel('tab', 'Tab', ['pending', 'received', 'variances'], 'received'), req(FROM), req(TO)], file: 'receiving.csv'}],
  finance: [{id: 'paymentsLedger', title: 'Payments ledger', desc: 'Order payments (view only, no payee data).', perm: 'fulfilment.view', wh: 'optional', fields: [sel('tab', 'Tab', ['all', 'paid', 'pending', 'refunds', 'failed', 'held'], 'all'), sel('method', 'Method', ['', 'upi', 'netbanking', 'card', 'wallet', 'emi'])], file: 'payments-ledger.csv', limited: true}],
};

/** Saves a server file under its own name; 429 waits for Retry-After. */
async function save(fn: () => Promise<Parameters<typeof saveFile>[0]>, fallback: string, setCool?: (until: number) => void) {
  try {
    const file = await fn();
    saveFile(file, fallback);
    toast.success('Download started', file.filename ?? fallback);
    return true;
  } catch (e) {
    if (isApiError(e) && e.status === 429) {
      const ms = e.retryAfterMs ?? 60_000;
      setCool?.(Date.now() + ms);
      toast.error('Export limit reached', `Try again in ${Math.ceil(ms / 1000)} s.`);
    } else toast.error('Download failed', errorMessage(e));
    return false;
  }
}

function ExportCard({spec}: {spec: ExportSpec}) {
  const {warehouseId} = useDashScope();
  const [v, setV] = useState<Query>(() => Object.fromEntries(spec.fields.map(f => [f.name, f.init?.() ?? ''])));
  const [busy, setBusy] = useState(false);
  const [cool, setCool] = useState(0);
  useEffect(() => {
    if (!cool) return;
    const t = setTimeout(() => setCool(0), Math.max(0, cool - Date.now()));
    return () => clearTimeout(t);
  }, [cool]);
  const missing = spec.fields.some(f => f.required && !v[f.name]) || (spec.wh === 'required' && !warehouseId);
  const query: Query = {...v, ...(spec.wh !== 'none' && warehouseId ? {warehouseId} : {})};
  return (
    <div className="flex flex-col rounded-[18px] border border-line bg-surface p-4 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <h4 className="text-[0.9rem] font-bold">{spec.title}</h4>
        {spec.limited ? <Tag tone="grey">5 / min</Tag> : null}
      </div>
      <p className="mt-1 text-[0.74rem] text-ink-2">{spec.desc}</p>
      {spec.fields.length ? (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {spec.fields.map(f => (
            <label key={f.name} className="text-[0.7rem] font-semibold text-ink-2">
              {f.label}
              {f.required ? ' *' : ''}
              {f.type === 'date' ? (
                <input type="date" value={v[f.name] ?? ''} max={today()} onChange={e => setV(s => ({...s, [f.name]: e.target.value}))} className={cn(ctl, 'mt-1 w-full')} />
              ) : (
                <select value={v[f.name] ?? ''} onChange={e => setV(s => ({...s, [f.name]: e.target.value}))} className={cn(ctl, 'mt-1 w-full')}>
                  {f.options!.map(o => (
                    <option key={o} value={o}>
                      {o ? humanize(o) : 'Any'}
                    </option>
                  ))}
                </select>
              )}
            </label>
          ))}
        </div>
      ) : null}
      {spec.wh === 'required' && !warehouseId ? <p className="mt-2 text-[0.72rem] text-brand">Pick one warehouse in the top bar for this export.</p> : null}
      <button
        type="button"
        disabled={busy || missing || cool > Date.now()}
        onClick={async () => {
          setBusy(true);
          await save(() => (spec.id === 'routingRules' ? CSV.routingRules() : CSV[spec.id](query)), spec.file, setCool);
          setBusy(false);
        }}
        className="mt-4 inline-flex h-9 items-center justify-center gap-1.5 self-start rounded-lg border border-line bg-surface px-4 text-[0.8rem] font-semibold shadow-card hover:border-brand disabled:opacity-50">
        {busy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} {busy ? 'Preparing…' : cool > Date.now() ? 'Wait…' : 'Download CSV'}
      </button>
    </div>
  );
}

function ExportGrid({specs}: {specs: ExportSpec[]}) {
  const can = useCan();
  const shown = specs.filter(s => s.perm === null || can(s.perm));
  if (!shown.length) return <p className="py-6 text-center text-[0.84rem] text-ink-2">You have no read access to the exports of this area in the selected warehouse.</p>;
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {shown.map(s => (
        <ExportCard key={s.id} spec={s} />
      ))}
    </div>
  );
}

/* ---------------- async exports (POD archive / delivered / fulfilled) ---------------- */
const JOB_TYPES: {key: ExportType; label: string}[] = [
  {key: 'DELIVERED_CSV', label: 'Delivered shipments CSV'},
  {key: 'FULFILLED_CSV', label: 'Fulfilled orders CSV'},
  {key: 'POD_ARCHIVE', label: 'Proof-of-delivery archive'},
];
const JOB_TONE = {QUEUED: 'orange', RUNNING: 'blue', READY: 'green', FAILED: 'red'} as const;

function JobDownload({job}: {job: ExportJob}) {
  const [busy, setBusy] = useState(false);
  if (job.status !== 'READY') return <span className="text-ink-3">—</span>;
  return (
    <SmallBtn
      onClick={async () => {
        if (busy) return;
        setBusy(true);
        await save(() => repo.exportDownload(job.id), `${job.type.toLowerCase()}-${job.id.slice(0, 8)}${job.type === 'POD_ARCHIVE' ? '.zip' : '.csv'}`);
        setBusy(false);
      }}>
      <Download size={13} /> {busy ? 'Preparing…' : 'Download'}
    </SmallBtn>
  );
}

function AsyncExports() {
  const {warehouseId} = useDashScope();
  const w = useWrite();
  const [type, setType] = useState<ExportType>('DELIVERED_CSV');
  const [from, setFrom] = useState(daysAgo(29));
  const [to, setTo] = useState(today());
  const [job, setJob] = useState<ExportJob | null>(null);
  const list = useKeyset((c, sig) => repo.exports(c, {signal: sig}), []);
  const reloadList = useRef(list.reload);
  reloadList.current = list.reload;

  // Poll the job until it is READY or FAILED.
  useEffect(() => {
    if (!job || job.status === 'READY' || job.status === 'FAILED') return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const next = await repo.exportJob(job.id, {signal: ctrl.signal});
        setJob(next);
        if (next.status === 'READY' || next.status === 'FAILED') reloadList.current();
      } catch (e) {
        if (!ctrl.signal.aborted) toast.error('Could not check the export', errorMessage(e));
      }
    }, 3000);
    return () => (clearTimeout(t), ctrl.abort());
  }, [job]);

  return (
    <div className="space-y-4">
      <div className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
        <h4 className="text-[0.9rem] font-bold">Large exports (run on the server)</h4>
        <p className="mt-1 text-[0.74rem] text-ink-2">The server builds these in the background; this page checks every few seconds and offers the file when it is ready.</p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-[0.7rem] font-semibold text-ink-2">
            Export
            <select value={type} onChange={e => setType(e.target.value as ExportType)} className={cn(ctl, 'mt-1 block')}>
              {JOB_TYPES.map(t => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[0.7rem] font-semibold text-ink-2">
            From
            <input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} className={cn(ctl, 'mt-1 block')} />
          </label>
          <label className="text-[0.7rem] font-semibold text-ink-2">
            To
            <input type="date" value={to} max={today()} onChange={e => setTo(e.target.value)} className={cn(ctl, 'mt-1 block')} />
          </label>
          <button
            type="button"
            disabled={w.busy || (!!job && (job.status === 'QUEUED' || job.status === 'RUNNING'))}
            onClick={async () => {
              const created = await w.run(k => repo.createExport(type, {warehouseId, from, to}, k), {success: 'Export started'});
              if (created) {
                setJob(created);
                list.reload();
              }
            }}
            className={orangeBtn}>
            {w.busy ? 'Starting…' : 'Start export'}
          </button>
        </div>
        {job ? (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-muted px-3 py-2 text-[0.8rem]">
            <Tag tone={JOB_TONE[job.status]}>{humanize(job.status)}</Tag>
            <span>{JOB_TYPES.find(t => t.key === job.type)?.label}</span>
            {job.rowCount !== undefined ? <span className="text-ink-2">{job.rowCount.toLocaleString('en-IN')} rows</span> : null}
            {job.status === 'QUEUED' || job.status === 'RUNNING' ? <Loader2 size={14} className="animate-spin text-brand" /> : null}
            {job.error ? <span className="text-red">{job.error}</span> : null}
            <JobDownload job={job} />
          </div>
        ) : null}
      </div>
      <div>
        <h4 className="mb-2 text-[0.86rem] font-bold">Recent exports</h4>
        {list.status === 'error' && !list.items.length ? (
          <ApiErrorState error={list.error} onRetry={list.retry} />
        ) : list.items.length ? (
          <>
            <RTable head={['Export', 'Status', 'Rows', 'Created', 'Completed', '']} minW={720}>
              {list.items.map(j => (
                <tr key={j.id}>
                  <RTd>{JOB_TYPES.find(t => t.key === j.type)?.label ?? j.type}</RTd>
                  <RTd>
                    <Tag tone={JOB_TONE[j.status]}>{humanize(j.status)}</Tag>
                  </RTd>
                  <RTd>{j.rowCount?.toLocaleString('en-IN') ?? '—'}</RTd>
                  <RTd className="whitespace-nowrap">{new Date(j.createdAt).toLocaleString('en-IN')}</RTd>
                  <RTd className="whitespace-nowrap">{j.completedAt ? new Date(j.completedAt).toLocaleString('en-IN') : '—'}</RTd>
                  <RTd>
                    <JobDownload job={j} />
                  </RTd>
                </tr>
              ))}
            </RTable>
            <Pager meta={list.next ? {nextCursor: list.next} : undefined} page={1} limit={20} onLoadMore={() => void list.loadMore()} loading={list.status === 'loading'} />
          </>
        ) : (
          <p className="py-4 text-center text-[0.82rem] text-ink-2">{list.status === 'loading' ? 'Loading…' : 'No exports yet.'}</p>
        )}
      </div>
    </div>
  );
}

/* ---------------- document finder (single-record PDFs) ---------------- */
interface DocSpec {
  id: DocId;
  label: string;
  hint: string;
  perm: string;
  /** Scan kinds accepted for this document; empty = the number itself is the key (gate pass). */
  kinds: string[];
  file: (no: string) => string;
}
const DOC_SPECS: DocSpec[] = [
  {id: 'invoice', label: 'Tax invoice', hint: 'Order or invoice number', perm: 'fulfilment.view', kinds: ['order', 'invoice'], file: n => `invoice-${n}.pdf`},
  {id: 'manifest', label: 'Shipment manifest', hint: 'Order or invoice number', perm: 'fulfilment.view', kinds: ['order', 'invoice'], file: n => `manifest-${n}.pdf`},
  {id: 'weighmentSlip', label: 'Weighment slip', hint: 'Gate entry or gate pass number', perm: 'gate.view', kinds: ['gate_entry', 'gate_pass'], file: n => `weighment-${n}.pdf`},
  {id: 'gatePass', label: 'Gate pass', hint: 'Gate pass number', perm: 'gate.view', kinds: [], file: n => `gate-pass-${n}.pdf`},
  {id: 'grn', label: 'GRN', hint: 'Receiving number (RCV-…)', perm: 'inventory.view', kinds: ['receiving'], file: n => `grn-${n}.pdf`},
  {id: 'debitNote', label: 'Debit note', hint: 'Receiving number (RCV-…) of the debit note', perm: 'inventory.view', kinds: ['receiving'], file: n => `debit-note-${n}.pdf`},
  {id: 'po', label: 'Purchase order', hint: 'Restock request or PO number', perm: 'inventory.view', kinds: ['restock', 'po'], file: n => `po-${n}.pdf`},
];

function DocumentFinder() {
  const can = useCan();
  const specs = DOC_SPECS.filter(d => can(d.perm));
  const [docId, setDocId] = useState<DocId>(specs[0]?.id ?? 'invoice');
  const [no, setNo] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [notes, setNotes] = useState<{id: string; dnNo: string; status: string}[] | null>(null);
  const spec = specs.find(d => d.id === docId) ?? specs[0];
  if (!spec) return null;

  const find = async () => {
    const code = no.trim();
    if (!code) return;
    setBusy(true);
    setMsg(null);
    setNotes(null);
    try {
      if (!spec.kinds.length) {
        await save(() => DOCS[spec.id](code), spec.file(code));
        return;
      }
      const hit = await repo.scan(code);
      if (hit.kind === 'label' || !spec.kinds.includes(hit.kind)) {
        setMsg(`“${code}” is not a ${spec.hint.toLowerCase()}.`);
        return;
      }
      const id = (hit as {id: string}).id;
      if (spec.id === 'debitNote') {
        const page = await repo.debitNotesOf(id);
        if (!page.items.length) setMsg('This receiving has no debit note.');
        else setNotes(page.items);
        return;
      }
      await save(() => DOCS[spec.id](id), spec.file(code));
    } catch (e) {
      setMsg(isApiError(e) && e.status === 404 ? `No document found for “${code}”.` : errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
      <h4 className="flex items-center gap-1.5 text-[0.9rem] font-bold">
        <FileSearch size={15} className="text-brand" /> Document finder
      </h4>
      <p className="mt-1 text-[0.74rem] text-ink-2">Type a document number; the server finds the record and the PDF downloads.</p>
      <form onSubmit={e => (e.preventDefault(), void find())} className="mt-3 flex flex-wrap items-end gap-2">
        <label className="text-[0.7rem] font-semibold text-ink-2">
          Document
          <select value={spec.id} onChange={e => (setDocId(e.target.value as DocId), setMsg(null), setNotes(null))} className={cn(ctl, 'mt-1 block')}>
            {specs.map(d => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[0.7rem] font-semibold text-ink-2">
          {spec.hint}
          <input value={no} onChange={e => setNo(e.target.value)} maxLength={60} className={cn(ctl, 'mt-1 block w-60')} />
        </label>
        <button type="submit" disabled={busy || !no.trim()} className={orangeBtn}>
          {busy ? 'Finding…' : 'Find & download'}
        </button>
      </form>
      {msg ? <p className="mt-2 text-[0.76rem] text-red">{msg}</p> : null}
      {notes ? (
        <ul className="mt-3 space-y-1.5">
          {notes.map(n => (
            <li key={n.id} className="flex items-center gap-3 text-[0.8rem]">
              <b>{n.dnNo}</b> <Tag tone="grey">{humanize(n.status)}</Tag>
              <SmallBtn onClick={() => void save(() => DOCS.debitNote(n.id), `${n.dnNo}.pdf`)}>
                <Download size={13} /> PDF
              </SmallBtn>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* ---------------- shared bits ---------------- */
function FutureBlock({title, children}: {title: string; children?: ReactNode}) {
  return (
    <div className="grid min-h-[170px] place-items-center rounded-[18px] border border-dashed border-line bg-muted/40 p-6 text-center">
      <div>
        <ComingSoon />
        <p className="mt-2 text-[0.84rem] font-semibold">{title}</p>
        {children ? <p className="mt-1 text-[0.74rem] text-ink-2">{children}</p> : null}
      </div>
    </div>
  );
}

function Hero() {
  return (
    <>
      <GFHero module="Planning & Reports" title="Planning & Reports" subtitle="Live exports per area, warehouse throughput, and links to each module’s analytics." />
      <GFTabs cfg={REPORTS_FLOW} />
    </>
  );
}

/* ---------------- 12 / 1 Inventory Planning (Future) ---------------- */
export function PlanningScreen() {
  return (
    <GFPage cfg={REPORTS_FLOW} slug="" hero={<Hero />}>
      <div className="grid gap-3 xl:grid-cols-[0.75fr_1.25fr]">
        <GFCard title="Forecast by SKU">
          <FutureBlock title="Demand forecast">No forecasting route exists for the warehouse yet.</FutureBlock>
        </GFCard>
        <GFCard title="Inventory movement classification">
          <FutureBlock title="Movement classes and planning cycle">Fast / slow / dead stock classes come from inventory planning, which has no panel route yet.</FutureBlock>
          <p className="mt-3 text-[0.74rem] text-ink-2">
            Velocity per product is shown today on{' '}
            <Link href="/in-stock" className="font-semibold text-brand hover:underline">
              Stock overview
            </Link>
            .
          </p>
        </GFCard>
      </div>
    </GFPage>
  );
}

/* ---------------- 12 / 2 Reports Dashboard ---------------- */
function Throughput() {
  const {warehouseId, period} = useDashScope();
  const res = useLoad(sig => repo.movementTrend({warehouseId, from: period.from, to: period.to}, {signal: sig}), [warehouseId, period.from, period.to]);
  if (res.status === 'error') return <ApiErrorState error={res.error} onRetry={res.retry} />;
  const s = res.data?.series ?? [];
  if (!res.data) return <p className="py-10 text-center text-[0.8rem] text-ink-3">Loading…</p>;
  if (!s.some(d => d.inbound || d.outbound)) return <p className="py-10 text-center text-[0.8rem] text-ink-3">No movements in this period.</p>;
  const max = Math.max(1, ...s.flatMap(d => [d.inbound, d.outbound]));
  return (
    <div>
      <div className="flex items-end gap-[3%]" style={{height: 140}} role="img" aria-label="Inbound and outbound units per day">
        {s.map(d => (
          <div key={d.day} className="flex h-full flex-1 items-end gap-[6%]">
            <span className="flex-1 rounded-t-[3px] bg-[#ff6a1f]" style={{height: `${(d.inbound / max) * 100}%`}} title={`${d.day} inbound ${d.inbound}`} />
            <span className="flex-1 rounded-t-[3px] bg-[#ffa66e]" style={{height: `${(d.outbound / max) * 100}%`}} title={`${d.day} outbound ${d.outbound}`} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[0.66rem] text-ink-3">
        <span>{s[0]!.day}</span>
        <span>{s.at(-1)!.day}</span>
      </div>
      <p className="mt-2 text-[0.74rem] text-ink-2">
        In <b>{res.data.totals.inbound.toLocaleString('en-IN')}</b> · Out <b>{res.data.totals.outbound.toLocaleString('en-IN')}</b> units
      </p>
    </div>
  );
}

export function ReportsDashboardScreen() {
  const can = useCan();
  const {warehouseId, period} = useDashScope();
  const [tick, setTick] = useState(0);
  const kpis = useLoad(sig => dashboardRepository.kpis({warehouseId, from: period.from, to: period.to}, {signal: sig}), [warehouseId, period.from, period.to, tick]);
  const areas = [
    {label: 'Stock and ownership', href: '/in-stock', perm: 'inventory.view'},
    {label: 'Order performance', href: '/dashboard/sla', perm: 'fulfilment.view'},
    {label: 'Transfers and variances', href: '/transfer', perm: 'inventory.view'},
    {label: 'Returns and reasons', href: '/returns/dashboard', perm: 'returns.view'},
    {label: 'Samples and quarantine', href: '/quality/dashboard', perm: 'quality.view'},
  ].filter(l => can(l.perm));
  return (
    <ModuleDashboard module="Planning & Reports" title="Planning & Reports" subtitle="Key warehouse numbers, and every export you can download." onRefresh={() => setTick(n => n + 1)}>
      <Block s={kpis} h="h-36">
        {k => (
          <DashKpis
            items={[
              {label: 'Stock on hand', value: nf(k.onHand.value), hint: 'Units in the warehouse', icon: 'boxes', tone: 'orange', href: '/reports/inventory'},
              {label: 'Stock value', value: money(k.stockValue.amount), hint: {SELLING: 'At selling price', MRP: 'At MRP', MIXED: 'Selling price or MRP'}[k.stockValue.basis], icon: 'receipt', tone: 'blue', href: '/in-stock/ownership'},
              {label: 'New orders', value: nf(k.newOrders.value), hint: `${nf(k.ordersInProcess.value)} in process`, icon: 'cart', tone: 'green', href: '/reports/operational'},
              {label: 'Ready to dispatch', value: nf(k.dispatchReady.value), hint: 'Waiting for a trip', icon: 'truck', tone: 'amber', href: '/reports/logistics'},
            ]}
          />
        )}
      </Block>
      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <DashPanel title="Units in and out" note="per day">
          {can('inventory.view') ? <Throughput key={tick} /> : <p className="py-8 text-center text-[0.92rem] text-ink-3">Your role can’t see stock movements.</p>}
        </DashPanel>
        <DashPanel title="Analytics by area">
          <ul className="divide-y divide-line">
            {areas.map(l => (
              <li key={l.href}>
                <Link href={l.href} className="group flex min-h-11 items-center justify-between text-[0.98rem] font-medium hover:text-brand">
                  {l.label} <ArrowRight size={15} className="text-ink-3 transition group-hover:translate-x-0.5 group-hover:text-brand" />
                </Link>
              </li>
            ))}
          </ul>
        </DashPanel>
      </div>
    </ModuleDashboard>
  );
}

/* ---------------- 12 / 3 – 6 Operational / Inventory / Logistics / Vendor ---------------- */
const TITLES = {operational: 'Operational Reports', inventory: 'Inventory Reports', logistics: 'Logistics Reports', vendor: 'Vendor Reports'} as const;

export function ReportScreen({slug}: {slug: 'operational' | 'inventory' | 'logistics' | 'vendor'}) {
  const can = useCan();
  return (
    <GFPage cfg={REPORTS_FLOW} slug={slug} section={TITLES[slug]} sectionSub={SUB}>
      <GFCard title="Exports">
        <ExportGrid specs={EXPORTS[slug]} />
      </GFCard>
      {slug === 'logistics' && can('fulfilment.view') ? (
        <GFCard title="Delivery exports">
          <AsyncExports />
        </GFCard>
      ) : null}
      {slug === 'operational' ? (
        <GFCard title="Documents">
          <DocumentFinder />
        </GFCard>
      ) : null}
      {slug === 'vendor' ? (
        <p className="text-[0.76rem] text-ink-2">
          Vendor scorecards, SOR ageing and returns to vendor live in{' '}
          <Link href="/vendors" className="font-semibold text-brand hover:underline">
            Vendor &amp; Settlement
          </Link>
          .
        </p>
      ) : null}
    </GFPage>
  );
}

/* ---------------- 12 / 7 & 8 Finance Reports - View / Custom & Scheduled ---------------- */
export function ScheduleScreen({slug}: {slug: 'finance' | 'custom'}) {
  return (
    <GFPage cfg={REPORTS_FLOW} slug={slug} section={slug === 'finance' ? 'Finance Reports - View' : 'Custom / Scheduled Reports'} sectionSub={slug === 'finance' ? 'Read-only finance exports. Settlement and payables stay with Finance.' : 'Custom report builder and scheduled distribution.'}>
      {slug === 'finance' ? (
        <GFCard title="Exports">
          <ExportGrid specs={EXPORTS.finance} />
        </GFCard>
      ) : null}
      <GFCard title={slug === 'finance' ? 'Report schedule' : 'Configure report'}>
        <FutureBlock title={slug === 'finance' ? 'Scheduled finance reports' : 'Custom reports'}>There is no report-schedule route yet; reports cannot be saved or sent from the warehouse panel.</FutureBlock>
      </GFCard>
      {slug === 'custom' ? (
        <GFCard title="Scheduled reports">
          <FutureBlock title="Scheduled reports">Schedules and recipients will appear here once the backend offers them.</FutureBlock>
        </GFCard>
      ) : null}
    </GFPage>
  );
}
