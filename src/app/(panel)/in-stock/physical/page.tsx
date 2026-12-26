'use client';
import Link from 'next/link';
import {useEffect, useState} from 'react';
import {Ban, Box, CircleCheck, ClipboardList, Download, Eye, Filter, FlaskConical, Layers, MapPin, MoreVertical, Plus, Printer, Search, Warehouse} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {ColorDonut, LineArea} from '@/components/charts';
import {Block, label, nf, pctText, timeText, useDashScope} from '@/components/dashboard/useDash';
import {InvBtn, InvHeader, InvKpi, InvTabs, Pill} from '@/components/inventory/InvKit';
import {recordHref} from '@/components/stock/StockShell';
import {Pager} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {storageRepository} from '@/repositories/storage.repository';
import {STOCK_STATUSES, stockRepository as S, type Quality, type RecordFilter, type StockStatus} from '@/repositories/stock.repository';
import {toast} from '@/store';
import {ADJUST_REQUEST, useCan} from '@/store/shell';
import type {StatusTone} from '@/types';

const PALETTE = ['#ff6a1a', '#2563eb', '#10b981', '#a855f7', '#f59e0b', '#94a3b8'];
const QC_TONE: Record<Quality, StatusTone> = {RELEASED: 'green', PARTIALLY_HOLD: 'amber', ON_HOLD: 'red', EMPTY: 'grey'};
const SEG_COLOR: Record<string, string> = {AVAILABLE: '#16a34a', RESERVED: '#2563eb', QC_HOLD: '#f59e0b', BLOCKED: '#dc2626'};
const box = 'relative flex h-12 min-w-[150px] flex-1 items-center gap-2.5 rounded-xl border border-line bg-surface px-3 shadow-card';
const pctOf = (n: number | undefined, t: number | undefined) => (n === undefined || !t ? '—' : `${((n / t) * 100).toFixed(1)}% of total`);

function Pick({label: l, value, icon, children, onChange}: {label: string; value: string; icon: React.ReactNode; children: React.ReactNode; onChange: (v: string) => void}) {
  return (
    <label className={box}>
      <span className="text-ink-3">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.68rem] leading-tight text-ink-3">{l}</span>
        <select aria-label={l} value={value} onChange={e => onChange(e.target.value)} className="w-full truncate bg-transparent text-[0.86rem] font-semibold outline-none">
          {children}
        </select>
      </span>
    </label>
  );
}

