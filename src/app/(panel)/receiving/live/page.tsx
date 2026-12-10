'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useMemo, useState} from 'react';
import {Archive, ArrowRight, CalendarDays, CheckCircle2, ChevronDown, FlaskConical, Forklift, RefreshCw, Search, TriangleAlert} from 'lucide-react';
import {BackLink} from '@/components/inbound/GateKit';
import {Chip, Kpi, type Tone} from '@/components/inbound/RecvKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {Dropdown} from '@/components/ui/Dropdown';
import {EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {LiveRow, LiveStatus} from '@/mocks/grnflow.mock';
import {grnflowRepository} from '@/repositories/grnflow.repository';
import {toast} from '@/store';

type Tab = 'yet' | 'progress' | 'qc' | 'hold';
const TAB_STATUS: Record<Tab, LiveStatus[]> = {yet: ['Yet to Receive'], progress: ['Receiving'], qc: ['Pending QC'], hold: ['QC Hold', 'QC Failed']};
const STATUS_TONE: Record<LiveStatus, Tone> = {'Yet to Receive': 'amber', Receiving: 'blue', 'Pending QC': 'sky', 'QC Hold': 'orange', 'QC Failed': 'red'};
const ACTION: Record<LiveStatus, {label: string; href: string}> = {
  'Yet to Receive': {label: 'Start Receiving', href: '/receiving/workspace'},
  Receiving: {label: 'Continue', href: '/receiving/items'},
  'Pending QC': {label: 'Start QC', href: '/receiving/quality'},
  'QC Hold': {label: 'Review', href: '/receiving/variances'},
  'QC Failed': {label: 'Review', href: '/receiving/variances'},
};
const PAGE = 5;
const selectCls = 'inline-flex h-10 items-center justify-between gap-2 rounded-none border-0 bg-transparent px-3 text-[0.86rem] font-normal shadow-none';

export default function ReceivingLivePage() {
  const router = useRouter();
  const res = useResource(grnflowRepository.live);
  const [tab, setTab] = useState<Tab>('yet');
  const [q, setQ] = useState('');
  const [vendor, setVendor] = useState('all');
  const [cat, setCat] = useState('all');
  const [day, setDay] = useState('all');
  const [wh, setWh] = useState('all');
  const [when, setWhen] = useState('today');
  const [page, setPage] = useState(1);
  const d = res.data;

  const rows = useMemo(() => {
    if (!d) return [] as LiveRow[];
    const n = q.trim().toLowerCase();
    return d.rows.filter(
      r =>
        TAB_STATUS[tab].includes(r.status) &&
        (vendor === 'all' || r.vendor === vendor) &&
        (cat === 'all' || r.category === cat) &&
        (day === 'all' || r.date.startsWith(day)) &&
        (!n || `${r.asn} ${r.po} ${r.vendor} ${r.category}`.toLowerCase().includes(n)),
    );
  }, [d, tab, q, vendor, cat, day]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const count = (t: Tab) => d.rows.filter(r => TAB_STATUS[t].includes(r.status)).length;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const cur = Math.min(page, pages);
  const shown = rows.slice((cur - 1) * PAGE, cur * PAGE);
  const vendors = [...new Set(d.rows.map(r => r.vendor))];
  const tabs: {id: Tab; label: string}[] = [
    {id: 'yet', label: 'Yet to receive'},
    {id: 'progress', label: `Receiving in progress (${count('progress')})`},
    {id: 'qc', label: `Pending QC (${count('qc')})`},
    {id: 'hold', label: `QC Hold / Failed (${count('hold')})`},
  ];
  const go = (t: Tab) => (setTab(t), setPage(1));

  return (
    <div className="rise space-y-4">
      <BackLink />
      <section className="relative overflow-hidden rounded-[22px] border border-line bg-[linear-gradient(110deg,var(--surface)_40%,#eef2f8)] p-5 shadow-card sm:p-6 dark:bg-surface">
        <div className="grid items-center gap-4 md:grid-cols-[1fr_minmax(0,360px)]">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-[0.88rem] text-ink-2">
              <span className="size-2 rounded-full bg-green" /> Live • Updated {d.updated} (2 min ago)
              <button onClick={() => (res.retry(), toast.success('Queue refreshed'))} aria-label="Refresh queue" className="grid size-7 place-items-center rounded-md hover:bg-muted">
                <RefreshCw size={14} />
              </button>
            </p>
            <h1 className="mt-3 text-[clamp(1.8rem,3.2vw,2.3rem)] leading-tight font-bold tracking-tight">Receiving Queue</h1>
            <p className="mt-1 text-ink-2">Every vehicle is identified, checked and timestamped before it enters.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Dropdown value={wh} onChange={setWh} ariaLabel="Warehouse" className="h-11 rounded-lg px-4 text-[0.95rem] font-semibold" options={[{id: 'all', label: 'All Warehouses'}, {id: 'eluru', label: 'Mother WH – Eluru'}, {id: 'tanuku', label: 'Tanuku C&F'}]} />
              <Dropdown value={when} onChange={setWhen} ariaLabel="Date range" className="h-11 rounded-lg px-4 text-[0.95rem] font-semibold" options={[{id: 'today', label: 'Today'}, {id: '7d', label: 'Last 7 Days'}, {id: '30d', label: 'Last 30 Days'}]} />
            </div>
          </div>
          <AssetImage name="truck" priority sizes="360px" className="hidden h-auto w-full max-w-[360px] justify-self-end md:block" />
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <button onClick={() => go('yet')} className="text-left">
          <Kpi tint tone="orange" icon={<Archive size={18} />} label="Yet to Receive" value={count('yet')} />
        </button>
        <button onClick={() => go('progress')} className="text-left">
          <Kpi tint tone="orange" icon={<Forklift size={18} />} label="Receiving in Progress" value={count('progress')} />
        </button>
        <button onClick={() => go('qc')} className="text-left">
          <Kpi tint tone="blue" icon={<FlaskConical size={18} />} label="Pending QC" value={count('qc')} />
        </button>
        <Link href="/inbound/grn-queue">
          <Kpi tint tone="green" icon={<CheckCircle2 size={18} />} label="QC Passed" value={d.passed} />
        </Link>
        <button onClick={() => go('hold')} className="text-left">
          <Kpi tint tone="red" icon={<TriangleAlert size={18} />} label="QC Hold / Failed" value={count('hold')} />
        </button>
      </div>

      <section className="rounded-[22px] border border-line bg-surface p-4 shadow-card sm:p-5">
        <div role="tablist" className="no-scrollbar flex gap-2 overflow-x-auto">
          {tabs.map(t => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => go(t.id)} className={cn('h-9 shrink-0 rounded-full px-4 text-[0.86rem] font-semibold transition', tab === t.id ? 'bg-[linear-gradient(180deg,#ff5a1f,#ea3e0a)] text-white shadow-[0_8px_18px_-10px_#ea3e0a]' : 'bg-blue-soft/70 text-ink-2 hover:text-ink')}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-stretch divide-x divide-line rounded-sm border border-line">
          <Dropdown value={day} onChange={v => (setDay(v), setPage(1))} ariaLabel="Scheduled date" icon={<CalendarDays size={15} />} label={day === 'all' ? 'Scheduled Date' : day} className={selectCls} options={[{id: 'all', label: 'All dates'}, {id: '27 Jan', label: '27 Jan 2025'}, {id: '28 Jan', label: '28 Jan 2025'}]} />
          <label className="flex min-w-[200px] flex-1 items-center gap-2 px-3">
            <Search size={15} className="text-ink-2" />
            <input value={q} onChange={e => (setQ(e.target.value), setPage(1))} placeholder="Search by ASN, PO, Vendor or SKU..." aria-label="Search receiving queue" className="h-10 min-w-0 flex-1 bg-transparent text-[0.86rem] outline-none placeholder:text-ink-3" />
          </label>
          <Dropdown value={vendor} onChange={v => (setVendor(v), setPage(1))} ariaLabel="Vendor" align="right" label={<span className="inline-flex min-w-[110px] items-center justify-between gap-6">{vendor === 'all' ? 'Vendor' : vendor} <ChevronDown size={14} /></span>} className={selectCls} options={[{id: 'all', label: 'All vendors'}, ...vendors.map(v => ({id: v, label: v}))]} />
          <Dropdown value={cat} onChange={v => (setCat(v), setPage(1))} ariaLabel="Product category" align="right" label={cat === 'all' ? 'Product Category' : cat} className={selectCls} options={[{id: 'all', label: 'All categories'}, ...['Vegetables', 'Fruits', 'Grains', 'Feed'].map(c => ({id: c, label: c}))]} />
        </div>

        <div className="thin-scroll mt-4 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[860px] text-left text-[0.86rem]">
            <thead className="bg-surface-2 text-[0.82rem] font-semibold text-ink-2">
              <tr>
                {['ASN No.', 'PO No.', 'Vendor', 'Items', 'Scheduled Date', 'Status', 'Next Action'].map(h => (
                  <th key={h} className="px-4 py-3 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((r, i) => (
                <tr key={r.asn} className={cn('transition hover:bg-surface-2', i === 0 && cur === 1 && 'bg-[#fffaf6] dark:bg-orange-soft/20')}>
                  <td className="px-4 py-3.5 font-bold text-[#e5480f]">{r.asn}</td>
                  <td className="px-4 py-3.5">{r.po}</td>
                  <td className="px-4 py-3.5 font-medium">{r.vendor}</td>
                  <td className="px-4 py-3.5">{r.items}</td>
                  <td className="px-4 py-3.5 whitespace-nowrap">{r.date}</td>
                  <td className="px-4 py-3.5">
                    <Chip tone={STATUS_TONE[r.status]}>{r.status}</Chip>
                  </td>
                  <td className="px-4 py-3.5">
                    <button onClick={() => router.push(ACTION[r.status].href)} className="inline-flex h-8 items-center gap-1 rounded-full bg-[linear-gradient(180deg,#ff5a1f,#ea3e0a)] px-3.5 text-[0.8rem] font-semibold whitespace-nowrap text-white shadow-[0_6px_14px_-8px_#ea3e0a] hover:brightness-105">
                      {ACTION[r.status].label} <ArrowRight size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!shown.length ? <EmptyState title="No shipments match" body="Clear the search or filters." /> : null}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-4">
          <p className="flex-1 text-[0.86rem] text-ink-2">
            Showing {rows.length ? `${(cur - 1) * PAGE + 1}–${Math.min(cur * PAGE, rows.length)}` : 0} of {rows.length} shipments
          </p>
          <div className="flex" role="navigation" aria-label="Pages">
            <button disabled={cur === 1} onClick={() => setPage(cur - 1)} aria-label="Previous page" className="grid size-9 place-items-center border border-line bg-surface text-[0.86rem] disabled:opacity-40">
              ‹
            </button>
            {Array.from({length: pages}, (_, i) => i + 1).map(p => (
              <button key={p} onClick={() => setPage(p)} aria-current={p === cur ? 'page' : undefined} className={cn('grid size-9 place-items-center border border-l-0 text-[0.86rem]', p === cur ? 'border-[#ea3e0a] bg-[#ea3e0a] text-white' : 'border-line bg-surface')}>
                {p}
              </button>
            ))}
            <button disabled={cur === pages} onClick={() => setPage(cur + 1)} aria-label="Next page" className="grid size-9 place-items-center border border-l-0 border-line bg-surface text-[0.86rem] disabled:opacity-40">
              ›
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
