'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {ChevronDown, RefreshCw, Sun, X} from 'lucide-react';
import {Modal} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {orangeBtn, Tag} from '@/components/refill/RefillKit';
import {cn, useResource} from '@/lib/hooks';
import type {Priority, Staff, TeamKpis, TeamTask} from '@/mocks/team.mock';
import {PRIORITIES, SLAS, TASK_TEMPLATES} from '@/mocks/team.mock';
import {teamRepository, type TeamData} from '@/repositories/team.repository';
import {toast} from '@/store';
import type {StatusTone} from '@/types';

/** Shared pieces of the Figma "Team & Tasks" screens (237 – 241). */

export const PRIORITY_TONE: Record<Priority, StatusTone> = {High: 'red', Medium: 'amber', Low: 'green'};
export const STAGE_TONE: Record<string, StatusTone> = {Assigned: 'blue', 'In Progress': 'orange', 'Needs Review': 'purple', Completed: 'green'};

/** Loads the team data once; renders skeleton / error, then the page body. */
export function WithTeam({children}: {children: (d: TeamData, reload: () => void) => ReactNode}) {
  const r = useResource(() => teamRepository.data());
  if (r.status === 'error' && !r.data) return <ErrorState error={r.error} onRetry={r.retry} />;
  if (!r.data) return <PageSkeleton />;
  return <div className="min-w-0 space-y-5">{children(r.data, r.retry)}</div>;
}