/** 03.02 Physical Stock: overview KPIs, warehouse split, trend, status mix and the item-wise list (stock/records). */
export default function PhysicalStockPage() {
  const {warehouseId, warehouse, period} = useDashScope();
  const can = useCan();
  const [zoneId, setZone] = useState('');
  const [binCode, setBin] = useState('');
  const [status, setStatus] = useState<StockStatus | ''>('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [menu, setMenu] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => (setZone(''), setBin('')), [warehouse]);
  useEffect(() => setPage(1), [warehouseId, zoneId, binCode, status, query]);

  const kpis = useLoad(sig => S.overviewKpis(warehouseId, {signal: sig}), [warehouseId]);
  const whs = useLoad(sig => S.overviewWarehouses({signal: sig}), []);
  const mix = useLoad(sig => S.overviewMix(warehouseId, {signal: sig}), [warehouseId]);
  const trend = useLoad(sig => S.trend({warehouseId, from: period.from, to: period.to}, {signal: sig}), [warehouseId, period.from, period.to]);
  const grid = useLoad(sig => (warehouseId ? storageRepository.grid({warehouseId}, {signal: sig}) : Promise.resolve(null)), [warehouseId]);
  const bins = useLoad(sig => S.options('bin', undefined, warehouseId, {signal: sig}), [warehouseId]);
  const filter: RecordFilter = {warehouseId, zoneId: zoneId || undefined, binCode: binCode || undefined, status: status || undefined, q: query || undefined, sort: 'onHand'};
  const list = useLoad(sig => S.records(filter, page, limit, {signal: sig}), [warehouseId, zoneId, binCode, status, query, page, limit]);
  const k = kpis.data;
  const exportList = async () => {
    setBusy(true);
    try {
      saveFile(await S.recordsCsv(filter), 'physical-stock.csv');
    } catch (e) {
      toast.error('Export failed', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rise space-y-5">
      <InvHeader
        crumbs={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Physical Stock'}]}
        title="Physical Stock"
        subtitle="Real-time on-hand inventory across warehouses, zones and locations."
        icon={<Box size={22} />}
        actions={
          <>
            <InvBtn href="/in-stock/reconciliation">Reconcile with accounting</InvBtn>
            {can(ADJUST_REQUEST) ? (
              <InvBtn variant="orange" href="/in-stock/adjustment">
                <Plus size={16} /> Add Adjustment
              </InvBtn>
            ) : null}
          </>
        }
      />
      <InvTabs />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <InvKpi label="Total Physical Stock" value={kpis.status === 'loading' ? '…' : nf(k?.onHand)} unit="Packs" icon={<Box size={20} />} tone="orange" hint={k?.asOf ? `As of ${timeText(k.asOf)}` : undefined} />
        <InvKpi label="Available Stock" value={kpis.status === 'loading' ? '…' : nf(k?.available)} unit="Packs" icon={<CircleCheck size={20} />} tone="green" hint={pctOf(k?.available, k?.onHand)} />
        <InvKpi label="QC Hold Stock" value={kpis.status === 'loading' ? '…' : nf(k?.qcHold)} unit="Packs" icon={<FlaskConical size={20} />} tone="amber" hint={pctOf(k?.qcHold, k?.onHand)} />
        <InvKpi label="Blocked Stock" value={kpis.status === 'loading' ? '…' : nf(k?.blocked)} unit="Packs" icon={<Ban size={20} />} tone="red" hint={pctOf(k?.blocked, k?.onHand)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[1fr_1.25fr_0.75fr]">
        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
          <h2 className="text-[1.02rem] font-semibold">Stock by Warehouse</h2>
          <Block s={whs} h="h-32" className="mt-4">
            {d => {
              const total = d.items.reduce((t, w) => t + w.onHand, 0);
              const parts = d.items.map((w, i) => ({label: w.warehouse.name ?? w.warehouse.code ?? '—', value: w.sharePct, color: PALETTE[i % PALETTE.length]!}));
              return (
                <div className="mt-4 flex flex-wrap items-center gap-5">
                  <ColorDonut parts={parts} center={nf(total)} sub="Packs" size={130} thickness={22} />
                  <ul className="min-w-[150px] flex-1 space-y-3 text-[0.84rem]">
                    {parts.map(w => (
                      <li key={w.label} className="flex w-full items-center gap-2">
                        <span className="size-2.5 rounded-sm" style={{background: w.color}} />
                        <span className="flex-1 text-ink-2">{w.label}</span>
                        <b>{pctText(w.value)}</b>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            }}
          </Block>
        </section>
        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center gap-2">
            <h2 className="flex-1 text-[1.02rem] font-semibold">Stock Trend (On Hand)</h2>
            {k ? <span className="rounded-md bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-2 py-1 text-[0.72rem] font-bold text-white">{nf(k.onHand)}</span> : null}
          </div>
          <Block s={trend} h="h-40" className="mt-3">
            {t => {
              const pts = t.series.filter(p => p.onHand !== null).map(p => ({label: p.day.slice(5), a: p.onHand ?? 0}));
              if (pts.length < 2) return <p className="py-12 text-center text-[0.84rem] text-ink-3">No daily snapshots in this period yet.</p>;
              const max = Math.max(...pts.map(p => p.a));
              const min = Math.min(...pts.map(p => p.a));
              const step = Math.max(1, Math.ceil((max - min) / 4));
              const ticks = Array.from({length: 5}, (_, i) => min + i * step);
              return (
                <div className="mt-3">
                  <LineArea data={pts} yTicks={ticks} format={v => nf(v)} tone="orange" height={190} width={520} />
                </div>
              );
            }}
          </Block>
        </section>
        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card lg:col-span-2 xl:col-span-1">
          <h2 className="text-[1.02rem] font-semibold">Stock by Status</h2>
          <Block s={mix} h="h-32" className="mt-5">
            {m => (
              <div className="mt-5 space-y-5">
                {m.segments.map(sg => {
                  const pct = m.onHand ? (sg.qty / m.onHand) * 100 : 0;
                  return (
                    <div key={sg.key} className="block w-full text-left">
                      <span className="flex justify-between text-[0.86rem]">
                        <span>{sg.label}</span>
                        <b>{pct.toFixed(1)}%</b>
                      </span>
                      <span className="mt-2 block h-2 rounded-full bg-track">
                        <span className="block h-full rounded-full" style={{width: `${Math.max(pct, 2)}%`, background: SEG_COLOR[sg.key] ?? '#94a3b8'}} />
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </Block>
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Pick label="Zone" value={zoneId} onChange={setZone} icon={<Warehouse size={15} />}>
          <option value="">{warehouseId ? 'All Zones' : 'Pick a warehouse first'}</option>
          {(grid.data?.zones ?? []).map(z => (
            <option key={z.id} value={z.id}>
              {z.code} · {z.name}
            </option>
          ))}
        </Pick>
        <Pick label="Location" value={binCode} onChange={setBin} icon={<MapPin size={15} />}>
          <option value="">All Locations</option>
          {(bins.data ?? []).map(b => (
            <option key={b.id} value={b.name ?? ''}>
              {b.name}
            </option>
          ))}
        </Pick>
        <Pick label="Stock Status" value={status} onChange={v => setStatus(v as StockStatus | '')} icon={<Layers size={15} />}>
          <option value="">All Status</option>
          {STOCK_STATUSES.map(s => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </Pick>
        <button type="button" aria-label="Clear filters" title="Clear filters" onClick={() => (setZone(''), setBin(''), setStatus(''), setQ(''))} className="grid size-12 place-items-center rounded-xl border border-line bg-surface text-ink-2 shadow-card hover:text-brand">
          <Filter size={17} />
        </button>
        <label className="flex h-12 min-w-[240px] flex-[1.4] items-center gap-2 rounded-xl border border-line bg-surface px-3.5 shadow-card">
          <Search size={16} className="text-ink-3" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by SKU, Item, Batch or Bin..." aria-label="Search stock" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none placeholder:text-ink-3" />
        </label>
      </div>

      <section className="rounded-[18px] border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-center gap-2.5 p-5">
          <h2 className="flex-1 text-[1.02rem] font-semibold">
            Item-wise Physical Stock {list.data?.meta.total !== undefined ? <span className="text-[0.84rem] font-normal text-ink-3">({nf(list.data.meta.total)} lines)</span> : null}
          </h2>
          <InvBtn className="h-9" href="/in-stock/locations">
            <MapPin size={15} /> Storage locations
          </InvBtn>
          <InvBtn className="h-9" onClick={exportList} disabled={busy}>
            <Download size={15} /> Export
          </InvBtn>
          <InvBtn className="h-9" onClick={() => window.print()}>
            <Printer size={15} /> Print list
          </InvBtn>
        </div>
        <Block s={list} h="h-64" className="mx-5 mb-5">
          {d => (
            <>
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[980px] text-left">
                  <thead className="bg-table-head text-[0.78rem] font-semibold text-ink-2">
                    <tr>
                      {['Item / SKU', 'Batch No.', 'Location', 'Physical', 'UOM', 'QC Status', 'Stock Status', 'Last counted', 'Actions'].map(h => (
                        <th key={h} className="px-4 py-3">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="text-[0.88rem] [&>tr]:border-b [&>tr]:border-line">
                    {d.items.map(r => (
                      <tr key={r.positionId} className="hover:bg-surface-2">
                        <td className="px-4 py-3.5">
                          <Link href={`/in-stock/physical/${r.product.variantId}`} className="font-semibold hover:text-brand">
                            {r.product.name}
                          </Link>
                          <p className="font-mono text-[0.74rem] text-ink-3">{r.product.sku}</p>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[0.82rem]">{r.batch.batchNo}</td>
                        <td className="px-4 py-3.5 text-[0.84rem] text-ink-2">
                          {r.warehouse.code ?? r.warehouse.name} › {r.bin?.code ?? 'Not in a bin'}
                        </td>
                        <td className="px-4 py-3.5 font-semibold">{nf(r.onHand)}</td>
                        <td className="px-4 py-3.5 text-ink-2">{r.product.packLabel}</td>
                        <td className="px-4 py-3.5">
                          <Pill tone={QC_TONE[r.qcStatus]}>{label(r.qcStatus)}</Pill>
                        </td>
                        <td className="px-4 py-3.5">
                          {r.levelStatus ? <Pill tone={r.levelStatus === 'IN' ? 'green' : r.levelStatus === 'LOW' ? 'amber' : 'red'}>{r.levelStatus === 'IN' ? 'In stock' : r.levelStatus === 'LOW' ? 'Low' : 'Out'}</Pill> : '—'}
                        </td>
                        <td className="px-4 py-3.5 text-[0.84rem]">{r.lastCountedAt ? timeText(r.lastCountedAt) : '—'}</td>
                        <td className="relative px-4 py-3.5">
                          <div className="flex items-center gap-1">
                            <Link href={`/in-stock/physical/${r.product.variantId}`} aria-label="View" className="grid size-8 place-items-center rounded-lg hover:bg-muted">
                              <Eye size={16} />
                            </Link>
                            <button type="button" aria-label="More actions" onClick={() => setMenu(menu === r.positionId ? null : r.positionId)} className="grid size-8 place-items-center rounded-lg hover:bg-muted">
                              <MoreVertical size={16} />
                            </button>
                          </div>
                          {menu === r.positionId ? (
                            <div className={cn('absolute top-12 right-3 z-20 w-48 rounded-xl border border-line bg-surface p-1.5 text-[0.86rem] shadow-pop')} onMouseLeave={() => setMenu(null)}>
                              <Link href={recordHref(r.batch.id)} className="block rounded-lg px-3 py-2 hover:bg-muted">
                                Batch traceability
                              </Link>
                              {can(ADJUST_REQUEST) ? (
                                <Link href="/in-stock/adjustment" className="block rounded-lg px-3 py-2 hover:bg-muted">
                                  Adjust stock
                                </Link>
                              ) : null}
                              {can('floor.move') && r.bin ? (
                                <Link href={`/in-stock/transfer?bin=${r.bin.id}`} className="block rounded-lg px-3 py-2 hover:bg-muted">
                                  Transfer stock
                                </Link>
                              ) : null}
                              {can('counts.count') || can('counts.manage') ? (
                                <Link href="/in-stock/cycle-count" className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-muted">
                                  <ClipboardList size={14} /> Start count
                                </Link>
                              ) : null}
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                    {!d.items.length ? (
                      <tr>
                        <td colSpan={9} className="px-4 py-12 text-center text-ink-3">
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
      </section>
    </div>
  );
}
