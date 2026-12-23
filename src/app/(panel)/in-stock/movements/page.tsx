'use client';
import {useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState, type ReactNode} from 'react';
import {ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CalendarDays, Download, FileText, Filter, Hexagon, Layers, MapPin, Plus, RotateCcw, Search} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, useDashScope} from '@/components/dashboard/useDash';
import {InvBtn, InvHeader, InvKpi, InvTabs} from '@/components/inventory/InvKit';
import {MovementDetails, MovementTable} from '@/components/stock/Movements';
import {PageNav} from '@/components/stock/PageNav';
import {PageSkeleton} from '@/components/ui/primitives';
import {MOVEMENT_TYPES, movementRepository as M, resolveBatch, type MovementFilter} from '@/repositories/inventory-batch.repository';
import {gridBins, storageRepository} from '@/repositories/storage.repository';
import {stockRepository as S} from '@/repositories/stock.repository';
import {toast} from '@/store';
import {ADJUST_REQUEST, useCan} from '@/store/shell';

type Draft = {sku: string; variantId: string; batch: string; type: string; direction: '' | 'in' | 'out'; refNo: string; from: string; to: string; zoneId: string; binId: string};
const box = 'flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3';
const inCls = 'min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none';
const Field = ({label: l, children}: {label: string; children: ReactNode}) => (
  <label className="block">
    <span className="mb-1 block text-[0.78rem] font-medium text-ink-2">{l}</span>
    {children}
  </label>
);
const day = (iso: string) => iso.slice(0, 10);

