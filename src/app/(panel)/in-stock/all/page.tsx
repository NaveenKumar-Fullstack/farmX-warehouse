'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useMemo, useState} from 'react';
import {ArrowRight, ChevronDown} from 'lucide-react';
import {OutlineBtn, Panel, StockHeader, StockTabs} from '@/components/stock/StockShell';
import {EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {StockRecord} from '@/types';

const EMPTY = {q: '', brand: 'all', category: 'all', vendor: 'all', batch: 'all', bin: 'all', expiry: 'all', status: 'all', warehouse: 'all', min: '', max: '', dateType: 'receipt', from: '', to: ''};
type F = typeof EMPTY;

const statusOf = (r: StockRecord) => (r.available <= 0 ? 'Out of stock' : r.available < r.minimum ? 'Low stock' : r.qcHold + r.quarantined > 0 ? 'Partially held' : 'In stock');
const daysTo = (iso: string) => (new Date(iso).getTime() - Date.now()) / 864e5;

function Sel({label, value, onChange, options}: {label: string; value: string; onChange: (v: string) => void; options: (string | [string, string])[]}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-[0.86rem] font-medium">{label}</span>
      <span className="relative block">
        <select value={value} onChange={e => onChange(e.target.value)} className="h-10 w-full appearance-none rounded-lg border border-line-strong bg-surface pr-8 pl-3 text-[0.88rem] outline-none focus:border-brand">
          <option value="all">All</option>
          {options.map(o => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>))}
        </select>
        <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-3" />
      </span>
    </label>
  );
}

