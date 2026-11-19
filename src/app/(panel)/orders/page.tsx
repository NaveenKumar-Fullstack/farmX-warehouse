'use client';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useMemo, useState} from 'react';
import {CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Hourglass, MapPin, RotateCcw, Search, ShoppingCart, Store, TriangleAlert, Warehouse} from 'lucide-react';
import {ProductThumb} from '@/components/orders/OrderParts';
import {EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import type {OrderStage} from '@/types';

const PAGE = 6;
type Tab = 'all' | OrderStage;
const TABS: {id: Tab; label: string}[] = [
  {id: 'all', label: 'All Orders'},
  {id: 'New', label: 'New'},
  {id: 'Paid', label: 'Paid'},
  {id: 'Pending', label: 'Pending'},
  {id: 'Unassigned', label: 'Unassigned'},
];

function Pill({label, value, onChange, options}: {label: string; value: string; onChange: (v: string) => void; options: [string, string][]}) {
  return (
    <label className="relative flex h-11 items-center rounded-lg bg-surface-2">
      <span className="pointer-events-none absolute left-3 text-[0.86rem] text-ink-2">
        {label}: <b className="text-ink">{options.find(o => o[0] === value)?.[1] ?? 'All'}</b>
      </span>
      <select value={value} onChange={e => onChange(e.target.value)} aria-label={label} className="h-full w-full min-w-40 cursor-pointer appearance-none bg-transparent pr-8 pl-3 text-transparent outline-none [&>option]:bg-surface [&>option]:text-ink">
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute right-2.5 text-ink-2" />
    </label>
  );
}

function OrdersView() {
  const router = useRouter();
  const params = useSearchParams();
  const res = useResource(warehouseRepository.sales.list);
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab) || 'New');
  const [q, setQ] = useState('');
  const [payment, setPayment] = useState('all');
  const [wh, setWh] = useState('all');
  const [pin, setPin] = useState('all');
  const [page, setPage] = useState(1);
  const d = res.data;
  const all = useMemo(() => d?.orders ?? [], [d]);
  useEffect(() => setPage(1), [tab, q, payment, wh, pin]);

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return all.filter(
      o =>
        (tab === 'all' || o.stage === tab) &&
        (payment === 'all' || o.payment === payment) &&
        (wh === 'all' || (wh === 'none' ? !o.warehouse : o.warehouse === wh)) &&
        (pin === 'all' || o.pin === pin) &&
        (!n || `${o.id} ${o.customer} ${o.place} ${o.product}`.toLowerCase().includes(n)),
    );
  }, [all, tab, q, payment, wh, pin]);
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const count = (t: Tab) => (t === 'all' ? all.length : all.filter(o => o.stage === t).length);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice((page - 1) * PAGE, page * PAGE);
  const pins = [...new Set(all.map(o => o.pin))].sort();
  const kpis = [
    {label: 'New Orders', value: count('New'), icon: <ShoppingCart size={24} />, cls: 'bg-red-soft text-red', tab: 'New' as Tab},
    {label: 'Paid Orders', value: count('Paid'), icon: <CheckCircle2 size={24} />, cls: 'bg-green-soft text-red', tab: 'Paid' as Tab},
    {label: 'Pending Payment', value: count('Pending'), icon: <Hourglass size={24} />, cls: 'bg-amber-soft text-red', tab: 'Pending' as Tab},
    {label: 'Unassigned (No Warehouse)', value: count('Unassigned'), icon: <Warehouse size={24} />, cls: 'bg-blue-soft text-ink-2', tab: 'Unassigned' as Tab},
  ];
  const pageNums = Array.from({length: pages}, (_, i) => i + 1).filter(n => n <= 4 || n === pages || Math.abs(n - page) <= 1);

  return (
    <div className="rise space-y-5">
      <div>
        <Link href="/dashboard/orders" className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold tracking-[0.14em] text-ink-3 uppercase hover:text-brand">
          ← Back to dashboard
        </Link>
        <h1 className="mt-2 flex flex-wrap items-center gap-3 text-[clamp(1.6rem,2.8vw,2.1rem)] font-bold tracking-tight">
          New Order <span className="rounded-md bg-green-soft px-2 py-0.5 text-[0.76rem] font-semibold tracking-normal text-green">{all.filter(o => !o.task && o.stage !== 'Paid').length} Active</span>
        </h1>
        <p className="mt-1 text-ink-2">Operational alerts, assignments and completed handoffs.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {kpis.map(k => (
          <button key={k.label} onClick={() => setTab(k.tab)} className={cn('flex items-center gap-4 rounded-2xl border bg-surface p-4 text-left shadow-card transition hover:-translate-y-0.5', tab === k.tab ? 'border-brand/40' : 'border-line')}>
            <span className={cn('grid size-12 shrink-0 place-items-center rounded-xl', k.cls)}>{k.icon}</span>
            <span>
              <span className="block text-[0.86rem] text-ink-2">{k.label}</span>
              <span className="text-[1.7rem] leading-tight font-bold">{k.value}</span>
            </span>
          </button>
        ))}
      </div>

      <div role="tablist" className="no-scrollbar flex gap-2 overflow-x-auto py-1">
        {TABS.map(t => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cn('h-9 shrink-0 rounded-full border px-3.5 text-[0.88rem] font-semibold transition', tab === t.id ? 'brand-gradient border-transparent text-white shadow-[0_8px_18px_-10px_var(--brand)]' : 'border-line bg-surface text-ink-2 hover:text-ink')}>
            {t.label} ({count(t.id)})
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-2.5 shadow-card">
        <label className="flex h-11 min-w-0 flex-[1_1_280px] items-center gap-3 rounded-lg bg-blue-soft/70 px-3.5">
          <Search size={17} className="text-ink-2" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by Order No., Customer / Farm or Product..." aria-label="Search orders" className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none" />
        </label>
        <Pill label="Payment" value={payment} onChange={setPayment} options={[['all', 'All'], ['Paid', 'Paid'], ['Pending', 'Pending']]} />
        <Pill label="Warehouse" value={wh} onChange={setWh} options={[['all', 'All Warehouses'], ...d.warehouses.map(w => [w, w] as [string, string]), ['none', 'Unassigned']]} />
        <Pill label="PIN" value={pin} onChange={setPin} options={[['all', 'All'], ...pins.map(p => [p, p] as [string, string])]} />
        <button
          onClick={() => {
            setQ('');
            setPayment('all');
            setWh('all');
            setPin('all');
          }}
          className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-surface-2 px-3.5 text-[0.88rem] font-semibold text-brand">
          <RotateCcw size={15} /> Reset
        </button>
      </div>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        {shown.length ? (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-[0.9rem]">
              <thead className="text-[0.76rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
                <tr>
                  <th className="px-3 py-4 pl-5">Order No.</th>
                  <th className="px-3 py-4">Customer / Farm</th>
                  <th className="px-3 py-4">Products (Items)</th>
                  <th className="px-3 py-4">Quantity</th>
                  <th className="px-3 py-4">Delivery PIN</th>
                  <th className="px-3 py-4">Payment</th>
                  <th className="px-3 py-4">Assigned Warehouse</th>
                  <th className="px-3 py-4 pr-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {shown.map(o => (
                  <tr key={o.id} className="odd:bg-surface even:bg-surface-2/60 hover:bg-blue-soft/40">
                    <td className="px-3 py-4 pl-5">
                      <Link href={`/orders/${o.id}/allocate`} className="font-semibold text-blue hover:underline">
                        {o.id}
                      </Link>
                    </td>
                    <td className="max-w-[200px] px-3 py-4">
                      <span className="flex items-start gap-2.5">
                        <Store size={18} className="mt-0.5 shrink-0 text-brand" />
                        <span>
                          <span className="block font-semibold">{o.customer}</span>
                          <span className="text-[0.82rem] text-ink-2">
                            {o.place}, {o.state}
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="max-w-[230px] px-3 py-4">
                      <span className="flex items-center gap-2.5">
                        <ProductThumb tone={o.productTone} />
                        <span>
                          <span className="block font-semibold">{o.product}</span>
                          <span className="text-[0.82rem] text-ink-2">
                            {o.pack}
                            {o.items.length > 1 ? ` · +${o.items.length - 1} items` : ''}
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-4 font-semibold whitespace-nowrap">
                      {fmt(o.qty)} {o.unit}
                    </td>
                    <td className="px-3 py-4">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin size={15} className="text-ink-3" /> {o.pin}
                      </span>
                    </td>
                    <td className="px-3 py-4">
                      <span className={cn('inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[0.8rem] font-semibold', o.payment === 'Paid' ? 'bg-green-soft text-red' : 'bg-amber-soft text-red')}>
                        {o.payment === 'Paid' ? <CheckCircle2 size={13} /> : <Hourglass size={13} />} {o.payment}
                      </span>
                    </td>
                    <td className="px-3 py-4">
                      {o.warehouse ? (
                        <span className="inline-flex items-center gap-2">
                          <Warehouse size={16} className="text-ink-3" /> {o.warehouse}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-3">
                          <span className="text-ink-3">—</span>
                          <span className="inline-flex items-center gap-1 rounded-md bg-red-soft px-2 py-0.5 text-[0.8rem] font-semibold text-red">
                            <TriangleAlert size={13} /> Unassigned
                          </span>
                        </span>
                      )}
                      {o.task ? <span className="mt-1 block text-[0.76rem] font-semibold text-green">Task → {o.task.operator.split(' (')[0]}</span> : null}
                    </td>
                    <td className="px-3 py-4 pr-5 text-right">
                      <button onClick={() => router.push(`/orders/${o.id}/allocate`)} className="h-8 rounded-lg bg-orange-soft px-3 text-[0.86rem] font-semibold text-brand hover:brightness-95">
                        View Order
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No orders match" body="Change the tab or reset the filters." />
        )}
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-4 text-[0.86rem]">
          <p className="flex-1 text-ink-2">
            Showing <b className="text-ink">{rows.length ? `${(page - 1) * PAGE + 1}–${Math.min(page * PAGE, rows.length)}` : 0}</b> of <b className="text-ink">{rows.length}</b> orders
          </p>
          <nav aria-label="Pages" className="flex items-center gap-1.5">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)} aria-label="Previous page" className="grid size-9 place-items-center rounded-lg border border-line disabled:opacity-40">
              <ChevronLeft size={16} />
            </button>
            {pageNums.map((n, i) => (
              <span key={n} className="flex items-center gap-1.5">
                {i > 0 && n - pageNums[i - 1]! > 1 ? <span className="text-ink-3">…</span> : null}
                <button onClick={() => setPage(n)} aria-current={page === n ? 'page' : undefined} className={cn('grid size-9 place-items-center rounded-lg font-semibold', page === n ? 'bg-[#c2410c] text-white' : 'border border-line')}>
                  {n}
                </button>
              </span>
            ))}
            <button disabled={page === pages} onClick={() => setPage(p => p + 1)} aria-label="Next page" className="grid size-9 place-items-center rounded-lg border border-line disabled:opacity-40">
              <ChevronRight size={16} />
            </button>
          </nav>
        </div>
      </section>
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OrdersView />
    </Suspense>
  );
}
