'use client';
import Link from 'next/link';
import {useEffect, useMemo, useState} from 'react';
import {ArrowLeft, ArrowRight, ArrowUpRight, ArrowLeftRight, Box, ChevronDown, ClipboardCheck, Database, Layers, LayoutGrid, MapPin, Search, Warehouse} from 'lucide-react';
import {InvKpi, Pill} from '@/components/inventory/InvKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {downloadCsv, inventoryStockRepository, type RegisterTab} from '@/repositories/inventory-stock.repository';
import {toast} from '@/store';
import type {StatusTone} from '@/types';

const TABS: RegisterTab[] = ['Low Stock', 'Fast Moving', 'Moderate', 'Slow Moving', 'Dead Stock'];
const PERIODS = ['Today', 'Yesterday', 'Last 7 days', 'Last 30 days'];
const MOVE_TONE: Record<RegisterTab, StatusTone> = {'Low Stock': 'blue', 'Fast Moving': 'green', Moderate: 'amber', 'Slow Moving': 'blue', 'Dead Stock': 'blue'};
const NAV = [
  {label: 'Overview', icon: LayoutGrid, href: null},
  {label: 'Physical Stock', icon: Box, href: '/in-stock/physical'},
  {label: 'Accounting Stock', icon: Database, href: '/in-stock/accounting'},
  {label: 'Batch & Location', icon: MapPin, href: '/in-stock/batch'},
  {label: 'Stock Movement', icon: ArrowLeftRight, href: '/in-stock/movements'},
  {label: 'Reconciliation', icon: ClipboardCheck, href: '/in-stock/reconciliation'},
] as const;
const KPI_ICON = {physical: <Box size={22} />, accounting: <Database size={22} />, variance: <Layers size={22} />, locations: <MapPin size={22} />} as const;

