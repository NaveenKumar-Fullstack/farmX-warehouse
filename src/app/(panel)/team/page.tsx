'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowRight, BarChart3, CalendarDays, CalendarPlus, CheckCircle2, ClipboardCheck, ClipboardList, Clock, Fingerprint, Moon, Sun, UserPlus, Users, Zap} from 'lucide-react';
import {Tag} from '@/components/refill/RefillKit';
import {AssignTeamTask} from '@/components/dashboard/AssignTeamTask';
import {ApiErrorState, ComingSoon} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {Avatar, dueText, HeroSelects, NeedWarehouse, PillNav, PRIORITY_LABEL, PRIORITY_TONE, TYPE_LABEL} from '@/components/team/TeamKit';
import {useLoad} from '@/api/useOp';
import {CardLink} from '@/components/ui/CardLink';
import {cn} from '@/lib/hooks';
import {teamRepository as repo, type TeamSummary} from '@/repositories/team.repository';
import {useCan} from '@/store/shell';

const DASH_TABS = [
  {label: 'Team Overview', href: '/team'},
  {label: 'Tasks & Allocation', href: '/team/tasks'},
  {label: 'Performance', href: '/team/productivity'},
  {label: 'Shift & Attendance', href: '/team/shifts'},
  {label: 'SLA & Productivity', href: '/team/priorities'},
];

const card = 'min-w-0 rounded-[20px] border border-line bg-surface p-4 shadow-card';
const COLORS = ['#ff7a1a', '#22c55e', '#6366f1', '#f59e0b', '#a855f7', '#0ea5e9', '#ef4444', '#14b8a6'];
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

