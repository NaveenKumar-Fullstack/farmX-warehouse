'use client';
/**
 * Live building blocks of the Picking & Packing screens: the task / shipment id from the URL, choosers of real
 * rows when there is none, step navigation that keeps the id, scan box, evidence upload and product image.
 * Pick screens use `?task=<task id>` (plus `&line=<allocation id>`), pack screens `?shipment=<shipment id>`;
 * each side also accepts the other id.
 */
import Link from 'next/link';
import {usePathname, useRouter, useSearchParams} from 'next/navigation';
import {Fragment, Suspense, useEffect, useRef, useState, type ReactNode} from 'react';
import {AlertTriangle, ArrowRight, Check, Loader2, Package, Paperclip, ScanLine, X} from 'lucide-react';
import {errorMessage, isApiError} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {StageTag} from '@/components/fulfilment/FlowKit';
import {SearchBox, useList} from '@/components/fulfilment/FlowScreens';
import {ApiErrorState, EmptyState, PageSkeleton} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {fulfilmentFlowRepository as flow} from '@/repositories/fulfilment-flow.repository';
import type {PriorityBand, ProcessingStage, ShipmentPriority, ShipmentStatus, TaskStatus} from '@/repositories/fulfilment-flow.types';
import {pickPackPickingRepository, type PickLine} from '@/repositories/pickpack-picking.repository';
import {pickVerifyRepository} from '@/repositories/pickpack-verify.repository';
import {toast} from '@/store';
import type {StatusTone} from '@/types';
import {PCard, PP, PTag, pbtn} from './PickKit';

/* ------------------------------ ids in the URL ------------------------------ */

export interface FloorIds {
  task?: string;
  shipment?: string;
  line?: string;
}
export function floorHref(path: string, ids: FloorIds): string {
  const q = new URLSearchParams();
  if (ids.task) q.set('task', ids.task);
  if (ids.shipment) q.set('shipment', ids.shipment);
  if (ids.line) q.set('line', ids.line);
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}
function useFloorIds(): FloorIds {
  const p = useSearchParams();
  return {task: p.get('task') || undefined, shipment: p.get('shipment') || undefined, line: p.get('line') || undefined};
}
function Ids({children}: {children: (ids: FloorIds) => ReactNode}) {
  const ids = useFloorIds();
  // A new task or shipment starts with a fresh screen (no data of the previous one).
  return <Fragment key={`${ids.task ?? ''}|${ids.shipment ?? ''}`}>{children(ids)}</Fragment>;
}
/** Reads the ids (inside Suspense, as useSearchParams needs) and renders the screen with them. */
export function WithIds({children}: {children: (ids: FloorIds) => ReactNode}) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Ids>{children}</Ids>
    </Suspense>
  );
}

/* ------------------------------ data of one task ------------------------------ */

export interface PickWork {
  taskId: string | null;
  taskNo: string | null;
  taskStatus: TaskStatus | null;
  assigneeUserId: string | null;
  deadlineAt: string | null;
  shipmentId: string;
  shipmentNo: string;
  shipmentStatus: ShipmentStatus;
  priority: ShipmentPriority;
  holdActive: boolean;
  lines: PickLine[];
  units: number;
  picked: number;
}
/** The pick lines of `?task=` in walking order, or of `?shipment=` in line order. */
export function usePickWork(ids: FloorIds) {
  return useLoad<PickWork | null>(
    async sig => {
      if (ids.task) {
        const d = await pickPackPickingRepository.pickLines(ids.task, sig);
        return {taskId: d.taskId, taskNo: d.taskNo, taskStatus: d.status, assigneeUserId: d.assigneeUserId, deadlineAt: d.deadlineAt, shipmentId: d.shipmentId, shipmentNo: d.shipmentNo, shipmentStatus: d.shipmentStatus, priority: d.priority, holdActive: d.holdActive, lines: d.lines, units: d.totals.units, picked: d.totals.picked};
      }
      if (!ids.shipment) return null;
      const d = await flow.pickPlan(ids.shipment, sig);
      const lines = d.lines.map(l => ({...l, binId: l.bin?.id ?? null, remaining: l.qty - l.picked}));
      return {taskId: null, taskNo: null, taskStatus: null, assigneeUserId: null, deadlineAt: d.deadlineAt, shipmentId: d.shipmentId, shipmentNo: d.shipmentNo, shipmentStatus: d.status, priority: d.priority, holdActive: d.holdActive, lines, units: lines.reduce((n, l) => n + l.qty, 0), picked: lines.reduce((n, l) => n + l.picked, 0)};
    },
    [ids.task, ids.shipment],
  );
}
/** The shipment id of `?shipment=`, or of the task in `?task=`. */
export function useShipmentId(ids: FloorIds) {
  return useLoad<string | null>(async sig => ids.shipment ?? (ids.task ? (await flow.task(ids.task, sig)).shipmentId : null), [ids.task, ids.shipment]);
}

