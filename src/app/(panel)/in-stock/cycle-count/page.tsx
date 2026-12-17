'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useMemo, useState, type ReactNode} from 'react';
import {AlertTriangle, Box, Calendar, CalendarDays, ClipboardList, Pencil, Plus, Search, Target, Users} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, DeltaText, label, nf, pctText, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {InvBtn, InvCard, InvTable, Pill, Td} from '@/components/inventory/InvKit';
import {CountPill, CreateCountModal, ReasonModal, ScheduleModal} from '@/components/stock/CountParts';
import {ComingSoon, Pager} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {ABC, COUNT_STATUSES, countRepository as C, type Abc, type CountTask, type Schedule} from '@/repositories/inventory-count.repository';
import {storageRepository} from '@/repositories/storage.repository';
import {useCan} from '@/store/shell';

const ABC_CLS: Record<Abc, string> = {A: 'bg-red-soft text-red', B: 'bg-orange-soft text-brand', C: 'bg-purple-soft text-purple'};
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const sel = 'h-10 rounded-lg border border-line bg-surface px-2.5 text-[0.86rem]';

function Kpi({label: l, value, icon, tone, foot}: {label: string; value: ReactNode; icon: ReactNode; tone: string; foot?: ReactNode}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-[18px] border border-line bg-surface p-4 shadow-card">
      <div className="min-w-0">
        <p className="text-[0.84rem] text-ink-2">{l}</p>
        <p className="mt-1 text-[1.55rem] leading-tight font-bold tracking-tight">{value}</p>
        {foot ? <div className="mt-1 text-[0.78rem] text-ink-3">{foot}</div> : null}
      </div>
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', tone)}>{icon}</span>
    </div>
  );
}

