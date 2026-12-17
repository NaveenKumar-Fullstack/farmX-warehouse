'use client';
import Link from 'next/link';
import {useEffect, useState} from 'react';
import {ArrowDown, Box} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {DashHero, DashTabs} from '@/components/dashboard/Hero';
import {ArrowAction, Chip, Drawer, DrawerRow, FBtn, FLink, Panel} from '@/components/dashboard/DashKit';
import {Block, label, nf, pctText, useDashScope} from '@/components/dashboard/useDash';
import {Pager} from '@/components/ui/ApiStates';
import {Dropdown} from '@/components/ui/Dropdown';
import {addDays, istToday} from '@/lib/dateRange';
import {dashboardRepository as R, type ProductFilter, type ProductRow, type VelocityClass} from '@/repositories/dashboard.repository';
import {toast} from '@/store';
import type {StatusTone} from '@/types';

const STATUS_FILTERS = [
  {id: 'all', label: 'Status'},
  {id: 'in', label: 'In stock'},
  {id: 'low', label: 'Low stock'},
  {id: 'out', label: 'Out of stock'},
  {id: 'FAST', label: 'Fast moving'},
  {id: 'MODERATE', label: 'Moderate'},
  {id: 'SLOW', label: 'Slow moving'},
  {id: 'DEAD', label: 'Dead stock'},
] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number]['id'];
const STATE_TONE: Record<ProductRow['stockState'], StatusTone> = {OK: 'green', LOW: 'amber', OUT: 'red'};
const VEL_TONE: Record<VelocityClass, StatusTone> = {FAST: 'green', MODERATE: 'blue', SLOW: 'amber', DEAD: 'grey'};
const filterOf = (status: StatusFilter, categoryId: string, warehouseId?: string): ProductFilter => ({
  warehouseId,
  ...(status === 'in' || status === 'low' || status === 'out' ? {tab: status} : status === 'all' ? {} : {velocityClass: status}),
  ...(categoryId === 'all' ? {} : {categoryId}),
});

