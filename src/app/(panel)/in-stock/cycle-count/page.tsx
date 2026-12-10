'use client';
import {useMemo, useState, type ReactNode} from 'react';
import {useRouter} from 'next/navigation';
import {AlertTriangle, ArrowRight, Box, Calendar, CalendarDays, ChevronDown, ClipboardList, Download, FileText, GanttChartSquare, List, MoreVertical, Play, Plus, Search, Target, UserCog, Users} from 'lucide-react';
import {InvBtn, InvCard, InvTable, Pager, Pill, Td} from '@/components/inventory/InvKit';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {ColorDonut} from '@/components/charts';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {createCountPlan, downloadCsv, getCyclePlanner, type Abc, type PlanRow} from '@/repositories/inventory-count.repository';
import {toast} from '@/store';

type View = 'week' | 'timeline' | 'list';
const ABC_CLS: Record<Abc, string> = {A: 'bg-red-soft text-red', B: 'bg-orange-soft text-brand', C: 'bg-red-soft text-[#d33a2c]'};
const CELL_CLS = {
  soft: 'bg-[#ffe6d2] text-[#c2410c] dark:bg-orange-soft dark:text-orange',
  pale: 'bg-[#fff1e2] text-[#c2410c] dark:bg-orange-soft dark:text-orange',
  strong: 'bg-[linear-gradient(180deg,#ffa25e,#ff8a3d)] text-[#5a1e00] font-semibold',
  pink: 'bg-[#ffe4ee] text-[#c0265a] dark:bg-red-soft dark:text-red',
  purple: 'bg-[#efe8ff] text-[#7c3aed] dark:bg-purple-soft dark:text-purple',
} as const;
const TEAM_TONE: Record<string, string> = {A: 'bg-orange-soft text-brand', B: 'bg-red-soft text-red', C: 'bg-purple-soft text-purple'};
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function Kpi({label, value, icon, tone, foot}: {label: string; value: string; icon: ReactNode; tone: string; foot: ReactNode}) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-[18px] border border-line bg-surface p-4 shadow-card">
      <div className="min-w-0">
        <p className="text-[0.84rem] text-ink-2">{label}</p>
        <p className="mt-1 text-[1.55rem] leading-tight font-bold tracking-tight">{value}</p>
        <div className="mt-2 text-[0.76rem] text-ink-2">{foot}</div>
      </div>
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', tone)}>{icon}</span>
    </div>
  );
}

function MiniSelect({value, options, onChange, label, icon}: {value: string; options: string[]; onChange: (v: string) => void; label: string; icon?: ReactNode}) {
  return (
    <label className="relative inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-[0.86rem] font-medium">
      {icon}
      {value} <ChevronDown size={14} className="text-ink-3" />
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {options.map(o => <option key={o}>{o}</option>)}
      </select>
    </label>
  );
}

