'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useMemo, useState} from 'react';
import {ArrowRight, ChevronDown, ChevronLeft, ChevronRight, Download, ListChecks, RefreshCw, Search, SlidersHorizontal, SquarePlus, X} from 'lucide-react';
import {ItemIcon} from '@/components/receiving/RecvParts';
import {PageHead} from '@/components/ui/PageHead';
import {Portal} from '@/components/ui/Modal';
import {Button, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {skuStatus} from '@/repositories/inventory.repository';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {Sku, SkuStatus} from '@/types';

const PAGE = 8;
const STATUSES: SkuStatus[] = ['In-stock', 'Low stock', 'Out of stock'];
const ICON_BY_CAT: Record<string, string> = {Medication: 'pill', Vaccines: 'syringe', Feed: 'sack', Supplements: 'vitamin', Others: 'spray'};

function Select({value, onChange, label, options}: {value: string; onChange: (v: string) => void; label: string; options: string[]}) {
  return (
    <label className="relative flex h-11 items-center rounded-xl bg-blue-soft/70">
      <span className="pointer-events-none absolute left-4 text-[0.88rem] font-semibold">
        {label}: {value === 'all' ? 'All' : value}
      </span>
      <select value={value} onChange={e => onChange(e.target.value)} aria-label={label} className="h-full w-full min-w-48 cursor-pointer appearance-none bg-transparent pr-9 pl-4 text-transparent outline-none [&>option]:bg-surface [&>option]:text-ink">
        <option value="all">All</option>
        {options.map(o => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 text-ink-2" />
    </label>
  );
}

function NewSkuDrawer({categories, uoms, onClose, onSaved}: {categories: string[]; uoms: string[]; onClose: () => void; onSaved: () => void}) {
  const [f, setF] = useState({sku: '', name: '', category: categories[0] ?? 'Others', uom: uoms[0] ?? 'Units', qty: '', storage: ''});
  const [err, setErr] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const save = async () => {
    const e: Record<string, string> = {};
    if (!/^[A-Z0-9][A-Z0-9-]{2,14}$/.test(f.sku)) e.sku = 'Use 3–15 letters, digits or dashes (e.g. PAR-500)';
    if (f.name.trim().length < 3) e.name = 'Enter the product name';
    if (f.qty !== '' && (!Number.isFinite(Number(f.qty)) || Number(f.qty) < 0)) e.qty = 'Enter a quantity of 0 or more';
    setErr(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      const q = Number(f.qty || 0);
      await warehouseRepository.inventory.createSku({sku: f.sku, name: f.name.trim(), form: f.uom, category: f.category, uom: f.uom, total: q, available: q, reserved: 0, hold: 0, icon: ICON_BY_CAT[f.category] ?? 'cube', storage: f.storage.trim() || 'Unassigned'});
      toast.success('SKU created', f.sku);
      onSaved();
    } catch (x) {
      setErr({sku: (x as Error).message});
    } finally {
      setSaving(false);
    }
  };
  const field = (k: keyof typeof f, label: string, input: React.ReactNode) => (
    <label className="block">
      <span className="mb-1.5 block text-[0.84rem] font-semibold">{label}</span>
      {input}
      {err[k] ? <span className="mt-1 block text-[0.78rem] text-red">{err[k]}</span> : null}
    </label>
  );
  const cls = (k: string) => cn('h-11 w-full rounded-xl border bg-surface-2 px-3 outline-none focus:border-brand', err[k] ? 'border-red' : 'border-line');
  return (
    <Portal>
<div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="New SKU">
      <button aria-label="Close" className="fade-in absolute inset-0 bg-black/40" onClick={onClose} />
      <aside className="rise absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-surface shadow-pop">
        <div className="flex items-center justify-between border-b border-line p-5">
          <p className="text-[1.15rem] font-bold">New SKU</p>
          <button onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-lg hover:bg-muted">
            <X size={18} />
          </button>
        </div>
        <div className="thin-scroll flex-1 space-y-4 overflow-y-auto p-5">
          {field('sku', 'SKU code *', <input value={f.sku} onChange={e => setF({...f, sku: e.target.value.toUpperCase()})} placeholder="PAR-500" className={cls('sku')} />)}
          {field('name', 'Product name *', <input value={f.name} onChange={e => setF({...f, name: e.target.value})} placeholder="Paracetamol 500mg" className={cls('name')} />)}
          <div className="grid grid-cols-2 gap-3">
            {field(
              'category',
              'Category',
              <select value={f.category} onChange={e => setF({...f, category: e.target.value})} className={cls('category')}>
                {categories.map(c => (
                  <option key={c}>{c}</option>
                ))}
              </select>,
            )}
            {field(
              'uom',
              'UOM',
              <select value={f.uom} onChange={e => setF({...f, uom: e.target.value})} className={cls('uom')}>
                {uoms.map(c => (
                  <option key={c}>{c}</option>
                ))}
              </select>,
            )}
          </div>
          {field('qty', 'Opening stock', <input type="number" min={0} value={f.qty} onChange={e => setF({...f, qty: e.target.value})} placeholder="0" className={cls('qty')} />)}
          {field('storage', 'Storage location', <input value={f.storage} onChange={e => setF({...f, storage: e.target.value})} placeholder="Bay 04 - Shelf B" className={cls('storage')} />)}
        </div>
        <div className="flex gap-3 border-t border-line p-5">
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button className="flex-1" loading={saving} onClick={save}>
            Create SKU
          </Button>
        </div>
      </aside>
    </div>
</Portal>
  );
}

function ProductsView() {
  const router = useRouter();
  const params = useSearchParams();
  const res = useResource(warehouseRepository.inventory.skus);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState(params.get('category') ?? 'all');
  const [status, setStatus] = useState(params.get('status') ?? 'all');
  const [cold, setCold] = useState(false);
  const [filters, setFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const d = res.data;

  useEffect(() => setPage(1), [q, cat, status, cold]);
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (d?.skus ?? []).filter(
      (s: Sku) =>
        (cat === 'all' || s.category === cat) &&
        (status === 'all' || skuStatus(s) === status) &&
        (!cold || /cold|°C|LN2/i.test(s.storage)) &&
        (!n || `${s.sku} ${s.name} ${s.category}`.toLowerCase().includes(n)),
    );
  }, [d, q, cat, status, cold]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const shown = rows.slice((page - 1) * PAGE, page * PAGE);

  const exportCsv = () => {
    const head = ['SKU', 'Product', 'Category', 'UOM', 'Total', 'Available', 'Reserved', 'On hold', 'Status', 'Storage'];
    const csv = [head, ...rows.map(s => [s.sku, s.name, s.category, s.uom, s.total, s.available, s.reserved, s.hold, skuStatus(s), s.storage])].map(l => l.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
    Object.assign(document.createElement('a'), {href: url, download: 'farmx-products.csv'}).click();
    URL.revokeObjectURL(url);
    toast.success('Export ready', `${rows.length} SKUs`);
  };

  return (
    <div className="space-y-5">
      <PageHead back={{href: '/in-stock', label: 'Back to in stock'}} title="Product List" subtitle="Comprehensive SKU ledger, real-time availability, reserved buffers, and hold allocations.">
        <div className="flex gap-3">
          <Button variant="outline" onClick={exportCsv}>
            <Download size={16} /> Export CSV
          </Button>
          <button onClick={() => setAdding(true)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#b23a0b] px-4 text-[0.88rem] font-semibold text-white hover:brightness-110">
            <SquarePlus size={16} /> New SKU
          </button>
        </div>
      </PageHead>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-card">
        <label className="flex h-11 min-w-0 flex-[1_1_260px] items-center gap-3 rounded-xl bg-blue-soft/70 px-4">
          <Search size={18} className="text-ink-2" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by SKU, Product or Category..." aria-label="Search products" className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none placeholder:text-ink-3" />
        </label>
        <Select value={cat} onChange={setCat} label="Category" options={d?.categories ?? []} />
        <Select value={status} onChange={setStatus} label="Status" options={STATUSES} />
        <div className="relative">
          <button onClick={() => setFilters(f => !f)} aria-expanded={filters} className={cn('inline-flex h-11 items-center gap-2 rounded-xl px-4 text-[0.88rem] font-semibold', cold ? 'bg-brand-soft text-brand' : 'bg-blue-soft')}>
            <SlidersHorizontal size={16} /> Filters
          </button>
          {filters ? (
            <div className="pop-in absolute right-0 z-20 mt-2 w-60 rounded-2xl border border-line bg-surface p-3 shadow-pop">
              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-[0.88rem] hover:bg-muted">
                <input type="checkbox" checked={cold} onChange={e => setCold(e.target.checked)} className="size-4 accent-[var(--brand)]" /> Cold-chain storage only
              </label>
              <button
                onClick={() => {
                  setCat('all');
                  setStatus('all');
                  setCold(false);
                  setQ('');
                  setFilters(false);
                }}
                className="mt-1 w-full rounded-lg px-2 py-2 text-left text-[0.86rem] text-ink-2 hover:bg-muted">
                Clear all filters
              </button>
            </div>
          ) : null}
        </div>
        <button onClick={() => (res.retry(), toast.info('Ledger refreshed'))} aria-label="Refresh" className="grid size-11 place-items-center rounded-xl bg-blue-soft/70">
          <RefreshCw size={17} className={cn(res.status === 'loading' && 'animate-spin')} />
        </button>
      </div>

      {res.status === 'error' && !d ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : !d ? (
        <PageSkeleton />
      ) : (
        <section className="rise overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
          {shown.length ? (
            <div className="thin-scroll overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-[0.9rem]">
                <thead className="bg-table-head text-[0.74rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
                  <tr>
                    <th className="px-4 py-4">#</th>
                    <th className="px-4 py-4">SKU / Product</th>
                    <th className="px-4 py-4">Category</th>
                    <th className="px-4 py-4">UOM</th>
                    <th className="px-4 py-4 text-right">Total Stock</th>
                    <th className="bg-green-soft/60 px-4 py-4 text-right">Available</th>
                    <th className="px-4 py-4 text-right">Reserved</th>
                    <th className="px-4 py-4 text-right">On Hold</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {shown.map((s, i) => (
                    <tr key={s.sku} onClick={() => router.push(`/in-stock/products/${encodeURIComponent(s.sku)}`)} className="cursor-pointer transition hover:bg-surface-2">
                      <td className="px-4 py-4 text-ink-3">{(page - 1) * PAGE + i + 1}</td>
                      <td className="px-4 py-4">
                        <span className="flex items-center gap-3">
                          <ItemIcon name={s.icon} />
                          <span>
                            <span className="block text-[1rem] font-semibold">{s.sku}</span>
                            <span className="text-[0.82rem] text-ink-2">({s.name})</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="rounded-md bg-blue-soft px-2 py-0.5 text-[0.78rem] font-semibold">{s.category}</span>
                      </td>
                      <td className="px-4 py-4 text-ink-2">{s.uom}</td>
                      <td className="px-4 py-4 text-right font-bold">{fmt(s.total)}</td>
                      <td className="bg-green-soft/40 px-4 py-4 text-right font-semibold text-green">
                        {fmt(s.available)}
                        {skuStatus(s) !== 'In-stock' ? <span className="ml-2 rounded bg-amber-soft px-1.5 py-0.5 text-[0.7rem] text-[#b45309] dark:text-amber">{skuStatus(s)}</span> : null}
                      </td>
                      <td className="px-4 py-4 text-right text-[#c2410c] dark:text-orange">{fmt(s.reserved)}</td>
                      <td className="px-4 py-4 text-right text-red">{fmt(s.hold)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No SKUs match" body="Change the category, status or search." />
          )}
          <div className="flex flex-wrap items-center gap-3 bg-blue-soft/40 px-4 py-3 text-[0.84rem]">
            <p className="flex-1 text-ink-2">
              Showing <b className="text-ink">{rows.length ? `${(page - 1) * PAGE + 1} - ${Math.min(page * PAGE, rows.length)}` : 0}</b> of <b className="text-ink">{fmt(rows.length)}</b> records
            </p>
            <nav aria-label="Pages" className="flex items-center gap-1.5">
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)} aria-label="Previous page" className="grid size-9 place-items-center rounded-lg bg-surface text-ink-2 disabled:opacity-40">
                <ChevronLeft size={16} />
              </button>
              {Array.from({length: pages}, (_, i) => i + 1).map(n => (
                <button key={n} onClick={() => setPage(n)} aria-current={page === n ? 'page' : undefined} className={cn('grid size-9 place-items-center rounded-lg font-semibold', page === n ? 'brand-gradient text-white' : 'bg-surface')}>
                  {n}
                </button>
              ))}
              <button disabled={page === pages} onClick={() => setPage(p => p + 1)} aria-label="Next page" className="grid size-9 place-items-center rounded-lg bg-surface text-ink-2 disabled:opacity-40">
                <ChevronRight size={16} />
              </button>
            </nav>
          </div>
        </section>
      )}

      <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-surface p-5 shadow-card">
        <span className="grid size-11 place-items-center rounded-xl bg-orange-soft text-brand">
          <ListChecks size={21} />
        </span>
        <div className="min-w-[220px] flex-1">
          <p className="font-semibold">Continue to Full Inventory Catalog</p>
          <p className="text-[0.86rem] text-ink-2">Browse SKU profiles, filter by lot batch expiry, or drill down into cold room assignments.</p>
        </div>
        <button onClick={() => (setStatus('Low stock'), setCat('all'), toast.info('Showing low-stock SKUs'))} className="inline-flex h-11 items-center rounded-xl bg-blue-soft px-5 font-semibold hover:brightness-95">
          Audit Discrepancies
        </button>
        <Button size="lg" href="/in-stock/reserved">
          Reserved Stock (W4.05) <ArrowRight size={16} />
        </Button>
      </section>

      {adding && d ? <NewSkuDrawer categories={d.categories} uoms={d.uoms} onClose={() => setAdding(false)} onSaved={() => (setAdding(false), res.retry())} /> : null}
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProductsView />
    </Suspense>
  );
}
