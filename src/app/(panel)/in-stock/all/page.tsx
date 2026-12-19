'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState} from 'react';
import {ArrowLeftRight, ArrowUpRight, Box, ClipboardCheck, Database, Download, Layers, LayoutGrid, MapPin, Search, Warehouse, X} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {InvKpi, Pill} from '@/components/inventory/InvKit';
import {productHref, recordHref} from '@/components/stock/StockShell';
import {Pager} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {OWNER_LABEL, OWNER_TYPES, STOCK_STATUSES, VELOCITIES, stockRepository as S, type FilterField, type OwnerType, type RecordFilter, type StockStatus, type Velocity} from '@/repositories/stock.repository';
import {toast} from '@/store';
import type {StatusTone} from '@/types';

const VEL_TONE: Record<Velocity, StatusTone> = {FAST: 'green', MODERATE: 'amber', SLOW: 'blue', DEAD: 'red'};
const VEL_TAB: Record<Velocity, string> = {FAST: 'Fast Moving', MODERATE: 'Moderate', SLOW: 'Slow Moving', DEAD: 'Dead Stock'};
const NAV = [
  {label: 'Overview', icon: LayoutGrid, href: '/in-stock'},
  {label: 'Physical Stock', icon: Box, href: '/in-stock/physical'},
  {label: 'Accounting Stock', icon: Database, href: '/in-stock/accounting'},
  {label: 'Batch & Location', icon: MapPin, href: '/in-stock/batch'},
  {label: 'Stock Movement', icon: ArrowLeftRight, href: '/in-stock/movements'},
  {label: 'Reconciliation', icon: ClipboardCheck, href: '/in-stock/reconciliation'},
] as const;
const EXPIRY = [
  {id: '', label: 'Any expiry'},
  {id: 'expired', label: 'Expired'},
  {id: '30d', label: 'Within 30 days'},
  {id: '90d', label: 'Within 90 days'},
  {id: 'later', label: 'Later'},
  {id: 'unknown', label: 'No expiry'},
] as const;
const SORTS = [
  {id: 'expiry', label: 'Expiry (FEFO)'},
  {id: 'available', label: 'Available'},
  {id: 'onHand', label: 'On hand'},
  {id: 'received', label: 'Received'},
] as const;
type F = {q: string; brandId: string; categoryId: string; vendorId: string; batchNo: string; binCode: string; expiry: string; status: string; ownerType: string; dateType: 'receipt' | 'expiry' | 'mfg'; usePeriod: boolean; sort: NonNullable<RecordFilter['sort']>};
const EMPTY: F = {q: '', brandId: '', categoryId: '', vendorId: '', batchNo: '', binCode: '', expiry: '', status: '', ownerType: '', dateType: 'receipt', usePeriod: false, sort: 'expiry'};
const sel = 'h-9 rounded-xl border border-line bg-surface px-2.5 text-[0.82rem] outline-none focus:border-brand';

function OptionSelect({field, value, onChange, all, warehouseId}: {field: FilterField; value: string; onChange: (v: string) => void; all: string; warehouseId?: string}) {
  const opts = useLoad(sig => S.options(field, undefined, warehouseId, {signal: sig}), [field, warehouseId]);
  return (
    <select aria-label={all} value={value} onChange={e => onChange(e.target.value)} className={sel}>
      <option value="">{all}</option>
      {(opts.data ?? []).map(o => (
        <option key={o.id} value={field === 'batch' || field === 'bin' ? (o.name ?? o.id) : o.id}>
          {o.name ?? o.code ?? o.id}
        </option>
      ))}
    </select>
  );
}

