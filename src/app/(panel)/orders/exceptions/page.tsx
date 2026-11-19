'use client';
import Link from 'next/link';
import {useMemo, useState} from 'react';
import {AlertTriangle, ArrowLeft, ArrowRight, ArrowRightLeft, CircleX, ExternalLink, Info, ListFilter, MapPin, PieChart, ShoppingCart, Split, Warehouse, XCircle} from 'lucide-react';
import {Box, CountTabs, OpsHead, Pager, SearchBox, SelectPill, Tag, downloadCsv, usePaged} from '@/components/ops/OpsKit';
import {Modal} from '@/components/ui/Modal';
import {Button, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {type OpsDb, useOps} from '@/repositories/ops.repository';
import {toast} from '@/store';

type Row = OpsDb['exceptions']['rows'][number];
type Act = {row: Row; kind: 'resolve' | 'allocate' | 'restock' | 'reallocate' | 'view'};
const TYPES = ['Shortage', 'Partial', 'Cancellation', 'Allocation Issue'];
const TYPE_ICON: Record<string, typeof ShoppingCart> = {Shortage: ShoppingCart, Partial: PieChart, Cancellation: CircleX, 'Allocation Issue': ArrowRightLeft};
const STATUS_TONE: Record<string, string> = {Open: 'text-green', 'In Review': 'text-red', Closed: 'text-ink-3', Resolved: 'text-blue', 'On Hold': 'text-amber', 'Re-routed': 'text-blue'};

export default function OrderExceptionsPage() {
  const {data: d, update, status, error, retry} = useOps('exceptions');
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [cust, setCust] = useState('all');
  const [stat, setStat] = useState('all');
  const [more, setMore] = useState(false);
  const [size, setSize] = useState(5);
  const [sel, setSel] = useState<string[]>([]);
  const [act, setAct] = useState<Act | null>(null);
  const [node, setNode] = useState('WH-02 Medchal');
  const [note, setNote] = useState('');
  const [sop, setSop] = useState(false);

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (d?.rows ?? [])
      .filter(r => (tab === 'all' || r.type === tab) && (cust === 'all' || r.customer === cust) && (stat === 'all' || r.status === stat) && (!n || `${r.id} ${r.customer} ${r.title} ${r.po}`.toLowerCase().includes(n)))
      .sort((a, b) => Number(b.critical) - Number(a.critical));
  }, [d, tab, q, cust, stat]);
  const pg = usePaged(rows, size, `${tab}${q}${cust}${stat}${size}`);
  if (status === 'error' && !d) return <ErrorState error={error} onRetry={retry} />;
  if (!d) return <PageSkeleton />;
  const count = (t: string) => d.rows.filter(r => r.type === t).length;
  const setStatus = (ids: string[], s: string, extra: Partial<Row> = {}) => update(x => ({...x, rows: x.rows.map(r => (ids.includes(r.id) ? {...r, status: s, ...extra} : r))}));

  const confirm = () => {
    if (!act) return;
    const {row, kind} = act;
    if (kind === 'resolve') setStatus([row.id], 'Resolved', {detail: note.trim() ? `${row.detail} · ${note.trim()}` : `${row.detail} · Replenished from ${node}`});
    if (kind === 'allocate') setStatus([row.id], 'Resolved', {progress: 100, title: row.title.replace(/^\d+/, String(row.title.match(/of (\d+)/)?.[1] ?? '')), detail: `Balance allocated from ${node}`});
    if (kind === 'restock') setStatus([row.id], 'Closed', {detail: 'Returned to bin and restocked'});
    if (kind === 'reallocate') setStatus([row.id], 'Re-routed', {detail: `Re-allocated: CW01 → ${node}`});
    toast.success(kind === 'restock' ? 'Restocked' : kind === 'reallocate' ? 'Re-allocated' : 'Exception resolved', `${row.id} · ${row.type}`);
    setAct(null);
    setNote('');
  };
  const allOnPage = pg.shown.length > 0 && pg.shown.every(r => sel.includes(r.id));
  const kpis = [
    {t: 'Shortage', label: 'SKU Shortage', n: count('Shortage'), sub: <span className="text-red">{d.kpis.shortageNew}</span>, foot: <>Impacted Qty: <b className="text-ink">{d.kpis.shortageQty}</b></>, link: 'Critical', icon: ShoppingCart, cls: 'bg-red-soft text-red', bar: '#c2410c', ntone: 'text-red'},
    {t: 'Partial', label: 'Partial Fulfilment', n: count('Partial'), sub: <span className="text-[#c2410c]">{d.kpis.partialReady}</span>, foot: <>Fulfillment: <b className="text-ink">{d.kpis.partialAvg}</b></>, link: 'Review', icon: Split, cls: 'bg-red-soft text-brand', bar: '#c2410c', ntone: 'text-[#c2410c]'},
    {t: 'Cancellation', label: 'Cancellations', n: count('Cancellation'), sub: <span className="text-ink-2">Dock returned</span>, foot: <>Restock Req: <b className="text-ink">{d.kpis.cancelRestock}</b></>, link: 'Inspect', icon: XCircle, cls: 'bg-muted text-ink-2', bar: '#4b5563', ntone: 'text-ink-2'},
    {t: 'Allocation Issue', label: 'Node Re-Allocation', n: count('Allocation Issue'), sub: <span className="text-blue">Cross-WH routed</span>, foot: <>Active Reroutes: <b className="text-ink">{d.kpis.reroutes}</b></>, link: 'Transfer', icon: ArrowRightLeft, cls: 'bg-blue-soft text-blue', bar: '#2563eb', ntone: 'text-blue'},
  ];

  return (
    <div className="rise space-y-5">
      <Link href="/orders/dispatched/ORD-25011847" className="inline-flex items-center gap-1.5 text-[1rem] text-ink-2 hover:text-brand">
        <ArrowLeft size={17} /> All Dispatched Orders / <b className="text-ink">Exceptions</b>
      </Link>
      <OpsHead
        title="Order Exceptions"
        badge={<Tag tone="green">Dispatched</Tag>}
        subtitle="Confirm reconciled physical shipments, payload handovers, and final commercial settlement clearance."
        actions={<Button size="lg" onClick={() => (downloadCsv('farmx-order-exceptions.csv', ['Order', 'PO', 'Customer', 'Type', 'Diagnostic', 'Detail', 'Reported', 'Status'], rows.map(r => [r.id, r.po, r.customer, r.type, r.title, r.detail, `${r.date} ${r.time}`, r.status])), toast.success('Exception log exported'))}>Export POD Archive</Button>}
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {kpis.map(k => (
          <button key={k.t} onClick={() => setTab(k.t)} className={cn('relative overflow-hidden rounded-2xl border bg-surface p-4 pb-5 text-left shadow-card transition hover:-translate-y-0.5', tab === k.t ? 'border-brand/50' : 'border-line')}>
            <div className="flex items-start gap-3">
              <span className="flex-1">
                <span className="block text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">{k.label}</span>
                <span className="flex items-baseline gap-2">
                  <b className={cn('text-[1.7rem]', k.ntone)}>{String(k.n).padStart(2, '0')}</b> <span className="text-[0.8rem] font-semibold">{k.sub}</span>
                </span>
              </span>
              <span className={cn('grid size-10 place-items-center rounded-xl', k.cls)}>
                <k.icon size={19} />
              </span>
            </div>
            <p className="mt-2 flex items-center justify-between text-[0.82rem] text-ink-2">
              <span>{k.foot}</span>
              <span className={cn('inline-flex items-center gap-0.5 font-semibold', k.ntone)}>
                {k.link} <ArrowRight size={13} />
              </span>
            </p>
            <span className="absolute inset-x-0 bottom-0 h-1.5" style={{background: k.bar}} />
          </button>
        ))}
      </div>

      <Box className="space-y-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <CountTabs value={tab} onChange={setTab} tabs={[{id: 'all', label: 'All Exceptions', count: d.rows.length}, ...TYPES.map(t => ({id: t, label: t === 'Allocation Issue' ? t : t === 'Partial' ? 'Partial' : t, count: count(t)}))]} className="flex-1" />
          <span className="text-[0.86rem] text-ink-2">Bulk actions:</span>
          <button onClick={() => (sel.length ? (setStatus(sel, 'Re-routed', {detail: 'Mass re-route to WH-02 Medchal'}), toast.success('Re-routed', `${sel.length} orders → WH-02`), setSel([])) : toast.error('Select exceptions first'))} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-surface-2 px-3 text-[0.86rem] font-semibold">
            <Split size={15} /> Mass Re-route
          </button>
          <button onClick={() => (sel.length ? (setStatus(sel, 'On Hold'), toast.info('On hold', `${sel.length} orders`), setSel([])) : toast.error('Select exceptions first'))} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-red-soft px-3 text-[0.86rem] font-semibold text-red">
            <XCircle size={15} /> Hold Selected
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox value={q} onChange={setQ} placeholder="Search Order ID, Farm Name, SKU code..." className="flex-[1_1_240px]" />
          <SelectPill value="range" onChange={() => undefined} options={[['range', '16 Jan 2025 - 18 Jan 2025']]} className="min-w-56" />
          <SelectPill value="cw" onChange={() => undefined} options={[['cw', 'Central WH (CW01)']]} className="min-w-48" />
          <SelectPill value={cust} onChange={setCust} options={[['all', 'All Customers'], ...[...new Set(d.rows.map(r => r.customer))].map(c => [c, c] as [string, string])]} className="min-w-48" />
          <div className="relative">
            <button onClick={() => setMore(v => !v)} className={cn('inline-flex h-11 items-center gap-2 rounded-xl bg-blue-soft px-4 text-[0.88rem] font-semibold text-blue', stat !== 'all' && 'ring-2 ring-blue/30')}>
              <ListFilter size={16} /> More
            </button>
            {more ? (
              <div className="pop-in absolute right-0 z-20 mt-2 w-48 rounded-xl border border-line bg-surface p-2 shadow-pop">
                {['all', 'Open', 'In Review', 'On Hold', 'Re-routed', 'Resolved', 'Closed'].map(s => (
                  <button key={s} onClick={() => (setStat(s), setMore(false))} className={cn('block w-full rounded-lg px-2 py-1.5 text-left text-[0.86rem] hover:bg-muted', stat === s && 'font-semibold text-brand')}>
                    {s === 'all' ? 'All statuses' : s}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </Box>

      <Box className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 bg-blue-soft/40 px-5 py-3 text-[0.86rem]">
          <label className="flex items-center gap-2 font-medium">
            <input type="checkbox" checked={rows.length > 0 && rows.every(r => sel.includes(r.id))} onChange={e => setSel(e.target.checked ? rows.map(r => r.id) : [])} className="size-4 accent-[var(--brand)]" /> Select all {rows.length} exception items
          </label>
          <span className="text-ink-3">|</span>
          <span className="text-ink-2">Showing priority ranked exceptions based on promised delivery SLA.</span>
        </div>
        {pg.shown.length ? (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-[0.88rem]">
              <thead className="bg-table-head text-[0.74rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input type="checkbox" checked={allOnPage} onChange={() => setSel(s => (allOnPage ? s.filter(id => !pg.shown.some(r => r.id === id)) : [...new Set([...s, ...pg.shown.map(r => r.id)])]))} aria-label="Select page" className="size-4 accent-[var(--brand)]" />
                  </th>
                  <th className="px-3 py-3">Order Details</th>
                  <th className="px-3 py-3">Customer / Hub</th>
                  <th className="px-3 py-3">Exception Type</th>
                  <th className="px-3 py-3">Diagnostic &amp; Impact</th>
                  <th className="px-3 py-3">Reported</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-center">Resolution Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pg.shown.map(r => {
                  const I = TYPE_ICON[r.type] ?? AlertTriangle;
                  const done = ['Resolved', 'Closed', 'Re-routed'].includes(r.status);
                  return (
                    <tr key={r.id} className={cn(r.critical && !done && 'bg-red-soft/20')}>
                      <td className="px-4 py-4">
                        <input type="checkbox" checked={sel.includes(r.id)} onChange={() => setSel(s => (s.includes(r.id) ? s.filter(x => x !== r.id) : [...s, r.id]))} aria-label={`Select ${r.id}`} className={cn('size-4', r.critical && !done ? 'accent-red' : 'accent-[var(--brand)]')} />
                      </td>
                      <td className="px-3 py-4">
                        <b className="block text-[0.98rem]">{r.id}</b>
                        <span className="text-[0.76rem] font-semibold text-ink-2">
                          {r.po} • {r.units}
                        </span>
                      </td>
                      <td className="max-w-[160px] px-3 py-4">
                        <span className="block font-semibold">{r.customer}</span>
                        <span className="flex items-center gap-1 text-[0.8rem] text-ink-2">
                          <MapPin size={12} /> {r.place}
                        </span>
                      </td>
                      <td className="px-3 py-4">
                        <Tag tone={r.type === 'Shortage' ? 'red' : r.type === 'Allocation Issue' ? 'blue' : r.type === 'Partial' ? 'orange' : 'grey'}>
                          <I size={13} /> {r.type}
                        </Tag>
                      </td>
                      <td className="max-w-[260px] px-3 py-4">
                        <span className={cn('flex items-center gap-1 font-semibold', r.type === 'Allocation Issue' && 'text-blue')}>
                          {r.type === 'Shortage' && r.title.startsWith('SKU') ? <AlertTriangle size={14} /> : null} {r.title}
                        </span>
                        {r.type === 'Partial' ? (
                          <div className="my-1 h-1.5 w-48 rounded-full bg-blue-soft">
                            <div className="h-full rounded-full bg-red" style={{width: `${r.progress}%`}} />
                          </div>
                        ) : null}
                        <span className="text-[0.8rem] text-ink-2">{r.detail}</span>
                      </td>
                      <td className="px-3 py-4">
                        <b className="block">{r.date}</b>
                        <span className="text-[0.8rem] text-ink-2">{r.time}</span>
                      </td>
                      <td className="px-3 py-4">
                        <span className={cn('rounded-md bg-surface-2 px-2 py-0.5 text-[0.78rem] font-semibold', STATUS_TONE[r.status])}>● {r.status}</span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        {done ? (
                          <span className="inline-flex items-center gap-2">
                            <button onClick={() => setAct({row: r, kind: 'view'})} className="font-medium text-ink-2 hover:text-brand">
                              View
                            </button>
                            {r.type === 'Cancellation' && r.status === 'Closed' && !r.detail.startsWith('Returned') ? (
                              <button onClick={() => setAct({row: r, kind: 'restock'})} className="h-8 rounded-lg bg-blue-soft px-3 font-semibold">
                                Restock
                              </button>
                            ) : null}
                          </span>
                        ) : r.type === 'Allocation Issue' ? (
                          <button onClick={() => setAct({row: r, kind: 'reallocate'})} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-blue px-3 font-semibold text-white">
                            Re- allocate <ArrowRightLeft size={14} />
                          </button>
                        ) : r.type === 'Partial' ? (
                          <Button size="sm" onClick={() => setAct({row: r, kind: 'allocate'})}>
                            Allocate
                          </Button>
                        ) : (
                          <Button size="sm" onClick={() => setAct({row: r, kind: 'resolve'})}>
                            Resolve <ArrowRight size={14} />
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No exceptions match" />
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 text-[0.86rem]">
          <span className="text-ink-2">
            Showing <b className="text-ink">{pg.from} to {pg.to}</b> of {rows.length} exceptions
          </span>
          <label className="flex items-center gap-2 text-ink-2">
            Rows per page:
            <select value={size} onChange={e => setSize(Number(e.target.value))} className="rounded-md bg-surface-2 px-2 py-1 font-semibold text-ink">
              {[5, 10, 25].map(n => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <span className="flex-1" />
          <Pager page={pg.page} pages={pg.pages} setPage={pg.setPage} />
        </div>
      </Box>

      <Box className="p-5">
        <p className="flex items-center gap-1.5 text-[0.78rem] font-bold tracking-wider text-[#c2410c] uppercase">
          <Info size={15} /> SOP Guideline
        </p>
        <p className="mt-1 text-[1.1rem] font-semibold">{d.sop.title}</p>
        <p className="mt-1 text-[0.9rem] text-ink-2">{d.sop.body}</p>
        <div className="mt-3 flex items-center justify-between text-[0.86rem]">
          <span className="font-semibold">{d.sop.version}</span>
          <button onClick={() => setSop(true)} className="inline-flex items-center gap-1 font-semibold text-[#c2410c]">
            View SOP Docs <ExternalLink size={14} />
          </button>
        </div>
      </Box>

      <Modal open={!!act} onClose={() => setAct(null)} label="Exception action" className="max-w-md p-6">
        {act ? (
          <>
            <p className="text-[1.15rem] font-semibold">
              {act.kind === 'view' ? 'Exception' : act.kind === 'restock' ? 'Restock' : act.kind === 'reallocate' ? 'Re-allocate' : act.kind === 'allocate' ? 'Allocate balance' : 'Resolve'} · {act.row.id}
            </p>
            <p className="mt-1 text-[0.88rem] text-ink-2">
              {act.row.customer} · {act.row.type}
            </p>
            <p className="mt-3 rounded-xl bg-surface-2 p-3 text-[0.9rem]">
              <b>{act.row.title}</b>
              <br />
              {act.row.detail}
            </p>
            {act.kind === 'resolve' || act.kind === 'allocate' || act.kind === 'reallocate' ? (
              <label className="mt-4 block">
                <span className="mb-1.5 block text-[0.86rem] font-semibold">Source node</span>
                <select value={node} onChange={e => setNode(e.target.value)} className="h-11 w-full rounded-xl border border-line bg-surface-2 px-3">
                  <option>WH-02 Medchal</option>
                  <option>WH-03 Shamshabad</option>
                  <option>CW01 Central (next batch)</option>
                </select>
              </label>
            ) : null}
            {act.kind === 'resolve' ? <textarea value={note} onChange={e => setNote(e.target.value)} rows={2} placeholder="Resolution note (optional)" className="mt-3 w-full resize-none rounded-xl border border-line bg-surface-2 p-3 text-[0.9rem] outline-none focus:border-brand" /> : null}
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => setAct(null)}>
                {act.kind === 'view' ? 'Close' : 'Cancel'}
              </Button>
              {act.kind === 'view' ? (
                <Button href="/orders/split">
                  <Warehouse size={15} /> Split & backorder
                </Button>
              ) : (
                <Button onClick={confirm}>Confirm</Button>
              )}
            </div>
          </>
        ) : null}
      </Modal>
      <Modal open={sop} onClose={() => setSop(false)} label="SOP" className="max-w-lg p-6">
        <p className="text-[1.15rem] font-semibold">{d.sop.title}</p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-[0.9rem] text-ink-2">
          <li>{d.sop.body}</li>
          <li>Partial orders above 60% fulfilled are split; the balance goes to the backorder queue.</li>
          <li>Cancelled staged stock must be returned to its FEFO bin within 4 hours.</li>
          <li>Cold-chain breaches quarantine the lot and trigger replenishment from the cold hub.</li>
        </ol>
        <Button className="mt-5 w-full" onClick={() => setSop(false)}>
          Close
        </Button>
      </Modal>
    </div>
  );
}