function AllStockView() {
  const params = useSearchParams();
  const res = useResource(warehouseRepository.ledger.all);
  const [f, setF] = useState<F>({...EMPTY, warehouse: params.get('warehouse') ?? 'all', status: params.get('status') ?? 'all'});
  const set = <K extends keyof F>(k: K, v: F[K]) => setF(s => ({...s, [k]: v}));
  const d = res.data;
  const recs = useMemo(() => d?.records ?? [], [d]);
  const uniq = (k: keyof StockRecord) => [...new Set(recs.map(r => String(r[k])))].sort();

  const rows = useMemo(() => {
    const n = f.q.trim().toLowerCase();
    const min = f.min === '' ? -Infinity : Number(f.min);
    const max = f.max === '' ? Infinity : Number(f.max);
    const dateKey = f.dateType === 'expiry' ? 'expiry' : f.dateType === 'mfg' ? 'mfg' : 'receiptDate';
    return recs.filter(r => {
      if (n && !`${r.sku} ${r.product} ${r.batch} ${r.bin}`.toLowerCase().includes(n)) return false;
      if (f.brand !== 'all' && r.brand !== f.brand) return false;
      if (f.category !== 'all' && r.category !== f.category) return false;
      if (f.vendor !== 'all' && r.vendor !== f.vendor) return false;
      if (f.batch !== 'all' && r.batch !== f.batch) return false;
      if (f.bin !== 'all' && r.bin !== f.bin) return false;
      if (f.warehouse !== 'all' && r.warehouse !== f.warehouse) return false;
      if (f.status !== 'all' && statusOf(r) !== f.status) return false;
      if (f.expiry !== 'all') {
        const dd = daysTo(r.expiry);
        if (f.expiry === 'expired' ? dd >= 0 : dd < 0 || dd > Number(f.expiry)) return false;
      }
      if (r.available < min || r.available > max) return false;
      if (f.from && r[dateKey] < f.from) return false;
      if (f.to && r[dateKey] > f.to) return false;
      return true;
    });
  }, [recs, f]);

  const invalidRange = f.min !== '' && f.max !== '' && Number(f.min) > Number(f.max);
  const exportCsv = () => {
    const head = ['Product', 'SKU', 'Brand', 'Vendor', 'Warehouse', 'Batch', 'Bin', 'On hand', 'Available', 'Reserved', 'QC hold', 'Damaged', 'Quarantined', 'Expiry'];
    const csv = [head, ...rows.map(r => [r.product, r.sku, r.brand, r.vendor, r.warehouse, r.batch, r.bin, r.onHand, r.available, r.reserved, r.qcHold, r.damaged, r.quarantined, r.expiry])].map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
    Object.assign(document.createElement('a'), {href: url, download: 'farmx-all-stock.csv'}).click();
    URL.revokeObjectURL(url);
    toast.success('Export ready', `${rows.length} stock records`);
  };
  const input = 'h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-[0.88rem] outline-none focus:border-brand';

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="All Stock List" title="All Stock List" subtitle="Search and filter products, batches and locations." action={<OutlineBtn href="/in-stock/overview">Stock overview</OutlineBtn>} />
      <StockTabs />
      <Panel
        title="Search and filter"
        action={
          <div className="flex gap-2">
            <OutlineBtn onClick={() => setF(EMPTY)}>Reset filters</OutlineBtn>
            <OutlineBtn onClick={exportCsv}>Export CSV</OutlineBtn>
          </div>
        }>
        <div className="grid gap-x-4 gap-y-4 border-t border-line p-5 sm:grid-cols-2 xl:grid-cols-4">
          <label className="block">
            <span className="mb-1.5 block text-[0.86rem] font-medium">Search SKU, product, batch or bin</span>
            <input value={f.q} onChange={e => set('q', e.target.value)} placeholder="Search..." className={input} />
          </label>
          <Sel label="Brand" value={f.brand} onChange={v => set('brand', v)} options={uniq('brand')} />
          <Sel label="Category" value={f.category} onChange={v => set('category', v)} options={uniq('category')} />
          <Sel label="Vendor" value={f.vendor} onChange={v => set('vendor', v)} options={uniq('vendor')} />
          <Sel label="Batch" value={f.batch} onChange={v => set('batch', v)} options={uniq('batch')} />
          <Sel label="Bin" value={f.bin} onChange={v => set('bin', v)} options={uniq('bin')} />
          <Sel
            label="Expiry"
            value={f.expiry}
            onChange={v => set('expiry', v)}
            options={[
              ['90', 'Within 90 days'],
              ['180', 'Within 180 days'],
              ['365', 'Within 1 year'],
              ['expired', 'Expired'],
            ]}
          />
          <Sel label="Stock status" value={f.status} onChange={v => set('status', v)} options={['In stock', 'Low stock', 'Out of stock', 'Partially held']} />
          <label className="block">
            <span className="mb-1.5 block text-[0.86rem] font-medium">Minimum available qty</span>
            <input type="number" min={0} value={f.min} onChange={e => set('min', e.target.value)} placeholder="Min" className={input} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[0.86rem] font-medium">Maximum available qty</span>
            <input type="number" min={0} value={f.max} onChange={e => set('max', e.target.value)} placeholder="Max" className={input} />
            {invalidRange ? <span className="mt-1 block text-[0.76rem] text-red">Max is below min</span> : null}
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[0.86rem] font-medium">Date type</span>
            <span className="relative block">
              <select value={f.dateType} onChange={e => set('dateType', e.target.value)} className={`${input} appearance-none pr-8`}>
                <option value="receipt">Receipt date</option>
                <option value="expiry">Expiry date</option>
                <option value="mfg">Manufactured date</option>
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-3" />
            </span>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[0.86rem] font-medium">From date</span>
            <input type="date" value={f.from} max={f.to || undefined} onChange={e => set('from', e.target.value)} className={input} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[0.86rem] font-medium">To date</span>
            <input type="date" value={f.to} min={f.from || undefined} onChange={e => set('to', e.target.value)} className={input} />
          </label>
          {f.warehouse !== 'all' ? (
            <div className="flex items-end">
              <button onClick={() => set('warehouse', 'all')} className="h-10 rounded-lg bg-brand-soft px-3 text-[0.84rem] font-semibold text-brand">
                Warehouse: {f.warehouse} ✕
              </button>
            </div>
          ) : null}
        </div>
      </Panel>

      <Panel title={`Stock records (${rows.length})`}>
        {res.status === 'error' && !d ? (
          <ErrorState error={res.error} onRetry={res.retry} />
        ) : !d ? (
          <PageSkeleton />
        ) : rows.length ? (
          <div className="thin-scroll overflow-x-auto px-5">
            <table className="w-full min-w-[980px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.84rem] font-semibold">
                <tr>
                  <th className="px-3 py-4">Product / SKU</th>
                  <th className="px-3 py-4">Brand / Vendor</th>
                  <th className="px-3 py-4">Warehouse</th>
                  <th className="px-3 py-4">Batch / Bin</th>
                  <th className="px-3 py-4">On hand</th>
                  <th className="px-3 py-4">Available</th>
                  <th className="px-3 py-4">Reserved</th>
                  <th className="px-3 py-4">Expiry</th>
                  <th className="px-3 py-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(r => (
                  <tr key={r.id} className="hover:bg-surface-2">
                    <td className="px-3 py-4">
                      <span className="block font-semibold">{r.product}</span>
                      <span className="text-[0.8rem] text-ink-3">{r.sku}</span>
                    </td>
                    <td className="px-3 py-4">
                      <span className="block font-medium">{r.brand}</span>
                      <span className="text-[0.8rem] text-ink-3">{r.vendor}</span>
                    </td>
                    <td className="px-3 py-4">{r.warehouse}</td>
                    <td className="px-3 py-4">
                      <span className="block">{r.batch}</span>
                      <span className="text-[0.8rem] text-ink-3">{r.bin}</span>
                    </td>
                    <td className="px-3 py-4">{fmt(r.onHand)}</td>
                    <td className={`px-3 py-4 font-bold ${r.available < r.minimum ? 'text-red' : 'text-[#0f8a5f] dark:text-green'}`}>{fmt(r.available)}</td>
                    <td className="px-3 py-4">{fmt(r.reserved)}</td>
                    <td className={`px-3 py-4 ${daysTo(r.expiry) < 90 ? 'font-semibold text-amber' : ''}`}>{r.expiry}</td>
                    <td className="px-3 py-4">
                      <Link href={`/in-stock/product/${encodeURIComponent(r.sku)}`} className="inline-flex items-center gap-2 font-semibold text-[#0f8a5f] hover:underline dark:text-green">
                        View product <ArrowRight size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No stock matches these filters" body="Reset filters to see every record." />
        )}
        <p className="px-5 py-4 text-[0.84rem] text-ink-3">Showing {rows.length} records · Quantities in packs</p>
      </Panel>
    </div>
  );
}

export default function AllStockPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AllStockView />
    </Suspense>
  );
}
