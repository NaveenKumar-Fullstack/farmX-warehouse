'use client';
import {useMemo, useState} from 'react';
import {useRouter} from 'next/navigation';
import {AlertTriangle, ArrowRight, BarChart3, Box, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, FileText, Flag, LayoutList, MapPin, Pause, Play, Plus, RotateCcw, Search, Users, Warehouse} from 'lucide-react';
import {InvBtn, InvCard, InvCrumbs, InvTable, Pager, Pill, Td} from '@/components/inventory/InvKit';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {getReconSession, setFeedStatus, type FeedItem, type FeedStatus, type TaskRow} from '@/repositories/inventory-count.repository';
import {toast} from '@/store';
import type {StatusTone} from '@/types';

type Tab = 'overview' | 'sheets' | 'mismatches' | 'notes';
const AVATAR = ['bg-[#ffe1cc] text-[#c2410c]', 'bg-[#dfe8ff] text-[#2f5bd3]', 'bg-[#e3f6ec] text-[#128a5c]', 'bg-[#efe6ff] text-[#7c3aed]', 'bg-[#ffe4e6] text-[#d33a2c]'];
const initials = (n: string) => n.split(/[\s.]+/).filter(Boolean).map(p => p[0]).join('').slice(0, 2).toUpperCase();
const TASK_TONE: Record<TaskRow['status'], StatusTone> = {Counted: 'green', 'In Progress': 'amber', Pending: 'grey'};
const FEED_TONE: Record<FeedStatus, StatusTone> = {Open: 'red', Accepted: 'green', Recount: 'amber', Escalated: 'purple'};
const variance = (f: FeedItem) => f.counted - f.system;
const pct = (f: FeedItem) => ((variance(f) / f.system) * 100).toFixed(1);
const sgn = (n: number) => (n > 0 ? `+${fmt(n)}` : n < 0 ? `-${fmt(-n)}` : '0');

function Avatar({name, i, className}: {name: string; i: number; className?: string}) {
  return (
    <span title={name} className={cn('grid size-8 shrink-0 place-items-center rounded-full border-2 border-surface text-[0.7rem] font-bold', AVATAR[i % AVATAR.length], className)}>
      {initials(name)}
    </span>
  );
}

/** Counting progress donut: counted / in progress / pending arcs with a centred label block. */
function ProgressDonut({parts, center, sub, foot}: {parts: {value: number; color: string}[]; center: string; sub: string; foot: string}) {
  const size = 150;
  const t = 18;
  const r = (size - t) / 2;
  const c = 2 * Math.PI * r;
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  let off = 0;
  return (
    <div className="relative shrink-0" style={{width: size, height: size}}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        {parts.map((p, i) => {
          const len = (p.value / total) * c;
          const el = <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.color} strokeWidth={t} strokeDasharray={`${len} ${c}`} strokeDashoffset={-off} transform={`rotate(-90 ${size / 2} ${size / 2})`} />;
          off += len;
          return el;
        })}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <span className="text-[1.6rem] leading-none font-bold">{center}</span>
        <span className="mt-1 text-[0.8rem] font-medium">{sub}</span>
        <span className="text-[0.66rem] text-ink-3">{foot}</span>
      </div>
    </div>
  );
}

