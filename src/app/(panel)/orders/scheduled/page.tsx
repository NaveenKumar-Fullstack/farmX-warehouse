'use client';
import Link from 'next/link';
import {useMemo, useState} from 'react';
import {AlarmClock, Bot, CalendarDays, CirclePlus, Clock3, CreditCard, Download, Info, Network, RefreshCw, Repeat, Route, Search, SlidersHorizontal, Truck, Wallet, Warehouse} from 'lucide-react';
import {Box, OpsHead, Pager, Tag, downloadCsv, rupee, usePaged} from '@/components/ops/OpsKit';
import {Modal} from '@/components/ui/Modal';
import {Button, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {type OpsDb, useOps} from '@/repositories/ops.repository';
import {toast} from '@/store';

type Row = OpsDb['scheduled']['rows'][number];
type Tab = 'scheduled' | 'subscription' | 'history';
const PAY_ICON: Record<string, typeof CreditCard> = {'Auto-Debit NACH': CreditCard, 'Pre-approved Credit': Wallet, 'Wallet Pre-funded': Wallet};
const STEP_DAYS: Record<string, number> = {Weekly: 7, Monthly: 30, Fortnightly: 14, '10-Day Cycle': 10};
const blank = {customer: '', sub: '', node: 'Central WH CW01', product: 'Cattle Feed High Protein', bags: 50, recurrence: 'Weekly', start: '2025-01-27', payment: 'Auto-Debit NACH'};

export default function ScheduledOrdersPage() {
  const {data: d, update, status, error, retry} = useOps('scheduled');
  const [tab, setTab] = useState<Tab>('scheduled');
  const [q, setQ] = useState('');
  const [payF, setPayF] = useState('all');
  const [filters, setFilters] = useState(false);
  const [create, setCreate] = useState(false);
  const [form, setForm] = useState(blank);
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (d?.rows ?? []).filter(r => r.kind === tab && (payF === 'all' || r.payment === payF) && (!n || `${r.id} ${r.customer} ${r.sub} ${r.product}`.toLowerCase().includes(n)));
  }, [d, tab, q, payF]);
  const pg = usePaged(rows, 5, `${tab}${q}${payF}`);
  if (status === 'error' && !d) return <ErrorState error={error} onRetry={retry} />;
  if (!d) return <PageSkeleton />;
  const count = (k: Tab) => d.rows.filter(r => r.kind === k).length;
  const soon = d.rows.filter(r => r.soon && r.state === 'Active').length;
  const maxTons = Math.max(...d.demand.map(x => x.tons));
  const demandTotal = d.demand.reduce((t, x) => t + x.tons, 0);

  const trigger = (r: Row) => {
    const next = new Date(r.next.replace(/(\d+) (\w+) (\d+)/, '$2 $1, $3'));
    next.setDate(next.getDate() + (STEP_DAYS[r.recurrence] ?? 7));
    update(x => ({...x, rows: x.rows.map(y => (y.id === r.id ? {...y, next: next.toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'}), nextNote: 'Generated just now', soon: false} : y))}));
    toast.success('Order generated', `${r.id} → ${r.qty} of ${r.product} for ${r.customer}`);
  };
  const setState = (r: Row, state: string) => {
    update(x => ({...x, rows: x.rows.map(y => (y.id === r.id ? {...y, state} : y))}));
    toast.info(`${r.id} ${state === 'Active' ? 'resumed' : 'paused'}`);
  };
  const createSchedule = () => {
    if (form.customer.trim().length < 3) return toast.error('Enter the customer / farm');
    if (!(form.bags > 0)) return toast.error('Quantity must be above 0');
    const id = `SCH-${String(123 + d.rows.length).padStart(5, '0')}`;
    const row: Row = {id, customer: form.customer.trim(), sub: form.sub.trim() || 'New schedule', node: form.node, product: form.product, qty: `${form.bags} Bags`, tons: Math.round(form.bags * 0.05 * 10) / 10, recurrence: form.recurrence, recurNote: '', next: new Date(form.start).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'}), nextNote: 'First run', soon: false, payment: form.payment, state: 'Active', kind: 'scheduled'};
    update(x => ({...x, rows: [row, ...x.rows]}));
    setCreate(false);
    setForm(blank);
    setTab('scheduled');
    toast.success('Scheduled order created', id);
  };
  const inp = 'h-10 w-full rounded-lg border border-line bg-surface-2 px-3 outline-none focus:border-brand';

  return (
    <div className="rise space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-[0.8rem] font-semibold tracking-wider text-ink-2 uppercase">
        Core Operations › Order Fulfilment › <span className="text-brand">Scheduled Orders</span>
        <span className="rounded-md bg-blue-soft px-2 py-0.5 text-blue">Screen W3.17</span>
      </div>
      <OpsHead title="Scheduled & Repeat Orders" subtitle="Automate recurring standing orders, milk collection route replenishment, and seasonal feed subscriptions for dairy and poultry clusters." />
      <div className="flex flex-wrap gap-2">
        <button onClick={() => (downloadCsv('farmx-scheduled-manifest.csv', ['Schedule', 'Customer', 'Node', 'Product', 'Qty', 'Tons', 'Recurrence', 'Next', 'Payment', 'State'], d.rows.map(r => [r.id, r.customer, r.node, r.product, r.qty, r.tons, r.recurrence, r.next, r.payment, r.state])), toast.success('Manifest exported'))} className="inline-flex h-10 items-center gap-2 rounded-lg bg-surface px-3 text-[0.88rem] font-semibold shadow-card">
          <Download size={16} /> Export Manifest
        </button>
        <Button onClick={() => setCreate(true)}>
          <CirclePlus size={16} /> + Create Scheduled Order
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Box className="p-4">
          <p className="flex justify-between text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">
            Active recurring schedules <Repeat size={18} className="text-brand" />
          </p>
          <p className="mt-2">
            <b className="text-[1.75rem]">{d.rows.filter(r => r.state === 'Active' && r.kind === 'scheduled').length}</b> clusters
          </p>
          <p className="mt-2 flex items-center gap-2 text-[0.78rem]">
            <span className="rounded-full bg-blue-soft px-2 py-0.5 font-semibold text-[#c2410c]">↗ +3 this month</span> <span className="text-ink-2">100% route verified</span>
          </p>
        </Box>
        <Box className="p-4">
          <p className="flex justify-between text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">
            Upcoming in next 48h <AlarmClock size={18} className="text-red" />
          </p>
          <p className="mt-2">
            <b className="text-[1.75rem]">{soon}</b> Orders
          </p>
          <p className="mt-2 flex justify-between text-[0.84rem]">
            Valuation Projected: <b>{rupee(d.valuation48h)}</b>
          </p>
        </Box>
        <Box className="p-4">
          <p className="flex justify-between text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">
            Auto-gen reliability <Bot size={18} className="text-blue" />
          </p>
          <b className="mt-2 block text-[1.75rem]">{d.autoGen}</b>
          <p className="mt-2 text-[0.8rem] text-ink-2">
            <span className="mr-1 inline-block size-2 rounded-full bg-[#c2410c]" /> Zero human dock intervention required
          </p>
        </Box>
        <Box className="p-4">
          <p className="flex justify-between text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">
            Standing tonnage / mo <Truck size={18} className="text-blue" />
          </p>
          <p className="mt-2">
            <b className="text-[1.75rem]">{d.tonnage}</b> Ton
          </p>
          <p className="mt-2 flex justify-between text-[0.8rem] text-ink-2">
            {d.tonnageMix} <b className="text-[#c2410c]">Active</b>
          </p>
        </Box>
      </div>

      <Box className="flex flex-wrap items-center gap-2 p-2">
        {(
          [
            ['scheduled', 'Scheduled Orders'],
            ['subscription', 'Standing Subscriptions'],
            ['history', 'History & Paused'],
          ] as const
        ).map(([id, l]) => (
          <button key={id} onClick={() => setTab(id)} className={cn('inline-flex h-9 items-center gap-2 rounded-lg px-3 text-[0.88rem] font-semibold', tab === id ? 'bg-[#b23a0b] text-white' : 'text-ink-2')}>
            {l} <span className={cn('rounded-full px-1.5 text-[0.72rem]', tab === id ? 'bg-white/25' : 'bg-blue-soft')}>{count(id)}</span>
          </button>
        ))}
        <label className="ml-auto flex h-10 min-w-0 flex-[1_1_240px] items-center gap-2 rounded-lg bg-blue-soft/50 px-3">
          <Search size={16} />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search customer, farm cluster, schedule ID, or SKU" className="min-w-0 flex-1 bg-transparent text-[0.86rem] outline-none" />
        </label>
        <div className="relative">
          <button onClick={() => setFilters(v => !v)} className={cn('inline-flex h-10 items-center gap-2 rounded-lg bg-blue-soft px-3 font-semibold', payF !== 'all' && 'text-brand')}>
            <SlidersHorizontal size={15} /> Filters
          </button>
          {filters ? (
            <div className="pop-in absolute right-0 z-20 mt-2 w-52 rounded-xl border border-line bg-surface p-2 shadow-pop">
              <p className="px-2 pb-1 text-[0.72rem] font-semibold tracking-wider text-ink-3 uppercase">Payment protocol</p>
              {['all', 'Auto-Debit NACH', 'Pre-approved Credit', 'Wallet Pre-funded'].map(p => (
                <button key={p} onClick={() => (setPayF(p), setFilters(false))} className={cn('block w-full rounded-lg px-2 py-1.5 text-left text-[0.86rem] hover:bg-muted', payF === p && 'font-semibold text-brand')}>
                  {p === 'all' ? 'All' : p}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </Box>

      <Box className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 bg-blue-soft/40 px-4 py-3">
          <p className="font-semibold">Recurring Dispatch Roster</p>
          <Tag tone="grey">Live Route Sync</Tag>
          <span className="ml-auto flex gap-4 text-[0.8rem] text-ink-2">
            <span>
              <span className="mr-1 inline-block size-2 rounded-full bg-[#c2410c]" />
              Trigger ready (48h)
            </span>
            <span>
              <span className="mr-1 inline-block size-2 rounded-full bg-ink-2" />
              Standing queue
            </span>
          </span>
        </div>
        {pg.shown.length ? (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[1080px] text-left text-[0.86rem]">
              <thead className="text-[0.72rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
                <tr>
                  <th className="px-4 py-3.5">Schedule ID</th>
                  <th className="px-3 py-3.5">Customer / Farm Entity</th>
                  <th className="px-3 py-3.5">Warehouse Node</th>
                  <th className="px-3 py-3.5">Product Payload &amp; Volume</th>
                  <th className="px-3 py-3.5">Recurrence</th>
                  <th className="px-3 py-3.5">Next Generation</th>
                  <th className="px-3 py-3.5">Payment Protocol</th>
                  <th className="px-3 py-3.5">State</th>
                  <th className="px-4 py-3.5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pg.shown.map(r => {
                  const PI = PAY_ICON[r.payment] ?? CreditCard;
                  return (
                    <tr key={r.id} className="hover:bg-surface-2">
                      <td className="px-4 py-4 font-bold text-[#b23a0b]">{r.id}</td>
                      <td className="max-w-[170px] px-3 py-4">
                        <b className="block">{r.customer}</b>
                        <span className="text-[0.8rem] text-ink-2">{r.sub}</span>
                      </td>
                      <td className="px-3 py-4">
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-soft px-2 py-1 text-[0.78rem] font-semibold">
                          {r.node.includes('Medchal') ? <Network size={13} /> : r.node.includes('Shamshabad') ? <Route size={13} /> : <Warehouse size={13} />} {r.node}
                        </span>
                      </td>
                      <td className="max-w-[170px] px-3 py-4">
                        <b className="block">{r.product}</b>
                        <span className="text-ink-2">
                          {r.qty} • {r.tons} Metric Ton
                        </span>
                      </td>
                      <td className="px-3 py-4">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <CalendarDays size={14} className="text-ink-2" /> {r.recurrence}
                        </span>{' '}
                        <span className="text-ink-2">{r.recurNote}</span>
                      </td>
                      <td className="px-3 py-4">
                        <b className={cn('block', r.soon && 'text-[#c2410c]')}>{r.next}</b>
                        <span className={cn('text-[0.8rem]', r.soon ? 'font-semibold text-[#c2410c]' : 'text-ink-2')}>{r.nextNote}</span>
                      </td>
                      <td className="px-3 py-4">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-soft px-2.5 py-1 text-[0.78rem] font-semibold">
                          <PI size={13} className="text-blue" /> {r.payment}
                        </span>
                      </td>
                      <td className="px-3 py-4">
                        <Tag tone={r.state === 'Active' ? 'blue' : r.state === 'Paused' ? 'grey' : 'green'}>● {r.state}</Tag>
                      </td>
                      <td className="px-4 py-4 text-center">
                        {r.state === 'Active' ? (
                          <span className="flex flex-col items-center gap-1">
                            <button onClick={() => trigger(r)} className={cn('rounded-lg px-3 py-1 text-[0.8rem] font-semibold', r.soon ? 'bg-[#b23a0b] text-white' : 'bg-surface-2 text-[#b23a0b]')}>
                              Trigger Now
                            </button>
                            <button onClick={() => setState(r, 'Paused')} className="text-[0.74rem] text-ink-2 hover:text-ink">
                              Pause
                            </button>
                          </span>
                        ) : r.state === 'Paused' ? (
                          <button onClick={() => setState(r, 'Active')} className="rounded-lg bg-surface-2 px-3 py-1 text-[0.8rem] font-semibold">
                            Resume
                          </button>
                        ) : (
                          <span className="text-[0.8rem] text-ink-2">Completed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No schedules match" />
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 text-[0.86rem]">
          <span className="flex-1 text-ink-2">
            Displaying <b className="text-ink">{pg.shown.length}</b> of <b className="text-ink">{rows.length}</b> {tab === 'history' ? 'paused / completed' : 'active recurring'} subscriptions
          </span>
          <Pager page={pg.page} pages={pg.pages} setPage={pg.setPage} />
        </div>
      </Box>

      <div className="grid gap-5 xl:grid-cols-2">
        <Box className="flex flex-col p-5">
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <p className="text-[1.1rem] font-semibold">Next 7 Days Projected Demand (Scheduled)</p>
              <p className="text-[0.84rem] text-ink-2">Aggregated standing order payload requirements for CW01 dock readiness.</p>
            </div>
            <span className="rounded-lg bg-blue-soft px-3 py-1.5 font-bold text-[#c2410c]">Total: {demandTotal} Ton</span>
          </div>
          <div className="mt-4 flex h-52 flex-1 items-end gap-3 border-b border-line px-2">
            {d.demand.map(x => (
              <div key={x.day} className="group flex flex-1 flex-col items-center gap-1">
                <span className="text-[0.74rem] font-semibold text-ink-2 opacity-0 transition group-hover:opacity-100">{x.tons} T</span>
                <div className="grow-bar w-full max-w-10 rounded-t-lg" style={{height: `${(x.tons / maxTons) * 160}px`, background: x.tons === maxTons ? '#b23a0b' : 'color-mix(in srgb, #b23a0b 45%, transparent)'}} title={`${x.day}: ${x.tons} Ton`} />
              </div>
            ))}
          </div>
          <div className="flex gap-3 px-2 pt-2 text-[0.8rem] text-ink-2">
            {d.demand.map(x => (
              <span key={x.day} className="flex-1 text-center">
                {x.day}
              </span>
            ))}
          </div>
          <p className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-line px-3 py-2 text-[0.84rem] text-ink-2">
            <Info size={15} className="text-blue" /> <span className="flex-1">Capacity threshold safe at {d.capacity}.</span>
            <Link href="/gate" className="font-semibold text-[#c2410c]">
              View Slot Schedule →
            </Link>
          </p>
        </Box>
        <Box className="p-5">
          <div className="flex items-center gap-2">
            <RefreshCw size={18} className="text-[#c2410c]" />
            <p className="flex-1 text-[1.1rem] font-semibold">Standing Order Rules &amp; Buffers</p>
            <span className="rounded-md bg-blue-soft px-2 py-0.5 text-[0.76rem] font-semibold">Engine v2.4</span>
          </div>
          <p className="mt-1 text-[0.86rem] text-ink-2">Automated triggers govern inventory soft-locking and carrier pre-reservation for repeat supply contracts.</p>
          <ul className="mt-4 space-y-3">
            {d.rules.map((r, i) => (
              <li key={r.id} className="flex items-start gap-3 rounded-xl bg-surface-2 p-3">
                {i === 0 ? <Clock3 size={18} className="text-[#c2410c]" /> : i === 1 ? <CreditCard size={18} className="text-[#c2410c]" /> : <Truck size={18} className="text-[#c2410c]" />}
                <span className="flex-1">
                  <b className="block">{r.title}</b>
                  <span className="text-[0.82rem] text-ink-2">{r.body}</span>
                </span>
                <button onClick={() => (update(x => ({...x, rules: x.rules.map(y => (y.id === r.id ? {...y, on: !y.on} : y))})), toast.info(`${r.title} ${r.on ? 'disabled' : 'enabled'}`))} className={cn('rounded-md px-2 py-0.5 text-[0.76rem] font-semibold', r.on ? 'bg-orange-soft text-[#c2410c]' : 'bg-muted text-ink-3 line-through')}>
                  {r.on ? r.badge : 'Off'}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-center justify-between text-[0.84rem] text-ink-2">
            Next automated run: {d.nextRun}
            <button onClick={() => toast.success('Rules saved', `${d.rules.filter(r => r.on).length} of ${d.rules.length} rules active`)} className="rounded-lg bg-blue-soft px-3 py-1.5 font-semibold text-ink">
              Configure Rules
            </button>
          </p>
        </Box>
      </div>

      <Modal open={create} onClose={() => setCreate(false)} label="Create scheduled order" className="max-w-lg p-6">
        <p className="text-[1.15rem] font-semibold">Create scheduled order</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="sm:col-span-2">
            <span className="mb-1 block text-[0.84rem] font-semibold">Customer / farm *</span>
            <input value={form.customer} onChange={e => setForm({...form, customer: e.target.value})} className={inp} />
          </label>
          <label className="sm:col-span-2">
            <span className="mb-1 block text-[0.84rem] font-semibold">Route / cluster note</span>
            <input value={form.sub} onChange={e => setForm({...form, sub: e.target.value})} placeholder="Zone 4 • Dairy Milk Run #12" className={inp} />
          </label>
          {(
            [
              ['node', 'Warehouse node', ['Central WH CW01', 'Medchal Hub WH02', 'Shamshabad Depot']],
              ['product', 'Product', ['Cattle Feed High Protein', 'Layer Mash Crumble', 'Mineral Booster Premix', 'Silage Bales & Hay']],
              ['recurrence', 'Recurrence', ['Weekly', 'Fortnightly', 'Monthly', '10-Day Cycle']],
              ['payment', 'Payment protocol', ['Auto-Debit NACH', 'Pre-approved Credit', 'Wallet Pre-funded']],
            ] as const
          ).map(([k, l, opts]) => (
            <label key={k}>
              <span className="mb-1 block text-[0.84rem] font-semibold">{l}</span>
              <select value={form[k]} onChange={e => setForm({...form, [k]: e.target.value})} className={inp}>
                {opts.map(o => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
          ))}
          <label>
            <span className="mb-1 block text-[0.84rem] font-semibold">Bags per run *</span>
            <input type="number" min={1} value={form.bags} onChange={e => setForm({...form, bags: Number(e.target.value)})} className={inp} />
          </label>
          <label>
            <span className="mb-1 block text-[0.84rem] font-semibold">First run</span>
            <input type="date" value={form.start} onChange={e => setForm({...form, start: e.target.value})} className={inp} />
          </label>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={() => setCreate(false)}>
            Cancel
          </Button>
          <Button onClick={createSchedule}>Create schedule</Button>
        </div>
      </Modal>
    </div>
  );
}
