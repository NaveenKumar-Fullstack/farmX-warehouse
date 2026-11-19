'use client';
import {useState} from 'react';
import {ArrowUp, CalendarDays, CirclePlus, History, MoreVertical, ShieldAlert, Truck, ArrowRight} from 'lucide-react';
import {GateEmptyArt} from '@/components/illustrations/scenes';
import {TopKpi} from '@/components/ui/PageHead';
import {Donut} from '@/components/charts';
import {Icon} from '@/components/ui/Icon';
import {Card, TONE_BG, TONE_HEX, TONE_SOFT, TONE_TEXT} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {toast} from '@/store';
import type {GateActivity, GateKpi, GateStatus, Slice, StatusTone} from '@/types';

/** Figma gate KPI tile: uppercase label, tinted icon, big value, soft corner disc. */
export function GateKpiCard({k}: {k: GateKpi}) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-line bg-surface card-pad shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
      <div aria-hidden className={cn('absolute -right-8 -bottom-10 size-28 rounded-full opacity-70 transition group-hover:scale-110', TONE_SOFT[k.tone])} />
      <div className="relative flex items-start justify-between gap-3">
        <p className="pt-1 text-[0.76rem] font-semibold tracking-[0.08em] text-ink-2 uppercase">{k.label}</p>
        <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', TONE_SOFT[k.tone])}>
          <Icon name={k.icon} size={19} />
        </span>
      </div>
      <p className={cn('relative mt-4 text-[2.3rem] leading-none font-bold tracking-tight', k.id === 'done' ? 'text-green' : k.alert ? 'text-red' : 'text-ink')}>{k.value}</p>
      <p className={cn('relative mt-3 flex items-center gap-1 text-[0.84rem]', k.alert ? 'font-medium text-red' : 'text-ink-3')}>
        {k.up ? <ArrowUp size={14} className="text-green" /> : null}
        {k.alert ? <b>!</b> : null}
        {k.strong ? <b className="font-semibold text-green">{k.strong}</b> : null}
        <span className={cn(k.strong && 'text-ink-2')}>{k.hint}</span>
      </p>
    </div>
  );
}

const STATUS_STYLE: Record<GateStatus, {chip: string; dot: string}> = {
  Expected: {chip: 'bg-blue-soft text-[#1e3a8a] dark:text-[#9db8ff]', dot: 'bg-blue'},
  Arrived: {chip: 'bg-muted text-ink', dot: 'bg-ink-2'},
  'In Progress': {chip: 'bg-muted text-ink', dot: 'bg-red'},
  Blocked: {chip: 'bg-red-soft text-red', dot: ''},
  Completed: {chip: 'bg-green-soft text-green', dot: 'bg-green'},
};
export function GateStatusChip({status}: {status: GateStatus}) {
  const s = STATUS_STYLE[status];
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[0.82rem] font-semibold whitespace-nowrap', s.chip)}>
      {status === 'Blocked' ? <ShieldAlert size={13} /> : <span className={cn('size-1.5 rounded-full', s.dot)} />}
      {status}
    </span>
  );
}

