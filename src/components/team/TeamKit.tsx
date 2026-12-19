'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {ChevronDown, RefreshCw, Sun, X} from 'lucide-react';
import {Modal} from '@/components/ui/Modal';
import {ApiErrorState} from '@/components/ui/ApiStates';
import {orangeBtn, Tag} from '@/components/refill/RefillKit';
import {useDashScope} from '@/components/dashboard/useDash';
import {useLoad} from '@/api/useOp';
import {RANGE_IDS, type RangeId} from '@/lib/dateRange';
import {cn} from '@/lib/hooks';
import {panelLink} from '@/lib/panelLink';
import {teamRepository, type ApprovalRow, type Operator, type TeamTaskRow} from '@/repositories/team.repository';
import {useScope} from '@/store';
import {useMe, useWarehouseOptions} from '@/store/shell';
import type {StatusTone} from '@/types';

/** Shared pieces of the Figma "Team & Tasks" screens (237 – 241). */

export const PRIORITY_TONE: Record<string, StatusTone> = {URGENT: 'red', HIGH: 'amber', STANDARD: 'green'};
export const PRIORITY_LABEL: Record<string, string> = {URGENT: 'Urgent', HIGH: 'High', STANDARD: 'Standard'};
/** Board columns (N02): server status → Figma stage. */
export const STAGES = [
  {status: 'OPEN', label: 'Assigned'},
  {status: 'IN_PROGRESS', label: 'In Progress'},
  {status: 'NEEDS_REVIEW', label: 'Needs Review'},
  {status: 'DONE', label: 'Completed'},
] as const;
export const STAGE_LABEL: Record<string, string> = {OPEN: 'Assigned', IN_PROGRESS: 'In Progress', NEEDS_REVIEW: 'Needs Review', DONE: 'Completed', CANCELLED: 'Cancelled'};
export const STAGE_TONE: Record<string, StatusTone> = {OPEN: 'blue', IN_PROGRESS: 'orange', NEEDS_REVIEW: 'purple', DONE: 'green', CANCELLED: 'grey'};
export const SLA_TONE: Record<string, StatusTone> = {ON_TRACK: 'green', DUE_SOON: 'amber', OVERDUE: 'red'};
export const TYPE_LABEL: Record<string, string> = {PICK: 'Pick & pack', PUTAWAY: 'Put-away', REPLENISH: 'Replenish', BIN_TRANSFER: 'Bin transfer', COUNT: 'Cycle count', GENERAL: 'Team task'};
export const humanize = (s: string | null | undefined) => (s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ') : '—');
/** "in 2 h" / "45 min late" from a due time; null → "—". */
export function dueText(iso: string | null | undefined): string {
  if (!iso) return '—';
  const m = Math.round((new Date(iso).getTime() - Date.now()) / 60_000);
  const abs = Math.abs(m);
  const t = abs < 60 ? `${abs} min` : abs < 1440 ? `${Math.round(abs / 60)} h` : `${Math.round(abs / 1440)} d`;
  return m < 0 ? `${t} late` : `in ${t}`;
}
export const shortTime = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'}) : '—');

/** Body of a page that needs one warehouse (the admin team / calendar routes take :id). */
export function NeedWarehouse({what, children}: {what: string; children: (warehouseId: string) => ReactNode}) {
  const {warehouseId} = useDashScope();
  if (!warehouseId) return <PickOne what={what} />;
  return <>{children(warehouseId)}</>;
}
function PickOne({what}: {what: string}) {
  const options = useWarehouseOptions().filter(o => o.id !== 'all');
  const setWarehouse = useScope(s => s.setWarehouse);
  return (
    <section className="rounded-[20px] border border-line bg-surface p-8 text-center shadow-card">
      <p className="font-semibold">Choose one warehouse</p>
      <p className="mt-1 text-[0.86rem] text-ink-2">{what} is shown per warehouse.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {options.slice(0, 8).map(o => (
          <button key={o.id} type="button" onClick={() => setWarehouse(o.id)} className="rounded-lg border border-line px-3 py-1.5 text-[0.86rem] font-medium hover:border-brand hover:text-brand">
            {o.label}
          </button>
        ))}
      </div>
    </section>
  );
}

const selBtn = 'h-11 appearance-none rounded-xl border border-line bg-surface pr-10 pl-4 text-[0.92rem] font-semibold shadow-[0_6px_16px_-10px_rgba(16,24,40,0.35)] outline-none focus:border-brand';
/** "All Warehouses ▾" / "Today ▾" hero selects. */
const RANGE_LABEL: Record<RangeId, string> = {today: 'Today', week: 'This week', month: 'This month', 'last-month': 'Last month'};
export function HeroSelects({range = true}: {range?: boolean}) {
  const options = useWarehouseOptions();
  const warehouse = useScope(s => s.warehouse);
  const setWarehouse = useScope(s => s.setWarehouse);
  const r = useScope(s => s.range);
  const setRange = useScope(s => s.setRange);
  return (
    <div className="flex flex-wrap gap-2.5">
      <span className="relative inline-flex">
        <select aria-label="Warehouse" value={warehouse} onChange={e => setWarehouse(e.target.value)} className={selBtn}>
          {options.map(o => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2" />
      </span>
      {range ? (
        <span className="relative inline-flex">
          <select aria-label="Date range" value={r} onChange={e => setRange(e.target.value as RangeId)} className={selBtn}>
            {RANGE_IDS.map(id => (
              <option key={id} value={id}>
                {RANGE_LABEL[id]}
              </option>
            ))}
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2" />
        </span>
      ) : null}
    </div>
  );
}

const greeting = () => {
  const h = Number(new Intl.DateTimeFormat('en-IN', {hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata'}).format(new Date()));
  return h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening';
};

/** Greeting hero (Figma 237/239/240/241): greeting with the signed-in name and last refresh, title, selects, FarmX warehouse art. */
export function TeamHero({title, subtitle, onRefresh, range = false}: {title: string; subtitle: string; onRefresh?: () => void; range?: boolean}) {
  const me = useMe();
  const first = me?.user.fullName?.split(' ')[0];
  const [at, setAt] = useState(() => new Date());
  return (
    <section className="relative overflow-hidden rounded-[22px] border border-line bg-[linear-gradient(180deg,var(--surface),var(--surface-2))] p-4 shadow-card sm:p-5">
      <div className="relative z-10 max-w-[620px]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2 text-[1.02rem] font-semibold shadow-card">
            <Sun size={15} className="text-amber" /> {greeting()}
            {first ? `, ${first}` : ''} <span aria-hidden>👋</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[0.8rem] text-ink-2">
            <span className="size-2 rounded-full bg-green" /> Updated&nbsp;{at.toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'})}
            <button
              type="button"
              aria-label="Refresh"
              onClick={() => {
                setAt(new Date());
                onRefresh?.();
              }} className="ml-1 grid size-6 place-items-center rounded-md text-ink-3 hover:bg-muted hover:text-brand">
              <RefreshCw size={13} />
            </button>
          </span>
        </div>
        <h1 className="mt-5 text-[clamp(1.7rem,2.9vw,2.3rem)] leading-tight font-bold tracking-tight">{title}</h1>
        <p className="mt-1.5 text-[0.9rem] text-ink-2">{subtitle}</p>
        <div className="mt-6">
          <HeroSelects range={range} />
        </div>
      </div>
      <div className="pointer-events-none absolute top-1/2 right-1 hidden h-[160px] w-[38%] max-w-[400px] -translate-y-1/2 lg:block">
        <Image src="/Warehouse Isometric Exterior.png" alt="" fill sizes="400px" className="object-contain object-right" priority />
      </div>
    </section>
  );
}

export type TabKey = 'team' | 'tasks' | 'shifts' | 'approvals';
const TABS: {key: TabKey; label: string; href: string}[] = [
  {key: 'team', label: 'Warehouse team', href: '/team/members'},
  {key: 'tasks', label: 'My Tasks', href: '/team/tasks'},
  {key: 'shifts', label: 'Shifts & Productivity', href: '/team/shifts'},
  {key: 'approvals', label: 'Pending Approvals', href: '/team/approvals'},
];

/** White tab bar; the current view is the orange pill. "Pending Approvals" only appears on the approvals screen (as in Figma). */
export function TeamTabs({active}: {active: TabKey}) {
  const list = TABS.filter(t => t.key !== 'approvals' || active === 'approvals');
  return <PillNav items={list.map(t => ({...t, on: t.key === active}))} label="Team views" />;
}

export function PillNav({items, label}: {items: {label: string; href: string; on: boolean}[]; label: string}) {
  return (
    <nav aria-label={label} className="no-scrollbar flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5 shadow-card">
      {items.map(t => (
        <Link
          key={t.href + t.label}
          href={t.href}
          aria-current={t.on ? 'page' : undefined}
          className={cn(
            'shrink-0 rounded-xl px-4 py-2 text-[0.92rem] font-semibold transition',
            t.on ? 'bg-[linear-gradient(180deg,#ff7a2f,#ff4d0d)] text-white shadow-[0_8px_18px_-10px_#ff5a14]' : 'text-ink-2 hover:bg-muted hover:text-ink',
          )}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/** Orange diamond glyph used on the Figma KPI tiles. */
export const Diamond = () => (
  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-orange-soft" aria-hidden>
    <span className="grid size-3.5 rotate-45 place-items-center rounded-[2px] border-2 border-brand">
      <span className="size-1 rounded-full bg-brand" />
    </span>
  </span>
);

export function KpiTile({label, value, hint, icon}: {label: string; value: ReactNode; hint?: string; icon?: ReactNode}) {
  return (
    <div className="flex gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
      {icon ?? <Diamond />}
      <div className="min-w-0">
        <p className="text-[0.72rem] font-semibold text-ink-2">{label}</p>
        <p className="mt-0.5 text-[1.5rem] leading-tight font-bold tracking-tight">{value}</p>
        {hint ? <p className="mt-1.5 text-[0.7rem] text-ink-3">{hint}</p> : null}
      </div>
    </div>
  );
}

/** White rounded card with a small bold title row. */
export function TCard({title, action, children, className}: {title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string}) {
  return (
    <section className={cn('min-w-0 rounded-[20px] border border-line bg-surface p-4 shadow-card', className)}>
      {title ? (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2 className="flex-1 text-[0.95rem] font-bold tracking-tight">{title}</h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

/** Figma-style table: grey header band with tiny bold labels, hairline rows. */
export function TTable({head, children, minW = 640}: {head: readonly ReactNode[]; children: ReactNode; minW?: number}) {
  return (
    <div className="thin-scroll overflow-x-auto">
      <table className="w-full border-collapse text-left" style={{minWidth: minW}}>
        <thead className="bg-table-head text-[0.7rem] font-bold text-ink-2">
          <tr>
            {head.map((h, i) => (
              <th key={i} className="px-2.5 py-3 whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-[0.8rem] [&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-0">{children}</tbody>
      </table>
    </div>
  );
}
export const TTd = ({children, className}: {children?: ReactNode; className?: string}) => <td className={cn('px-2.5 py-3.5 align-middle whitespace-nowrap', className)}>{children}</td>;

const AV = ['bg-blue-soft text-[#2f5bd3]', 'bg-amber-soft text-[#b4570d]', 'bg-green-soft text-[#128a5c]', 'bg-purple-soft text-purple', 'bg-orange-soft text-brand', 'bg-sky-soft text-sky'];
export const initials = (n: string) =>
  n
    .split(/\s+/)
    .map(p => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
/** Initials circle (no real staff photos exist). */
export function Avatar({name, size = 28}: {name: string; size?: number}) {
  const tone = AV[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AV.length];
  return (
    <span className={cn('inline-grid shrink-0 place-items-center rounded-full text-[0.66rem] font-bold', tone)} style={{width: size, height: size}} aria-hidden>
      {initials(name)}
    </span>
  );
}

export const Person = ({name}: {name: string}) => (
  <span className="inline-flex items-center gap-2">
    <Avatar name={name} /> {name}
  </span>
);

/* ---------- form bits ---------- */
export const fieldCls = 'h-11 w-full appearance-none rounded-xl border border-line bg-surface px-3 text-[0.88rem] outline-none focus:border-brand';
export function Field({label, children}: {label: string; children: ReactNode}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[0.76rem] font-semibold">{label}</span>
      {children}
    </label>
  );
}
export function Sel({value, options, onChange, label}: {value: string; options: readonly (string | {v: string; l: string})[]; onChange: (v: string) => void; label: string}) {
  return (
    <span className="relative block">
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className={cn(fieldCls, 'pr-9')}>
        {options.map(o =>
          typeof o === 'string' ? (
            <option key={o}>{o}</option>
          ) : (
            <option key={o.v} value={o.v}>
              {o.l}
            </option>
          ),
        )}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
    </span>
  );
}

/** Modal shell with title, subtitle and Close. */
export function TModal({open, onClose, title, subtitle, children, wide}: {open: boolean; onClose: () => void; title: string; subtitle?: string; children: ReactNode; wide?: boolean}) {
  return (
    <Modal open={open} onClose={onClose} label={title} className={wide ? 'max-w-[760px]' : 'max-w-[560px]'}>
      <div className="thin-scroll max-h-[94vh] overflow-y-auto p-6">
        <div className="mb-5 flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.35rem] leading-tight font-bold tracking-tight">{title}</h2>
            {subtitle ? <p className="mt-1 text-[0.76rem] text-ink-2">{subtitle}</p> : null}
          </div>
          <button type="button" onClick={onClose} className="inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-[0.8rem] font-semibold shadow-card hover:border-brand">
            <X size={14} /> Close
          </button>
        </div>
        {children}
      </div>
    </Modal>
  );
}

export const ghostBtn = 'inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-[0.84rem] font-semibold shadow-card hover:border-brand';
export const Err = ({msg}: {msg: string}) => (msg ? <p className="mt-4 rounded-lg bg-red-soft px-3 py-2 text-[0.84rem] text-red">{msg}</p> : null);

export const FieldErr = ({msg}: {msg?: string}) => (msg ? <p className="mt-1 text-[0.72rem] text-red">{msg}</p> : null);

/** One operator's open tasks ("Task queue" on Task Priorities & SLA), from team/tasks?assigneeId. */
export function TaskQueueModal({warehouseId, op, onClose, onAssign, canAssign}: {warehouseId: string; op: Operator | null; onClose: () => void; onAssign: () => void; canAssign: boolean}) {
  return (
    <TModal open={!!op} onClose={onClose} title={op ? `${op.name ?? 'Operator'}’s task queue` : ''} subtitle={op ? `${op.roleLabel ?? '—'} · ${op.shift?.name ?? 'No shift'} · ${op.openTasks} open, ${op.completedToday} completed today` : ''} wide>
      {op ? <QueueRows warehouseId={warehouseId} userId={op.userId} /> : null}
      <div className="mt-5 flex justify-end gap-3">
        <Link href="/team/tasks" className={ghostBtn}>
          Open task board
        </Link>
        {canAssign ? (
          <button type="button" onClick={onAssign} className={orangeBtn}>
            Assign Task
          </button>
        ) : null}
      </div>
    </TModal>
  );
}
function QueueRows({warehouseId, userId}: {warehouseId: string; userId: string}) {
  const res = useLoad(sig => teamRepository.teamTasks({warehouseId, assigneeId: userId, page: 1, limit: 50}, {signal: sig}), [warehouseId, userId]);
  if (res.status === 'error') return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <p className="py-6 text-center text-[0.84rem] text-ink-3">Loading…</p>;
  const rows: TeamTaskRow[] = res.data.items;
  if (!rows.length) return <p className="rounded-xl bg-muted px-4 py-6 text-center text-[0.84rem] text-ink-2">No open tasks.</p>;
  return (
    <TTable head={['Task', 'Type', 'Stage', 'Priority', 'Due']} minW={560}>
      {rows.map(t => (
        <tr key={t.type + t.taskId}>
          <TTd className="font-medium">
            {t.deepLink ? (
              <Link href={panelLink(t.deepLink, t.type)} className="hover:text-brand">
                {t.title}
              </Link>
            ) : (
              t.title
            )}
            <p className="text-[0.7rem] text-ink-3">{t.taskNo}</p>
          </TTd>
          <TTd>{TYPE_LABEL[t.type] ?? t.type}</TTd>
          <TTd>
            <Tag tone={STAGE_TONE[t.status]}>{STAGE_LABEL[t.status] ?? t.status}</Tag>
          </TTd>
          <TTd>
            <Tag tone={PRIORITY_TONE[t.priority]}>{PRIORITY_LABEL[t.priority] ?? t.priority}</Tag>
          </TTd>
          <TTd className={cn(t.slaState === 'OVERDUE' && 'font-semibold text-red')}>{dueText(t.dueAt)}</TTd>
        </tr>
      ))}
    </TTable>
  );
}

export const SUBJECT_LABEL: Record<string, string> = {
  STOCK_ADJUSTMENT: 'Stock adjustment',
  RECEIVING_VARIANCE: 'Receiving variance',
  DEBIT_NOTE: 'Debit note',
  GRN: 'GRN approval',
  RESTOCK: 'Refill request',
  WRITE_OFF: 'Write-off',
  TRANSFER_CLAIM: 'Transfer claim',
  LABEL_REPRINT: 'Label reprint',
  PUTAWAY_OVERRIDE: 'Put-away override',
  GATE_OVERRIDE: 'Weighbridge override',
};
export const INBOX_TONE = {PENDING: 'orange', APPROVED: 'green', REJECTED: 'red', CANCELLED: 'grey'} as const;

export function InboxTable({rows}: {rows: ApprovalRow[]}) {
  return (
    <TTable head={['Request', 'Type', 'Approver', 'Requested', 'Status', '']} minW={760}>
      {rows.map(r => (
        <tr key={r.subject + r.id}>
          <TTd className="font-medium">
            {r.title}
            <p className="text-[0.7rem] text-ink-3">{r.refNo ?? '—'}</p>
          </TTd>
          <TTd>{SUBJECT_LABEL[r.subject] ?? humanize(r.subject)}</TTd>
          <TTd>{r.approverRole ? humanize(r.approverRole) : '—'}</TTd>
          <TTd>{shortTime(r.requestedAt)}</TTd>
          <TTd>
            <Tag tone={INBOX_TONE[r.status]}>{humanize(r.status)}</Tag>
            {r.decidedAt ? <p className="text-[0.68rem] text-ink-3">{shortTime(r.decidedAt)}</p> : null}
          </TTd>
          <TTd>{r.deepLink ? <Link href={panelLink(r.deepLink)} className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-3 text-[0.78rem] font-semibold shadow-card hover:border-brand hover:text-brand">Open record</Link> : <span className="text-ink-3">—</span>}</TTd>
        </tr>
      ))}
    </TTable>
  );
}

/** Opens something when the page was reached with `?key=1` (dashboard Quick Actions), then cleans the URL. */
export function useQueryFlag(key: string, onHit: () => void) {
  const ref = useRef(onHit);
  ref.current = onHit;
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (!q.has(key)) return;
    ref.current();
    q.delete(key);
    const rest = q.toString();
    window.history.replaceState(window.history.state, '', window.location.pathname + (rest ? `?${rest}` : ''));
  }, [key]);
}

/** Thin progress bar. */
export function Bar({pct, color = '#ff6b1a', className}: {pct: number; color?: string; className?: string}) {
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-track', className)}>
      <div className="h-full rounded-full" style={{width: `${Math.min(100, Math.max(0, pct))}%`, background: color}} />
    </div>
  );
}