export default function CycleCountPlanner() {
  const router = useRouter();
  const res = useResource(getCyclePlanner);
  const d = res.data;
  const [zone, setZone] = useState('All Zones');
  const [category, setCategory] = useState('All Categories');
  const [range, setRange] = useState('03 Feb 2025 – 09 Feb 2025');
  const [abc, setAbc] = useState<Set<Abc>>(new Set());
  const [view, setView] = useState<View>('week');
  const [day, setDay] = useState('Wed');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [menu, setMenu] = useState(false);
  const [added, setAdded] = useState<PlanRow[]>([]);
  const [teamOf, setTeamOf] = useState<Record<string, string>>({});
  const [assign, setAssign] = useState(false);
  const [assignTeam, setAssignTeam] = useState('Team A');
  const [create, setCreate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({zone: 'Z1 – Receiving', category: 'Grains', abc: 'A' as Abc, items: '10000', date: '06 Feb 2025', team: 'Team A'});

  const plans = useMemo(() => [...added, ...(d?.plans ?? [])].map(p => ({...p, team: teamOf[p.id] ?? p.team})), [added, d, teamOf]);
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const k = d.kpis;

  const filtered = plans.filter(
    p =>
      (zone === 'All Zones' || p.zone === zone) &&
      (category === 'All Categories' || p.category === category) &&
      (!abc.size || abc.has(p.abc)) &&
      `${p.id} ${p.zone} ${p.category} ${p.team}`.toLowerCase().includes(q.toLowerCase()),
  );
  const per = 5;
  const pages = Math.max(1, Math.ceil(filtered.length / per));
  const cur = Math.min(page, pages);
  const slice = filtered.slice((cur - 1) * per, cur * per);
  const abcCount = (x: Abc) => plans.filter(p => p.abc === x).length;
  const maxW = 60000;

  const toggleAbc = (x: Abc) => {
    setAbc(s => {
      const n = new Set(s);
      if (n.has(x)) n.delete(x);
      else n.add(x);
      return n;
    });
    setPage(1);
  };
  const exportRows = (rows: PlanRow[], name: string) => {
    downloadCsv(name, [['Plan ID', 'Zone', 'Category', 'ABC', 'Items to Count', 'Scheduled Date', 'Assigned Team', 'Status'], ...rows.map(p => [p.id, p.zone, p.category, p.abc, p.items, p.date, p.team, p.status])]);
  };
  const doCreate = async () => {
    const items = Number(form.items);
    if (!items || items < 1) return setErr('Items to count must be a positive number.');
    setBusy(true);
    try {
      const row = await createCountPlan({zone: form.zone, category: form.category, abc: form.abc, items, date: form.date, team: form.team});
      setAdded(a => [row, ...a]);
      toast.success('Count plan created', `${row.id} scheduled for ${row.date} (${row.team}).`);
      setCreate(false);
      setErr('');
      setPage(1);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const doAssign = () => {
    const ids = sel.size ? [...sel] : filtered.map(p => p.id);
    setTeamOf(t => ({...t, ...Object.fromEntries(ids.map(id => [id, assignTeam]))}));
    toast.success('Team assigned', `${ids.length} count plan(s) assigned to ${assignTeam}.`);
    setAssign(false);
    setSel(new Set());
  };
  const startCount = (p?: PlanRow) => {
    toast.info('Starting cycle count', p ? `${p.id} · ${p.zone}` : 'Opening scanner');
    router.push('/in-stock/cycle-count/scan');
  };

  return (
    <div className="rise space-y-5">
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">Cycle Count Planner</h1>
          <p className="mt-1 max-w-[520px] text-[0.9rem] text-ink-2">Plan, schedule, and allocate resources for upcoming cycle counts across zones, categories, and ABC priorities.</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <InvBtn onClick={() => setAssign(true)}><UserCog size={16} className="text-brand" /> Assign Team</InvBtn>
          <InvBtn
            onClick={() => {
              exportRows(filtered, 'cycle-count-sheet.csv');
              toast.success('Count sheet generated', `${filtered.length} plans exported.`);
            }}>
            <FileText size={16} className="text-brand" /> Generate Count Sheet
          </InvBtn>
          <InvBtn variant="orange" onClick={() => setCreate(true)}><Plus size={16} /> Create Count Plan</InvBtn>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <Kpi label="Planned Counts" value={String(plans.length)} icon={<ClipboardList size={18} />} tone="bg-orange-soft text-brand" foot={<><span className="font-semibold text-green">↗ {k.plannedDelta}</span> vs. last week</>} />
        <Kpi label="Due Counts" value={String(k.due)} icon={<CalendarDays size={18} />} tone="bg-purple-soft text-purple" foot="This week" />
        <Kpi label="Overdue Counts" value={String(k.overdue)} icon={<AlertTriangle size={18} />} tone="bg-red-soft text-red" foot={<><span className="font-semibold text-red">↗ {k.overdueDelta}</span> vs. last week</>} />
        <Kpi label="ABC Focus (A)" value={k.abcFocus} icon={<Target size={18} />} tone="bg-orange-soft text-brand" foot="of planned counts" />
        <Kpi label="Total to Count" value={fmt(k.total)} icon={<Box size={18} />} tone="bg-purple-soft text-purple" foot={`Across ${plans.length} counts`} />
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-[18px] border border-line bg-surface p-3 shadow-card">
        <span className="text-[0.86rem] font-medium">Zone</span>
        <MiniSelect label="Zone" value={zone} options={d.zones} onChange={v => (setZone(v), setPage(1))} />
        <span className="text-[0.86rem] font-medium">Category</span>
        <MiniSelect label="Category" value={category} options={d.categories} onChange={v => (setCategory(v), setPage(1))} />
        <span className="text-[0.86rem] font-medium">Plan For</span>
        <MiniSelect label="Plan For" value={range} options={d.ranges} onChange={setRange} icon={<Calendar size={14} className="text-ink-3" />} />
        <span className="flex-1" />
        <span className="text-[0.86rem] font-medium">ABC Priority</span>
        {(['A', 'B', 'C'] as Abc[]).map(x => (
          <button key={x} type="button" aria-pressed={abc.has(x)} onClick={() => toggleAbc(x)} className={cn('h-9 rounded-lg border px-3 text-[0.84rem] font-medium transition', abc.has(x) ? 'border-transparent bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white' : 'border-line hover:border-brand')}>
            {x} ({abcCount(x)})
          </button>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <InvCard title="Count Workload Across the Week">
          <p className="-mt-3 text-[0.8rem] text-ink-2">Planned items to count per day (units)</p>
          <div className="mt-4 flex gap-2">
            <div className="flex h-[200px] flex-col justify-between pb-0 text-right text-[0.7rem] text-ink-3">
              {['60K', '50K', '40K', '30K', '20K', '10K', '0'].map(t => <span key={t}>{t}</span>)}
            </div>
            <div className="relative flex-1">
              <div className="absolute inset-x-0 top-0 flex h-[200px] flex-col justify-between" aria-hidden>
                {Array.from({length: 7}, (_, i) => <span key={i} className="border-t border-dashed border-line" />)}
              </div>
              <div className="relative flex h-[200px] items-end justify-around gap-2">
                {d.workload.map(w => {
                  const on = w.d === day;
                  return (
                    <button key={w.d} type="button" onClick={() => setDay(w.d)} aria-pressed={on} aria-label={`${w.d} ${fmt(w.v)} units`} className="group flex h-full w-full max-w-[46px] flex-col items-center justify-end">
                      <span className={cn('mb-1 text-[0.72rem] font-semibold whitespace-nowrap', on ? 'rounded-md bg-brand px-1.5 py-0.5 text-white' : 'text-ink')}>{(w.v / 1000).toFixed(1)}K</span>
                      <span className={cn('w-full rounded-t-lg transition', on ? 'bg-[linear-gradient(180deg,#ff6a1f,#ff8a3d)]' : 'bg-[linear-gradient(180deg,#ffc58f,#ffe9d4)] group-hover:brightness-95')} style={{height: `${(w.v / maxW) * 100}%`}} />
                    </button>
                  );
                })}
              </div>
              <div className="mt-1 flex justify-around text-center text-[0.72rem] text-ink-2">
                {d.workload.map(w => (
                  <span key={w.d} className={cn('w-full max-w-[46px]', w.d === day && 'font-bold text-ink')}>
                    {w.d}<br />{w.date}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </InvCard>

        <InvCard
          title="Resource Allocation"
          action={
            <button type="button" onClick={() => setAssign(true)} className="text-[0.84rem] font-semibold text-brand hover:underline">
              Manage Teams →
            </button>
          }>
          <p className="-mt-3 text-[0.8rem] text-ink-2">Teams and count capacity for the plan period</p>
          <ul className="mt-6 space-y-5">
            {d.teams.map(t => {
              const p = Math.round((t.used / t.cap) * 100);
              return (
                <li key={t.id} className="flex items-center gap-3">
                  <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', TEAM_TONE[t.id])}><Users size={15} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{t.name}</span>
                    <span className="block text-[0.74rem] text-ink-2">{t.crew}</span>
                  </span>
                  <span className="text-right text-[0.84rem]">
                    <b>{p}%</b> <span className="text-ink-2">({fmt(t.used)} / {fmt(t.cap)})</span>
                    <span className="mt-1 block h-1 rounded-full bg-grey-soft"><span className="block h-full rounded-full bg-brand" style={{width: `${p}%`}} /></span>
                  </span>
                </li>
              );
            })}
          </ul>
        </InvCard>
      </div>

      <InvCard
        title="Cycle Count Schedule"
        note="(03 Feb – 09 Feb 2025)"
        action={
          <div className="inline-flex rounded-xl border border-line p-1 text-[0.84rem]">
            {(
              [
                ['week', 'Week', Calendar],
                ['timeline', 'Timeline', GanttChartSquare],
                ['list', 'List', List],
              ] as [View, string, typeof Calendar][]
            ).map(([id, label, Icon]) => (
              <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)} className={cn('inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium', view === id ? 'border border-brand text-brand' : 'text-ink-2 hover:text-ink')}>
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>
        }>
        {view === 'week' ? (
          <InvTable
            minW={920}
            head={[
              'Team / Resource',
              'Capacity / Day',
              ...d.workload.map(w => (
                <span key={w.d} className="block text-center">
                  {w.d}
                  <br />
                  <span className="font-normal">{w.date}</span>
                </span>
              )),
            ]}>
            {d.schedule.map(r => (
              <tr key={r.team}>
                <Td>
                  <span className="flex items-center gap-2.5 font-semibold">
                    <span className={cn('grid size-7 place-items-center rounded-full text-[0.74rem] font-bold', TEAM_TONE[r.letter])}>{r.letter}</span>
                    {r.team}
                  </span>
                </Td>
                <Td>{fmt(r.cap)}</Td>
                {r.cells.map((c, i) => (
                  <Td key={i} className="px-1.5 text-center">
                    {c ? (
                      <button type="button" onClick={() => toast.info(`${r.team} · ${DAYS[i]} ${d.workload[i]!.date}`, c[0])} className={cn('w-full rounded-lg px-2 py-2 text-[0.78rem] leading-tight hover:brightness-95', CELL_CLS[c[1]])}>
                        {c[0]}
                      </button>
                    ) : (
                      <span className="text-ink-3">—</span>
                    )}
                  </Td>
                ))}
              </tr>
            ))}
          </InvTable>
        ) : view === 'timeline' ? (
          <div className="space-y-4">
            {d.schedule.map(r => (
              <div key={r.team} className="grid grid-cols-[90px_1fr] items-center gap-3">
                <span className="font-semibold">{r.team}</span>
                <div className="grid grid-cols-7 gap-1">
                  {r.cells.map((c, i) => (
                    <span key={i} title={c?.[0]} className={cn('h-8 truncate rounded-md px-1.5 py-1.5 text-[0.7rem]', c ? CELL_CLS[c[1]] : 'bg-surface-2')}>
                      {c?.[0] ?? ''}
                    </span>
                  ))}
                </div>
              </div>
            ))}
            <div className="grid grid-cols-[90px_1fr] gap-3 text-[0.72rem] text-ink-3">
              <span />
              <div className="grid grid-cols-7 gap-1 text-center">{DAYS.map(x => <span key={x}>{x}</span>)}</div>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {d.schedule.flatMap(r =>
              r.cells.map((c, i) =>
                c ? (
                  <li key={`${r.team}${i}`} className="flex items-center gap-3 py-2.5 text-[0.86rem]">
                    <span className="w-28 text-ink-2">{DAYS[i]}, {d.workload[i]!.date}</span>
                    <span className="w-20 font-semibold">{r.team}</span>
                    <span className={cn('rounded-md px-2 py-1 text-[0.78rem]', CELL_CLS[c[1]])}>{c[0]}</span>
                  </li>
                ) : null,
              ),
            )}
          </ul>
        )}
      </InvCard>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,2.6fr)_minmax(0,1fr)]">
        <InvCard
          title="Scheduled Counts"
          note={`(${filtered.length})`}
          action={
            <div className="relative flex flex-wrap items-center gap-2">
              <label className="flex h-9 items-center gap-2 rounded-xl border border-line px-3 focus-within:border-brand">
                <Search size={14} className="text-ink-3" />
                <input value={q} onChange={e => (setQ(e.target.value), setPage(1))} placeholder="Search plan, zone, or category" className="w-48 bg-transparent text-[0.82rem] outline-none" />
              </label>
              <InvBtn className="h-9" onClick={() => (exportRows(filtered, 'scheduled-counts.csv'), toast.success('Exported', `${filtered.length} scheduled counts.`))}>
                <Download size={14} /> Export
              </InvBtn>
              <button type="button" aria-label="More actions" onClick={() => setMenu(m => !m)} className="grid size-9 place-items-center rounded-xl border border-line hover:border-brand"><MoreVertical size={15} /></button>
              {menu ? (
                <div className="absolute top-11 right-0 z-10 w-52 rounded-xl border border-line bg-surface p-1 text-[0.84rem] shadow-pop">
                  <button type="button" onClick={() => (setSel(new Set(filtered.map(p => p.id))), setMenu(false))} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-muted">Select all ({filtered.length})</button>
                  <button type="button" onClick={() => (setSel(new Set()), setMenu(false))} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-muted">Clear selection</button>
                  <button type="button" onClick={() => (setMenu(false), setAssign(true))} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-muted">Assign team…</button>
                  <button type="button" onClick={() => (setMenu(false), startCount())} className="block w-full rounded-lg px-3 py-2 text-left font-semibold text-brand hover:bg-orange-soft">Start count</button>
                </div>
              ) : null}
            </div>
          }>
          <InvTable
            minW={820}
            head={[
              <input key="c" type="checkbox" aria-label="Select page" className="size-4 accent-brand" checked={slice.length > 0 && slice.every(p => sel.has(p.id))} onChange={e => setSel(s => new Set(e.target.checked ? [...s, ...slice.map(p => p.id)] : [...s].filter(id => !slice.some(p => p.id === id))))} />,
              'Plan ID',
              'Zone',
              'Category',
              'ABC',
              <span key="i" className="block text-right">Items to Count</span>,
              'Scheduled Date',
              'Assigned Team',
              'Status',
              '',
            ]}>
            {slice.map(p => (
              <tr key={p.id}>
                <Td><input type="checkbox" aria-label={`Select ${p.id}`} className="size-4 accent-brand" checked={sel.has(p.id)} onChange={() => setSel(s => (s.has(p.id) ? (s.delete(p.id), new Set(s)) : new Set(s.add(p.id))))} /></Td>
                <Td className="font-semibold">{p.id}</Td>
                <Td>{p.zone}</Td>
                <Td>{p.category}</Td>
                <Td><span className={cn('grid size-6 place-items-center rounded-full text-[0.72rem] font-bold', ABC_CLS[p.abc])}>{p.abc}</span></Td>
                <Td className="text-right font-semibold">{fmt(p.items)}</Td>
                <Td>{p.date}</Td>
                <Td>{p.team}</Td>
                <Td><Pill tone="orange">{p.status}</Pill></Td>
                <Td>
                  <button type="button" aria-label={`Start count ${p.id}`} onClick={() => startCount(p)} className="grid size-8 place-items-center rounded-lg text-brand hover:bg-orange-soft"><Play size={15} /></button>
                </Td>
              </tr>
            ))}
            {!slice.length ? (
              <tr>
                <td colSpan={10} className="py-8 text-center text-[0.86rem] text-ink-3">No scheduled counts match the filters.</td>
              </tr>
            ) : null}
          </InvTable>
          <Pager page={cur} pages={pages} onPage={setPage} label={`Showing ${filtered.length ? (cur - 1) * per + 1 : 0}–${Math.min(cur * per, filtered.length)} of ${filtered.length}`} />
        </InvCard>

        <InvCard title="ABC Count Plan Summary">
          <p className="-mt-3 text-[0.8rem] text-ink-2">Planned counts and coverage by ABC priority</p>
          <div className="mt-6 grid place-items-center">
            <ColorDonut
              size={150}
              thickness={22}
              center={String(plans.length)}
              sub="Counts"
              parts={[
                {label: 'A – High', value: abcCount('A'), color: '#ff5a14'},
                {label: 'B – Medium', value: abcCount('B'), color: '#ffa65e'},
                {label: 'C – Low', value: abcCount('C'), color: '#ffd9b8'},
              ]}
            />
          </div>
          <ul className="mt-6 space-y-3 text-[0.84rem]">
            {(
              [
                ['A', 'A – High', '#ff5a14'],
                ['B', 'B – Medium', '#ffa65e'],
                ['C', 'C – Low', '#ffd9b8'],
              ] as [Abc, string, string][]
            ).map(([x, label, color]) => (
              <li key={x}>
                <button type="button" onClick={() => toggleAbc(x)} className={cn('flex w-full items-center gap-2 rounded-lg px-1 py-0.5 text-left hover:bg-muted', abc.has(x) && 'bg-orange-soft')}>
                  <span className="size-2.5 rounded-full" style={{background: color}} />
                  <span className="flex-1">{label}</span>
                  <b>{abcCount(x)}</b>
                  <span className="w-14 text-right text-ink-2">({((abcCount(x) / plans.length) * 100).toFixed(1)}%)</span>
                </button>
              </li>
            ))}
          </ul>
          <InvBtn variant="outline-orange" className="mt-6 w-full" onClick={() => startCount()}>
            Start Count <ArrowRight size={15} />
          </InvBtn>
        </InvCard>
      </div>

      <FieldModal open={create} title="Create Count Plan" sub="Schedule a new cycle count for a zone and category." primary="Create Plan" onPrimary={doCreate} onClose={() => (setCreate(false), setErr(''))} busy={busy} error={err}>
        <div className="grid gap-4 sm:grid-cols-2">
          <FlowField label="Zone" required>
            <select value={form.zone} onChange={e => setForm({...form, zone: e.target.value})} className={fieldCls}>
              {d.zones.slice(1).map(z => <option key={z}>{z}</option>)}
            </select>
          </FlowField>
          <FlowField label="Category" required>
            <select value={form.category} onChange={e => setForm({...form, category: e.target.value})} className={fieldCls}>
              {d.categories.slice(1).map(z => <option key={z}>{z}</option>)}
            </select>
          </FlowField>
          <FlowField label="ABC Priority" required>
            <select value={form.abc} onChange={e => setForm({...form, abc: e.target.value as Abc})} className={fieldCls}>
              {['A', 'B', 'C'].map(z => <option key={z}>{z}</option>)}
            </select>
          </FlowField>
          <FlowField label="Items to Count" required>
            <input inputMode="numeric" value={form.items} onChange={e => setForm({...form, items: e.target.value.replace(/\D/g, '')})} className={fieldCls} />
          </FlowField>
          <FlowField label="Scheduled Date" required>
            <select value={form.date} onChange={e => setForm({...form, date: e.target.value})} className={fieldCls}>
              {d.workload.map(w => <option key={w.date}>{w.date} 2025</option>)}
            </select>
          </FlowField>
          <FlowField label="Assigned Team" required>
            <select value={form.team} onChange={e => setForm({...form, team: e.target.value})} className={fieldCls}>
              {d.teams.map(t => <option key={t.id}>{t.name}</option>)}
            </select>
          </FlowField>
        </div>
      </FieldModal>

      <FieldModal open={assign} title="Assign Team" sub={sel.size ? `${sel.size} selected count plan(s)` : `All ${filtered.length} count plans in the current filter`} primary="Assign" onPrimary={doAssign} onClose={() => setAssign(false)}>
        <div className="space-y-2">
          {d.teams.map(t => (
            <label key={t.id} className={cn('flex cursor-pointer items-center gap-3 rounded-xl border p-3', assignTeam === t.name ? 'border-brand bg-orange-soft/40' : 'border-line')}>
              <input type="radio" name="team" checked={assignTeam === t.name} onChange={() => setAssignTeam(t.name)} className="accent-brand" />
              <span className="flex-1">
                <span className="block font-semibold">{t.name}</span>
                <span className="text-[0.78rem] text-ink-2">{t.crew}</span>
              </span>
              <span className="text-[0.84rem] font-semibold">{Math.round((t.used / t.cap) * 100)}% used</span>
            </label>
          ))}
        </div>
      </FieldModal>
    </div>
  );
}
