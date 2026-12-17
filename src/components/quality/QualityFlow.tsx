'use client';
/**
 * Module 09 Quality & Compliance (Prompt 09): flow config + shared pieces for the nine screens.
 * Screens live in ./screens/*; every number comes from quality-service (/v1/quality) or the WMS
 * cold-chain / quarantine / compliance routes. Admin-only and Super-Admin-only actions never render.
 */
import {useState, type ReactNode} from 'react';
import {Download, Search} from 'lucide-react';
import {download} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {type FlowConfig} from '@/components/flow/GuidedFlowKit';
import {Tag} from '@/components/refill/RefillKit';
import {useDashScope} from '@/components/dashboard/useDash';
import {cn} from '@/lib/hooks';
import {toast} from '@/store';
import {useCan, useShellStore} from '@/store/shell';
import type {StatusTone} from '@/types';

/** Figma "Quality & Compliance" guided flow (09 / 1 – 9). */
export const QUALITY_FLOW: FlowConfig = {
  module: 'Quality & Compliance',
  num: '09',
  base: '/quality',
  steps: [
    {slug: '', label: 'Sampling & COA', code: 'W16.01-W16.10'},
    {slug: 'cold-chain', label: 'Cold Chain', code: 'W13.01-W13.08'},
    {slug: 'quarantine', label: 'Quarantine & Expiry', code: 'W14.01-W14.11'},
    {slug: 'recall', label: 'Batch Recall', code: 'W14.06, W14.11'},
    {slug: 'exceptions', label: 'Exceptions & Investigation', code: 'W15.01-W15.08'},
    {slug: 'compliance', label: 'Compliance Dashboard', code: 'W20.01'},
    {slug: 'invoices', label: 'Invoices / E-way Bills', code: 'W20.02-W20.05'},
    {slug: 'licences', label: 'Licences & Prescriptions', code: 'W20.06-W20.07'},
    {slug: 'registers', label: 'Registers & Audit Export', code: 'W20.08-W20.09'},
  ],
  prevOut: {label: 'Transfer Variances', href: '/transfer/variances'},
  nextOut: {label: 'Return Requests', href: '/returns'},
};

/** Permission keys (per warehouse from /me). */
export const QK = {
  view: 'quality.view',
  hold: 'quality.hold_create',
  qa: 'quality.deviation_close',
  coaPublish: 'traceability.coa_publish',
  recall: 'quality.recall_initiate',
  coldView: 'cold_chain.view',
  coldManage: 'cold_chain.manage',
  debitNote: 'receiving.debit_note_manage',
  fulfilment: 'fulfilment.view',
  review: 'compliance.review',
} as const;

/** Scope + key checks. `canGlobal` is a best guess: /me does not mark global grants, so a GLOBAL-only
 * action shows when the user may see all warehouses and holds the key (the server answers 403 otherwise). */
export function useQScope() {
  const s = useDashScope();
  const can = useCan();
  const canSeeAll = useShellStore(st => st.me?.canSeeAll ?? false);
  return {...s, single: !!s.warehouseId, can, canGlobal: (k: string) => canSeeAll && can(k)};
}

const TONE: Record<string, StatusTone> = {
  OPEN: 'orange',
  ACTIVE: 'orange',
  PENDING: 'orange',
  DRAFT: 'blue',
  SUBMITTED: 'orange',
  IN_REVIEW: 'orange',
  UNDER_REVIEW: 'orange',
  INVESTIGATING: 'orange',
  ACKNOWLEDGED: 'blue',
  COLLECTED: 'blue',
  SENT: 'blue',
  AT_LAB: 'blue',
  IN_TRANSIT: 'blue',
  APPROVED: 'green',
  PASSED: 'green',
  PASS: 'green',
  CONFORMS: 'green',
  RELEASED: 'green',
  CLOSED: 'green',
  COMPLETED: 'green',
  VALID: 'green',
  APPLIED: 'green',
  ISSUED: 'green',
  IN_RANGE: 'green',
  OK: 'green',
  REJECTED: 'red',
  FAILED: 'red',
  FAIL: 'red',
  FAILS: 'red',
  EXPIRED: 'red',
  CANCELLED: 'red',
  RECALLED: 'red',
  QUARANTINED: 'red',
  CRITICAL: 'red',
  BREACH: 'red',
  EXCURSION: 'red',
  FLAGGED: 'red',
  DISMISSED: 'blue',
  RETIRED: 'blue',
};
export const humanize = (s: string | null | undefined) => (s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ') : '—');
export const QPill = ({status, label}: {status: string | null | undefined; label?: string | null}) => (status ? <Tag tone={TONE[status] ?? 'blue'}>{label || humanize(status)}</Tag> : <span className="text-ink-3">—</span>);

export const nf = (n: number | null | undefined, digits = 0) => (n === null || n === undefined ? '—' : n.toLocaleString('en-IN', {maximumFractionDigits: digits}));
export const pct = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${n.toLocaleString('en-IN', {maximumFractionDigits: 1})}%`);
export const temp = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${n.toFixed(1)} °C`);
export const dateText = (iso: string | null | undefined, time = false) =>
  iso ? new Date(iso).toLocaleString('en-IN', {day: '2-digit', month: 'short', year: 'numeric', ...(time ? {hour: '2-digit', minute: '2-digit'} : {})}) : '—';