function Ring({pct, color}: {pct: number; color: string}) {
  const r = 19;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 48 48" className="size-12 shrink-0" role="img" aria-label={`${pct}%`}>
      <circle cx="24" cy="24" r={r} fill="none" stroke="var(--track)" strokeWidth="4" />
      <circle cx="24" cy="24" r={r} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(pct / 100) * c} ${c}`} transform="rotate(-90 24 24)" />
      <text x="24" y="27.5" textAnchor="middle" className="fill-ink text-[10px] font-bold">
        {pct}%
      </text>
    </svg>
  );
}

function Kpi({icon, tone, value, label, hint, ring, href}: {href?: string; icon: React.ReactNode; tone: string; value: number; label: string; hint?: string; ring?: {pct: number; color: string}}) {
  return (
    <CardLink href={href} className={cn(card, 'flex items-start gap-2.5 p-3.5')}>
      <span className={cn('grid size-8 shrink-0 place-items-center rounded-full', tone)}>{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[1.45rem] leading-none font-bold tracking-tight">{value.toLocaleString('en-IN')}</p>
        <p className="mt-1.5 text-[0.76rem] leading-tight text-ink-2">{label}</p>
        {hint ? <p className="mt-1.5 text-[0.68rem] leading-snug text-ink-3">{hint}</p> : null}
      </div>
      {ring ? <Ring {...ring} /> : null}
    </CardLink>
  );
}

function Donut({d}: {d: TeamSummary}) {
  const roles = d.team.byRole;
  const total = roles.reduce((a, r) => a + r.count, 0);
  const r = 52;
  const c = 2 * Math.PI * r;
  let off = 0;
  if (!total) return <p className="py-10 text-center text-[0.82rem] text-ink-3">No team members yet.</p>;
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 140 140" className="size-[132px] shrink-0" role="img" aria-label={`${d.team.total} members by role`}>
        {roles.map((s, i) => {
          const len = (s.count / total) * c;
          const el = <circle key={s.roleKey} cx="70" cy="70" r={r} fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth="16" strokeDasharray={`${Math.max(0, len - 1.5)} ${c}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" />;
          off += len;
          return el;
        })}
        <text x="70" y="72" textAnchor="middle" className="fill-ink text-[22px] font-bold">
          {d.team.total}
        </text>
        <text x="70" y="90" textAnchor="middle" className="fill-ink-2 text-[10px]">
          Members
        </text>
      </svg>
      <ul className="min-w-0 flex-1 space-y-2.5 text-[0.76rem]">
        {roles.map((s, i) => (
          <li key={s.roleKey} className="flex items-center gap-2">
            <span className="size-2 shrink-0 rounded-full" style={{background: COLORS[i % COLORS.length]}} />
            <span className="min-w-0 flex-1 truncate text-ink-2">{s.roleName}</span>
            <span className="font-semibold whitespace-nowrap">
              {s.count} <span className="font-normal text-ink-3">({pct(s.count, total)}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const AREA_LABEL: Record<string, string> = {PUTAWAY: 'Put-away', REPLENISH: 'Replenishment', PICK_PACK: 'Pick & pack', COUNT: 'Cycle counts', GENERAL: 'Team tasks'};
const TASK_ICON = [ClipboardCheck, Users, ClipboardList, CalendarDays];

function PendingTasks({warehouseId}: {warehouseId: string}) {
  const res = useLoad(sig => repo.teamTasks({warehouseId, page: 1, limit: 5}, {signal: sig}), [warehouseId]);
  if (res.status === 'error') return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <p className="py-8 text-center text-[0.8rem] text-ink-3">Loading…</p>;
  const rows = res.data.items;
  return (
    <>
      <div className="mb-3 flex items-center">
        <h2 className="flex-1 text-[0.98rem] font-bold">Pending Tasks ({res.data.meta.total ?? rows.length})</h2>
        <Link href="/team/tasks" className="inline-flex items-center gap-1 text-[0.8rem] font-semibold text-brand hover:underline">
          View All <ArrowRight size={14} />
        </Link>
      </div>
      {rows.length ? (
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-[0.78rem]">
            <thead className="text-[0.66rem] font-semibold tracking-wide text-ink-3 uppercase">
              <tr>
                <th className="px-2 py-2.5">Task</th>
                <th className="px-2 py-2.5">Assigned to</th>
                <th className="px-2 py-2.5">Priority</th>
                <th className="px-2 py-2.5 text-right">Due</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p, i) => {
                const Icon = TASK_ICON[i % TASK_ICON.length]!;
                return (
                  <tr key={p.type + p.taskId}>
                    <td className="px-2 py-2.5">
                      <span className="flex items-center gap-2.5">
                        <Icon size={14} className="shrink-0 text-brand" />
                        <span>
                          {p.title}
                          <span className="block text-[0.68rem] text-ink-3">
                            {TYPE_LABEL[p.type] ?? p.type} · {p.taskNo}
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="px-2 py-2.5 whitespace-nowrap">
                      {p.assignee?.name ? (
                        <span className="inline-flex items-center gap-2">
                          <Avatar name={p.assignee.name} size={24} /> {p.assignee.name}
                        </span>
                      ) : (
                        <span className="text-ink-3">Unassigned</span>
                      )}
                    </td>
                    <td className="px-2 py-2.5">
                      <Tag tone={PRIORITY_TONE[p.priority]}>{PRIORITY_LABEL[p.priority] ?? p.priority}</Tag>
                    </td>
                    <td className={cn('px-2 py-2.5 text-right whitespace-nowrap', p.slaState === 'OVERDUE' && 'font-semibold text-red', p.slaState === 'DUE_SOON' && 'font-semibold text-amber')}>{dueText(p.dueAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="py-8 text-center text-[0.82rem] text-ink-3">No open tasks.</p>
      )}
    </>
  );
}

function Body({warehouseId}: {warehouseId: string}) {
  const can = useCan();
  const [assign, setAssign] = useState(false);
  const res = useLoad(sig => repo.teamSummary(warehouseId, {signal: sig}), [warehouseId]);
  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <PageSkeleton />;
  const d = res.data;
  const openAll = d.tasks.open + d.tasks.inProgress + d.tasks.needsReview;
  const actions = [
    {label: 'Add Team Member', href: '/team/members?add=1', icon: UserPlus, show: can('warehouse.team_manage')},
    {label: 'Assign Task', onClick: () => setAssign(true), icon: ClipboardCheck, show: can('fulfilment.supervise')},
    {label: 'Create Shift', href: '/team/shifts?add=1', icon: CalendarPlus, show: can('warehouse.configure')},
    {label: 'View Performance', href: '/team/productivity', icon: BarChart3, show: true},
  ].filter(a => a.show);
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Kpi icon={<Users size={15} />} tone="bg-orange-soft text-brand" value={d.team.total} label="Total Team" href="/team/members" />
        <Kpi icon={<CalendarDays size={15} />} tone="bg-green-soft text-green" value={d.team.onShift} label="On Shift Now" href="/team/shifts" ring={{pct: pct(d.team.onShift, d.team.total), color: '#22c55e'}} />
        <Kpi icon={<ClipboardList size={15} />} tone="bg-orange-soft text-brand" value={openAll} label="Open Tasks" href="/team/tasks" hint={`${d.tasks.inProgress} in progress · ${d.tasks.needsReview} to review`} />
        <Kpi icon={<CheckCircle2 size={15} />} tone="bg-green-soft text-green" value={d.tasks.completedToday} label="Completed Today" href="/team/productivity" />
        <Kpi icon={<Clock size={15} />} tone="bg-red-soft text-red" value={d.tasks.slaAtRisk} label="SLA At Risk" href="/team/priorities" hint="Due within 2 h or overdue" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <section className={card}>
          <h2 className="mb-5 text-[0.98rem] font-bold">Team Distribution by Role</h2>
          <Donut d={d} />
        </section>
        <section className={card}>
          <h2 className="mb-5 text-[0.98rem] font-bold">Task Status Overview</h2>
          {d.tasks.byArea.length ? (
            <ul className="space-y-4">
              {d.tasks.byArea.map(s => (
                <li key={s.area} className="grid grid-cols-[minmax(0,6.5rem)_1fr_3.2rem] items-center gap-2 text-[0.76rem]" title={`${s.done} done · ${s.open} open`}>
                  <span className="truncate text-ink-2">{AREA_LABEL[s.area] ?? s.area}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-track">
                    <span className="block h-full rounded-full bg-[linear-gradient(90deg,#ff7a1a,#fbbf24)]" style={{width: `${s.donePct ?? 0}%`}} />
                  </span>
                  <span className="text-right font-semibold">{s.donePct === null ? '—' : `${s.donePct}%`}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-[0.82rem] text-ink-3">No tasks today.</p>
          )}
        </section>
        <section className={card}>
          <h2 className="mb-5 flex items-center gap-2 text-[0.98rem] font-bold">
            <CalendarDays size={16} /> Today&apos;s Shift Status
          </h2>
          {d.shifts.length ? (
            <ul className="space-y-4">
              {d.shifts.map(s => {
                const night = Number(s.start.slice(0, 2)) >= 18 || Number(s.start.slice(0, 2)) < 5;
                return (
                  <li key={s.shiftId} className="flex gap-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted" style={{color: night ? '#6366f1' : '#f59e0b'}}>
                      {night ? <Moon size={15} /> : <Sun size={15} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex justify-between text-[0.78rem] font-semibold">
                        {s.name}
                        <span title="Present / planned (attendance is not tracked yet)">
                          {s.present ?? '—'}/{s.planned}
                        </span>
                      </p>
                      <p className="text-[0.68rem] text-ink-3">
                        {s.start} – {s.end}
                        {s.onNow ? ' · on now' : ''}
                      </p>
                      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-track">
                        <span className="block h-full rounded-full bg-[#22c55e]" style={{width: s.present === null ? '0%' : `${pct(s.present, s.planned)}%`}} />
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="py-8 text-center text-[0.82rem] text-ink-3">No shifts set up.</p>
          )}
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <section className={card}>
          <h2 className="text-[0.98rem] leading-snug font-bold">
            Team Performance
            <br />
            Trend
          </h2>
          <div className="grid place-items-center py-12 text-center">
            <ComingSoon />
            <p className="mt-2 text-[0.74rem] text-ink-3">Daily completion and productivity history has no route yet.</p>
          </div>
        </section>
        <section className={card}>{can('fulfilment.supervise') ? <PendingTasks warehouseId={warehouseId} /> : <p className="py-8 text-center text-[0.82rem] text-ink-3">The team task list needs fulfilment.supervise.</p>}</section>
      </div>

      <section className={cn(card, 'flex flex-wrap items-center gap-3 p-3')}>
        <h2 className="flex items-center gap-2 px-2 text-[0.95rem] font-bold">
          <Zap size={16} className="fill-amber text-amber" /> Quick Actions
        </h2>
        <div className="grid min-w-0 flex-1 grid-cols-2 gap-2.5 sm:grid-cols-5">
          {actions.map(a =>
            a.href ? (
              <Link key={a.label} href={a.href} className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface px-2 py-3 text-center text-[0.78rem] font-semibold shadow-card transition hover:border-brand hover:text-brand">
                <a.icon size={17} className="text-brand" />
                {a.label}
              </Link>
            ) : (
              <button key={a.label} type="button" onClick={a.onClick} className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface px-2 py-3 text-center text-[0.78rem] font-semibold shadow-card transition hover:border-brand hover:text-brand">
                <a.icon size={17} className="text-brand" />
                {a.label}
              </button>
            ),
          )}
          <span className="flex flex-col items-center gap-1.5 rounded-2xl border border-dashed border-line px-2 py-3 text-center text-[0.78rem] font-semibold text-ink-3">
            <Fingerprint size={17} />
            Mark Attendance
            <ComingSoon />
          </span>
        </div>
      </section>
      <AssignTeamTask open={assign} onClose={() => setAssign(false)} onCreated={() => res.retry()} />
    </>
  );
}

export default function TeamDashboardPage() {
  return (
    <div className="min-w-0 space-y-5">
      <section className="relative overflow-hidden rounded-[22px] border border-line bg-surface shadow-card">
        <div className="absolute inset-y-0 right-0 hidden w-[46%] overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_45%)] md:block">
          <Image src="/Inbound operations hero.png" alt="" fill sizes="460px" className="origin-right scale-[1.35] object-cover object-right" priority />
        </div>
        <div className="relative z-10 p-6">
          <h1 className="text-[clamp(1.7rem,2.8vw,2.2rem)] leading-tight font-bold tracking-tight">Team &amp; Tasks Dashboard</h1>
          <p className="mt-2 max-w-[60%] text-[0.9rem] text-ink-2 max-md:max-w-none">Manage warehouse team, task assignment, shifts and performance in one place.</p>
          <div className="mt-8">
            <HeroSelects range={false} />
          </div>
        </div>
      </section>

      <PillNav label="Team dashboard views" items={DASH_TABS.map((t, i) => ({...t, on: i === 0}))} />

      <NeedWarehouse what="The team dashboard">{id => <Body warehouseId={id} />}</NeedWarehouse>
    </div>
  );
}