export default function RealtimeStockPage() {
  const {warehouseId} = useDashScope();
  const [status, setStatus] = useState<StatusFilter>('all');
  const [category, setCategory] = useState('all');
  const [open, setOpen] = useState<ProductRow | null>(null);
  const [tick, setTick] = useState(0);
  const [rows, setRows] = useState<ProductRow[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [busy, setBusy] = useState(false);

  // Deep links from other tabs: /dashboard/stock?status=low
  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get('status');
    if (s && STATUS_FILTERS.some(f => f.id === s)) setStatus(s as StatusFilter);
  }, []);

  const today = istToday();
  const kpis = useLoad(sig => R.accountingKpis({warehouseId}, {signal: sig}), [warehouseId, tick]);
  const trend = useLoad(sig => R.movementTrend({warehouseId, from: addDays(today, -6), to: today}, {signal: sig}), [warehouseId, today, tick]);
  const subs = useLoad(sig => R.byCategory({warehouseId, level: 'sub', top: 8}, {signal: sig}), [warehouseId, tick]);
  const roots = useLoad(sig => R.byCategory({warehouseId, level: 'root', top: 12}, {signal: sig}), [warehouseId]);
  const filter = filterOf(status, category, warehouseId);
  const list = useLoad(
    async sig => {
      const p = await R.products(filter, undefined, {signal: sig});
      setRows(p.items);
      setCursor(p.meta.nextCursor ?? null);
      return p;
    },
    [warehouseId, status, category, tick],
  );

  const loadMore = async () => {
    if (!cursor) return;
    setBusy(true);
    try {
      const p = await R.products(filter, cursor);
      setRows(r => [...r, ...p.items]);
      setCursor(p.meta.nextCursor ?? null);
    } catch (e) {
      toast.error('Could not load more', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const exportCsv = async () => {
    setExporting(true);
    try {
      saveFile(await R.productsCsv(filter), 'farmx-live-inventory.csv');
    } catch (e) {
      toast.error('Export failed', errorMessage(e));
    } finally {
      setExporting(false);
    }
  };
  const categoryOptions = [{id: 'all', label: 'All categories'}, ...(roots.data?.segments ?? []).filter(s => s.rootCategoryId).map(s => ({id: s.rootCategoryId as string, label: s.name}))];

  return (
    <>
      <DashHero title="Real-time Stock" subtitle="Real-time warehouse stock, orders, activities and next actions." onRefresh={() => setTick(t => t + 1)} />
      <DashTabs />
      <div className="rise space-y-6">
        <Block s={kpis} h="h-32">
          {k => (
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              {[
                {label: 'Physical Stock', value: nf(k.physical), hint: 'Every custody status'},
                {label: 'Accounting Stock', value: nf(k.accounting), hint: 'Book stock after GRN'},
                {label: 'Unposted', value: nf(k.unposted.pendingGrn + k.unposted.rejected), hint: `${nf(k.unposted.pendingGrn)} GRN pending · ${nf(k.unposted.rejected)} rejected`},
                {label: 'Traceability', value: pctText(k.traceabilityPct), hint: `${nf(k.pendingCountDelta)} units in count adjustments`},
              ].map(c => (
                <Panel key={c.label} className="px-3.5 py-4">
                  <p className="text-[1.07rem] text-ink-2">{c.label}</p>
                  <p className="mt-1.5 text-[1.95rem] leading-none font-semibold tracking-tight">{c.value}</p>
                  <p className="mt-3 text-[0.95rem] text-ink-2">{c.hint}</p>
                </Panel>
              ))}
            </div>
          )}
        </Block>

        <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
          <Panel className="p-4">
            <p className="text-[1.07rem] font-semibold">Stock movement · last 7 days</p>
            <Block s={trend} h="h-[156px]" className="mt-6">
              {t => {
                const max = Math.max(1, ...t.series.flatMap(m => [m.inbound, m.outbound]));
                return (
                  <>
                    <div className="mt-6 flex h-[156px] items-end justify-between gap-2" role="img" aria-label="Inbound and outbound units for the last 7 days">
                      {t.series.map(m => (
                        <div key={m.day} className="flex flex-1 flex-col items-center gap-1.5">
                          <div className="flex h-[136px] w-full items-end justify-center gap-0.5">
                            <span title={`${m.day}: ${m.inbound} in`} className="w-[44%] max-w-[29px] rounded-t-[3px] bg-[#ff6a1f]" style={{height: `${(m.inbound / max) * 100}%`}} />
                            <span title={`${m.day}: ${m.outbound} out`} className="w-[44%] max-w-[29px] rounded-t-[3px] bg-[#ffa064]" style={{height: `${(m.outbound / max) * 100}%`}} />
                          </div>
                          <span className="text-[0.8rem] text-ink-3">{new Date(`${m.day}T00:00:00Z`).toLocaleDateString('en-IN', {weekday: 'short', timeZone: 'UTC'})}</span>
                        </div>
                      ))}
                    </div>
                    <p className="mt-3 text-[0.86rem] text-ink-3">
                      {nf(t.totals.inbound)} in · {nf(t.totals.outbound)} out
                    </p>
                  </>
                );
              }}
            </Block>
          </Panel>

          <Panel className="p-4">
            <p className="text-[1.07rem] font-semibold">By sub-category</p>
            <Block s={subs} h="h-40" className="mt-4">
              {d => {
                const segs = [...d.segments, ...(d.others ? [{name: d.others.name, sharePct: d.others.sharePct ?? null, qty: d.others.qty}] : [])];
                return segs.length === 0 ? (
                  <p className="mt-4 text-[0.9rem] text-ink-3">No stock on hand.</p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {segs.map(c => (
                      <li key={c.name} className="grid grid-cols-[7.5rem_1fr_3rem] items-center gap-3 text-[0.8rem] text-ink-2">
                        <span className="truncate">{c.name}</span>
                        <span className="h-[7px] overflow-hidden rounded-full bg-track">
                          <span className="block h-full rounded-full bg-[linear-gradient(90deg,#ff6a1f,#ffa064)]" style={{width: `${c.sharePct ?? 0}%`}} />
                        </span>
                        <span className="text-right font-semibold text-ink">{pctText(c.sharePct)}</span>
                      </li>
                    ))}
                  </ul>
                );
              }}
            </Block>
            <div className="mt-4 flex flex-wrap gap-2">
              <FLink href="/in-stock/all" variant="orange" className="h-[34px] rounded-[10px] text-[0.8rem]">
                All SKU inventory
              </FLink>
              <FLink href="/dashboard/ownership" className="h-[34px] rounded-[10px] text-[0.8rem]">
                Ownership · SOR/Purchase
              </FLink>
            </div>
          </Panel>
        </div>

        <Panel className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="flex flex-1 items-center gap-3 text-[1.3rem] font-semibold">
              <Box size={20} /> Live Inventory Lists
            </h3>
            <Dropdown value={status} onChange={setStatus} options={STATUS_FILTERS} ariaLabel="Filter by status" align="right" className="h-[46px] min-w-[7.9rem] justify-between rounded-xl px-4 text-[1.07rem]" />
            <Dropdown value={category} onChange={setCategory} options={categoryOptions} ariaLabel="Filter by category" align="right" className="h-[46px] min-w-[10.5rem] justify-between rounded-xl px-4 text-[1.07rem]" />
            <FBtn variant="orange" onClick={exportCsv} disabled={exporting} className="h-[46px] text-[1.07rem]">
              Export CSV <ArrowDown size={16} />
            </FBtn>
          </div>

          <Block s={list} h="h-64" className="mt-6">
            {() => (
              <div className="thin-scroll mt-6 overflow-x-auto rounded-2xl bg-surface-2">
                <table className="w-full min-w-[880px] text-left">
                  <thead className="text-[0.78rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">
                    <tr className="border-b border-line">
                      <th className="px-4 py-5">Product / SKU</th>
                      <th className="px-3 py-5">Category · Brand</th>
                      <th className="px-3 py-5">Primary bin</th>
                      <th className="px-3 py-5">Physical</th>
                      <th className="px-3 py-5">Accounting</th>
                      <th className="px-3 py-5">Days of cover</th>
                      <th className="px-3 py-5 text-center">Movement</th>
                      <th className="px-3 py-5 text-center">Status</th>
                      <th className="px-4 py-5 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="bg-surface text-[0.8rem] whitespace-nowrap [&>tr]:border-b [&>tr]:border-line">
                    {rows.map(r => (
                      <tr key={r.variantId} className="hover:bg-surface-2">
                        <td className="px-4 py-4">
                          <span className="block text-[0.92rem] font-semibold">{r.name}</span>
                          <span className="text-ink-3">{r.sku ?? '—'}</span>
                        </td>
                        <td className="px-3 py-4 text-ink-2">
                          {r.category?.name ?? '—'} · {r.brandName ?? '—'}
                        </td>
                        <td className="px-3 py-4 text-ink-2">{r.primaryBin?.code ?? '—'}{r.binCount > 1 ? ` +${r.binCount - 1}` : ''}</td>
                        <td className="px-3 py-4 text-ink-2">{nf(r.physical)}</td>
                        <td className="px-3 py-4 text-ink-2">{nf(r.accounting)}</td>
                        <td className="px-3 py-4 text-ink-2">{nf(r.daysOfCover)}</td>
                        <td className="px-3 py-4 text-center">{r.velocityClass ? <Chip tone={VEL_TONE[r.velocityClass]} className="px-2 py-1 text-[0.7rem]">{label(r.velocityClass)}</Chip> : '—'}</td>
                        <td className="px-3 py-4 text-center">
                          <Chip tone={STATE_TONE[r.stockState]} className="px-2 py-1 text-[0.7rem]">
                            {r.stockState === 'OK' ? 'In stock' : r.stockState === 'LOW' ? 'Low stock' : 'Out of stock'}
                          </Chip>
                        </td>
                        <td className="px-4 py-4 text-center [&_button]:text-[0.8rem]">
                          <ArrowAction onClick={() => setOpen(r)} />
                        </td>
                      </tr>
                    ))}
                    {!rows.length ? (
                      <tr>
                        <td colSpan={9} className="px-4 py-10 text-center text-[0.92rem] text-ink-3">
                          No inventory lines match these filters.{' '}
                          <button className="font-semibold text-maroon-ink underline" onClick={() => (setStatus('all'), setCategory('all'))}>
                            Clear filters
                          </button>
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            )}
          </Block>
          <Pager meta={{nextCursor: cursor, limit: 20}} page={1} limit={20} onLoadMore={loadMore} loading={busy} />
          <p className="mt-6 text-[0.92rem] text-ink-2">Physical and accounting counts must reconcile by location at day close. Days of cover use the last 30 days&apos; issue rate.</p>
        </Panel>
      </div>

      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.name ?? ''}>
        {open ? (
          <>
            <DrawerRow>
              SKU {open.sku ?? '—'} · {open.category?.name ?? '—'} · {open.brandName ?? '—'}
            </DrawerRow>
            <DrawerRow>
              Primary bin {open.primaryBin?.code ?? '—'} · {open.binCount} bins
            </DrawerRow>
            <DrawerRow>
              Physical {nf(open.physical)} · Accounting {nf(open.accounting)} · Available {nf(open.available)} · Reserved {nf(open.reserved)}
            </DrawerRow>
            <DrawerRow>
              Minimum {nf(open.reorderLevel)} · Target {nf(open.targetStock)} · Level {pctText(open.levelPct)}
            </DrawerRow>
            <DrawerRow>Days of cover {nf(open.daysOfCover)}</DrawerRow>
            <div className="py-5">
              <Chip tone={STATE_TONE[open.stockState]}>{open.stockState === 'OK' ? 'In stock' : open.stockState === 'LOW' ? 'Low stock' : 'Out of stock'}</Chip>
            </div>
            <div className="mt-2 flex flex-col gap-3">
              {open.stockState !== 'OK' ? (
                <FLink href={`/alerts?tab=approvals&refill=${open.variantId}`} variant="orange" className="h-12 text-[1.07rem]">
                  Create refill request
                </FLink>
              ) : null}
              <Link href={`/in-stock/all?q=${encodeURIComponent(open.sku ?? open.name)}`} className="flex h-12 items-center justify-center rounded-xl border border-line bg-surface text-[1.07rem] font-semibold hover:border-line-strong">
                Open in stock ledger
              </Link>
            </div>
          </>
        ) : null}
      </Drawer>
    </>
  );
}

