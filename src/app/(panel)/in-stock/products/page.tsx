'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {ArrowRight, ChevronDown, Download, RefreshCw, Search} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, money, nf, pctText, useDashScope} from '@/components/dashboard/useDash';
import {productHref} from '@/components/stock/StockShell';
import {PageNav} from '@/components/stock/PageNav';
import {PageHead} from '@/components/ui/PageHead';
import {Button, PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {OWNER_LABEL, OWNER_TYPES, VELOCITIES, stockRepository as S, type OwnerType, type ProductFilter, type Velocity} from '@/repositories/stock.repository';
import {toast} from '@/store';

const TABS = [
  {id: '', label: 'All SKUs'},
  {id: 'in', label: 'In stock'},
  {id: 'low', label: 'Low stock'},
  {id: 'out', label: 'Out of stock'},
] as const;
const STATE_CLS = {OK: 'bg-green-soft text-green', LOW: 'bg-amber-soft text-amber', OUT: 'bg-red-soft text-red'} as const;
const VEL_LABEL: Record<Velocity, string> = {FAST: 'Fast', MODERATE: 'Moderate', SLOW: 'Slow', DEAD: 'Dead'};

function Select({value, onChange, label, options}: {value: string; onChange: (v: string) => void; label: string; options: readonly {id: string; label: string}[]}) {
  return (
    <label className="relative inline-flex h-11 items-center gap-2 rounded-xl bg-blue-soft/70 px-4 text-[0.88rem] font-semibold">
      {options.find(o => o.id === value)?.label ?? label}
      <ChevronDown size={15} />
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {options.map(o => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** 03.49 Product List: one row per SKU (stock/products), KPIs + health, tabs / filters / sort on the server, CSV. */
function ProductList() {
  const sp = useSearchParams();
  const {warehouseId} = useDashScope();
  const [tab, setTab] = useState<ProductFilter['tab'] | ''>((['in', 'low', 'out'] as const).find(t => t === sp.get('tab')) ?? '');
  const [q, setQ] = useState(sp.get('q') ?? '');
  const [query, setQuery] = useState(q);
  const [categoryId, setCategory] = useState('');
  const [velocityClass, setVelocity] = useState<Velocity | ''>('');
  const [ownerType, setOwner] = useState<OwnerType | ''>('');
  const [sort, setSort] = useState<NonNullable<ProductFilter['sort']>>('name');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => setPage(1), [warehouseId, tab, query, categoryId, velocityClass, ownerType, sort]);
  const filter: ProductFilter = {warehouseId, tab: tab || undefined, q: query || undefined, categoryId: categoryId || undefined, velocityClass: velocityClass || undefined, ownerType: ownerType || undefined, sort};
  const kpis = useLoad(sig => S.productsKpis(warehouseId, {signal: sig}), [warehouseId, tick]);
  const cats = useLoad(sig => S.options('category', undefined, warehouseId, {signal: sig}), [warehouseId]);
  const res = useLoad(sig => S.products(filter, page, limit, {signal: sig}), [JSON.stringify(filter), page, limit, tick]);
  const k = kpis.data;
  const exportCsv = async () => {
    setBusy(true);
    try {
      saveFile(await S.productsCsv(filter), 'products.csv');
    } catch (e) {
      toast.error('Export failed', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHead back={{href: '/in-stock', label: 'Back to in stock'}} title="Product List" subtitle="Comprehensive SKU ledger, real-time availability, reserved buffers, and hold allocations.">
        <Button variant="outline" onClick={exportCsv} loading={busy}>
          <Download size={16} /> Export CSV
        </Button>
      </PageHead>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {(
          [
            ['Total SKUs', nf(k?.totalSkus), ''],
            ['In stock', nf(k?.inStock), pctText(k?.health.inStockPct)],
            ['Low stock', nf(k?.lowStock), pctText(k?.health.lowPct)],
            ['Out of stock', nf(k?.outOfStock), pctText(k?.health.outPct)],
            ['Non-moving (90 d)', nf(k?.nonMoving), pctText(k?.health.nonMovingPct)],
            ['Stock value', k ? money(k.stockValue.amount) : '—', k ? `${k.stockValue.basis.toLowerCase()} price` : ''],
          ] as const
        ).map(([l, v, h]) => (
          <div key={l} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
            <p className="text-[0.82rem] text-ink-2">{l}</p>
            <p className="mt-1 text-[1.5rem] font-bold">{kpis.status === 'loading' ? '…' : v}</p>
            {h ? <p className="text-[0.76rem] text-ink-3">{h}</p> : null}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-card">
        <div className="no-scrollbar flex gap-1 overflow-x-auto">
          {TABS.map(t => (
            <button key={t.id} type="button" onClick={() => setTab(t.id)} aria-pressed={tab === t.id} className={cn('shrink-0 rounded-xl px-3.5 py-2 text-[0.86rem] font-semibold', tab === t.id ? 'brand-gradient text-white' : 'text-ink-2 hover:bg-muted')}>
              {t.label}
            </button>
          ))}
        </div>
        <label className="flex h-11 min-w-0 flex-[1_1_240px] items-center gap-3 rounded-xl bg-blue-soft/70 px-4">
          <Search size={18} className="text-ink-2" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by SKU, product or brand..." aria-label="Search products" className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none placeholder:text-ink-3" />
        </label>
        <Select value={categoryId} onChange={setCategory} label="Category" options={[{id: '', label: 'All categories'}, ...(cats.data ?? []).map(c => ({id: c.id, label: c.name ?? c.id}))]} />
        <Select value={velocityClass} onChange={v => setVelocity(v as Velocity | '')} label="Movement" options={[{id: '', label: 'Any movement'}, ...VELOCITIES.map(v => ({id: v, label: VEL_LABEL[v]}))]} />
        <Select value={ownerType} onChange={v => setOwner(v as OwnerType | '')} label="Ownership" options={[{id: '', label: 'Any owner'}, ...OWNER_TYPES.map(o => ({id: o, label: OWNER_LABEL[o]}))]} />
        <Select
          value={sort}
          onChange={v => setSort(v as typeof sort)}
          label="Sort"
          options={[
            {id: 'name', label: 'Sort: Name'},
            {id: 'available', label: 'Sort: Available'},
            {id: 'onHand', label: 'Sort: On hand'},
          ]}
        />
        <button onClick={() => setTick(t => t + 1)} aria-label="Refresh" className="grid size-11 place-items-center rounded-xl bg-blue-soft/70">
          <RefreshCw size={17} className={cn(res.status === 'loading' && 'animate-spin')} />
        </button>
      </div>

      <section className="rise overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <Block s={res} h="h-72" className="m-5">
          {d => (
            <>
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[1040px] text-left text-[0.9rem]">
                  <thead className="bg-table-head text-[0.74rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
                    <tr>
                      <th className="px-4 py-4">SKU / Product</th>
                      <th className="px-4 py-4">Category</th>
                      <th className="px-4 py-4">Pack</th>
                      <th className="px-4 py-4 text-right">Total Stock</th>
                      <th className="bg-green-soft/60 px-4 py-4 text-right">Available</th>
                      <th className="px-4 py-4 text-right">Reserved</th>
                      <th className="px-4 py-4 text-right">On Hold</th>
                      <th className="px-4 py-4">Level</th>
                      <th className="px-4 py-4">Movement</th>
                      <th className="px-4 py-4">Primary bin</th>
                      <th className="px-4 py-4" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {d.items.map(s => (
                      <tr key={s.variantId} className="hover:bg-surface-2">
                        <td className="px-4 py-3.5">
                          <Link href={productHref(s.variantId)} className="font-semibold hover:text-brand">
                            {s.name}
                          </Link>
                          <p className="font-mono text-[0.76rem] text-ink-3">
                            {s.sku} · {s.brandName ?? '—'}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">{s.category?.name ?? '—'}</td>
                        <td className="px-4 py-3.5">{s.packLabel}</td>
                        <td className="px-4 py-3.5 text-right font-semibold">{nf(s.physical)}</td>
                        <td className="bg-green-soft/30 px-4 py-3.5 text-right font-semibold text-green">{nf(s.available)}</td>
                        <td className="px-4 py-3.5 text-right">{nf(s.reserved)}</td>
                        <td className="px-4 py-3.5 text-right">{nf(s.qcHold + s.blocked)}</td>
                        <td className="px-4 py-3.5">
                          <span className={cn('rounded px-1.5 py-0.5 text-[0.74rem] font-semibold', STATE_CLS[s.stockState])}>{s.stockState === 'OK' ? 'In stock' : s.stockState === 'LOW' ? 'Low' : 'Out'}</span>
                          <span className="ml-1.5 text-[0.76rem] text-ink-3">{s.daysOfCover !== null ? `${nf(s.daysOfCover)} d cover` : ''}</span>
                        </td>
                        <td className="px-4 py-3.5">{s.velocityClass ? VEL_LABEL[s.velocityClass] : '—'}</td>
                        <td className="px-4 py-3.5 font-mono text-[0.82rem]">
                          {s.primaryBin?.code ?? '—'}
                          {s.binCount > 1 ? <span className="text-ink-3"> +{s.binCount - 1}</span> : null}
                        </td>
                        <td className="px-4 py-3.5">
                          <Link href={`/in-stock/products/${s.variantId}`} aria-label="Batches" className="grid size-8 place-items-center rounded-lg hover:bg-muted">
                            <ArrowRight size={16} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                    {!d.items.length ? (
                      <tr>
                        <td colSpan={11} className="py-12 text-center text-ink-3">
                          No SKUs match these filters.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
              <div className="px-4">
                <PageNav meta={d.meta} page={page} limit={limit} rows={d.items.length} onPage={setPage} onLimit={setLimit} />
              </div>
            </>
          )}
        </Block>
      </section>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProductList />
    </Suspense>
  );
}