export const paise = (p: number | null | undefined) => (p === null || p === undefined ? '—' : `₹${(p / 100).toLocaleString('en-IN', {maximumFractionDigits: 2})}`);
export const rupees = (v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? '—' : `₹${Number(v).toLocaleString('en-IN', {maximumFractionDigits: 2})}`);

export function Empty({children}: {children: ReactNode}) {
  return <p className="py-6 text-center text-[0.84rem] text-ink-2">{children}</p>;
}
export function Note({children, tone = 'muted'}: {children: ReactNode; tone?: 'muted' | 'orange' | 'red' | 'green' | 'blue'}) {
  const cls = {muted: 'bg-muted text-ink-2', orange: 'bg-orange-soft text-brand', red: 'bg-red-soft text-red', green: 'bg-green-soft text-green', blue: 'bg-blue-soft text-blue'}[tone];
  return <p className={cn('rounded-lg px-3 py-2 text-[0.78rem]', cls)}>{children}</p>;
}

/** Tabs whose value goes to the server. */
export function Tabs<S extends string>({tabs, value, onChange}: {tabs: readonly {key: S; label: string}[]; value: S; onChange: (s: S) => void}) {
  return (
    <div className="mb-3 flex flex-wrap gap-1.5" role="tablist">
      {tabs.map(t => (
        <button
          key={t.key || 'all'}
          type="button"
          role="tab"
          aria-selected={value === t.key}
          onClick={() => onChange(t.key)}
          className={cn('rounded-lg border px-3 py-1.5 text-[0.76rem] font-semibold', value === t.key ? 'border-brand bg-orange-soft text-brand' : 'border-line bg-surface text-ink-2 hover:border-brand')}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Search / lookup box that submits on Enter. */
export function Lookup({placeholder, onSubmit, label, min = 1, initial = ''}: {placeholder: string; onSubmit: (v: string) => void; label: string; min?: number; initial?: string}) {
  const [v, setV] = useState(initial);
  return (
    <form onSubmit={e => (e.preventDefault(), v.trim().length >= min || !v.trim() ? onSubmit(v.trim()) : undefined)} className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2">
      <Search size={13} className="text-ink-3" />
      <input value={v} onChange={e => setV(e.target.value)} placeholder={placeholder} aria-label={label} className="h-8 w-44 bg-transparent text-[0.78rem] outline-none" />
    </form>
  );
}

/** CSV export through the data layer (rate-limited routes: the button stays busy until done). */
export function CsvButton({path, query, name, label = 'Export CSV'}: {path: string; query?: Record<string, string | number | boolean | undefined>; name: string; label?: string}) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await download(path, {query: query as Record<string, string>, fallbackName: name});
        } catch (e) {
          toast.error('Download failed', errorMessage(e));
        } finally {
          setBusy(false);
        }
      }}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[0.76rem] font-semibold shadow-card hover:border-brand disabled:opacity-50">
      <Download size={13} /> {busy ? 'Preparing…' : label}
    </button>
  );
}

export const btn = 'inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-[0.74rem] font-semibold shadow-card hover:border-brand disabled:opacity-50';
export const primary = 'inline-flex h-8 items-center gap-1 rounded-lg bg-brand px-3 text-[0.74rem] font-semibold text-white disabled:opacity-50';

/** Label / value rows for detail modals. */
export function Facts({rows}: {rows: [string, ReactNode][]}) {
  return (
    <dl className="grid gap-x-8 text-[0.82rem] sm:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 border-b border-line py-2.5">
          <dt className="text-ink-2">{k}</dt>
          <dd className="text-right font-semibold">{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
