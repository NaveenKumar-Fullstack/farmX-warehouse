'use client';
import Link from 'next/link';
import {useMemo, useState} from 'react';
import {ArrowLeft, Building2, CheckCheck, CircleCheck, Clock3, Eye, FileText, KeyRound, SlidersHorizontal, TrendingUp, UserRound, XCircle} from 'lucide-react';
import {Avatar, Box, OpsHead, Pager, SearchBox, SelectPill, Tag, downloadCsv, usePaged} from '@/components/ops/OpsKit';
import {Modal} from '@/components/ui/Modal';
import {Button, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {type OpsDb, useOps} from '@/repositories/ops.repository';
import {toast} from '@/store';

type Row = OpsDb['delivered']['rows'][number];
const dmy = (iso: string) => new Date(iso).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'});

/** Handwritten-looking signature drawn from the receiver's name. */
const Signature = ({name}: {name: string}) => (
  <svg viewBox="0 0 220 70" className="h-16 w-full" aria-label={`Signature of ${name}`}>
    <path d={`M10 50 C 30 ${10 + (name.length % 9) * 3}, 45 60, 60 30 S 90 ${20 + name.length}, 110 45 S 150 15, 170 40 S 200 55, 210 25`} stroke="#1e3a8a" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    <path d="M20 60 L200 60" stroke="var(--line-strong)" />
  </svg>
);

export default function DeliveredOrdersPage() {
  const {data: d, status, error, retry} = useOps('delivered');
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('2025-01-16');
  const [to, setTo] = useState('2025-01-24');
  const [cust, setCust] = useState('all');
  const [wh, setWh] = useState('Central Warehouse');
  const [time, setTime] = useState('all');
  const [filters, setFilters] = useState(false);
  const [size, setSize] = useState(5);
  const [sel, setSel] = useState<string[]>([]);
  const [pod, setPod] = useState<Row | null>(null);
  const [view, setView] = useState<Row | null>(null);

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (d?.rows ?? []).filter(r => r.date >= from && r.date <= to && (cust === 'all' || r.customer === cust) && (wh === 'all' || r.warehouse === wh) && (time === 'all' || (time === 'on' ? r.onTime : !r.onTime)) && (!n || `${r.id} ${r.customer} ${r.route} ${r.receiver}`.toLowerCase().includes(n)));
  }, [d, q, from, to, cust, wh, time]);
  const pg = usePaged(rows, size, `${q}${from}${to}${cust}${wh}${time}${size}`);
  if (status === 'error' && !d) return <ErrorState error={error} onRetry={retry} />;
  if (!d) return <PageSkeleton />;
  const k = d.kpis;

  const exportPod = () => {
    const list = sel.length ? rows.filter(r => sel.includes(r.id)) : rows;
    downloadCsv('farmx-pod-archive.csv', ['Order', 'Route', 'Customer', 'Destination', 'Delivered', 'Ordered', 'OTP', 'Date', 'Time', 'On time', 'Received by', 'Weight kg'], list.map(r => [r.id, r.route, r.customer, r.place, r.delivered, r.ordered, r.otp, r.date, r.time, r.onTime ? 'Yes' : 'No', r.receiver, r.weightKg]));
    toast.success('POD archive exported', `${list.length} delivered orders`);
  };
  const kpis = [
    {label: 'Total delivered today', sub: 'Orders', value: String(k.today), chip: <span className="inline-flex items-center gap-1"><TrendingUp size={13} /> {k.todayDelta}</span>, chipCls: 'bg-blue-soft text-blue', icon: Clock3},
    {label: 'On-time SLA rate', sub: k.slaTarget, value: k.sla, chip: k.slaNote, chipCls: 'bg-blue-soft text-ink', icon: Clock3},
    {label: 'POD verified', sub: 'Sign & Photo', value: k.pod, chip: k.podNote, chipCls: 'bg-blue-soft text-ink', icon: CircleCheck},
    {label: 'OTP verification', sub: 'Gate Cleared', value: k.otp, chip: k.otpNote, chipCls: 'bg-blue-soft text-blue', icon: KeyRound},
  ];
  const allOnPage = pg.shown.length > 0 && pg.shown.every(r => sel.includes(r.id));

  return (
    <div className="rise space-y-5">
      <Link href="/orders/dispatched/ORD-25011847" className="inline-flex items-center gap-1.5 text-[1rem] text-ink-2 hover:text-brand">
        <ArrowLeft size={17} /> All Dispatched Orders / <b className="text-ink">Delivered</b>
      </Link>
      <OpsHead title="Delivered Orders" badge={<Tag tone="green">Dispatched</Tag>} subtitle="Review POD signatures, digital weigh slips, received quality inspection, and OTP verification logs." actions={<Button size="lg" onClick={exportPod}>Export POD Archive{sel.length ? ` (${sel.length})` : ''}</Button>} />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {kpis.map(x => (
          <Box key={x.label} className="relative overflow-hidden p-4 pb-5">
            <span className="absolute -top-3 -right-3 grid size-16 place-items-center rounded-full bg-blue-soft/70 text-ink-2">
              <x.icon size={18} className="-translate-x-1 translate-y-1" />
            </span>
            <p className="text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">{x.label}</p>
            <p className="mt-2 text-[0.8rem] text-ink-2">{x.sub}</p>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <b className="text-[1.75rem] leading-tight">{x.value}</b>
              <span className={cn('rounded-md px-2 py-0.5 text-[0.74rem] font-semibold', x.chipCls)}>{x.chip}</span>
            </div>
            <div className="absolute inset-x-4 bottom-2 h-1 rounded-full bg-brand" />
          </Box>
        ))}
      </div>

      <Box className="space-y-3 p-3">
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <SearchBox value={q} onChange={setQ} placeholder="Search Order ID, Customer, Driver..." />
            {q ? (
              <button onClick={() => setQ('')} aria-label="Clear search" className="absolute top-1/2 right-3 -translate-y-1/2 text-ink-3">
                <XCircle size={17} />
              </button>
            ) : null}
          </div>
          <button onClick={() => setFilters(v => !v)} className={cn('inline-flex h-11 items-center gap-2 px-3 text-[1rem] font-medium', time !== 'all' && 'text-brand')}>
            <SlidersHorizontal size={17} /> Filters
          </button>
        </div>
        {filters ? (
          <div className="flex flex-wrap gap-2 rounded-xl bg-surface-2 p-2 text-[0.86rem]">
            {(
              [
                ['all', 'All deliveries'],
                ['on', 'On-time only'],
                ['late', 'Late only'],
              ] as const
            ).map(([v, l]) => (
              <button key={v} onClick={() => setTime(v)} className={cn('rounded-lg px-3 py-1.5', time === v ? 'bg-surface font-semibold text-brand shadow-card' : 'text-ink-2')}>
                {l}
              </button>
            ))}
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <label className="flex h-11 items-center gap-2 rounded-xl bg-blue-soft/70 px-3 text-[0.86rem]">
            <input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} aria-label="From date" className="bg-transparent font-semibold outline-none" /> –
            <input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} aria-label="To date" className="bg-transparent font-semibold outline-none" />
          </label>
          <SelectPill label="Customer" value={cust} onChange={setCust} options={[['all', 'All Customers'], ...[...new Set(d.rows.map(r => r.customer))].map(c => [c, c] as [string, string])]} className="flex-1" />
          <SelectPill label="Warehouse" value={wh} onChange={setWh} options={[['all', 'All Warehouses'], ['Central Warehouse', 'Central Warehouse'], ['Medchal Hub', 'Medchal Hub']]} className="flex-1" />
          <SelectPill value="Delivered" onChange={() => undefined} options={['Delivered']} className="min-w-36" />
        </div>
      </Box>

      <Box className="overflow-hidden">
        {pg.shown.length ? (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-[0.88rem]">
              <thead className="bg-table-head text-[0.74rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
                <tr>
                  <th className="w-10 px-3 py-4">
                    <input type="checkbox" checked={allOnPage} onChange={() => setSel(s => (allOnPage ? s.filter(id => !pg.shown.some(r => r.id === id)) : [...new Set([...s, ...pg.shown.map(r => r.id)])]))} aria-label="Select page" className="size-4 accent-[var(--brand)]" />
                  </th>
                  <th className="px-3 py-4">Order No. / Consignment</th>
                  <th className="px-3 py-4">Customer / Destination Farm</th>
                  <th className="px-3 py-4 text-center">Delivered Qty</th>
                  <th className="px-3 py-4">Proof of Delivery (POD)</th>
                  <th className="px-3 py-4">OTP Verification</th>
                  <th className="px-3 py-4">Delivered Timestamp</th>
                  <th className="px-3 py-4">Status</th>
                  <th className="px-3 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pg.shown.map(r => (
                  <tr key={r.id} className="hover:bg-surface-2">
                    <td className="px-3 py-4">
                      <input type="checkbox" checked={sel.includes(r.id)} onChange={() => setSel(s => (s.includes(r.id) ? s.filter(x => x !== r.id) : [...s, r.id]))} aria-label={`Select ${r.id}`} className="size-4 accent-[var(--brand)]" />
                    </td>
                    <td className="px-3 py-4">
                      <b className="block">{r.id}</b>
                      <span className="text-[0.78rem] text-ink-2">{r.route}</span>
                    </td>
                    <td className="px-3 py-4">
                      <span className="flex items-center gap-3">
                        <Avatar name={r.customer} />
                        <span>
                          <span className="block font-semibold">{r.customer}</span>
                          <span className="text-[0.8rem] text-ink-2">{r.place}</span>
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-4 text-center">
                      <span className="rounded-md bg-surface-2 px-2.5 py-1 font-bold">
                        {r.delivered} / {r.ordered}
                      </span>
                    </td>
                    <td className="px-3 py-4">
                      <button onClick={() => setPod(r)} className="inline-flex items-center gap-1 font-medium text-ink-2 hover:text-brand">
                        <FileText size={15} /> View POD
                      </button>
                    </td>
                    <td className="px-3 py-4">
                      <span className="flex items-center gap-3 font-semibold">
                        <span>
                          OTP:
                          <br />
                          {r.otp}
                        </span>
                        <CheckCheck size={16} className="text-green" />
                      </span>
                    </td>
                    <td className="px-3 py-4">
                      {dmy(r.date)}
                      <br />
                      {r.time}
                      <br />
                      <span className={r.onTime ? 'text-ink-2' : 'font-semibold text-red'}>({r.onTime ? 'On-Time' : 'Late'})</span>
                    </td>
                    <td className="px-3 py-4">
                      <Tag tone="green">● Delivered</Tag>
                    </td>
                    <td className="px-3 py-4 text-center">
                      <button onClick={() => setView(r)} aria-label={`View ${r.id}`} className="text-ink-2 hover:text-brand">
                        <Eye size={19} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No delivered orders match" body="Widen the date range or clear the filters." />
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 text-[0.86rem]">
          <span className="text-ink-2">
            Showing <b className="text-ink">{pg.from}–{pg.to}</b> of <b className="text-ink">{rows.length}</b> delivered orders
          </span>
          <label className="flex items-center gap-2 text-ink-2">
            Rows per page:
            <select value={size} onChange={e => setSize(Number(e.target.value))} className="rounded-md bg-blue-soft px-2 py-1 font-semibold text-ink">
              {[5, 10, 25].map(n => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <span className="flex-1" />
          <Pager page={pg.page} pages={pg.pages} setPage={pg.setPage} edges />
        </div>
      </Box>

      <Modal open={!!pod} onClose={() => setPod(null)} label="Proof of delivery" className="max-w-lg p-6">
        {pod ? (
          <>
            <p className="text-[1.15rem] font-semibold">Proof of Delivery · {pod.id}</p>
            <p className="text-[0.86rem] text-ink-2">
              {pod.customer} · {dmy(pod.date)}, {pod.time}
            </p>
            <div className="mt-4 rounded-xl border border-line p-4">
              <p className="text-[0.78rem] font-semibold tracking-wider text-ink-2 uppercase">Receiver signature</p>
              <Signature name={pod.receiver} />
              <p className="text-[0.86rem]">
                <UserRound size={14} className="mr-1 inline" /> {pod.receiver}
              </p>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[0.84rem]">
              <div className="rounded-lg bg-surface-2 p-2">
                <p className="text-ink-2">Delivered</p>
                <b>
                  {pod.delivered}/{pod.ordered}
                </b>
              </div>
              <div className="rounded-lg bg-surface-2 p-2">
                <p className="text-ink-2">Weigh slip</p>
                <b>{fmt(pod.weightKg)} kg</b>
              </div>
              <div className="rounded-lg bg-surface-2 p-2">
                <p className="text-ink-2">OTP</p>
                <b className="text-green">{pod.otp} ✓</b>
              </div>
            </div>
            <Button className="mt-5 w-full" onClick={() => setPod(null)}>
              Close
            </Button>
          </>
        ) : null}
      </Modal>
      <Modal open={!!view} onClose={() => setView(null)} label="Delivery" className="max-w-md p-6">
        {view ? (
          <>
            <p className="text-[1.15rem] font-semibold">{view.id}</p>
            <dl className="mt-4 space-y-2.5 text-[0.9rem]">
              {(
                [
                  ['Route', view.route],
                  ['Customer', view.customer],
                  ['Destination', view.place],
                  ['Warehouse', view.warehouse],
                  ['Delivered', `${dmy(view.date)}, ${view.time} (${view.onTime ? 'On-Time' : 'Late'})`],
                  ['Received by', view.receiver],
                ] as const
              ).map(([a, b]) => (
                <div key={a} className="flex justify-between gap-3 border-b border-line pb-2">
                  <dt className="text-ink-2">{a}</dt>
                  <dd className="text-right font-semibold">{b}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={() => (setPod(view), setView(null))}>
                <FileText size={15} /> View POD
              </Button>
              <Button href="/orders/fulfilled">
                <Building2 size={15} /> Settlement
              </Button>
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}