/** Bay operations donut + legend pills. */
export function EntryStatusCard({slices}: {slices: Slice[]}) {
  const total = slices.reduce((t, s) => t + s.value, 0) || 1;
  const pct = Math.round(((slices[0]?.value ?? 0) / total) * 100);
  return (
    <Card className="h-full">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[0.72rem] font-semibold tracking-[0.08em] text-ink-2 uppercase">Bay Operations</p>
          <h3 className="mt-1 text-[1.35rem] font-semibold tracking-tight">Vehicle Entry Status</h3>
        </div>
        <button onClick={() => toast.info('Bay operations', 'Breakdown refreshes with the gate log every 30 s.')} aria-label="More" className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-muted">
          <MoreVertical size={18} />
        </button>
      </div>
      <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row sm:gap-8">
        <div className="relative">
          <Donut slices={slices} size={156} thickness={16} center="" sub="" />
          <div className="absolute inset-0 grid place-content-center text-center">
            <span className="text-[2.3rem] leading-none font-bold tracking-tight">{pct}%</span>
            <span className="mt-1.5 text-[0.68rem] font-semibold tracking-[0.12em] text-green uppercase">Completed</span>
          </div>
        </div>
        <ul className="w-full flex-1 space-y-2.5">
          {slices.map(s => (
            <li key={s.label} className="flex items-center gap-2 rounded-xl bg-blue-soft/70 px-3 py-2 text-[0.88rem] font-medium">
              <span className={cn('size-3 rounded-full', TONE_BG[s.tone])} />
              <span className="flex-1">{s.label}</span>
              <span className={cn('font-semibold', s.tone === 'orange' ? TONE_TEXT.red : 'text-ink')}>{Math.round((s.value / total) * 100)}%</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

export function RecentActivityCard({rows}: {rows: GateActivity[]}) {
  const [all, setAll] = useState(false);
  const list = all ? rows : rows.slice(0, 3);
  return (
    <Card className="h-full">
      <div className="mb-4 flex items-center gap-2">
        <History size={19} className="text-green" />
        <h3 className="flex-1 text-[1.35rem] font-semibold tracking-tight">Recent Activity</h3>
        <button onClick={() => setAll(v => !v)} className="inline-flex items-center gap-1 text-[0.86rem] font-semibold text-green hover:underline">
          {all ? 'Show less' : 'View All'} <ArrowRight size={14} />
        </button>
      </div>
      <ul className="space-y-2.5">
        {list.map(r => (
          <li key={r.id} className="rise flex items-center gap-3 rounded-2xl bg-surface-2 px-3.5 py-3">
            <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', r.kind === 'in' ? TONE_SOFT.green : TONE_SOFT.orange)}>
              <Truck size={19} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold tracking-tight">{r.vehicle}</span>
              <span className="flex items-center gap-1 text-[0.84rem] font-medium" style={{color: TONE_HEX[r.tone]}}>
                <span className="size-1.5 rounded-full" style={{background: TONE_HEX[r.tone]}} />
                {r.event} • {r.time}
              </span>
            </span>
            <span className="rounded-md bg-surface px-2 py-1 font-mono text-[0.74rem] text-ink-2 shadow-card">{r.chip}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Small round icon button used in table actions. */
export function IconBtn({label, onClick, tone = 'ink', children}: {label: string; onClick: () => void; tone?: 'ink' | 'red' | 'green'; children: React.ReactNode}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn('grid size-9 place-items-center rounded-lg bg-surface-2 transition hover:-translate-y-0.5 hover:shadow-card', tone === 'red' ? 'text-red hover:bg-red-soft' : tone === 'green' ? 'text-green hover:bg-green-soft' : 'text-ink-2 hover:bg-muted hover:text-ink')}>
      {children}
    </button>
  );
}

/** Section title row used inside gate modals (icon tile + title + subtitle + tag). */
export function SectionHead({icon, title, sub, tag, tagTone = 'grey'}: {icon: React.ReactNode; title: string; sub?: string; tag?: React.ReactNode; tagTone?: 'grey' | 'blue' | 'green' | 'red'}) {
  return (
    <div className="mb-4 flex flex-wrap items-start gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-soft text-brand">{icon}</span>
      <div className="min-w-0 flex-1">
        <h3 className="text-[1.12rem] font-semibold tracking-tight">{title}</h3>
        {sub ? <p className="text-[0.84rem] text-ink-2">{sub}</p> : null}
      </div>
      {tag ? (
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[0.76rem] font-semibold',
            tagTone === 'blue' ? 'bg-blue-soft text-[#1e3a8a] dark:text-[#9db8ff]' : tagTone === 'green' ? 'bg-green-soft text-green' : tagTone === 'red' ? 'bg-red text-white' : 'bg-muted text-ink-2',
          )}>
          {tag}
        </span>
      ) : null}
    </div>
  );
}

/** No vehicles at this node's gate (Figma empty state). */
export function GateEmpty({kpis, onNew, onSchedule}: {kpis: {id: string; label: string; value: string; icon: string; tone: StatusTone}[]; onNew: () => void; onSchedule: () => void}) {
  return (
    <div className="rise space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {kpis.map(k => (
          <TopKpi key={k.id} label={k.label} value={k.value} icon={k.icon} tone={k.id === 'progress' ? 'red' : k.tone} />
        ))}
      </div>
      <div className="flex flex-col items-center px-4 py-10 text-center">
        <GateEmptyArt className="w-full max-w-[460px]" />
        <h2 className="mt-8 text-[1.45rem] font-semibold tracking-tight">No Vehicles at Gate</h2>
        <p className="mt-2 max-w-lg text-[0.98rem] text-ink-2">There are no planned shipments or arriving vehicles at the moment. Gate boom is secured and weighbridge scale is calibrated to zero.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button onClick={onNew} className="brand-gradient inline-flex h-11 items-center gap-2 rounded-xl px-5 font-semibold text-white shadow-[0_10px_24px_-12px_var(--brand)]">
            <CirclePlus size={18} /> New Shipment
          </button>
          <button onClick={onSchedule} className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-soft px-5 font-semibold hover:brightness-95">
            <CalendarDays size={17} /> View Schedule
          </button>
        </div>
      </div>
    </div>
  );
}