/** 03.07 Stock Movement: the movement ledger (stock/movements) with server filters, KPIs for the date window, CSV and details. */
function MovementsPage() {
  const sp = useSearchParams();
  const can = useCan();
  const {warehouseId, period} = useDashScope();
  const blank: Draft = {sku: '', variantId: sp.get('variantId') ?? '', batch: sp.get('batch') ?? '', type: sp.get('type') ?? '', direction: '', refNo: sp.get('refNo') ?? '', from: day(period.from), to: day(period.to), zoneId: '', binId: sp.get('binId') ?? ''};
  const [draft, setDraft] = useState<Draft>(blank);
  const [applied, setApplied] = useState<MovementFilter>({});
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [detail, setDetail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Draft>(k: K) => (v: Draft[K]) => setDraft(d => ({...d, [k]: v}));
  const grid = useLoad(sig => (warehouseId ? storageRepository.grid({warehouseId}, {signal: sig}) : Promise.resolve(null)), [warehouseId]);
  const found = useLoad(sig => (draft.sku.trim().length >= 2 && !draft.variantId ? S.search(draft.sku.trim(), warehouseId, {signal: sig}) : Promise.resolve([])), [draft.sku, draft.variantId, warehouseId]);

  const apply = async (d: Draft) => {
    let batchId: string | undefined;
    if (d.batch.trim()) {
      batchId = (await resolveBatch(d.batch.trim(), warehouseId).catch(() => null)) ?? undefined;
      if (!batchId) return toast.error('Batch not found', d.batch);
    }
    if (d.from && d.to && d.to < d.from) return toast.error('Check the dates', '“To” is before “From”.');
    setApplied({
      type: d.type || undefined,
      variantId: d.variantId || undefined,
      batchId,
      direction: d.direction || undefined,
      refNo: d.refNo.trim() || undefined,
      zoneId: d.zoneId || undefined,
      binId: d.binId || undefined,
      // The route takes local days (YYYY-MM-DD); an ISO timestamp is refused with 422.
      from: d.from ? d.from.slice(0, 10) : undefined,
      to: d.to ? d.to.slice(0, 10) : undefined,
    });
    setPage(1);
  };
  useEffect(() => {
    void apply(blank);
    // re-apply when the header warehouse / period changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [warehouseId, period.from, period.to]);
  const filter: MovementFilter = {...applied, warehouseId};
  const res = useLoad(sig => M.list(filter, page, limit, {signal: sig}), [JSON.stringify(filter), page, limit]);
  const kpis = useLoad(sig => (filter.from && filter.to ? M.kpis({...filter, from: filter.from, to: filter.to}, {signal: sig}) : Promise.resolve(null)), [JSON.stringify(filter)]);
  const k = kpis.data;
  const bins = grid.data ? gridBins(grid.data).filter(b => !draft.zoneId || b.zone.id === draft.zoneId) : [];
  const exportCsv = async () => {
    setBusy(true);
    try {
      saveFile(await M.csv(filter), 'stock-movements.csv');
    } catch (e) {
      toast.error('Export failed', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const v = (n: number | undefined) => (kpis.status === 'loading' ? '…' : nf(n));

  return (
    <div className="rise space-y-5">
      <InvHeader
        crumbs={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Stock Movement'}]}
        title="Stock Movement"
        subtitle="Inbound receipts, transfers, reservations, picking, dispatch and adjustments."
        icon={<ArrowLeftRight size={22} />}
        actions={
          <>
            <InvBtn onClick={exportCsv} disabled={busy}>
              <Download size={16} /> Export CSV
            </InvBtn>
            {can(ADJUST_REQUEST) ? (
              <InvBtn variant="orange" href="/in-stock/adjustment">
                <Plus size={16} /> Create Adjustment
              </InvBtn>
            ) : null}
          </>
        }
      />
      <InvTabs />
      <section className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="SKU / Item">
            <div className="relative">
              <div className={box}>
                <Search size={15} className="text-ink-3" />
                <input value={draft.sku} onChange={e => setDraft(d => ({...d, sku: e.target.value, variantId: ''}))} placeholder={draft.variantId && !draft.sku ? 'Linked product' : 'Search SKU or item'} aria-label="SKU / Item" className={inCls} />
              </div>
              {(found.data ?? []).length ? (
                <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-line bg-surface shadow-pop">
                  {found.data!.map(p => (
                    <li key={p.variantId}>
                      <button type="button" onClick={() => setDraft(d => ({...d, sku: `${p.sku} · ${p.name}`, variantId: p.variantId}))} className="w-full px-3 py-2 text-left text-[0.86rem] hover:bg-muted">
                        <span className="font-mono">{p.sku}</span> {p.name}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </Field>
          <Field label="Batch No.">
            <div className={box}>
              <Hexagon size={15} className="text-ink-3" />
              <input value={draft.batch} onChange={e => set('batch')(e.target.value)} placeholder="Any batch" aria-label="Batch No." className={inCls} />
            </div>
          </Field>
          <Field label="Movement Type">
            <div className={box}>
              <Layers size={15} className="text-ink-3" />
              <select value={draft.type} onChange={e => set('type')(e.target.value)} aria-label="Movement Type" className={inCls}>
                <option value="">All movement types</option>
                {MOVEMENT_TYPES.map(t => (
                  <option key={t} value={t}>
                    {label(t)}
                  </option>
                ))}
              </select>
            </div>
          </Field>
          <Field label="Direction">
            <div className={box}>
              <ArrowLeftRight size={15} className="text-ink-3" />
              <select value={draft.direction} onChange={e => set('direction')(e.target.value as Draft['direction'])} aria-label="Direction" className={inCls}>
                <option value="">In and out</option>
                <option value="in">Into stock</option>
                <option value="out">Out of stock</option>
              </select>
            </div>
          </Field>
          <Field label="Reference No.">
            <div className={box}>
              <FileText size={15} className="text-ink-3" />
              <input value={draft.refNo} onChange={e => set('refNo')(e.target.value)} placeholder="GRN, order, transfer…" aria-label="Reference No." className={inCls} />
            </div>
          </Field>
        </div>
        <div className="mt-3 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto]">
          <Field label="From">
            <div className={box}>
              <CalendarDays size={15} className="text-ink-3" />
              <input type="date" value={draft.from} onChange={e => set('from')(e.target.value)} aria-label="From" className={inCls} />
            </div>
          </Field>
          <Field label="To">
            <div className={box}>
              <CalendarDays size={15} className="text-ink-3" />
              <input type="date" value={draft.to} onChange={e => set('to')(e.target.value)} aria-label="To" className={inCls} />
            </div>
          </Field>
          <Field label="Zone">
            <div className={box}>
              <Layers size={15} className="text-ink-3" />
              <select value={draft.zoneId} onChange={e => setDraft(d => ({...d, zoneId: e.target.value, binId: ''}))} aria-label="Zone" disabled={!warehouseId} className={inCls}>
                <option value="">{warehouseId ? 'All zones' : 'Pick a warehouse'}</option>
                {(grid.data?.zones ?? []).map(z => (
                  <option key={z.id} value={z.id}>
                    {z.code} · {z.name}
                  </option>
                ))}
              </select>
            </div>
          </Field>
          <Field label="Location (bin)">
            <div className={box}>
              <MapPin size={15} className="text-ink-3" />
              <select value={draft.binId} onChange={e => set('binId')(e.target.value)} aria-label="Location" disabled={!warehouseId} className={inCls}>
                <option value="">All bins</option>
                {bins.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.code}
                  </option>
                ))}
              </select>
            </div>
          </Field>
          <div className="flex gap-2.5">
            <InvBtn
              onClick={() => {
                const d = {...blank, variantId: '', batch: '', type: '', refNo: '', binId: ''};
                setDraft(d);
                void apply(d);
              }}>
              <RotateCcw size={15} /> Reset
            </InvBtn>
            <InvBtn variant="orange" onClick={() => void apply(draft)}>
              <Filter size={15} /> Apply Filters
            </InvBtn>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <InvKpi label="Movements" value={v(k?.movements)} icon={<ArrowLeftRight size={20} />} hint="In the date window" />
        <InvKpi label="Inward" value={v(k?.inUnits)} unit="units" icon={<ArrowDownLeft size={20} />} tone="green" hint={k ? `${nf(k.inCount)} movements` : undefined} />
        <InvKpi label="Outward" value={v(k?.outUnits)} unit="units" icon={<ArrowUpRight size={20} />} tone="red" hint={k ? `${nf(k.outCount)} movements` : undefined} />
        <InvKpi label="Net change" value={kpis.status === 'loading' ? '…' : k ? `${k.netUnits > 0 ? '+' : ''}${nf(k.netUnits)}` : '—'} unit="units" icon={<Layers size={20} />} tone="blue" />
        <InvKpi label="Documents" value={v(k?.documents)} icon={<FileText size={20} />} tone="orange" />
      </div>

      <section className="rounded-[18px] border border-line bg-surface shadow-card">
        <h2 className="px-5 pt-5 pb-3 text-[1rem] font-semibold">
          Movement ledger <span className="text-[0.84rem] font-normal text-ink-3">· latest first</span>
        </h2>
        <Block s={res} h="h-72" className="mx-5 mb-5">
          {d => (
            <>
              <MovementTable rows={d.items} onDetails={m => setDetail(m.id)} />
              <div className="px-5">
                <PageNav meta={d.meta} page={page} limit={limit} rows={d.items.length} onPage={setPage} onLimit={setLimit} />
              </div>
            </>
          )}
        </Block>
      </section>
      <MovementDetails id={detail} onClose={() => setDetail(null)} />
    </div>
  );
}

export default function StockMovementPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MovementsPage />
    </Suspense>
  );
}