/** W4.02 All Stock: every warehouse × batch × bin × owner row (stock/records), server filters, sort, page numbers, CSV. */
function AllStockView() {
  const sp = useSearchParams();
  const scope = useDashScope();
  const warehouseId = sp.get('warehouseId') ?? scope.warehouseId;
  const [tab, setTab] = useState<Velocity | ''>(() => (VELOCITIES as string[]).includes(sp.get('velocity') ?? '') ? (sp.get('velocity') as Velocity) : '');
  const [f, setF] = useState<F>(() => ({...EMPTY, status: (STOCK_STATUSES as string[]).includes(sp.get('status') ?? '') ? sp.get('status')! : ''}));
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setF(x => ({...x, q: q.trim()})), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => setPage(1), [f, tab, warehouseId]);
  const filter: RecordFilter = {
    warehouseId,
    q: f.q || undefined,
    brandId: f.brandId || undefined,
    categoryId: f.categoryId || undefined,
    vendorId: f.vendorId || undefined,
    batchNo: f.batchNo || undefined,
    binCode: f.binCode || undefined,
    expiry: (f.expiry || undefined) as RecordFilter['expiry'],
    status: (f.status || undefined) as StockStatus | undefined,
    ownerType: (f.ownerType || undefined) as OwnerType | undefined,
    velocityClass: tab || undefined,
    sort: f.sort,
    ...(f.usePeriod ? {dateType: f.dateType, from: scope.period.from, to: scope.period.to} : {}),
  };
  const kpis = useLoad(sig => S.overviewKpis(warehouseId, {signal: sig}), [warehouseId]);
  const res = useLoad(sig => S.records(filter, page, limit, {signal: sig}), [JSON.stringify(filter), page, limit]);
  const set = (p: Partial<F>) => setF(x => ({...x, ...p}));
  const active = Object.entries(f).filter(([k, v]) => k !== 'sort' && k !== 'dateType' && k !== 'q' && v).length;
  const exportList = async () => {
    setBusy(true);
    try {
      saveFile(await S.recordsCsv(filter), 'all-stock.csv');
    } catch (e) {
      toast.error('Export failed', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const k = kpis.data;

  return (
    <div className="rise space-y-5">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[0.78rem] text-ink-3">
          <Link href="/dashboard" className="hover:text-brand">
            FarmX
          </Link>{' '}
          /{' '}
          <Link href="/in-stock" className="font-semibold text-brand">
            Inventory Management
          </Link>
          <span>/ All Stock</span>
          <span className="flex-1" />
          <span>W4.02</span>
        </div>
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">All Stock — Physical &amp; Accounting</h1>
            <p className="mt-1 text-[0.8rem] text-ink-2">SKU-wise availability, warehouse, location, batches and ownership.</p>
          </div>
          <button type="button" onClick={exportList} disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-5 text-[0.9rem] font-semibold text-white shadow-[0_10px_20px_-12px_#ff5a14] disabled:opacity-60">
            <Download size={15} /> Export filtered list
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {NAV.map(n => {
          const Icon = n.icon;
          return (
            <Link key={n.label} href={n.href} className="flex h-[86px] flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-surface text-ink shadow-card transition hover:border-brand hover:text-brand">
              <Icon size={22} strokeWidth={1.8} />
              <span className="text-[0.95rem] font-medium">{n.label}</span>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <InvKpi label="Physical stock" value={kpis.status === 'loading' ? '…' : nf(k?.onHand)} unit="packs" icon={<Box size={22} />} valueClass="text-[1.75rem]" hint={k?.asOf ? `As of ${timeText(k.asOf)}` : undefined} />
        <InvKpi label="Accounting stock" value="—" icon={<Database size={22} />} valueClass="text-[1.75rem]" hint="Shown on the Accounting Stock page" />
        <InvKpi label="Available" value={kpis.status === 'loading' ? '…' : nf(k?.available)} unit="packs" icon={<Layers size={22} />} tone="green" valueClass="text-[1.75rem]" />
        <div className="relative overflow-hidden rounded-[18px]">
          <InvKpi label="Stock lines" value={res.data ? nf(res.data.meta.total) : '…'} icon={<MapPin size={22} />} valueClass="text-[1.75rem]" hint="Warehouse × batch × bin × owner" />
          <Warehouse size={70} strokeWidth={1.2} className="pointer-events-none absolute -right-2 -bottom-3 text-[#fcd9bd] dark:text-[#4a2a18]" />
        </div>
      </div>

      <section className="rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex-1 text-[0.98rem] font-semibold">Stock item register</h2>
          <label className="flex h-9 min-w-[240px] items-center gap-2 rounded-xl border border-line px-3 text-[0.84rem]">
            <Search size={14} className="text-ink-3" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search product, SKU, batch or bin..." aria-label="Search stock" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3" />
          </label>
          <select aria-label="Sort" value={f.sort} onChange={e => set({sort: e.target.value as F['sort']})} className={sel}>
            {SORTS.map(s => (
              <option key={s.id} value={s.id}>
                Sort: {s.label}
              </option>
            ))}
          </select>
        </div>
        <div className="no-scrollbar mt-4 inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5 shadow-card">
          {(['', ...VELOCITIES] as const).map(t => (
            <button key={t || 'all'} type="button" onClick={() => setTab(t)} aria-pressed={tab === t} className={cn('shrink-0 rounded-xl px-4 py-2 text-[0.8rem] font-semibold transition', tab === t ? 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white' : 'text-ink hover:bg-muted')}>
              {t ? VEL_TAB[t] : 'All'}
            </button>
          ))}
          <Link href="/in-stock/low-stock" className="shrink-0 rounded-xl px-4 py-2 text-[0.8rem] font-semibold text-ink hover:bg-muted">
            Low Stock →
          </Link>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <OptionSelect field="brand" value={f.brandId} onChange={v => set({brandId: v})} all="All brands" warehouseId={warehouseId} />
          <OptionSelect field="category" value={f.categoryId} onChange={v => set({categoryId: v})} all="All categories" warehouseId={warehouseId} />
          <OptionSelect field="vendor" value={f.vendorId} onChange={v => set({vendorId: v})} all="All vendors" warehouseId={warehouseId} />
          <OptionSelect field="batch" value={f.batchNo} onChange={v => set({batchNo: v})} all="All batches" warehouseId={warehouseId} />
          <OptionSelect field="bin" value={f.binCode} onChange={v => set({binCode: v})} all="All bins" warehouseId={warehouseId} />
          <select aria-label="Expiry" value={f.expiry} onChange={e => set({expiry: e.target.value})} className={sel}>
            {EXPIRY.map(x => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
          <select aria-label="Stock status" value={f.status} onChange={e => set({status: e.target.value})} className={sel}>
            <option value="">Any status</option>
            {STOCK_STATUSES.map(s => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
          <select aria-label="Ownership" value={f.ownerType} onChange={e => set({ownerType: e.target.value})} className={sel}>
            <option value="">Any owner</option>
            {OWNER_TYPES.map(o => (
              <option key={o} value={o}>
                {OWNER_LABEL[o]}
              </option>
            ))}
          </select>
          <label className="inline-flex items-center gap-2 text-[0.82rem]">
            <input type="checkbox" checked={f.usePeriod} onChange={e => set({usePeriod: e.target.checked})} className="size-4 accent-[#ff5a14]" />
            In header period by
          </label>
          <select aria-label="Date type" value={f.dateType} onChange={e => set({dateType: e.target.value as F['dateType']})} disabled={!f.usePeriod} className={sel}>
            <option value="receipt">Receipt date</option>
            <option value="expiry">Expiry date</option>
            <option value="mfg">Mfg. date</option>
          </select>
          {active ? (
            <button type="button" onClick={() => (setF({...EMPTY, q: f.q, sort: f.sort}), setTab(''))} className="inline-flex items-center gap-1 text-[0.82rem] font-semibold text-brand">
              <X size={13} /> Clear ({active})
            </button>
          ) : null}
        </div>

        <Block s={res} h="h-72" className="mt-5">
          {d => (
            <>
              <div className="thin-scroll mt-5 overflow-x-auto">
                <table className="w-full min-w-[1080px] text-left">
                  <thead className="bg-table-head text-[0.72rem] font-semibold text-ink-2">
                    <tr>
                      {['Product & SKU', 'Brand · Batch', 'Warehouse location', 'Stock', 'QC', 'Owner · GRN', 'Movement', 'Last counted', 'Action'].map(h => (
                        <th key={h} className="px-2 py-3 first:rounded-l-lg last:rounded-r-lg">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="text-[0.8rem] [&>tr]:border-b [&>tr]:border-line">
                    {d.items.map(r => (
                      <tr key={r.positionId} className="hover:bg-surface-2">
                        <td className="px-2 py-3">
                          <div className="flex items-center gap-3">
                            {r.product.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={r.product.imageUrl} alt="" className="size-10 shrink-0 rounded-lg border border-line object-cover" />
                            ) : (
                              <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-ink-3">
                                <Box size={16} />
                              </span>
                            )}
                            <div className="max-w-[220px]">
                              <Link href={productHref(r.product.variantId)} className="font-semibold hover:text-brand">
                                {r.product.name}
                              </Link>
                              <p className="font-mono text-[0.68rem] text-ink-3">{r.product.sku}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-2 py-3">
                          <p>{r.brand ?? '—'}</p>
                          <p className="text-[0.72rem] text-ink-3">
                            {r.batch.batchNo} · exp {r.expiryDate ?? '—'}
                          </p>
                        </td>
                        <td className="px-2 py-3">
                          {r.warehouse.name ?? r.warehouse.code} › {r.bin?.code ?? 'Not in a bin'}
                        </td>
                        <td className="px-2 py-3">
                          <b>{nf(r.onHand)}</b> · {nf(r.available)} avail.
                          {r.qcHold || r.damaged || r.quarantined ? <p className="text-[0.7rem] text-ink-3">QC {nf(r.qcHold)} · dmg {nf(r.damaged)} · quar {nf(r.quarantined)}</p> : null}
                        </td>
                        <td className="px-2 py-3">{label(r.qcStatus)}</td>
                        <td className="px-2 py-3">
                          {r.ownership}
                          <p className="font-mono text-[0.7rem] text-ink-3">{r.grnNo ?? 'GRN pending'}</p>
                        </td>
                        <td className="px-2 py-3">
                          {r.velocityClass ? (
                            <Pill tone={VEL_TONE[r.velocityClass]} className="rounded-md">
                              {VEL_TAB[r.velocityClass]}
                            </Pill>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-2 py-3">{r.lastCountedAt ? timeText(r.lastCountedAt) : '—'}</td>
                        <td className="px-2 py-3">
                          <Link href={recordHref(r.batch.id)} className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-[0.74rem] font-semibold shadow-card hover:border-brand hover:text-brand">
                            View batch <ArrowUpRight size={12} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                    {!d.items.length ? (
                      <tr>
                        <td colSpan={9} className="px-2 py-10 text-center text-ink-3">
                          No stock matches these filters.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
              <Pager meta={d.meta} page={page} limit={limit} onPage={setPage} onLimit={setLimit} rowsShown={d.items.length} />
            </>
          )}
        </Block>
        <p className="mt-3 text-[0.68rem] text-ink-3">Movement class comes from the nightly velocity job (fast / moderate / slow / dead over 90 days).</p>
      </section>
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