/* ------------------------------ status helpers ------------------------------ */

export const PICKABLE: readonly string[] = ['ALLOCATED', 'ASSIGNED', 'PICKING'];
/** Where a shipment is worked on next. */
export function nextStep(status: ShipmentStatus | string | null): {label: string; path: string} {
  if (status === 'ALLOCATED' || status === 'ASSIGNED') return {label: 'Start', path: PP.bin};
  if (status === 'PICKING') return {label: 'Resume', path: PP.scan};
  if (status === 'PACKING') return {label: 'Pack', path: PP.station};
  if (status === 'QC' || status === 'READY_TO_DISPATCH') return {label: 'Dispatch', path: PP.handover};
  return {label: 'View', path: PP.review};
}
const BAND: Record<string, StatusTone> = {URGENT: 'red', HIGH: 'amber', STANDARD: 'grey'};
export const BandTag = ({band}: {band: PriorityBand}) => <PTag tone={BAND[band] ?? 'grey'}>{label(band)}</PTag>;
export const dayText = (d: string | null | undefined) => (d ? new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC'}) : '—');
const EXP: Record<string, StatusTone> = {RED: 'red', AMBER: 'amber', GREEN: 'green', GREY: 'grey'};
export const ExpiryTag = ({line}: {line: Pick<PickLine, 'expiryColour' | 'daysLeft'>}) => (line.daysLeft === null ? null : <PTag tone={EXP[line.expiryColour] ?? 'grey'}>{line.daysLeft < 0 ? 'Expired' : `${nf(line.daysLeft)} days left`}</PTag>);

/** 409 / 412 / 422 answers shown with the backend's own words; `reload` refreshes the screen. Use as useWrite's onError. */
export const refused = (title: string, reload?: () => void) => (e: unknown) => {
  if (!isApiError(e) || e.outcomeUnknown || ![409, 412, 422].includes(e.status)) return false;
  toast.error(title, e.issues[0]?.message ?? errorMessage(e));
  if (e.status !== 422) reload?.();
  return true;
};

/** Small button (table rows, notices). */
export const sbtn = (v: Parameters<typeof pbtn>[0], cls?: string) => pbtn(v, cn('h-9! px-4! text-[0.82rem]!', cls));

/* ------------------------------ navigation ------------------------------ */

const TABS = [
  {label: 'Picking Queue', href: PP.queue, also: [PP.bin]},
  {label: 'Scan & Verify', href: PP.scan, also: [PP.verify]},
  {label: 'Weight Check', href: PP.weight, also: []},
  {label: 'Picking Review', href: PP.review, also: []},
  {label: 'Exceptions', href: PP.exceptions, also: []},
] as const;
/** Picking sub-tabs; the current task / shipment stays in the link. */
export function FloorTabs({ids = {}}: {ids?: FloorIds}) {
  const path = usePathname();
  return (
    <nav aria-label="Picking steps" className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5 shadow-card">
      {TABS.map(t => {
        const on = path === t.href || (t.also as readonly string[]).includes(path);
        return (
          <Link key={t.href} href={t.href === PP.queue ? t.href : floorHref(t.href, {task: ids.task, shipment: ids.shipment})} aria-current={on ? 'page' : undefined} className={cn('shrink-0 rounded-xl px-5 py-2.5 text-[0.84rem] font-medium transition', on ? 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white shadow-[0_8px_18px_-10px_#ff5a14]' : 'text-ink-2 hover:bg-muted hover:text-ink')}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

const STEPS = [
  {label: 'Pack items', href: PP.station},
  {label: 'QC & seal verification', href: PP.qc},
  {label: 'Ready for dispatch', href: PP.handover},
] as const;
/** Packing stepper; `step` is the screen (1-based), the shipment stays in the link. */
export function PackSteps({step, ids}: {step: 1 | 2 | 3; ids: FloorIds}) {
  return (
    <nav aria-label="Packing progress" className="no-scrollbar overflow-x-auto rounded-[20px] border border-line bg-surface px-5 py-4 shadow-card">
      <ol className="mx-auto flex w-max items-center gap-4">
        {STEPS.map((s, i) => {
          const n = i + 1;
          return (
            <li key={s.href} className="flex items-center gap-4">
              {i ? <span className={cn('h-px w-8 sm:w-14', n <= step ? 'bg-brand' : 'bg-line-strong')} /> : null}
              <Link href={floorHref(s.href, {task: ids.task, shipment: ids.shipment})} aria-current={n === step ? 'step' : undefined} className="flex items-center gap-2.5">
                <span className={cn('grid size-7 shrink-0 place-items-center rounded-full text-[0.8rem] font-bold', n === step ? 'bg-brand text-white' : n < step ? 'bg-orange-soft text-brand ring-1 ring-brand/40' : 'bg-muted text-ink-2')}>{n < step ? <Check size={14} strokeWidth={3} /> : n}</span>
                <span className={cn('text-[0.92rem] whitespace-nowrap', n <= step ? 'font-semibold text-brand' : 'text-ink-2')}>{s.label}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/* ------------------------------ choosers ------------------------------ */

function ChooserBody<T>({list, empty, emptyBody, children}: {list: {status: string; rows?: T[]; error?: unknown; retry: () => void}; empty: string; emptyBody: string; children: (rows: T[]) => ReactNode}) {
  if (list.status === 'error' && !list.rows) return <ApiErrorState error={list.error} onRetry={list.retry} className="border-0! shadow-none!" />;
  if (!list.rows)
    return (
      <div className="space-y-2" aria-busy="true">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="h-14 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    );
  if (!list.rows.length) return <EmptyState title={empty} body={emptyBody} />;
  return <ul className="divide-y divide-line">{children(list.rows)}</ul>;
}
const rowBtn = 'flex w-full min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-xl px-2 py-3 text-left transition hover:bg-muted';

/** Open pick tasks of the warehouse in scope; choosing one puts its id in the URL of this screen. */
export function TaskPicker() {
  const router = useRouter();
  const path = usePathname();
  const {warehouseId} = useDashScope();
  const [q, setQ] = useState('');
  const list = useList((p, sig) => flow.tasks({warehouseId, q: q || undefined}, p.cursor, sig), [warehouseId, q], 'cursor');
  return (
    <PCard title="Choose a picking task" sub="Open a task to continue on this screen." action={<SearchBox value={q} onChange={setQ} placeholder="Task or shipment no" className="w-full sm:w-[260px]" />}>
      <ChooserBody list={list} empty={q ? 'No matching task' : 'No open picking task'} emptyBody={q ? 'Check the number, or clear the search.' : 'Tasks appear here once an order is allocated and assigned.'}>
        {rows =>
          rows.map(t => (
            <li key={t.id}>
              <button type="button" onClick={() => router.push(floorHref(path, {task: t.id}))} className={rowBtn}>
                <span className="min-w-0 flex-[1_1_180px]">
                  <span className="block truncate text-[0.9rem] font-bold">{t.taskNo}</span>
                  <span className="block truncate text-[0.78rem] text-ink-2">{[t.orderNo, t.shipmentNo].filter(Boolean).join(' · ') || '—'}</span>
                </span>
                <span className="min-w-0 flex-[1_1_180px]">
                  <span className="block truncate text-[0.84rem]">{t.linesSummary ?? '—'}</span>
                  <span className="block truncate text-[0.76rem] text-ink-3">{t.assignee?.name ?? (t.assigneeUserId ? 'Assigned' : 'No picker yet')}</span>
                </span>
                {t.shipmentStatus ? <StageTag stage={t.shipmentStatus} /> : null}
                <ArrowRight size={16} className="shrink-0 text-brand" />
              </button>
            </li>
          ))
        }
      </ChooserBody>
      {list.pager}
    </PCard>
  );
}

/** Shipments of one stage; choosing one puts its id in the URL of this screen. */
export function ShipmentPicker({stage, title = 'Choose a shipment', empty = 'No shipment at this step'}: {stage: ProcessingStage; title?: string; empty?: string}) {
  const router = useRouter();
  const path = usePathname();
  const {warehouseId} = useDashScope();
  const [q, setQ] = useState('');
  const list = useList((p, sig) => flow.processing({stage, warehouseId, q: q || undefined}, p, sig), [stage, warehouseId, q]);
  return (
    <PCard title={title} sub="Open a shipment to continue on this screen." action={<SearchBox value={q} onChange={setQ} placeholder="Order or shipment no" className="w-full sm:w-[260px]" />}>
      <ChooserBody list={list} empty={q ? 'No matching shipment' : empty} emptyBody={q ? 'Check the number, or clear the search.' : 'Shipments appear here when the step before is completed.'}>
        {rows =>
          rows.map(r => (
            <li key={r.shipmentId}>
              <button type="button" onClick={() => router.push(floorHref(path, {shipment: r.shipmentId}))} className={rowBtn}>
                <span className="min-w-0 flex-[1_1_180px]">
                  <span className="block truncate text-[0.9rem] font-bold">{r.orderNo}</span>
                  <span className="block truncate text-[0.78rem] text-ink-2">{r.shipmentNo}</span>
                </span>
                <span className="min-w-0 flex-[1_1_180px]">
                  <span className="block truncate text-[0.84rem]">{r.customer.name ?? '—'}</span>
                  <span className="block text-[0.76rem] text-ink-3">
                    {nf(r.skuCount)} SKU · {nf(r.units)} units · due {timeText(r.slaDueAt)}
                  </span>
                </span>
                <StageTag stage={r.status} />
                <ArrowRight size={16} className="shrink-0 text-brand" />
              </button>
            </li>
          ))
        }
      </ChooserBody>
      {list.rows?.length ? list.pager : null}
    </PCard>
  );
}

/** No id → `chooser`; else loading, error (403 → no access) or the screen. */
export function Gate<T>({s, has, chooser, children}: {s: {status: string; data?: T | null; error?: unknown; retry: () => void}; has: boolean; chooser: ReactNode; children: (d: T) => ReactNode}) {
  if (!has) return <>{chooser}</>;
  if (s.data) return <>{children(s.data)}</>;
  if (s.status === 'error') return <ApiErrorState error={s.error} onRetry={s.retry} />;
  return <PageSkeleton />;
}

/* ------------------------------ small pieces ------------------------------ */

export function ProductImg({src, name, className}: {src?: string | null; name?: string | null; className?: string}) {
  const [bad, setBad] = useState(false);
  return src && !bad ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={name ?? ''} onError={() => setBad(true)} className={cn('size-11 shrink-0 rounded-xl border border-line bg-surface object-cover', className)} />
  ) : (
    <span aria-hidden className={cn('grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-[#fff7f0] text-brand dark:bg-muted', className)}>
      <Package size={18} />
    </span>
  );
}

export function Progress({value, max, label: name}: {value: number; max: number; label: string}) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="h-2 overflow-hidden rounded-full bg-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={name}>
      <div className="h-full rounded-full bg-[linear-gradient(90deg,#ff5a14,#ff9a4d)] transition-[width]" style={{width: `${pct}%`}} />
    </div>
  );
}

/** Label / value list with long values wrapping inside the card. */
export function KV({rows, className}: {rows: [string, ReactNode][]; className?: string}) {
  return (
    <dl className={cn('divide-y divide-line text-[0.86rem]', className)}>
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-start justify-between gap-4 py-2.5">
          <dt className="shrink-0 text-ink-2">{k}</dt>
          <dd className="min-w-0 text-right font-semibold [overflow-wrap:anywhere]">{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Notice({tone = 'amber', children, action}: {tone?: 'amber' | 'red' | 'green'; children: ReactNode; action?: ReactNode}) {
  return (
    <div role="status" className={cn('flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3 text-[0.86rem]', tone === 'red' ? 'border-red/30 bg-red-soft text-red' : tone === 'green' ? 'border-green/30 bg-green-soft text-[#128a5c] dark:text-green' : 'border-[#f6c56b]/60 bg-[#fff6e0] text-[#9a4a0a] dark:bg-amber-soft dark:text-amber')}>
      {tone === 'green' ? <Check size={16} strokeWidth={3} className="shrink-0" /> : <AlertTriangle size={16} className="shrink-0" />}
      <span className="min-w-0 flex-1">{children}</span>
      {action}
    </div>
  );
}

/** Text box for a hand scanner (types the code and sends Enter) or manual entry. Clears and keeps focus after a scan. */
export function ScanBox({id, name, placeholder, busy, disabled, onScan, button = 'Scan', auto, invalid}: {id: string; name: string; placeholder: string; busy?: boolean; disabled?: boolean; onScan: (code: string) => Promise<boolean>; button?: string; auto?: boolean; invalid?: boolean}) {
  const [v, setV] = useState('');
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (auto && !disabled) ref.current?.focus();
  }, [auto, disabled]);
  return (
    <form
      onSubmit={async e => {
        e.preventDefault();
        const code = v.trim();
        if (!code || busy || disabled) return;
        if (await onScan(code)) setV('');
        ref.current?.focus();
        ref.current?.select();
      }}
      className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-muted p-2.5">
      <label htmlFor={id} className="flex items-center gap-2 pl-1 text-[0.84rem] font-semibold">
        <ScanLine size={16} className="text-brand" /> {name}
      </label>
      <input ref={ref} id={id} value={v} onChange={e => setV(e.target.value)} placeholder={placeholder} maxLength={120} autoComplete="off" autoCapitalize="characters" spellCheck={false} disabled={disabled} aria-invalid={invalid} className={cn('h-11 min-w-0 flex-[1_1_180px] rounded-xl border bg-surface px-3.5 text-[0.9rem] outline-none focus:border-brand disabled:opacity-60', invalid ? 'border-red' : 'border-line')} />
      <button type="submit" disabled={busy || disabled || !v.trim()} className={pbtn('orange', 'min-w-[92px]')}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : button}
      </button>
    </form>
  );
}

/** Whole / decimal number field with a unit. */
export function NumField({label: name, value, onChange, unit, error, step = 'any', disabled}: {label: string; value: string; onChange: (v: string) => void; unit?: string; error?: string; step?: 'any' | 1; disabled?: boolean}) {
  return (
    <label className="block min-w-0">
      <span className="block text-[0.78rem] font-semibold text-ink-2">{name}</span>
      <span className={cn('mt-1.5 flex h-11 items-center rounded-xl border bg-surface px-3.5 focus-within:border-brand', error ? 'border-red' : 'border-line-strong', disabled && 'opacity-60')}>
        <input type="number" min={0} step={step} inputMode={step === 1 ? 'numeric' : 'decimal'} value={value} disabled={disabled} onChange={e => onChange(e.target.value)} className="w-full min-w-0 bg-transparent text-[0.92rem] font-semibold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
        {unit ? <span className="pl-2 text-[0.82rem] text-ink-3">{unit}</span> : null}
      </span>
      {error ? <span className="mt-1 block text-[0.74rem] text-red">{error}</span> : null}
    </label>
  );
}
/** A typed number, or undefined when empty / not a number. */
export const toNum = (v: string): number | undefined => (v.trim() === '' || !Number.isFinite(Number(v)) ? undefined : Number(v));
export const areaCls = 'w-full resize-y rounded-xl border border-line-strong bg-surface px-3.5 py-3 text-[0.88rem] leading-relaxed outline-none focus:border-brand';
export const inputCls = 'h-11 w-full min-w-0 rounded-xl border border-line-strong bg-surface px-3.5 text-[0.88rem] outline-none focus:border-brand disabled:opacity-60';

/* ------------------------------ evidence ------------------------------ */

export interface Evidence {
  key: string;
  name: string;
  /** Local preview of a photo just uploaded (stored evidence is private and has no panel read URL). */
  preview: string | null;
}
const MAX_BYTES = 10 * 1024 * 1024;
export function EvidenceInput({items, onChange, max = 6, title = 'Attach photo evidence', disabled, photoOnly}: {items: Evidence[]; onChange: (items: Evidence[]) => void; max?: number; title?: string; disabled?: boolean; photoOnly?: boolean}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const add = async (files: File[]) => {
    const room = max - items.length;
    if (files.length > room) toast.info(`Up to ${max} files`, 'The extra files were left out.');
    setBusy(true);
    let cur = items;
    try {
      for (const f of files.slice(0, room)) {
        if (f.size > MAX_BYTES) {
          toast.error('File is too large', `${f.name} is over 10 MB.`);
          continue;
        }
        const r = await pickVerifyRepository.upload(f);
        cur = [...cur, {key: r.key, name: f.name, preview: f.type.startsWith('image/') ? URL.createObjectURL(f) : null}];
        onChange(cur);
      }
    } catch (e) {
      toast.error('Upload failed', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <input
        ref={ref}
        type="file"
        accept={photoOnly ? 'image/*' : 'image/*,application/pdf'}
        multiple
        hidden
        onChange={e => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          if (files.length) void add(files);
        }}
      />
      <button type="button" disabled={disabled || busy || items.length >= max} onClick={() => ref.current?.click()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong px-3 py-2 text-[0.86rem] font-semibold text-brand transition hover:border-brand hover:bg-orange-soft/50 disabled:opacity-60">
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Paperclip size={15} />}
        {busy ? 'Uploading…' : title}
        <span className="font-normal text-ink-3">
          {items.length}/{max}
        </span>
      </button>
      {items.length ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {items.map(f => (
            <li key={f.key} className="inline-flex max-w-full items-center gap-2 rounded-xl border border-line bg-muted py-1.5 pr-2 pl-1.5 text-[0.78rem]">
              {f.preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.preview} alt="" className="size-8 shrink-0 rounded-lg object-cover" />
              ) : (
                <Paperclip size={13} className="ml-1 shrink-0 text-brand" />
              )}
              <span className="max-w-[180px] truncate" title={f.name}>
                {f.name}
              </span>
              <button type="button" disabled={busy} aria-label={`Remove ${f.name}`} onClick={() => onChange(items.filter(x => x.key !== f.key))} className="shrink-0 text-ink-3 hover:text-red">
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
