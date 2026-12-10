'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowDown, ArrowRight, ArrowUp, BarChart3, CalendarDays, CalendarPlus, CheckCircle2, ClipboardCheck, ClipboardList, Clock, Fingerprint, Moon, Sun, UserPlus, Users, Zap} from 'lucide-react';
import {Tag} from '@/components/refill/RefillKit';
import {Avatar, HeroSelects, PillNav, PRIORITY_TONE, WithTeam} from '@/components/team/TeamKit';
import {cn} from '@/lib/hooks';
import type {TeamData} from '@/repositories/team.repository';

const DASH_TABS = [
  {label: 'Team Overview', href: '/team'},
  {label: 'Tasks & Allocation', href: '/team/tasks'},
  {label: 'Performance', href: '/team/productivity'},
  {label: 'Shift & Attendance', href: '/team/shifts'},
  {label: 'SLA & Productivity', href: '/team/priorities'},
];

const card = 'min-w-0 rounded-[20px] border border-line bg-surface p-4 shadow-card';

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

function Kpi({icon, tone, value, label, delta, ring}: {icon: React.ReactNode; tone: string; value: number; label: string; delta?: {up: boolean; text: string; hint: string}; ring?: {pct: number; color: string}}) {
  return (
    <div className={cn(card, 'flex items-start gap-2.5 p-3.5')}>
      <span className={cn('grid size-8 shrink-0 place-items-center rounded-full', tone)}>{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[1.45rem] leading-none font-bold tracking-tight">{value}</p>
        <p className="mt-1.5 text-[0.76rem] leading-tight text-ink-2">{label}</p>
        {delta ? (
          <p className="mt-1.5 text-[0.68rem] leading-snug text-ink-3">
            <span className={cn('inline-flex items-center gap-0.5 font-semibold', delta.up ? 'text-green' : 'text-red')}>
              {delta.up ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
              {delta.text}
            </span>{' '}
            {delta.hint}
          </p>
        ) : null}
      </div>
      {ring ? <Ring {...ring} /> : null}
    </div>
  );
}

function Donut({d}: {d: TeamData}) {
  const total = d.roles.reduce((a, r) => a + r.value, 0);
  const r = 52;
  const c = 2 * Math.PI * r;
  let off = 0;
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 140 140" className="size-[132px] shrink-0" role="img" aria-label={`${d.dash.total} members by role`}>
        {d.roles.map(s => {
          const len = (s.value / total) * c;
          const el = <circle key={s.label} cx="70" cy="70" r={r} fill="none" stroke={s.color} strokeWidth="16" strokeDasharray={`${len - 1.5} ${c}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" />;
          off += len;
          return el;
        })}
        <text x="70" y="72" textAnchor="middle" className="fill-ink text-[22px] font-bold">
          {d.dash.total}
        </text>
        <text x="70" y="90" textAnchor="middle" className="fill-ink-2 text-[10px]">
          Members
        </text>
      </svg>
      <ul className="min-w-0 flex-1 space-y-2.5 text-[0.76rem]">
        {d.roles.map(s => (
          <li key={s.label} className="flex items-center gap-2">
            <span className="size-2 shrink-0 rounded-full" style={{background: s.color}} />
            <span className="min-w-0 flex-1 truncate text-ink-2">{s.label}</span>
            <span className="font-semibold whitespace-nowrap">
              {s.value} <span className="font-normal text-ink-3">({s.pct}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Trend({d}: {d: TeamData}) {
  const {days, completion, productivity} = d.trend;
  const [hover, setHover] = useState(days.length - 1);
  const W = 340;
  const H = 150;
  const x0 = 30;
  const y = (v: number) => 12 + ((100 - v) / 40) * (H - 30);
  const x = (i: number) => x0 + (i * (W - x0 - 14)) / (days.length - 1);
  const line = (vals: number[]) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  const area = `${line(completion)} L${x(days.length - 1)},${H - 18} L${x(0)},${H - 18} Z`;
  const tx = Math.min(Math.max(x(hover) - 50, x0), W - 104);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Team performance trend" onMouseLeave={() => setHover(days.length - 1)}>
      <defs>
        <linearGradient id="tt-area" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ff7a1a" stopOpacity="0.22" />
          <stop offset="1" stopColor="#a855f7" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      {[100, 90, 80, 70, 60].map(v => (
        <g key={v}>
          <text x="2" y={y(v) + 3} className="fill-ink-3 text-[7px]">
            {v}%
          </text>
          <line x1={x0} x2={W - 8} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeDasharray="2 3" />
        </g>
      ))}
      <path d={area} fill="url(#tt-area)" />
      <path d={line(completion)} fill="none" stroke="#ff7a1a" strokeWidth="1.6" />
      <path d={line(productivity)} fill="none" stroke="#a855f7" strokeWidth="1.6" />
      {days.map((dy, i) => (
        <g key={dy}>
          <rect x={x(i) - 18} y={0} width={36} height={H - 14} fill="transparent" onMouseEnter={() => setHover(i)} />
          <circle cx={x(i)} cy={y(completion[i]!)} r={i === hover ? 3.4 : 2.4} fill="var(--surface)" stroke="#ff7a1a" strokeWidth="1.3" pointerEvents="none" />
          <circle cx={x(i)} cy={y(productivity[i]!)} r={i === hover ? 3.4 : 2.4} fill="var(--surface)" stroke="#a855f7" strokeWidth="1.3" pointerEvents="none" />
          <text x={x(i)} y={H - 3} textAnchor="middle" className="fill-ink-3 text-[7px]">
            {dy}
          </text>
        </g>
      ))}
      <line x1={x(hover)} x2={x(hover)} y1={y(completion[hover]!)} y2={H - 18} stroke="#ff7a1a" strokeOpacity="0.25" strokeWidth="6" pointerEvents="none" />
      <g pointerEvents="none" transform={`translate(${tx},4)`}>
        <rect width="98" height="46" rx="7" fill="var(--surface)" stroke="var(--line)" />
        <text x="10" y="14" className="fill-ink text-[7.5px] font-bold">
          {days[hover]}
        </text>
        <text x="10" y="27" className="fill-ink-2 text-[7.5px]">
          Completion: <tspan className="fill-ink font-bold">{completion[hover]}%</tspan>
        </text>
        <text x="10" y="39" className="fill-ink-2 text-[7.5px]">
          Productivity: <tspan className="fill-ink font-bold">{productivity[hover]}%</tspan>
        </text>
      </g>
    </svg>
  );
}

const TASK_ICON = [ClipboardCheck, Users, ClipboardList, CalendarDays];

export default function TeamDashboardPage() {
  return (
    <WithTeam>
      {d => (
        <>
          <section className="relative overflow-hidden rounded-[22px] border border-line bg-surface shadow-card">
            <div className="absolute inset-y-0 right-0 hidden w-[46%] overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_45%)] md:block">
              <Image src="/Inbound operations hero.png" alt="" fill sizes="460px" className="origin-right scale-[1.35] object-cover object-right" priority />
            </div>
            <div className="relative z-10 p-6">
              <h1 className="text-[clamp(1.7rem,2.8vw,2.2rem)] leading-tight font-bold tracking-tight">Team &amp; Tasks Dashboard</h1>
              <p className="mt-2 max-w-[60%] text-[0.9rem] text-ink-2 max-md:max-w-none">Manage warehouse team, task assignment, shifts and performance in one place.</p>
              <div className="mt-8">
                <HeroSelects />
              </div>
            </div>
          </section>

          <PillNav label="Team dashboard views" items={DASH_TABS.map((t, i) => ({...t, on: i === 0}))} />

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <Kpi icon={<Users size={15} />} tone="bg-orange-soft text-brand" value={d.dash.total} label="Total Team" delta={{up: true, text: '+6%', hint: 'vs last month'}} />
            <Kpi icon={<CalendarDays size={15} />} tone="bg-green-soft text-green" value={d.dash.activeInShift} label="Active in Shift" ring={{pct: d.dash.activePct, color: '#22c55e'}} />
            <Kpi icon={<ClipboardList size={15} />} tone="bg-orange-soft text-brand" value={d.dash.open} label="Open Tasks" ring={{pct: d.dash.openPct, color: '#ff7a1a'}} />
            <Kpi icon={<CheckCircle2 size={15} />} tone="bg-green-soft text-green" value={d.dash.completed} label="Tasks Completed" delta={{up: true, text: '+12%', hint: 'today'}} />
            <Kpi icon={<Clock size={15} />} tone="bg-red-soft text-red" value={d.dash.risk} label="SLA At Risk" delta={{up: false, text: '-50%', hint: 'vs yesterday'}} />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <section className={card}>
              <h2 className="mb-5 text-[0.98rem] font-bold">Team Distribution by Role</h2>
              <Donut d={d} />
            </section>
            <section className={card}>
              <h2 className="mb-5 text-[0.98rem] font-bold">Task Status Overview</h2>
              <ul className="space-y-4">
                {d.taskStatus.map(s => (
                  <li key={s.label} className="grid grid-cols-[minmax(0,6.5rem)_1fr_2.2rem] items-center gap-2 text-[0.76rem]">
                    <span className="truncate text-ink-2" title={s.label}>
                      {s.label}
                    </span>
                    <span className="h-2 overflow-hidden rounded-full bg-track">
                      <span className="block h-full rounded-full bg-[linear-gradient(90deg,#ff7a1a,#fbbf24)]" style={{width: `${s.pct}%`}} />
                    </span>
                    <span className="text-right font-semibold">{s.pct}%</span>
                  </li>
                ))}
              </ul>
            </section>
            <section className={card}>
              <h2 className="mb-5 flex items-center gap-2 text-[0.98rem] font-bold">
                <CalendarDays size={16} /> Today&apos;s Shift Status
              </h2>
              <ul className="space-y-4">
                {d.shiftStatus.map(s => (
                  <li key={s.name} className="flex gap-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted" style={{color: s.icon === 'moon' ? '#6366f1' : '#f59e0b'}}>
                      {s.icon === 'moon' ? <Moon size={15} /> : <Sun size={15} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex justify-between text-[0.78rem] font-semibold">
                        {s.name}
                        <span>
                          {s.on}/{s.of}
                        </span>
                      </p>
                      <p className="text-[0.68rem] text-ink-3">{s.time}</p>
                      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-track">
                        <span className="block h-full rounded-full" style={{width: `${(s.on / s.of) * 100}%`, background: s.color}} />
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
            <section className={card}>
              <div className="mb-2 flex flex-wrap items-start gap-3">
                <h2 className="flex-1 text-[0.98rem] leading-snug font-bold">
                  Team Performance
                  <br />
                  Trend
                </h2>
                <span className="flex gap-3 text-[0.68rem] text-ink-2">
                  <span className="flex items-center gap-1">
                    <span className="size-1.5 rounded-full bg-[#ff7a1a]" /> Task Completion
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="size-1.5 rounded-full bg-[#a855f7]" /> Productivity
                  </span>
                </span>
              </div>
              <Trend d={d} />
            </section>
            <section className={card}>
              <div className="mb-3 flex items-center">
                <h2 className="flex-1 text-[0.98rem] font-bold">Pending Tasks ({d.pendingCount})</h2>
                <Link href="/team/tasks" className="inline-flex items-center gap-1 text-[0.8rem] font-semibold text-brand hover:underline">
                  View All <ArrowRight size={14} />
                </Link>
              </div>
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-[0.78rem]">
                  <thead className="text-[0.66rem] font-semibold tracking-wide text-ink-3 uppercase">
                    <tr>
                      <th className="px-2 py-2.5">Task</th>
                      <th className="px-2 py-2.5">Assigned to</th>
                      <th className="px-2 py-2.5">Priority</th>
                      <th className="px-2 py-2.5 text-right">Due in</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.pending.slice(0, 4).map((p, i) => {
                      const Icon = TASK_ICON[i % TASK_ICON.length]!;
                      return (
                        <tr key={p.task + i}>
                          <td className="px-2 py-2.5">
                            <span className="flex items-center gap-2.5">
                              <Icon size={14} className="shrink-0 text-brand" /> {p.task}
                            </span>
                          </td>
                          <td className="px-2 py-2.5 whitespace-nowrap">
                            <span className="inline-flex items-center gap-2">
                              <Avatar name={p.who} size={24} /> {p.who}
                            </span>
                          </td>
                          <td className="px-2 py-2.5">
                            <Tag tone={PRIORITY_TONE[p.priority]}>{p.priority}</Tag>
                          </td>
                          <td className={cn('px-2 py-2.5 text-right whitespace-nowrap', /min/.test(p.due) && 'font-semibold text-red')}>{p.due}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <section className={cn(card, 'flex flex-wrap items-center gap-3 p-3')}>
            <h2 className="flex items-center gap-2 px-2 text-[0.95rem] font-bold">
              <Zap size={16} className="fill-amber text-amber" /> Quick Actions
            </h2>
            <div className="grid min-w-0 flex-1 grid-cols-2 gap-2.5 sm:grid-cols-5">
              {[
                {label: 'Add Team Member', href: '/team/members?add=1', icon: UserPlus},
                {label: 'Assign Task', href: '/team/priorities?assign=1', icon: ClipboardCheck},
                {label: 'Create Shift', href: '/team/shifts', icon: CalendarPlus},
                {label: 'Mark Attendance', href: '/team/shifts?mark=1', icon: Fingerprint},
                {label: 'View Performance', href: '/team/productivity', icon: BarChart3},
              ].map(a => (
                <Link key={a.label} href={a.href} className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface px-2 py-3 text-center text-[0.78rem] font-semibold shadow-card transition hover:border-brand hover:text-brand">
                  <a.icon size={17} className="text-brand" />
                  {a.label}
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
    </WithTeam>
  );
}
