'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useMemo, useState} from 'react';
import {Ban, Box, CircleCheck, CircleX, ClipboardList, Download, Eye, Filter, FlaskConical, Layers, MapPin, MoreVertical, Pencil, Plus, RefreshCw, ScanLine, Search, Timer, Warehouse} from 'lucide-react';
import {ColorDonut, LineArea} from '@/components/charts';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {FilterBox, InvBtn, InvHeader, InvKpi, InvTabs, Pill} from '@/components/inventory/InvKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {downloadCsv, inventoryStockRepository, type PhysicalRow, type QcStatus, type StockStatus} from '@/repositories/inventory-stock.repository';
import {toast} from '@/store';
import type {StatusTone} from '@/types';

const QC: Record<QcStatus, {cls: string; icon: typeof CircleCheck}> = {
  Passed: {cls: 'text-green', icon: CircleCheck},
  'In Progress': {cls: 'text-orange', icon: Timer},
  Failed: {cls: 'text-red', icon: CircleX},
};
const ST_TONE: Record<StockStatus, StatusTone> = {Available: 'green', 'QC Hold': 'amber', Blocked: 'red'};
const loc = (r: PhysicalRow) => `${r.warehouse} › ${r.zone} › ${r.rack} › ${r.bin}`;

export default function PhysicalStockPage() {
  const router = useRouter();
  const res = useResource(inventoryStockRepository.physical);
  const d = res.data;
  const [wh, setWh] = useState('All Warehouses');
  const [zone, setZone] = useState('All Zones');
  const [bin, setBin] = useState('All Locations');
  const [status, setStatus] = useState('All Status');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const [edits, setEdits] = useState<Record<string, number>>({});
  const [edit, setEdit] = useState<{sku: string; qty: string} | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [error, setError] = useState('');

  const all = useMemo(() => (d?.rows ?? []).map(r => (edits[r.sku] !== undefined ? {...r, qty: edits[r.sku]!} : r)), [d, edits]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return all.filter(
      r =>
        (wh === 'All Warehouses' || r.warehouse === wh) &&
        (zone === 'All Zones' || r.zone === zone) &&
        (bin === 'All Locations' || loc(r) === bin) &&
        (status === 'All Status' || r.status === status) &&
        (!s || `${r.name} ${r.sku} ${r.batch}`.toLowerCase().includes(s)),
    );
  }, [all, wh, zone, bin, status, q]);

  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const uniq = (f: (r: PhysicalRow) => string) => [...new Set(d.rows.map(f))].sort();
  const allSel = rows.length > 0 && rows.every(r => sel.includes(r.sku));
  const k = d.kpis;
  const openEdit = (sku?: string) => {
    const r = all.find(x => x.sku === sku) ?? all[0]!;
    setError('');
    setEdit({sku: r.sku, qty: String(r.qty)});
  };
  const saveEdit = () => {
    if (!edit) return;
    const n = Number(edit.qty);
    if (!Number.isFinite(n) || n < 0) return setError('Enter a valid physical quantity (0 or more).');
    const r = all.find(x => x.sku === edit.sku)!;
    setEdits(e => ({...e, [edit.sku]: n}));
    setEdit(null);
    toast.success('Physical stock updated', `${r.name}: ${fmt(r.qty)} → ${fmt(n)} ${r.uom}`);
  };
  const exportRows = () => {
    downloadCsv('physical-stock.csv', [['SKU', 'Item', 'Batch', 'Location', 'Physical Qty', 'UOM', 'QC Status', 'Stock Status', 'Last Counted'], ...rows.map(r => [r.sku, r.name, r.batch, loc(r), r.qty, r.uom, r.qc, r.status, r.counted])]);
    toast.success('Export ready', `${rows.length} items downloaded as CSV.`);
  };
  const resetFilters = () => {
    setWh('All Warehouses');
    setZone('All Zones');
    setBin('All Locations');
    setStatus('All Status');
    setQ('');
    toast.info('Filters cleared', 'Showing all physical stock items.');
  };

  return (
    <div className="rise space-y-5">
      <InvHeader
        icon={<Box size={22} />}
        title="Physical Stock"
        subtitle="Real-time on-hand inventory across warehouses, zones and locations."
        actions={
          <>
            <InvBtn href="/in-stock/cycle-count/scan">
              <ScanLine size={16} className="text-brand" /> Scan &amp; Count
            </InvBtn>
            <InvBtn onClick={() => openEdit()}>
              <RefreshCw size={16} className="text-brand" /> Update Stock
            </InvBtn>
            <InvBtn variant="orange" href="/in-stock/adjustment">
              <Plus size={16} /> Add Adjustment
            </InvBtn>
          </>
        }
      />
      <InvTabs />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <InvKpi label="Total Physical Stock" value={fmt(k.total)} unit="Units" icon={<Box size={20} />} tone="orange" hint={<><span className="font-semibold text-green">^ {k.delta}</span> vs. last count</>} />
        <InvKpi label="Available Stock" value={fmt(k.available)} unit="Units" icon={<CircleCheck size={20} />} tone="green" hint={`${((k.available / k.total) * 100).toFixed(1)}% of total`} />
        <InvKpi label="QC Hold Stock" value={fmt(k.qcHold)} unit="Units" icon={<FlaskConical size={20} />} tone="amber" hint={`${((k.qcHold / k.total) * 100).toFixed(1)}% of total`} />
        <InvKpi label="Blocked Stock" value={fmt(k.blocked)} unit="Units" icon={<Ban size={20} />} tone="red" hint={`${((k.blocked / k.total) * 100).toFixed(1)}% of total`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[1fr_1.25fr_0.75fr]">
        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
          <h2 className="text-[1.02rem] font-semibold">Stock by Warehouse</h2>
          <div className="mt-4 flex flex-wrap items-center gap-5">
            <ColorDonut parts={d.byWarehouse} center="12.48L" sub="Units" size={130} thickness={22} />
            <ul className="min-w-[150px] flex-1 space-y-3 text-[0.84rem]">
              {d.byWarehouse.map(w => (
                <li key={w.label}>
                  <button type="button" onClick={() => setWh(w.label.split(' ')[0]!)} className="flex w-full items-center gap-2 text-left hover:text-brand">
                    <span className="size-2.5 rounded-sm" style={{background: w.color}} />
                    <span className="flex-1 text-ink-2">{w.label}</span>
                    <b>{w.value}%</b>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center gap-2">
            <h2 className="flex-1 text-[1.02rem] font-semibold">Stock Trend (Physical Count)</h2>
            <span className="rounded-md bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] px-2 py-1 text-[0.72rem] font-bold text-white">12.48L</span>
          </div>
          <div className="mt-3">
            <LineArea data={d.trend} yTicks={[10, 10.5, 11, 11.5, 12, 12.5]} format={v => `${v.toFixed(1)}L`} tone="orange" height={190} width={520} />
          </div>
        </section>
        <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card lg:col-span-2 xl:col-span-1">
          <h2 className="text-[1.02rem] font-semibold">Stock by Status</h2>
          <div className="mt-5 space-y-5">
            {d.byStatus.map(s => (
              <button key={s.label} type="button" onClick={() => setStatus(s.label)} className="block w-full text-left">
                <span className="flex justify-between text-[0.86rem]">
                  <span>{s.label}</span>
                  <b>{s.pct}%</b>
                </span>
                <span className="mt-2 block h-2 rounded-full bg-track">
                  <span className="block h-full rounded-full" style={{width: `${Math.max(s.pct, 5)}%`, background: s.color}} />
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <FilterBox label="Warehouse" value={wh} options={['All Warehouses', ...uniq(r => r.warehouse)]} onChange={setWh} icon={<MapPin size={15} />} className="flex-1" />
        <FilterBox label="Zone" value={zone} options={['All Zones', ...uniq(r => r.zone)]} onChange={setZone} icon={<Warehouse size={15} />} className="flex-1" />
        <FilterBox label="Location" value={bin} options={['All Locations', ...uniq(loc)]} onChange={setBin} icon={<MapPin size={15} />} className="flex-1" />
        <FilterBox label="Stock Status" value={status} options={['All Status', 'Available', 'QC Hold', 'Blocked']} onChange={setStatus} icon={<Layers size={15} />} className="flex-1" />
        <button type="button" aria-label="Clear filters" title="Clear filters" onClick={resetFilters} className="grid size-12 place-items-center rounded-xl border border-line bg-surface text-ink-2 shadow-card hover:text-brand">
          <Filter size={17} />
        </button>
        <label className="flex h-12 min-w-[240px] flex-[1.4] items-center gap-2 rounded-xl border border-line bg-surface px-3.5 shadow-card">
          <Search size={16} className="text-ink-3" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by SKU, Item or Batch..." className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none placeholder:text-ink-3" />
        </label>
      </div>

      <section className="rounded-[18px] border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-center gap-2.5 p-5">
          <h2 className="flex-1 text-[1.02rem] font-semibold">
            Item-wise Physical Stock <span className="text-[0.84rem] font-normal text-ink-3">({fmt(d.totalItems)} Items)</span>
          </h2>
          <InvBtn
            className="h-9"
            onClick={() => {
              if (sel.length) toast.success('Bulk count started', `${sel.length} item(s) queued for cycle count.`);
              router.push('/in-stock/cycle-count');
            }}>
            <ClipboardList size={15} className="text-brand" /> Bulk Count
          </InvBtn>
          <InvBtn className="h-9" onClick={exportRows}>
            <Download size={15} /> Export
          </InvBtn>
          <div className="relative">
            <InvBtn className="h-9 px-2.5" onClick={() => setMenu(m => (m === 'head' ? null : 'head'))}>
              <MoreVertical size={16} />
            </InvBtn>
            {menu === 'head' ? (
              <div className="absolute top-11 right-0 z-20 w-48 overflow-hidden rounded-xl border border-line bg-surface py-1 text-[0.84rem] shadow-pop">
                <button type="button" className="block w-full px-3.5 py-2 text-left hover:bg-muted" onClick={() => router.push('/in-stock/reconciliation')}>Reconcile with accounting</button>
                <button type="button" className="block w-full px-3.5 py-2 text-left hover:bg-muted" onClick={() => router.push('/in-stock/locations')}>Storage locations</button>
                <button type="button" className="block w-full px-3.5 py-2 text-left hover:bg-muted" onClick={() => { setMenu(null); window.print(); }}>Print list</button>
              </div>
            ) : null}
          </div>
        </div>
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[1040px] text-left">
            <thead className="bg-table-head text-[0.78rem] font-semibold text-ink-2">
              <tr>
                <th className="w-12 px-5 py-3"><input type="checkbox" aria-label="Select all" checked={allSel} onChange={() => setSel(allSel ? [] : rows.map(r => r.sku))} className="size-4 accent-[#ff5a14]" /></th>
                <th className="px-3 py-3">Item / SKU</th>
                <th className="px-3 py-3">Batch No.</th>
                <th className="px-3 py-3">Location</th>
                <th className="px-3 py-3 text-right">Physical<br />Qty</th>
                <th className="px-3 py-3">UOM</th>
                <th className="px-3 py-3">QC Status</th>
                <th className="px-3 py-3">Stock Status</th>
                <th className="px-3 py-3">Last<br />Counted</th>
                <th className="px-3 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="text-[0.86rem] [&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-0">
              {rows.map(r => {
                const Q = QC[r.qc];
                const href = `/in-stock/physical/${encodeURIComponent(r.sku)}`;
                return (
                  <tr key={r.sku} className="hover:bg-surface-2">
                    <td className="px-5 py-3.5"><input type="checkbox" aria-label={`Select ${r.name}`} checked={sel.includes(r.sku)} onChange={() => setSel(s => (s.includes(r.sku) ? s.filter(x => x !== r.sku) : [...s, r.sku]))} className="size-4 accent-[#ff5a14]" /></td>
                    <td className="px-3 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg text-[1.05rem]', r.tint)}>{r.emoji}</span>
                        <div>
                          <Link href={href} className="font-semibold hover:text-brand">{r.name}</Link>
                          <p className="text-[0.76rem] text-ink-3">SKU: {r.sku}</p>
                        </div>
                      </div>
                    </td>
                    <td className="max-w-[90px] px-3 py-3.5">{r.batch}</td>
                    <td className="px-3 py-3.5">
                      <span className="flex items-start gap-1.5">
                        <MapPin size={14} className="mt-0.5 shrink-0 text-orange" />
                        <span className="max-w-[120px]">{loc(r)}</span>
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-right font-semibold">{fmt(r.qty)}</td>
                    <td className="px-3 py-3.5 text-ink-2">{r.uom}</td>
                    <td className="px-3 py-3.5">
                      <span className={cn('inline-flex items-center gap-1.5 font-medium', Q.cls)}>
                        <Q.icon size={14} /> {r.qc}
                      </span>
                    </td>
                    <td className="px-3 py-3.5"><Pill tone={ST_TONE[r.status]} className="rounded-md">{r.status}</Pill></td>
                    <td className="px-3 py-3.5 text-ink-2">{r.counted}</td>
                    <td className="relative px-3 py-3.5">
                      <div className="flex items-center justify-center gap-1 text-ink-3">
                        <Link href={href} aria-label={`View ${r.name}`} className="grid size-7 place-items-center rounded-md hover:bg-muted hover:text-brand"><Eye size={16} /></Link>
                        <button type="button" aria-label={`Edit ${r.name}`} onClick={() => openEdit(r.sku)} className="grid size-7 place-items-center rounded-md hover:bg-muted hover:text-brand"><Pencil size={15} /></button>
                        <button type="button" aria-label={`More for ${r.name}`} onClick={() => setMenu(m => (m === r.sku ? null : r.sku))} className="grid size-7 place-items-center rounded-md hover:bg-muted hover:text-ink"><MoreVertical size={16} /></button>
                      </div>
                      {menu === r.sku ? (
                        <div className="absolute top-12 right-3 z-20 w-44 overflow-hidden rounded-xl border border-line bg-surface py-1 text-[0.84rem] shadow-pop">
                          {[
                            {label: 'Batch traceability', href: `/in-stock/batch/${encodeURIComponent(r.batch)}`},
                            {label: 'Adjust stock', href: '/in-stock/adjustment'},
                            {label: 'Transfer stock', href: '/in-stock/transfer'},
                            {label: 'Start count', href: '/in-stock/cycle-count/scan'},
                          ].map(m => (
                            <button key={m.label} type="button" onClick={() => router.push(m.href)} className="block w-full px-3.5 py-2 text-left hover:bg-muted">{m.label}</button>
                          ))}
                        </div>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
              {!rows.length ? (
                <tr>
                  <td colSpan={10} className="px-5 py-10 text-center text-ink-3">
                    No items match these filters. <button type="button" onClick={resetFilters} className="font-semibold text-brand">Clear filters</button>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <FieldModal open={!!edit} title="Update Stock" sub="Record the latest physical count for an item." primary="Update Stock" onPrimary={saveEdit} onClose={() => setEdit(null)} error={error}>
        {edit ? (
          <>
            <FlowField label="Item" required>
              <select value={edit.sku} onChange={e => setEdit({sku: e.target.value, qty: String(all.find(x => x.sku === e.target.value)!.qty)})} className={fieldCls}>
                {all.map(r => (
                  <option key={r.sku} value={r.sku}>{`${r.name} · ${r.sku}`}</option>
                ))}
              </select>
            </FlowField>
            <FlowField label={`Physical Quantity (${all.find(x => x.sku === edit.sku)?.uom ?? ''})`} required>
              <input type="number" min={0} value={edit.qty} onChange={e => setEdit({...edit, qty: e.target.value})} className={fieldCls} autoFocus />
            </FlowField>
          </>
        ) : null}
      </FieldModal>
    </div>
  );
}
