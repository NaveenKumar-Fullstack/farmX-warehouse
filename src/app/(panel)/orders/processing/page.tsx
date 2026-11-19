'use client';
import Link from 'next/link';
import {useMemo, useState} from 'react';
import {Archive, Box as BoxIcon, ClipboardCheck, Clock3, Gauge, RefreshCw, ShieldCheck, SlidersHorizontal, Truck} from 'lucide-react';
import {Avatar, Box, CountTabs, OpsHead, Pager, SearchBox, SelectPill, Tag, usePaged} from '@/components/ops/OpsKit';
import {Modal} from '@/components/ui/Modal';
import {Button, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {type OpsDb, useOps} from '@/repositories/ops.repository';
import {toast} from '@/store';

type Row = OpsDb['processing']['rows'][number];
const STAGES = ['Picking', 'Packing', 'QC', 'Ready to Dispatch'];
const NEXT: Record<string, string> = {Picking: 'Packing', Packing: 'QC', QC: 'Ready to Dispatch', 'Ready to Dispatch': 'Dispatched'};
const BAR: Record<string, string> = {Picking: '#f04e23', Packing: '#2563eb', QC: '#7c3aed', 'Ready to Dispatch': '#0e7490'};
const STAGE_ICON: Record<string, typeof Truck> = {Picking: Archive, Packing: BoxIcon, QC: ShieldCheck, 'Ready to Dispatch': Truck};
const TAG_TONE: Record<string, 'blue' | 'red' | 'grey'> = {Standard: 'blue', Priority: 'red', Batch: 'grey'};

export default function OrderProcessingPage() {
  const {data: d, update, status, error, retry} = useOps('processing');
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [date, setDate] = useState('Today');
  const [wh, setWh] = useState('CW01 Central');
  const [cust, setCust] = useState('all');
  const [tag, setTag] = useState('all');
  const [more, setMore] = useState(false);
  const [sel, setSel] = useState<string[]>([]);
  const [bulk, setBulk] = useState('');
  const [view, setView] = useState<Row | null>(null);
  const [spin, setSpin] = useState(false);

  const all = useMemo(() => (d?.rows ?? []).filter(r => r.stage !== 'Dispatched'), [d]);
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return all.filter(r => (tab === 'all' || r.stage === tab) && (wh === 'all' || r.warehouse === wh) && (cust === 'all' || r.customer === cust) && (tag === 'all' || r.tag === tag) && (!n || `${r.id} ${r.customer} ${r.place}`.toLowerCase().includes(n)));
  }, [all, tab, wh, cust, tag, q]);
  const pg = usePaged(rows, 4, `${tab}${q}${wh}${cust}${tag}`);
  if (status === 'error' && !d) return <ErrorState error={error} onRetry={retry} />;
  if (!d) return <PageSkeleton />;

  const advance = (ids: string[]) => {
    update(x => ({
      ...x,
      rows: x.rows.map(r => {
        if (!ids.includes(r.id)) return r;
        const stage = NEXT[r.stage] ?? r.stage;
        return {...r, stage, progress: stage === 'Dispatched' ? 100 : stage === 'Picking' ? r.progress : 25, note: stage === 'Packing' ? 'Box 1/2 sealed' : stage === 'QC' ? 'Weight check in progress' : stage === 'Ready to Dispatch' ? 'Staged Bay 03' : 'Gate-out done'};
      }),
    }));
  };
  const updateRow = (r: Row) => {
    if (r.progress < 100 && r.stage !== 'Ready to Dispatch') {
      const p = Math.min(r.progress + 25, 100);
      update(x => ({...x, rows: x.rows.map(y => (y.id === r.id ? {...y, progress: p, note: y.stage === 'Picking' ? `${Math.round((y.skus * p) / 100)} of ${y.skus} picked` : y.stage === 'Packing' ? (p >= 100 ? 'Box 2/2 sealed' : 'Box 1/2 sealed') : p >= 100 ? 'Weight OK, Seal pass' : 'Weight OK, seal pending'} : y))}));
      toast.success(`${r.id} updated`, `${r.stage} ${p}%`);
    } else {
      advance([r.id]);
      toast.success(`${r.id} moved to ${NEXT[r.stage]}`);
    }
  };
  const applyBulk = () => {
    if (!sel.length) return toast.error('Select orders first');
    if (!bulk) return toast.error('Choose a bulk action');
    if (bulk === 'advance') advance(sel);
    else update(x => ({...x, rows: x.rows.map(r => (sel.includes(r.id) ? {...r, tag: bulk === 'priority' ? 'Priority' : r.tag, operator: bulk === 'reassign' ? 'Kiran M.' : r.operator, role: bulk === 'reassign' ? 'Picker · Zone B' : r.role} : r))}));
    toast.success('Status updated', `${sel.length} orders · ${bulk === 'advance' ? 'moved to next stage' : bulk === 'priority' ? 'marked Priority' : 'reassigned to Kiran M.'}`);
    setSel([]);
  };
  const allOnPage = pg.shown.length > 0 && pg.shown.every(r => sel.includes(r.id));
  const count = (s: string) => all.filter(r => r.stage === s).length;

  return (
    <div className="rise space-y-5">
      <OpsHead back={{href: '/dashboard/orders', label: 'Back to dashboard'}} title="Order Processing" badge={<Tag tone="green">{d.batch}</Tag>} subtitle="Track picking, packing, quality checks and dispatch readiness across warehouse bays." />

      <div className="flex flex-wrap items-center gap-3">
        <CountTabs value={tab} onChange={setTab} tabs={[{id: 'all', label: 'All', count: all.length}, ...STAGES.map(s => ({id: s, label: s, count: count(s)}))]} className="flex-1 rounded-xl bg-surface p-1.5 shadow-card" />
        <button onClick={() => (setSpin(true), retry(), setTimeout(() => setSpin(false), 700), toast.info('Queue refreshed'))} className="inline-flex items-center gap-2 text-[0.86rem] text-ink-2">
          <span className="size-2 rounded-full bg-[#c2410c]" /> Updated just now <RefreshCw size={15} className={cn(spin && 'animate-spin')} />
        </button>
      </div>

      <Box className="space-y-0 overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <SearchBox value={q} onChange={setQ} placeholder="Search Order ID, Customer, SKU..." className="flex-[1_1_240px]" />
          <SelectPill label="Date" value={date} onChange={setDate} options={['Today', 'Yesterday', 'This week']} />
          <SelectPill label="Status" value={tab} onChange={setTab} options={[['all', 'All'], ...STAGES.map(s => [s, s] as [string, string])]} />
          <SelectPill label="Warehouse" value={wh} onChange={setWh} options={[['all', 'All'], ['CW01 Central', 'CW01 Central'], ['WH02 Medchal', 'WH02 Medchal']]} />
          <SelectPill label="Customer" value={cust} onChange={setCust} options={[['all', 'All'], ...[...new Set(all.map(r => r.customer))].map(c => [c, c] as [string, string])]} />
          <div className="relative">
            <button onClick={() => setMore(v => !v)} className={cn('inline-flex h-11 items-center gap-2 rounded-xl bg-blue-soft px-3 text-[0.86rem] font-semibold', tag !== 'all' && 'text-brand')}>
              <SlidersHorizontal size={15} /> More Filters
            </button>
            {more ? (
              <div className="pop-in absolute right-0 z-20 mt-2 w-48 rounded-xl border border-line bg-surface p-2 shadow-pop">
                <p className="px-2 pb-1 text-[0.72rem] font-semibold tracking-wider text-ink-3 uppercase">Order type</p>
                {['all', 'Standard', 'Priority', 'Batch'].map(t => (
                  <button key={t} onClick={() => (setTag(t), setMore(false))} className={cn('block w-full rounded-lg px-2 py-1.5 text-left text-[0.86rem] hover:bg-muted', tag === t && 'font-semibold text-brand')}>
                    {t === 'all' ? 'All types' : t}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
        {date !== 'Today' ? <p className="bg-amber-soft px-5 py-2 text-[0.84rem] text-[#9a3412]">Showing today&apos;s live queue — earlier days are in Dispatched / Delivered Orders.</p> : null}
        {pg.shown.length ? (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[1000px] text-left text-[0.9rem]">
              <thead className="bg-table-head text-[0.74rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
                <tr>
                  <th className="w-12 px-4 py-4">
                    <input type="checkbox" checked={allOnPage} onChange={() => setSel(s => (allOnPage ? s.filter(id => !pg.shown.some(r => r.id === id)) : [...new Set([...s, ...pg.shown.map(r => r.id)])]))} aria-label="Select page" className="size-4 accent-[var(--brand)]" />
                  </th>
                  <th className="px-3 py-4">Order No.</th>
                  <th className="px-3 py-4">Customer / Farm</th>
                  <th className="px-3 py-4 text-center">Items</th>
                  <th className="px-3 py-4">Process Stage &amp; Progress</th>
                  <th className="px-3 py-4">Assigned Operator</th>
                  <th className="px-4 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pg.shown.map(r => {
                  const I = STAGE_ICON[r.stage] ?? Truck;
                  return (
                    <tr key={r.id} className={cn(sel.includes(r.id) && 'bg-orange-soft/40')}>
                      <td className="px-4 py-4">
                        <input type="checkbox" checked={sel.includes(r.id)} onChange={() => setSel(s => (s.includes(r.id) ? s.filter(x => x !== r.id) : [...s, r.id]))} aria-label={`Select ${r.id}`} className="size-4 accent-[var(--brand)]" />
                      </td>
                      <td className="px-3 py-4">
                        <span className="flex items-center gap-2 font-semibold">
                          {r.id} <Tag tone={TAG_TONE[r.tag] ?? 'grey'}>{r.tag}</Tag>
                        </span>
                        <span className="flex items-center gap-1 text-[0.8rem] text-ink-2">
                          <Clock3 size={13} /> {r.time} {r.date} • Bay {r.bay}
                        </span>
                      </td>
                      <td className="max-w-[200px] px-3 py-4">
                        <span className="block font-semibold">{r.customer}</span>
                        <span className="text-[0.8rem] text-ink-2">{r.place}</span>
                      </td>
                      <td className="px-3 py-4 text-center">
                        <b className="block text-[1.05rem]">{r.skus}</b>
                        <span className="text-[0.78rem] text-ink-2">SKUs</span>
                      </td>
                      <td className="w-[280px] px-3 py-4">
                        <div className="flex items-center justify-between gap-2 text-[0.82rem]">
                          <span className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-0.5 font-semibold">
                            <I size={13} /> {r.stage} ({r.progress}%)
                          </span>
                          <span className="text-ink-2">{r.note}</span>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-blue-soft">
                          <div className="h-full rounded-full transition-[width] duration-500" style={{width: `${r.progress}%`, background: BAR[r.stage]}} />
                        </div>
                      </td>
                      <td className="px-3 py-4">
                        <span className="flex items-center gap-2.5">
                          <Avatar name={r.operator} className="bg-orange-soft text-brand" />
                          <span>
                            <span className="block font-semibold">{r.operator}</span>
                            <span className="text-[0.78rem] text-ink-2">{r.role}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="flex justify-end gap-2">
                          <button onClick={() => setView(r)} className="h-8 rounded-lg bg-blue-soft px-3 text-[0.84rem] font-semibold">
                            View
                          </button>
                          <Button size="sm" onClick={() => updateRow(r)}>
                            Update
                          </Button>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No orders in this view" body="Change the stage tab or filters." />
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-line p-3">
          <select value={bulk} onChange={e => setBulk(e.target.value)} aria-label="Bulk action" className="h-10 rounded-lg border border-line bg-surface px-3 text-[0.88rem]">
            <option value="">Bulk Action</option>
            <option value="advance">Move to next stage</option>
            <option value="priority">Mark as Priority</option>
            <option value="reassign">Reassign operator</option>
          </select>
          <Button onClick={applyBulk}>Update Status</Button>
          <span className="text-[0.86rem] text-ink-2">{sel.length} selected</span>
          <span className="flex-1" />
          <span className="text-[0.86rem] text-ink-2">
            Showing <b className="text-ink">{pg.from} - {pg.to}</b> of <b className="text-ink">{rows.length}</b> orders
          </span>
          <Pager page={pg.page} pages={pg.pages} setPage={pg.setPage} />
        </div>
      </Box>

      <div className="grid gap-4 md:grid-cols-3">
        {(
          [
            [Gauge, 'bg-orange-soft text-brand', 'Picking velocity', d.kpis.velocity, <span key="v" className="text-[0.8rem] font-semibold text-red">↑ {d.kpis.velocityDelta}</span>, 'Avg. pick-to-pack turnaround'],
            [ClipboardCheck, 'bg-blue-soft text-ink-2', 'Staging bay load', d.kpis.bayLoad, <span key="b" className="text-[0.8rem] text-ink-2">{d.kpis.bayNote}</span>, d.kpis.pallets],
            [ShieldCheck, 'bg-blue-soft text-red', 'QC first-pass rate', d.kpis.qc, <span key="q" className="text-[0.8rem] font-semibold text-red">{d.kpis.qcHold} Hold</span>, 'No temperature anomalies logged'],
          ] as const
        ).map(([I, cls, label, value, extra, foot]) => (
          <Box key={label} className="flex items-start gap-4 p-4">
            <span className={cn('grid size-12 shrink-0 place-items-center rounded-xl', cls)}>
              <I size={22} />
            </span>
            <span>
              <span className="block text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">{label}</span>
              <span className="flex items-baseline gap-2">
                <b className="text-[1.6rem]">{value}</b> {extra}
              </span>
              <span className="text-[0.84rem] text-ink-2">{foot}</span>
            </span>
          </Box>
        ))}
      </div>

      <Modal open={!!view} onClose={() => setView(null)} label="Order" className="max-w-md p-6">
        {view ? (
          <>
            <p className="text-[1.15rem] font-semibold">{view.id}</p>
            <p className="text-[0.86rem] text-ink-2">
              {view.customer} · {view.place}
            </p>
            <ol className="mt-5 space-y-3">
              {STAGES.map((s, i) => {
                const at = STAGES.indexOf(view.stage);
                return (
                  <li key={s} className="flex items-center gap-3 text-[0.9rem]">
                    <span className={cn('grid size-7 place-items-center rounded-full text-[0.78rem] font-bold', i < at ? 'bg-green text-white' : i === at ? 'brand-gradient text-white' : 'bg-muted text-ink-3')}>{i + 1}</span>
                    <span className={cn('flex-1', i === at && 'font-semibold')}>{s}</span>
                    {i === at ? <span className="text-ink-2">{view.progress}% · {view.note}</span> : i < at ? <span className="text-green">Done</span> : null}
                  </li>
                );
              })}
            </ol>
            <p className="mt-4 text-[0.86rem] text-ink-2">
              Operator: <b className="text-ink">{view.operator}</b> ({view.role}) · Bay {view.bay}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {view.stage === 'Ready to Dispatch' ? (
                <Button variant="outline" href={`/orders/dispatched/ORD-25011847`}>
                  Dispatch details
                </Button>
              ) : (
                <Link href="/orders/FX-ORD-48291/task" className="grid h-10 place-items-center rounded-xl border border-line-strong text-[0.88rem] font-semibold">
                  Pick list
                </Link>
              )}
              <Button onClick={() => (updateRow(view), setView(null))}>Update</Button>
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}