const selBtn = 'h-11 appearance-none rounded-xl border border-line bg-surface pr-10 pl-4 text-[0.92rem] font-semibold shadow-[0_6px_16px_-10px_rgba(16,24,40,0.35)] outline-none focus:border-brand';
/** "All Warehouses ▾" / "Today ▾" hero selects. */
export function HeroSelects() {
  const [wh, setWh] = useState('All Warehouses');
  const [range, setRange] = useState('Today');
  const one = (label: string, value: string, options: string[], set: (v: string) => void) => (
    <span className="relative inline-flex">
      <select aria-label={label} value={value} onChange={e => set(e.target.value)} className={selBtn}>
        {options.map(o => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2" />
    </span>
  );
  return (
    <div className="flex flex-wrap gap-2.5">
      {one('Warehouse', wh, ['All Warehouses', 'Mother WH - Eluru', 'Hub - Vijayawada', 'Hub - Guntur'], setWh)}
      {one('Date range', range, ['Today', 'This week', 'This month'], setRange)}
    </div>
  );
}

/** Greeting hero (Figma 237/239/240/241): "Good Morning, Aisha 👋 · Live · Updated…", title, selects, FarmX warehouse art. */
export function TeamHero({title, subtitle, onRefresh}: {title: string; subtitle: string; onRefresh?: () => void}) {
  return (
    <section className="relative overflow-hidden rounded-[22px] border border-line bg-[linear-gradient(180deg,var(--surface),var(--surface-2))] p-4 shadow-card sm:p-5">
      <div className="relative z-10 max-w-[620px]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2 text-[1.02rem] font-semibold shadow-card">
            <Sun size={15} className="text-amber" /> Good Morning, Aisha <span aria-hidden>👋</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-[0.8rem] text-ink-2">
            <span className="size-2 rounded-full bg-green" /> Live • Updated&nbsp; 27 Nov 2026, 10:42 AM (2 min ago)
            <button type="button" aria-label="Refresh" onClick={onRefresh} className="ml-1 grid size-6 place-items-center rounded-md text-ink-3 hover:bg-muted hover:text-brand">
              <RefreshCw size={13} />
            </button>
          </span>
        </div>
        <h1 className="mt-5 text-[clamp(1.7rem,2.9vw,2.3rem)] leading-tight font-bold tracking-tight">{title}</h1>
        <p className="mt-1.5 text-[0.9rem] text-ink-2">{subtitle}</p>
        <div className="mt-6">
          <HeroSelects />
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

export function KpiTile({label, value, hint = 'Live sample', icon}: {label: string; value: ReactNode; hint?: string; icon?: ReactNode}) {
  return (
    <div className="flex gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
      {icon ?? <Diamond />}
      <div className="min-w-0">
        <p className="text-[0.72rem] font-semibold text-ink-2">{label}</p>
        <p className="mt-0.5 text-[1.5rem] leading-tight font-bold tracking-tight">{value}</p>
        <p className="mt-1.5 text-[0.7rem] text-ink-3">{hint}</p>
      </div>
    </div>
  );
}

/** Assigned Today / Pending / SLA At Risk / Active Staff. */
export function TeamKpiRow({k}: {k: TeamKpis}) {
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <KpiTile label="Assigned Today" value={k.assigned} />
      <KpiTile label="Pending" value={k.pending} />
      <KpiTile label="SLA At Risk" value={k.risk} />
      <KpiTile label="Active Staff" value={k.active} />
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
export function Sel({value, options, onChange, label}: {value: string; options: readonly string[]; onChange: (v: string) => void; label: string}) {
  return (
    <span className="relative block">
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className={cn(fieldCls, 'pr-9')}>
        {options.map(o => (
          <option key={o}>{o}</option>
        ))}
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

/** Assign a task: staff, task, priority, SLA → lands in "Assigned" and bumps KPIs. */
export function AssignTaskModal({open, onClose, staff, owner, title: defTitle, heading = 'Assign Task', onDone}: {open: boolean; onClose: () => void; staff: Staff[]; owner?: string; title?: string; heading?: string; onDone: (t: TeamTask) => void}) {
  return (
    <TModal open={open} onClose={onClose} title={heading} subtitle="The task lands in the staff member’s “Assigned” column and counts towards today’s KPIs.">
      {open ? <AssignForm staff={staff} owner={owner} defTitle={defTitle} onClose={onClose} onDone={onDone} /> : null}
    </TModal>
  );
}
function AssignForm({staff, owner, defTitle, onClose, onDone}: {staff: Staff[]; owner?: string; defTitle?: string; onClose: () => void; onDone: (t: TeamTask) => void}) {
  const active = staff.filter(s => s.status === 'Active');
  const [who, setWho] = useState(owner ?? active[0]?.name ?? '');
  const [title, setTitle] = useState(defTitle ?? TASK_TEMPLATES[0]);
  const [priority, setPriority] = useState<Priority>('High');
  const [sla, setSla] = useState<string>(SLAS[0]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const s = active.find(x => x.name === who);
  const submit = async () => {
    setErr('');
    setBusy(true);
    try {
      const t = await teamRepository.createTask({owner: who, title, priority, sla});
      toast.success('Task assigned', `${t.title} → ${t.owner} · ${t.priority} · SLA ${t.sla}`);
      onDone(t);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not assign the task.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Staff">
          <Sel label="Staff" value={who} options={active.map(x => x.name)} onChange={setWho} />
        </Field>
        <Field label="Task">
          <input list="team-task-templates" value={title} onChange={e => setTitle(e.target.value)} className={fieldCls} />
          <datalist id="team-task-templates">
            {TASK_TEMPLATES.map(t => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </Field>
        <Field label="Priority">
          <Sel label="Priority" value={priority} options={PRIORITIES} onChange={v => setPriority(v as Priority)} />
        </Field>
        <Field label="SLA">
          <Sel label="SLA" value={sla} options={SLAS} onChange={setSla} />
        </Field>
      </div>
      {s ? (
        <p className="mt-4 rounded-xl bg-muted px-3 py-2.5 text-[0.78rem] text-ink-2">
          {s.name} · {s.role} · {s.shift} shift — currently <b className="text-ink">{s.assigned - s.completed}</b> open of {s.assigned} assigned
        </p>
      ) : null}
      <Err msg={err} />
      <div className="mt-6 flex justify-between gap-3">
        <button type="button" onClick={onClose} className={ghostBtn}>
          Cancel
        </button>
        <button type="button" disabled={busy || !who} onClick={submit} className={orangeBtn}>
          {busy ? 'Assigning…' : 'Assign Task'}
        </button>
      </div>
    </div>
  );
}

/** One employee's tasks ("Task queue" on Task Priorities & SLA). */
export function TaskQueueModal({staff, tasks, onClose, onAssign}: {staff: Staff | null; tasks: TeamTask[]; onClose: () => void; onAssign: () => void}) {
  const mine = staff ? tasks.filter(t => t.owner === staff.name) : [];
  return (
    <TModal open={!!staff} onClose={onClose} title={staff ? `${staff.name}’s task queue` : ''} subtitle={staff ? `${staff.role} · ${staff.shift} shift · ${staff.assigned} assigned, ${staff.completed} completed today` : ''} wide>
      {mine.length ? (
        <TTable head={['Task', 'Stage', 'Priority', 'SLA']} minW={520}>
          {mine.map(t => (
            <tr key={t.id}>
              <TTd className="font-medium">{t.title}</TTd>
              <TTd>
                <Tag tone={STAGE_TONE[t.stage]}>{t.stage}</Tag>
              </TTd>
              <TTd>
                <Tag tone={PRIORITY_TONE[t.priority]}>{t.priority}</Tag>
              </TTd>
              <TTd>{t.sla}</TTd>
            </tr>
          ))}
        </TTable>
      ) : (
        <p className="rounded-xl bg-muted px-4 py-6 text-center text-[0.84rem] text-ink-2">No tasks on the board for {staff?.name} yet.</p>
      )}
      <div className="mt-5 flex justify-end gap-3">
        <Link href="/team/tasks" className={ghostBtn}>
          Open task board
        </Link>
        <button type="button" onClick={onAssign} className={orangeBtn}>
          Assign Task
        </button>
      </div>
    </TModal>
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