export default function ReconciliationSession() {
  const router = useRouter();
  const res = useResource(getReconSession);
  const d = res.data;
  const [tab, setTab] = useState<Tab>('overview');
  const [paused, setPaused] = useState(false);
  const [complete, setComplete] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [member, setMember] = useState('');
  const [memberErr, setMemberErr] = useState('');
  const [extraTeam, setExtraTeam] = useState<string[]>([]);
  const [mode, setMode] = useState<'By SKU' | 'By Quantity'>('By SKU');
  const [zone, setZone] = useState<string | null>('Z3-A');
  const [zoneFilter, setZoneFilter] = useState<string | null>(null);
  const [team, setTeam] = useState('My Team');
  const [page, setPage] = useState(1);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<Record<string, FeedStatus>>({});
  const [selId, setSelId] = useState('f1');
  const [note, setNote] = useState('');
  const [notes, setNotes] = useState<{by: string; at: string; text: string}[]>([]);

  const feed = useMemo(() => (d?.feed ?? []).map(f => ({...f, status: status[f.id] ?? f.status})), [d, status]);
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const s = d.session;
  const members = [...s.team, ...extraTeam];
  const progress = Math.round((s.counted / s.total) * 100);

  const tasks = d.tasks.filter(t => team === 'All Teams' || t.team === team);
  const perPage = 5;
  const pages = Math.max(1, Math.ceil(tasks.length / perPage));
  const tPage = Math.min(page, pages);
  const taskSlice = tasks.slice((tPage - 1) * perPage, tPage * perPage);

  const openFeed = feed.filter(f => f.status === 'Open').length;
  const sel = feed.find(f => f.id === selId) ?? feed[0]!;
  const selIdx = feed.indexOf(sel);
  const step = (dir: number) => setSelId(feed[(selIdx + dir + feed.length) % feed.length]!.id);

  const act = async (f: FeedItem, next: FeedStatus) => {
    setStatus(m => ({...m, [f.id]: next}));
    try {
      await setFeedStatus(f.id, next);
      const msg = next === 'Accepted' ? 'Counted quantity accepted — stock will be adjusted.' : next === 'Recount' ? 'Recount task sent to the zone team.' : 'Escalated to the Inventory Head for review.';
      toast.success(`${f.name}: ${next}`, msg);
      const nextOpen = feed.find(x => x.id !== f.id && x.status === 'Open');
      if (nextOpen) setSelId(nextOpen.id);
    } catch (e) {
      setStatus(m => ({...m, [f.id]: f.status}));
      toast.error('Update failed', (e as Error).message);
    }
  };

  const addMember = () => {
    const n = member.trim();
    if (n.length < 2) return setMemberErr('Enter the team member’s name.');
    setExtraTeam(t => [...t, n]);
    toast.success('Team member added', `${n} joined session ${s.id}.`);
    setMember('');
    setMemberErr('');
    setAddOpen(false);
  };

  const counts = mode === 'By SKU' ? {a: s.counted, b: s.inProgress, c: s.pending, unit: ''} : {a: 142800, b: 24300, c: 43900, unit: ' Kg'};
  const totalC = counts.a + counts.b + counts.c;
  const legend = [
    {label: 'Counted', v: counts.a, color: '#ff6a1f'},
    {label: 'In Progress', v: counts.b, color: '#ffd8b8'},
    {label: 'Pending', v: counts.c, color: '#d9dbe1'},
  ];

  const feedCard = (f: FeedItem) => {
    const v = variance(f);
    return (
      <button key={f.id} type="button" onClick={() => setSelId(f.id)} aria-pressed={f.id === sel.id} className={cn('flex w-full items-center gap-3 rounded-xl border p-3 text-left transition', f.id === sel.id ? 'border-brand bg-orange-soft/50' : 'border-line hover:border-brand/50')}>
        <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-surface-2 text-2xl">{f.emoji}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-[0.86rem] font-semibold">
            <AlertTriangle size={13} className="text-red" /> <span className="truncate">{f.name}</span>
          </span>
          <span className="block truncate text-[0.74rem] text-ink-2">SKU: {f.sku}</span>
          <span className="block truncate text-[0.7rem] text-ink-3">Batch: {f.batch} • Bin: {f.bin}</span>
        </span>
        <span className="flex flex-col items-end gap-1">
          <span className={cn('rounded-lg px-2 py-1 text-center leading-tight', v > 0 ? 'bg-red-soft text-red' : 'bg-red-soft text-red')}>
            <span className="block text-[0.86rem] font-bold">{sgn(v)}</span>
            <span className="block text-[0.66rem]">({v > 0 ? '+' : ''}{pct(f)}%)</span>
          </span>
          {f.status !== 'Open' ? <Pill tone={FEED_TONE[f.status]} className="px-2 py-0.5 text-[0.66rem]">{f.status}</Pill> : null}
        </span>
      </button>
    );
  };

  const TABS: [Tab, string, number?][] = [
    ['overview', 'Overview'],
    ['sheets', 'Count Sheets'],
    ['mismatches', 'Mismatches', openFeed],
    ['notes', 'Notes'],
  ];

  return (
    <div className="rise space-y-5">
      <InvCrumbs items={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Reconciliation', href: '/in-stock/reconciliation'}, {label: '03.12 Reconciliation Session'}]} />
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-3 text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">
            03.12 Reconciliation Session {paused ? <Pill tone="amber" dot>Paused</Pill> : null}
          </h1>
          <p className="mt-1 text-[0.9rem] text-ink-2">Reconcile physical counts with system stock for a selected zone or category.</p>
        </div>
        <InvBtn
          onClick={() => {
            setPaused(p => !p);
            toast.info(paused ? 'Session resumed' : 'Session paused', paused ? 'Counters can continue scanning.' : 'Counting is on hold for all team members.');
          }}>
          {paused ? <Play size={15} className="text-brand" /> : <Pause size={15} className="text-brand" />} {paused ? 'Resume Session' : 'Pause Session'}
        </InvBtn>
        <InvBtn variant="orange" onClick={() => setComplete(true)}>
          <Check size={16} /> Complete Session
        </InvBtn>
      </div>

      <div className="grid gap-4 rounded-[18px] border border-line bg-surface p-4 shadow-card sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1.2fr_1.3fr] lg:divide-x lg:divide-line">
        {[
          {icon: <Box size={18} />, k: 'Session ID', v: s.id},
          {icon: <MapPin size={18} />, k: 'Warehouse', v: s.warehouse},
          {icon: <Warehouse size={18} />, k: 'Scope', v: s.scope},
        ].map(x => (
          <div key={x.k} className="flex items-center gap-3 lg:pl-4 lg:first:pl-0">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-orange-soft text-brand">{x.icon}</span>
            <span>
              <span className="block text-[0.74rem] text-ink-2">{x.k}</span>
              <span className="block font-semibold">{x.v}</span>
            </span>
          </div>
        ))}
        <div className="lg:pl-4">
          <p className="text-[0.74rem] text-ink-2">Team ({members.length})</p>
          <div className="mt-1.5 flex items-center gap-2">
            <div className="flex -space-x-2">
              {members.map((m, i) => <Avatar key={`${m}${i}`} name={m} i={i} />)}
            </div>
            <button type="button" onClick={() => setAddOpen(true)} className="grid size-11 place-items-center rounded-full bg-orange-soft text-[0.7rem] leading-tight font-semibold text-brand hover:brightness-95">
              <Plus size={12} /> Add
            </button>
          </div>
        </div>
        <div className="lg:pl-4">
          <div className="flex justify-between text-[0.8rem]">
            <span className="text-ink-2">Progress</span>
            <span className="font-bold">{progress}%</span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-grey-soft">
            <div className="h-full rounded-full bg-brand" style={{width: `${progress}%`}} />
          </div>
          <p className="mt-2 text-[0.74rem] text-ink-2">{s.counted} / {s.total} SKUs counted</p>
        </div>
      </div>

      <div role="tablist" className="inline-flex flex-wrap gap-1 rounded-2xl border border-line bg-surface p-1.5 shadow-card">
        {TABS.map(([id, label, n]) => (
          <button key={id} role="tab" aria-selected={tab === id} type="button" onClick={() => setTab(id)} className={cn('inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[0.88rem] font-medium transition', tab === id ? 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white' : 'hover:bg-muted')}>
            {label}
            {n !== undefined ? <span className={cn('rounded-md px-1.5 text-[0.72rem] font-bold', tab === id ? 'bg-white/25' : 'bg-orange-soft text-brand')}>{n}</span> : null}
          </button>
        ))}
      </div>

      {tab === 'overview' ? (
        <>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.1fr)]">
            <InvCard
              title="Counting Progress"
              action={
                <label className="relative inline-flex h-8 items-center gap-2 rounded-lg border border-line px-2.5 text-[0.8rem]">
                  {mode} <ChevronDown size={13} />
                  <select aria-label="Progress basis" value={mode} onChange={e => setMode(e.target.value as typeof mode)} className="absolute inset-0 cursor-pointer opacity-0">
                    <option>By SKU</option>
                    <option>By Quantity</option>
                  </select>
                </label>
              }>
              <div className="flex flex-wrap items-center justify-center gap-5 py-2">
                <ProgressDonut parts={legend.map(l => ({value: l.v, color: l.color}))} center={`${Math.round((counts.a / totalC) * 100)}%`} sub={`${fmt(counts.a)} / ${fmt(totalC)}${counts.unit}`} foot={mode === 'By SKU' ? 'SKUs Counted' : 'Qty Counted'} />
                <ul className="space-y-4 text-[0.84rem]">
                  {legend.map(l => (
                    <li key={l.label} className="flex items-start gap-2">
                      <span className="mt-1.5 size-2 rounded-full" style={{background: l.color}} />
                      <span className="w-20 text-ink-2">{l.label}</span>
                      <span className="text-right">
                        <span className="block font-semibold">{fmt(l.v)}</span>
                        <span className="text-[0.74rem] text-ink-3">({((l.v / totalC) * 100).toFixed(1)}%)</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </InvCard>
            <InvCard
              title="Zone / Aisle Progress"
              action={
                <button type="button" onClick={() => router.push('/in-stock/locations')} className="inline-flex items-center gap-1 text-[0.84rem] font-semibold text-brand hover:underline">
                  View Map <ArrowRight size={14} />
                </button>
              }>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {s.zones.map(z => {
                  const p = Math.round((z.done / z.total) * 100);
                  const on = zone === z.id;
                  return (
                    <button key={z.id} type="button" aria-pressed={on} onClick={() => (setZone(on ? null : z.id), setZoneFilter(on ? null : z.id))} className={cn('rounded-2xl border p-3.5 text-left transition', on ? 'border-brand bg-[#fffaf5] dark:bg-orange-soft' : 'border-line hover:border-brand/50')}>
                      <span className="grid size-8 place-items-center rounded-lg border border-line text-brand"><LayoutList size={15} /></span>
                      <p className="mt-3 font-semibold">{z.id}</p>
                      <p className="text-[0.74rem] text-ink-2">{z.aisles}</p>
                      <p className="mt-3 text-[1.15rem] font-bold">{p}%</p>
                      <p className="text-[0.74rem] text-ink-2">{z.done} / {z.total}</p>
                      <div className="mt-2 h-1.5 rounded-full bg-grey-soft">
                        <div className="h-full rounded-full bg-brand" style={{width: `${p}%`}} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </InvCard>
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,0.75fr)]">
            <InvCard
              title="Assigned Count Tasks"
              note={`(${tasks.length} SKUs)`}
              action={
                <label className="relative inline-flex h-8 items-center gap-2 rounded-lg border border-line px-2.5 text-[0.8rem]">
                  {team} <ChevronDown size={13} />
                  <select aria-label="Team" value={team} onChange={e => (setTeam(e.target.value), setPage(1))} className="absolute inset-0 cursor-pointer opacity-0">
                    <option>My Team</option>
                    <option>Team B</option>
                    <option>All Teams</option>
                  </select>
                </label>
              }>
              <InvTable
                minW={430}
                head={[
                  <input key="c" type="checkbox" aria-label="Select all" className="size-4 accent-brand" checked={taskSlice.every(t => checked.has(t.id))} onChange={e => setChecked(c => new Set(e.target.checked ? [...c, ...taskSlice.map(t => t.id)] : [...c].filter(id => !taskSlice.some(t => t.id === id))))} />,
                  'Task',
                  'Assigned To',
                  <span key="s" className="block text-right">Status</span>,
                ]}>
                {taskSlice.map(t => (
                  <tr key={t.id}>
                    <Td className="px-2"><input type="checkbox" aria-label={`Select ${t.name}`} className="size-4 accent-brand" checked={checked.has(t.id)} onChange={() => setChecked(c => (c.has(t.id) ? (c.delete(t.id), new Set(c)) : new Set(c.add(t.id))))} /></Td>
                    <Td className="px-2">
                      <div className="flex items-center gap-2.5">
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-2 text-lg">{t.emoji}</span>
                        <span>
                          <span className="block text-[0.84rem] font-semibold">{t.name}</span>
                          <span className="text-[0.72rem] text-ink-3">SKU: {t.sku}</span>
                        </span>
                      </div>
                    </Td>
                    <Td className="px-2">
                      <span className="flex items-center gap-2 text-[0.84rem]"><Avatar name={t.assignee} i={members.indexOf(t.assignee)} className="size-7 border-0" />{t.assignee}</span>
                    </Td>
                    <Td className="px-2 text-right"><Pill tone={TASK_TONE[t.status]} dot>{t.status}</Pill></Td>
                  </tr>
                ))}
              </InvTable>
              <Pager page={tPage} pages={pages} onPage={setPage} label={`Showing ${(tPage - 1) * perPage + 1}–${Math.min(tPage * perPage, tasks.length)} of ${tasks.length}`} />
            </InvCard>

            <InvCard
              title="Discrepancy Feed"
              note={`(${zoneFilter ? feed.filter(f => f.bin.startsWith(zoneFilter)).length : feed.length})`}
              action={
                <button type="button" onClick={() => setTab('mismatches')} className="inline-flex items-center gap-1 text-[0.84rem] font-semibold text-brand hover:underline">
                  View All <ArrowRight size={14} />
                </button>
              }>
              <div className="thin-scroll max-h-[410px] space-y-3 overflow-y-auto pr-1">
                {(zoneFilter ? feed.filter(f => f.bin.startsWith(zoneFilter)) : feed).map(feedCard)}
                {zoneFilter && !feed.some(f => f.bin.startsWith(zoneFilter)) ? <p className="py-6 text-center text-[0.84rem] text-ink-3">No discrepancies in {zoneFilter}.</p> : null}
                {zoneFilter ? (
                  <button type="button" onClick={() => setZoneFilter(null)} className="w-full text-center text-[0.78rem] font-semibold text-brand">
                    Show all zones
                  </button>
                ) : null}
              </div>
            </InvCard>

            <InvCard
              title="SKU Details"
              action={
                <span className="flex gap-1.5">
                  <button type="button" aria-label="Previous SKU" onClick={() => step(-1)} className="grid size-7 place-items-center rounded-md border border-line hover:border-brand"><ChevronLeft size={14} /></button>
                  <button type="button" aria-label="Next SKU" onClick={() => step(1)} className="grid size-7 place-items-center rounded-md border border-line hover:border-brand"><ChevronRight size={14} /></button>
                </span>
              }>
              <div className="flex items-start gap-3">
                <span className="grid size-16 shrink-0 place-items-center rounded-xl bg-surface-2 text-4xl">{sel.emoji}</span>
                <div className="min-w-0">
                  <p className="font-semibold">{sel.name}</p>
                  <p className="text-[0.76rem] text-ink-2">SKU: {sel.sku}</p>
                  <Pill tone="amber" className="mt-2">{sel.category}</Pill>
                </div>
              </div>
              <div className="mt-4 border-t border-line pt-2 text-[0.84rem]">
                <div className="flex justify-between py-1.5"><span className="text-ink-2">Batch No.</span><span className="font-semibold">{sel.batch}</span></div>
                <div className="flex justify-between py-1.5"><span className="text-ink-2">Location / Bin</span><span className="flex items-center gap-1.5 font-semibold"><span className="size-1.5 rounded-full bg-brand" />{sel.bin}</span></div>
                <div className="flex justify-between py-1.5"><span className="text-ink-2">UOM</span><span className="font-semibold">{sel.uom}</span></div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
                <div className="rounded-xl border border-line p-2.5"><p className="text-[0.7rem] text-ink-2">System Qty</p><p className="font-bold">{fmt(sel.system)} {sel.uom}</p></div>
                <div className="rounded-xl border border-line p-2.5"><p className="text-[0.7rem] text-ink-2">Counted Qty</p><p className="font-bold">{fmt(sel.counted)} {sel.uom}</p></div>
              </div>
              <p className="mt-3 flex items-center gap-2 rounded-xl border border-red/30 bg-red-soft px-3 py-2 text-[0.8rem] font-semibold text-red">
                <AlertTriangle size={14} /> Variance {sgn(variance(sel))} {sel.uom} ({variance(sel) > 0 ? '+' : ''}{pct(sel)}%)
              </p>
              {sel.status !== 'Open' ? <p className="mt-2 text-[0.78rem] text-ink-2">Status: <Pill tone={FEED_TONE[sel.status]}>{sel.status}</Pill></p> : null}
              <div className="mt-5 grid grid-cols-3 gap-2">
                <button type="button" disabled={paused} onClick={() => act(sel, 'Accepted')} className={cn('flex flex-col items-center gap-0.5 rounded-xl py-2 text-[0.78rem] font-semibold disabled:opacity-50', sel.status === 'Accepted' ? 'bg-green text-white' : 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white')}>
                  <Check size={14} /> Accept
                </button>
                <button type="button" disabled={paused} onClick={() => act(sel, 'Recount')} className={cn('flex flex-col items-center gap-0.5 rounded-xl border py-2 text-[0.78rem] font-semibold disabled:opacity-50', sel.status === 'Recount' ? 'border-brand text-brand' : 'border-line hover:border-brand')}>
                  <RotateCcw size={14} /> Recount
                </button>
                <button type="button" disabled={paused} onClick={() => act(sel, 'Escalated')} className={cn('flex flex-col items-center gap-0.5 rounded-xl border py-2 text-[0.78rem] font-semibold disabled:opacity-50', sel.status === 'Escalated' ? 'border-purple text-purple' : 'border-line hover:border-brand')}>
                  <Flag size={14} /> Escalate
                </button>
              </div>
              {paused ? <p className="mt-2 text-center text-[0.72rem] text-ink-3">Resume the session to resolve discrepancies.</p> : null}
            </InvCard>
          </div>

          <InvCard title="Session Timeline">
            <ol className="grid gap-y-6 sm:grid-cols-3 lg:grid-cols-6">
              {s.timeline.map((t, i) => {
                const Icon = [Play, Users, FileText, BarChart3, Search, CheckCircle2][i]!;
                return (
                  <li key={t.label} className="relative flex flex-col items-center text-center">
                    {i < s.timeline.length - 1 ? <span className={cn('absolute top-4 left-1/2 hidden h-0.5 w-full lg:block', t.state === 'done' ? 'bg-brand' : 'bg-line')} /> : null}
                    <span className={cn('relative z-10 grid place-items-center rounded-full', t.state === 'current' ? 'size-9 bg-brand text-white shadow-[0_0_0_5px_var(--orange-soft)]' : t.state === 'done' ? 'size-8 bg-orange-soft text-brand' : 'size-8 bg-surface-2 text-ink-3')}>
                      <Icon size={14} />
                    </span>
                    <p className={cn('mt-3 text-[0.84rem] font-semibold', t.state === 'current' && 'text-brand', t.state === 'todo' && 'text-ink-2')}>{t.label}</p>
                    <p className="text-[0.76rem] text-ink-2">{t.at}</p>
                    {t.sub ? <p className="text-[0.72rem] text-ink-3">{t.sub}</p> : null}
                  </li>
                );
              })}
            </ol>
          </InvCard>
        </>
      ) : null}

      {tab === 'sheets' ? (
        <InvCard title="Count Sheets" note={`(${d.sheets.length})`}>
          <InvTable head={['Sheet', 'Zone', 'Counter', 'Lines', 'Counted', 'Progress', '']}>
            {d.sheets.map((c, i) => {
              const p = Math.round((c.done / c.lines) * 100);
              return (
                <tr key={c.id}>
                  <Td className="font-semibold">{c.id}</Td>
                  <Td>{c.zone}</Td>
                  <Td><span className="flex items-center gap-2"><Avatar name={c.counter} i={i} className="size-7 border-0" />{c.counter}</span></Td>
                  <Td>{c.lines}</Td>
                  <Td>{c.done}</Td>
                  <Td className="min-w-[160px]">
                    <div className="flex items-center gap-2"><div className="h-1.5 flex-1 rounded-full bg-grey-soft"><div className="h-full rounded-full bg-brand" style={{width: `${p}%`}} /></div><span className="text-[0.8rem] font-semibold">{p}%</span></div>
                  </Td>
                  <Td><Pill tone={p === 100 ? 'green' : 'amber'}>{p === 100 ? 'Completed' : 'In Progress'}</Pill></Td>
                </tr>
              );
            })}
          </InvTable>
        </InvCard>
      ) : null}

      {tab === 'mismatches' ? (
        <InvCard title="Mismatches" note={`(${openFeed} open of ${feed.length})`}>
          <InvTable minW={860} head={['Item / SKU', 'Batch', 'Bin', 'System Qty', 'Counted Qty', 'Variance', 'Status', 'Actions']}>
            {feed.map(f => (
              <tr key={f.id}>
                <Td><span className="flex items-center gap-2.5"><span className="text-xl">{f.emoji}</span><span><span className="block font-semibold">{f.name}</span><span className="text-[0.74rem] text-ink-3">{f.sku}</span></span></span></Td>
                <Td>{f.batch}</Td>
                <Td>{f.bin}</Td>
                <Td>{fmt(f.system)} {f.uom}</Td>
                <Td>{fmt(f.counted)} {f.uom}</Td>
                <Td className="font-semibold text-red">{sgn(variance(f))} ({pct(f)}%)</Td>
                <Td><Pill tone={FEED_TONE[f.status]}>{f.status}</Pill></Td>
                <Td>
                  <span className="flex gap-1.5">
                    <button type="button" onClick={() => act(f, 'Accepted')} className="rounded-lg bg-green-soft px-2.5 py-1 text-[0.76rem] font-semibold text-green">Accept</button>
                    <button type="button" onClick={() => act(f, 'Recount')} className="rounded-lg bg-orange-soft px-2.5 py-1 text-[0.76rem] font-semibold text-brand">Recount</button>
                    <button type="button" onClick={() => (setSelId(f.id), setTab('overview'))} className="rounded-lg border border-line px-2.5 py-1 text-[0.76rem] font-semibold">Details</button>
                  </span>
                </Td>
              </tr>
            ))}
          </InvTable>
        </InvCard>
      ) : null}

      {tab === 'notes' ? (
        <InvCard title="Session Notes">
          <ul className="space-y-3">
            {[...s.notes, ...notes].map((n, i) => (
              <li key={i} className="flex gap-3 rounded-xl border border-line p-3">
                <Avatar name={n.by} i={i} className="border-0" />
                <div>
                  <p className="text-[0.84rem] font-semibold">{n.by} <span className="font-normal text-ink-3">· {n.at}</span></p>
                  <p className="text-[0.88rem] text-ink-2">{n.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <textarea value={note} onChange={e => setNote(e.target.value.slice(0, 300))} rows={2} placeholder="Add a note for the team…" className={cn(fieldCls, 'min-w-[240px] flex-1 py-2')} />
            <InvBtn
              variant="orange"
              disabled={!note.trim()}
              onClick={() => {
                setNotes(n => [...n, {by: 'Amit Verma', at: new Date().toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'}), text: note.trim()}]);
                setNote('');
                toast.success('Note added');
              }}>
              Add Note
            </InvBtn>
          </div>
        </InvCard>
      ) : null}

      <FieldModal open={addOpen} title="Add Team Member" sub={`Add a counter to session ${s.id}.`} primary="Add Member" onPrimary={addMember} onClose={() => setAddOpen(false)} error={memberErr}>
        <FlowField label="Name" required>
          <input autoFocus value={member} onChange={e => setMember(e.target.value)} placeholder="e.g. Kiran R." className={fieldCls} />
        </FlowField>
      </FieldModal>

      <Modal open={complete} onClose={() => setComplete(false)} label="Complete session" className="max-w-[500px]">
        <div className="p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-orange-soft text-brand"><CheckCircle2 size={18} /></span>
            <div className="flex-1">
              <h2 className="text-[1.2rem] font-semibold">Complete Session?</h2>
              <p className="mt-1 text-[0.86rem] text-ink-2">
                {s.counted} of {s.total} SKUs are counted and {openFeed} discrepancies are still open. Completing will lock the count sheets and send open items for review.
              </p>
            </div>
            <ModalClose onClick={() => setComplete(false)} />
          </div>
          <div className="mt-5 flex justify-end gap-2.5">
            <InvBtn onClick={() => setComplete(false)}>Cancel</InvBtn>
            <InvBtn
              variant="orange"
              onClick={() => {
                setComplete(false);
                toast.success('Session completed', `${s.id} closed — ${openFeed} discrepancies moved to review.`);
                router.push('/in-stock/reconciliation');
              }}>
              Complete Session
            </InvBtn>
          </div>
        </div>
      </Modal>
    </div>
  );
}