export default function AllStockPage() {
  const res = useResource(inventoryStockRepository.allStock);
  const d = res.data;
  const [tab, setTab] = useState<RegisterTab>('Low Stock');
  const [period, setPeriod] = useState('Today');
  const [q, setQ] = useState('');

  // Deep link from Stock Overview "View All" (?tab=Fast%20Moving); read once on mount.
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    if (t && (TABS as string[]).includes(t)) setTab(t as RegisterTab);
  }, []);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (d?.rows ?? []).filter(r => r.tabs.includes(tab) && (!s || `${r.name} ${r.sku} ${r.brand} ${r.batch} ${r.location}`.toLowerCase().includes(s)));
  }, [d, tab, q]);

  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const exportList = () => {
    downloadCsv(`all-stock-${tab.toLowerCase().replace(/\s+/g, '-')}.csv`, [['Product', 'SKU', 'Brand', 'Batch', 'Expiry', 'Warehouse location', 'Stock', 'Unit', 'Movement'], ...rows.map(r => [r.name, r.sku, r.brand, r.batch, r.date, r.location, r.stock, r.unit, r.movement])]);
    toast.success('Export ready', `${rows.length} ${tab} rows (${period}) downloaded as CSV.`);
  };

  return (
    <div className="rise space-y-5">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[0.78rem] text-ink-3">
          <Link href="/dashboard" className="hover:text-brand">FarmX</Link> /
          <Link href="/dashboard" className="hover:text-brand">Warehouse Manager</Link> /
          <Link href="/in-stock" className="font-semibold text-brand">Inventory Management</Link>
          <span>/ All Stock</span>
          <span className="flex-1" />
          <span>{d.code}</span>
        </div>
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">All Stock — Physical &amp; Accounting</h1>
            <p className="mt-1 text-[0.8rem] text-ink-2">SKU-wise availability, warehouse, location, batches, SOR/Purchase and document stock.</p>
          </div>
          <label className="relative inline-flex h-10 min-w-[78px] items-center justify-between gap-3 rounded-xl border border-line bg-surface px-3 text-[0.88rem] shadow-card">
            {period} <ChevronDown size={14} className="text-ink-2" />
            <select aria-label="Period" value={period} onChange={e => setPeriod(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
              {PERIODS.map(p => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <button type="button" onClick={exportList} className="inline-flex h-10 items-center rounded-xl bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-5 text-[0.9rem] font-semibold text-white shadow-[0_10px_20px_-12px_#ff5a14] hover:brightness-105">
            Export filtered list
          </button>
        </div>
      </div>

      {/* Section tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {NAV.map(n => {
          const Icon = n.icon;
          const body = (
            <>
              <Icon size={22} strokeWidth={1.8} />
              <span className="text-[0.95rem] font-medium">{n.label}</span>
            </>
          );
          const cls = 'flex h-[86px] flex-col items-center justify-center gap-2 rounded-2xl border transition';
          return n.href ? (
            <Link key={n.label} href={n.href} className={cn(cls, 'border-line bg-surface text-ink shadow-card hover:border-brand hover:text-brand')}>
              {body}
            </Link>
          ) : (
            <span key={n.label} aria-current="page" className={cn(cls, 'border-transparent bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white shadow-[0_14px_24px_-14px_#ff5a14]')}>
              {body}
            </span>
          );
        })}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {d.kpis.map(k =>
          k.id === 'locations' ? (
            <div key={k.id} className="relative overflow-hidden rounded-[18px]">
              <InvKpi label={k.label} value={fmt(k.value)} icon={KPI_ICON.locations} tone="orange" valueClass="text-[1.75rem]" />
              <Warehouse size={70} strokeWidth={1.2} className="pointer-events-none absolute -right-2 -bottom-3 text-[#fcd9bd] dark:text-[#4a2a18]" />
            </div>
          ) : (
            <InvKpi key={k.id} label={k.label} value={fmt(k.value)} unit={k.unit} icon={KPI_ICON[k.id as keyof typeof KPI_ICON]} tone="orange" delta={`↑ ${k.delta}`} deltaTone={k.tone} valueClass="text-[1.75rem]" />
          ),
        )}
      </div>

      {/* Register */}
      <section className="rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex-1 text-[0.98rem] font-semibold">Stock item register</h2>
          <label className="flex h-9 min-w-[220px] items-center gap-2 rounded-xl border border-line px-3 text-[0.84rem]">
            <Search size={14} className="text-ink-3" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search product, SKU, batch..." className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3" />
          </label>
        </div>
        <div className="no-scrollbar mt-4 inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5 shadow-card">
          {TABS.map(t => (
            <button key={t} type="button" onClick={() => setTab(t)} aria-pressed={tab === t} className={cn('shrink-0 rounded-xl px-4 py-2 text-[0.8rem] font-semibold transition', tab === t ? 'bg-[linear-gradient(180deg,#ff6a2b,#ff3b0b)] text-white shadow-[0_8px_18px_-10px_#ff5a14]' : 'text-ink-2 hover:bg-muted')}>
              {t}
            </button>
          ))}
        </div>

        <div className="thin-scroll mt-5 overflow-x-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead className="bg-table-head text-[0.72rem] font-semibold text-ink-2">
              <tr>
                <th className="rounded-l-lg px-2 py-3">Product image &amp; SKU</th>
                <th className="px-2 py-3">Brand · Batch</th>
                <th className="px-2 py-3">Warehouse location</th>
                <th className="px-2 py-3">Stock</th>
                <th className="px-2 py-3">Movement</th>
                <th className="rounded-r-lg px-2 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="text-[0.8rem] [&>tr]:border-b [&>tr]:border-line">
              {rows.map(r => (
                <tr key={r.id} className="hover:bg-surface-2">
                  <td className="px-2 py-3">
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-[1.15rem]">{r.emoji}</span>
                      <div className="max-w-[200px]">
                        <p className="font-semibold">{r.name}</p>
                        <p className="text-[0.68rem] text-ink-3">{r.sku}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-2 py-3">
                    <p>{r.brand}</p>
                    <p className="text-[0.72rem] text-ink-3">
                      {r.batch} · {r.date}
                    </p>
                  </td>
                  <td className="px-2 py-3">{r.location}</td>
                  <td className="px-2 py-3">
                    <b>{fmt(r.stock)}</b> {r.unit}
                  </td>
                  <td className="px-2 py-3">
                    <Pill tone={MOVE_TONE[r.movement]} className="rounded-md">{r.movement}</Pill>
                  </td>
                  <td className="px-2 py-3">
                    <Link href={`/in-stock/batch/${encodeURIComponent(r.batch)}`} className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-[0.74rem] font-semibold shadow-card hover:border-brand hover:text-brand">
                      View batch <ArrowUpRight size={12} />
                    </Link>
                  </td>
                </tr>
              ))}
              {!rows.length ? (
                <tr>
                  <td colSpan={6} className="px-2 py-10 text-center text-ink-3">
                    No {tab.toLowerCase()} items match your search.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[0.68rem] text-ink-3">Movement thresholds are business configurable; labels and counts are sample data, not live rules.</p>
      </section>

      {/* Pager */}
      <section className="flex flex-wrap items-center gap-4 rounded-[18px] border border-line bg-surface p-4 shadow-card">
        <Link href="/in-stock" className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-6 text-[0.86rem] font-semibold shadow-card hover:border-brand hover:text-brand">
          <ArrowLeft size={15} /> Previous: Stock Overview
        </Link>
        <div className="flex-1 text-center sm:pl-24 sm:text-left">
          <p className="text-[0.86rem] font-semibold">03 / 2</p>
          <p className="text-[0.72rem] text-ink-3">{d.code} · Inventory Management</p>
        </div>
        <Link href={`/in-stock/batch/${encodeURIComponent(rows[0]?.batch ?? d.rows[0]!.batch)}`} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-7 text-[0.86rem] font-semibold text-white shadow-[0_10px_20px_-12px_#ff5a14] hover:brightness-105">
          Next: Product &amp; Batch Details <ArrowRight size={15} />
        </Link>
      </section>
      <div className="flex flex-wrap justify-between gap-2 text-[0.66rem] text-ink-3">
        <span>FarmX Warehouse · 1280px source design · UX prototype / fictional sample data</span>
        <span>Vendor ASN · ERP prepaid · auto FEFO · Super Admin stock adjustments</span>
      </div>
    </div>
  );
}