/** Monday 00:00 (local) of the current week. */
function weekStart() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/** 03.15 / 03.32 Cycle Count Planner on counts, counts/kpis and counts/schedules. */
export default function CycleCountPlanner() {
  const router = useRouter();
  const can = useCan();
  const {warehouseId, period} = useDashScope();
  const [status, setStatus] = useState('');
  const [abcClass, setAbc] = useState<Abc | ''>('');
  const [zoneId, setZone] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [tick, setTick] = useState(0);
  const [create, setCreate] = useState(false);
  const [sched, setSched] = useState<Schedule | 'new' | null>(null);
  const [cancel, setCancel] = useState<CountTask | null>(null);
  const cancelW = useWrite();
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim().length >= 2 ? q.trim() : ''), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => setPage(1), [status, abcClass, zoneId, query, warehouseId]);
  const month = new Date().toISOString().slice(0, 7);
  const closed = status === 'COMPLETED' || status === 'CANCELLED';
  const kpis = useLoad(sig => C.kpis(warehouseId, {signal: sig}), [warehouseId, tick]);
  const grid = useLoad(sig => (warehouseId ? storageRepository.grid({warehouseId}, {signal: sig}) : Promise.resolve(null)), [warehouseId]);
  const schedules = useLoad(sig => C.schedules(warehouseId, month, {signal: sig}), [warehouseId, month, tick]);
  const list = useLoad(
    sig =>
      C.list(
        {warehouseId, status: status || undefined, abcClass: abcClass || undefined, zoneId: zoneId || undefined, q: query || undefined, ...(closed ? {from: period.from.slice(0, 10), to: period.to.slice(0, 10)} : {})},
        page,
        limit,
        {signal: sig},
      ),
    [warehouseId, status, abcClass, zoneId, query, page, limit, closed, period.from, period.to, tick],
  );
  // The open counts of the week, for the workload strip (display grouping of server rows only).
  const open = useLoad(sig => C.list({warehouseId}, 1, 100, {signal: sig}), [warehouseId, tick]);
  const week = useMemo(() => {
    const start = weekStart().getTime();
    const cells = DAYS.map(() => ({counts: 0, runs: 0}));
    for (const c of open.data?.items ?? []) {
      if (!c.dueAt) continue;
      const i = Math.floor((new Date(c.dueAt).getTime() - start) / 864e5);
      if (i >= 0 && i < 7) cells[i]!.counts += 1;
    }
    for (const s of schedules.data ?? [])
      for (const run of s.runsInMonth ?? []) {
        const i = Math.floor((new Date(run).getTime() - start) / 864e5);
        if (i >= 0 && i < 7) cells[i]!.runs += 1;
      }
    return cells;
  }, [open.data, schedules.data]);
  const k = kpis.data;
  const v = (n: number | undefined) => (kpis.status === 'loading' ? '…' : nf(n));
  const manage = can('counts.manage');
  const doCancel = async (reason: string) => {
    if (!cancel) return;
    const r = await cancelW.run(key => C.cancel(cancel.id, reason, key), {success: `${cancel.countNo} cancelled`, reload: () => setTick(t => t + 1)});
    if (r) {
      setCancel(null);
      setTick(t => t + 1);
    }
  };

  return (
    <div className="rise space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">Cycle Count Planner</h1>
          <p className="text-[0.9rem] text-ink-2">Plan, freeze and track cycle counts by bin, rack, zone, SKU or ABC class.</p>
        </div>
        {manage ? (
          <>
            <InvBtn onClick={() => setSched('new')} disabled={!warehouseId}>
              <CalendarDays size={16} /> New schedule
            </InvBtn>
            <InvBtn variant="orange" onClick={() => setCreate(true)} disabled={!warehouseId}>
              <Plus size={16} /> Create Count
            </InvBtn>
          </>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
        <Kpi label="Planned Counts" value={v(k?.scheduled)} icon={<ClipboardList size={19} />} tone="bg-orange-soft text-brand" foot={k ? `${nf(k.inProgress)} in progress · ${nf(k.paused)} paused` : undefined} />
        <Kpi label="Due Counts" value={v(k?.dueThisWeek)} icon={<Calendar size={19} />} tone="bg-blue-soft text-blue" foot="Still due this week" />
        <Kpi label="Overdue Counts" value={<span className="text-red">{v(k?.overdue)}</span>} icon={<AlertTriangle size={19} />} tone="bg-red-soft text-red" foot={k ? `${nf(k.variance)} in variance · ${nf(k.pendingApproval)} awaiting approval` : undefined} />
        <Kpi label="ABC Focus (A)" value={kpis.status === 'loading' ? '…' : pctText(k?.abcFocusPct)} icon={<Target size={19} />} tone="bg-purple-soft text-purple" foot="Share of open counts in class A" />
        <Kpi
          label="Total to Count"
          value={v(k?.totalUnits)}
          icon={<Box size={19} />}
          tone="bg-green-soft text-green"
          foot={
            k ? (
              <>
                {nf(k.completed7d)} completed in 7 days <DeltaText pct={k.delta.changePct} />
              </>
            ) : undefined
          }
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <InvCard title="Count Workload Across the Week" note="(open counts by due day · scheduled runs)">
          <div className="grid grid-cols-7 gap-2">
            {DAYS.map((d, i) => (
              <div key={d} className={cn('rounded-xl p-3 text-center', week[i]!.counts + week[i]!.runs ? 'bg-[#ffe6d2] text-[#c2410c] dark:bg-orange-soft dark:text-orange' : 'bg-surface-2 text-ink-3')}>
                <p className="text-[0.78rem] font-semibold">{d}</p>
                <p className="mt-1 text-[1.3rem] font-bold">{nf(week[i]!.counts)}</p>
                <p className="text-[0.72rem]">{week[i]!.runs ? `+${week[i]!.runs} scheduled` : ''}</p>
              </div>
            ))}
          </div>
        </InvCard>
        <InvCard title="Resource Allocation" icon={<Users size={17} />}>
          <p className="text-[0.88rem] text-ink-2">Count teams and daily counting capacity per team.</p>
          <ComingSoon className="mt-3" />
        </InvCard>
      </div>

      <InvCard title="Cycle Count Schedule" note="(recurring runs)">
        <Block s={schedules} h="h-32">
          {rows => (
            <InvTable head={['Schedule', 'Scope', 'Frequency', 'Next run', 'Blind', 'Runs this month', 'State', '']}>
              {rows.map(s => (
                <tr key={s.id}>
                  <Td className="font-semibold">{s.name}</Td>
                  <Td>
                    {s.abcClass ? <span className={cn('rounded px-1.5 py-0.5 text-[0.76rem] font-semibold', ABC_CLS[s.abcClass])}>Class {s.abcClass}</span> : null}{' '}
                    {s.zoneId ? (grid.data?.zones.find(z => z.id === s.zoneId)?.code ?? 'Zone') : ''}
                  </Td>
                  <Td>{label(s.frequency)}</Td>
                  <Td className="text-[0.84rem]">{timeText(s.nextCountAt)}</Td>
                  <Td>{s.blind ? 'Yes' : 'No'}</Td>
                  <Td>{nf(s.runsInMonth?.length ?? 0)}</Td>
                  <Td>
                    <Pill tone={s.active ? 'green' : 'grey'}>{s.active ? 'Active' : 'Paused'}</Pill>
                  </Td>
                  <Td>
                    {manage ? (
                      <button type="button" aria-label={`Edit ${s.name}`} onClick={() => setSched(s)} className="text-ink-2 hover:text-brand">
                        <Pencil size={15} />
                      </button>
                    ) : null}
                  </Td>
                </tr>
              ))}
              {!rows.length ? (
                <tr>
                  <Td className="py-8 text-center text-ink-3">No recurring schedules.</Td>
                </tr>
              ) : null}
            </InvTable>
          )}
        </Block>
      </InvCard>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <InvCard title="Scheduled Counts">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <label className="flex h-10 min-w-[200px] flex-1 items-center gap-2 rounded-lg border border-line px-3">
              <Search size={15} className="text-ink-3" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Count no. or scope" aria-label="Search counts" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
            </label>
            <select value={status} onChange={e => setStatus(e.target.value)} aria-label="Status" className={sel}>
              <option value="">All open</option>
              {COUNT_STATUSES.map(s => (
                <option key={s} value={s}>
                  {label(s)}
                </option>
              ))}
            </select>
            <select value={abcClass} onChange={e => setAbc(e.target.value as Abc | '')} aria-label="ABC class" className={sel}>
              <option value="">Any class</option>
              {ABC.map(a => (
                <option key={a} value={a}>
                  Class {a}
                </option>
              ))}
            </select>
            <select value={zoneId} onChange={e => setZone(e.target.value)} aria-label="Zone" className={sel} disabled={!warehouseId}>
              <option value="">All zones</option>
              {(grid.data?.zones ?? []).map(z => (
                <option key={z.id} value={z.id}>
                  {z.code} · {z.name}
                </option>
              ))}
            </select>
          </div>
          {closed ? <p className="mb-2 text-[0.78rem] text-ink-3">Completed and cancelled counts use the header date range (at most 92 days).</p> : null}
          <Block s={list} h="h-60">
            {d => (
              <>
                <InvTable minW={940} head={['Count No.', 'Scope', 'Class', 'Team', 'Items', 'Due', 'Status', '']}>
                  {d.items.map(c => (
                    <tr key={c.id} className="hover:bg-surface-2">
                      <Td className="font-mono text-[0.84rem] font-semibold">{c.countNo}</Td>
                      <Td>
                        {c.scopeLabel}
                        <span className="block text-[0.74rem] text-ink-3">
                          {label(c.countType)} · {nf(c.binCount)} bins{c.blind ? ' · blind' : ''}
                        </span>
                      </Td>
                      <Td>{c.abcClass ? <span className={cn('rounded px-1.5 py-0.5 text-[0.76rem] font-semibold', ABC_CLS[c.abcClass])}>{c.abcClass}</span> : '—'}</Td>
                      <Td className="text-[0.84rem]">
                        {c.counter?.name ?? 'Unassigned'}
                        {c.counters.length > 1 ? <span className="text-ink-3"> +{c.counters.length - 1}</span> : null}
                      </Td>
                      <Td>{c.itemsToCount === null ? '—' : nf(c.itemsToCount)}</Td>
                      <Td className={cn('text-[0.84rem]', c.dueAt && new Date(c.dueAt) < new Date() && 'font-semibold text-red')}>{c.dueAt ? timeText(c.dueAt) : '—'}</Td>
                      <Td>
                        <CountPill status={c.status} paused={c.paused} />
                      </Td>
                      <Td>
                        <div className="flex flex-wrap gap-2 text-[0.84rem] font-semibold whitespace-nowrap">
                          {['SCHEDULED', 'FROZEN', 'IN_PROGRESS', 'RECOUNT'].includes(c.status) ? (
                            <Link href={`/in-stock/cycle-count/scan?count=${c.id}`} className="text-brand hover:underline">
                              Count
                            </Link>
                          ) : null}
                          {['VARIANCE', 'RECOUNT', 'PENDING_APPROVAL', 'COMPLETED'].includes(c.status) ? (
                            <Link href={`/in-stock/cycle-count/review?count=${c.id}`} className="text-brand hover:underline">
                              Review
                            </Link>
                          ) : null}
                          <Link href={`/in-stock/reconciliation/session?count=${c.id}`} className="text-ink-2 hover:text-brand">
                            Session
                          </Link>
                          {manage && !['COMPLETED', 'CANCELLED', 'PENDING_APPROVAL'].includes(c.status) ? (
                            <button type="button" onClick={() => setCancel(c)} className="text-red hover:underline">
                              Cancel
                            </button>
                          ) : null}
                        </div>
                      </Td>
                    </tr>
                  ))}
                  {!d.items.length ? (
                    <tr>
                      <Td className="py-10 text-center text-ink-3">No counts match.</Td>
                    </tr>
                  ) : null}
                </InvTable>
                <Pager meta={d.meta} page={page} limit={limit} onPage={setPage} onLimit={setLimit} rowsShown={d.items.length} />
              </>
            )}
          </Block>
        </InvCard>

        <InvCard title="ABC Count Plan Summary" note="(recurring schedules by class)">
          <ul className="space-y-3">
            {ABC.map(a => {
              const rows = (schedules.data ?? []).filter(s => s.abcClass === a && s.active);
              const runs = rows.reduce((t, s) => t + (s.runsInMonth?.length ?? 0), 0);
              return (
                <li key={a} className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2.5">
                  <span className={cn('grid size-9 place-items-center rounded-lg text-[0.9rem] font-bold', ABC_CLS[a])}>{a}</span>
                  <span className="flex-1 text-[0.88rem]">
                    {rows.length ? rows.map(s => label(s.frequency)).join(', ') : 'No active schedule'}
                    <span className="block text-[0.76rem] text-ink-3">{runs} runs this month</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </InvCard>
      </div>

      {create ? <CreateCountModal onClose={() => setCreate(false)} onDone={c => (setCreate(false), router.push(`/in-stock/cycle-count/scan?count=${c.id}`))} /> : null}
      {sched ? <ScheduleModal schedule={sched === 'new' ? null : sched} onClose={() => setSched(null)} onDone={() => (setSched(null), setTick(t => t + 1))} /> : null}
      {cancel ? (
        <ReasonModal
          title={`Cancel ${cancel.countNo}`}
          sub="Unfreezes its bins. Not possible while its adjustment awaits a decision."
          primary="Cancel count"
          tone="red"
          busy={cancelW.busy}
          error={Object.values(cancelW.fieldErrors).join(' · ')}
          onClose={() => setCancel(null)}
          onSubmit={doCancel}
        />
      ) : null}
    </div>
  );
}
