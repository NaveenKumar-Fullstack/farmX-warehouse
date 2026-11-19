'use client';
import {useParams} from 'next/navigation';
import {useMemo, useState} from 'react';
import QRCode from 'qrcode';
import {ChevronLeft, ChevronRight, CircleCheck, ClipboardCheck, Download, Lock, ScanQrCode, Search, SlidersHorizontal, Trash2, TriangleAlert} from 'lucide-react';
import {ConfirmDialog} from '@/components/gate/GateDialogs';
import {IconBtn} from '@/components/gate/GateParts';
import {PageHead} from '@/components/ui/PageHead';
import {EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {printHtml} from '@/lib/pdf';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {Batch} from '@/types';

const dmy = (iso: string) => new Date(iso).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'}).replace(/ /g, '-');
type BatchState = 'In-stock' | 'Near expiry' | 'Expired';
const stateOf = (b: Batch): BatchState => {
  const days = (new Date(b.exp).getTime() - Date.now()) / 864e5;
  return days < 0 ? 'Expired' : days < 120 ? 'Near expiry' : 'In-stock';
};

export default function BatchDetailsPage() {
  const {sku} = useParams<{sku: string}>();
  const code = decodeURIComponent(sku);
  const res = useResource(() => warehouseRepository.inventory.batches(code), [code]);
  const [q, setQ] = useState('');
  const [only, setOnly] = useState<'all' | BatchState>('all');
  const [del, setDel] = useState<Batch | null>(null);
  const [busy, setBusy] = useState(false);
  const d = res.data;

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (d?.batches ?? []).filter(b => (only === 'all' || stateOf(b) === only) && (!n || `${b.batch} ${b.mfg} ${dmy(b.mfg)} ${dmy(b.exp)}`.toLowerCase().includes(n)));
  }, [d, q, only]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const s = d.sku;
  const sum = (k: keyof Pick<Batch, 'total' | 'available' | 'reserved' | 'hold'>) => rows.reduce((t, b) => t + b[k], 0);

  const exportCsv = () => {
    const csv = [['Batch', 'MFG', 'EXP', 'Total', 'Available', 'Reserved', 'On hold', 'Status'], ...rows.map(b => [b.batch, b.mfg, b.exp, b.total, b.available, b.reserved, b.hold, stateOf(b)])].map(l => l.join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}));
    Object.assign(document.createElement('a'), {href: url, download: `farmx-${s.sku}-batches.csv`}).click();
    URL.revokeObjectURL(url);
  };
  const printLabels = async () => {
    const labels = await Promise.all(
      rows.map(async b => {
        const svg = await QRCode.toString(JSON.stringify({sku: s.sku, batch: b.batch, exp: b.exp}), {type: 'svg', margin: 0});
        return `<div class="lbl"><div class="qr">${svg}</div><div><b>${s.sku}</b><br>${s.name}<br>Batch ${b.batch}<br>MFG ${dmy(b.mfg)} · EXP ${dmy(b.exp)}<br>Qty ${fmt(b.total)}</div></div>`;
      }),
    );
    if (!printHtml(`${s.sku} batch labels`, `<div class="grid">${labels.join('')}</div>`, '.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}.lbl{display:flex;gap:10px;border:1px dashed #9ca3af;border-radius:6px;padding:8px;font-size:10px;line-height:1.4}.qr{width:84px;height:84px}.qr svg{width:100%;height:100%}'))
      toast.error('Pop-up blocked', 'Allow pop-ups to print labels.');
  };

  const kpis = [
    {label: 'Aggregate Stock', value: s.total, icon: ClipboardCheck, cls: 'bg-blue-soft text-brand'},
    {label: 'Available for Pick', value: s.available, icon: CircleCheck, cls: 'bg-blue-soft text-ink'},
    {label: 'Reserved Stock', value: s.reserved, icon: Lock, cls: 'bg-orange-soft text-[#c2410c]'},
    {label: 'On Hold / QC', value: s.hold, icon: TriangleAlert, cls: 'bg-red-soft text-red'},
  ];

  return (
    <div className="rise space-y-5">
      <PageHead
        back={{href: '/in-stock/products', label: 'Back to product details'}}
        title={`Batch Details – ${s.sku}`}
        badge={<span className="rounded-full bg-blue-soft px-3 py-1 text-[0.76rem] font-semibold tracking-wider uppercase">{s.name}</span>}>
        <div className="flex gap-2 rounded-2xl bg-surface p-2 shadow-card">
          <span className="rounded-xl bg-surface-2 px-3 py-2 text-[0.76rem] font-semibold tracking-wider text-ink-2 uppercase">
            Total batches: <b className="text-[1rem] text-ink">{d.batches.length}</b>
          </span>
          <span className="rounded-xl bg-surface-2 px-3 py-2 text-[0.76rem] font-semibold tracking-wider text-ink-2 uppercase">
            Active volume: <b className="text-[1rem] text-brand">{fmt(s.total)}</b> <span className="normal-case">{s.uom}</span>
          </span>
        </div>
      </PageHead>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {kpis.map(k => (
          <div key={k.label} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
            <span className={cn('grid size-11 place-items-center rounded-xl', k.cls)}>
              <k.icon size={20} />
            </span>
            <span>
              <span className="block text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">{k.label}</span>
              <span className="text-[1.25rem] font-bold">{fmt(k.value)}</span> <span className="text-[0.8rem] text-ink-3">Qty</span>
            </span>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-center gap-3 p-3">
          <label className="flex h-11 min-w-0 flex-[1_1_260px] items-center gap-3 rounded-xl bg-surface-2 px-4 sm:max-w-md">
            <Search size={18} className="text-ink-2" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search Batch ID, MFG Date..." aria-label="Search batches" className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none" />
          </label>
          <span className="flex-1" />
          <label className="relative inline-flex h-10 items-center gap-2 rounded-xl bg-surface-2 px-3 text-[0.86rem] font-semibold">
            <SlidersHorizontal size={16} />
            <select value={only} onChange={e => setOnly(e.target.value as typeof only)} aria-label="Filter status" className="cursor-pointer bg-transparent outline-none">
              <option value="all">Filter Status</option>
              <option>In-stock</option>
              <option>Near expiry</option>
              <option>Expired</option>
            </select>
          </label>
          <button onClick={exportCsv} className="inline-flex h-10 items-center gap-2 rounded-xl bg-surface-2 px-3 text-[0.86rem] font-semibold">
            <Download size={16} /> Export CSV
          </button>
          <button onClick={printLabels} disabled={!rows.length} className="brand-gradient inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[0.86rem] font-semibold text-white disabled:opacity-50">
            <ScanQrCode size={16} /> Print All Labels
          </button>
        </div>
        {rows.length ? (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-[0.9rem]">
              <thead className="bg-table-head text-[0.74rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
                <tr>
                  <th className="px-5 py-4">Batch No.</th>
                  <th className="px-4 py-4">Mfg. Date</th>
                  <th className="px-4 py-4">Expiry Date</th>
                  <th className="px-4 py-4 text-right">Total Qty</th>
                  <th className="px-4 py-4 text-right">Available Qty</th>
                  <th className="px-4 py-4 text-right">Reserved Qty</th>
                  <th className="px-4 py-4 text-right">On Hold</th>
                  <th className="px-4 py-4 text-center">Status</th>
                  <th className="px-4 py-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(b => {
                  const st = stateOf(b);
                  return (
                    <tr key={b.batch} className="hover:bg-surface-2">
                      <td className="px-5 py-4">
                        <span className="flex items-center gap-2.5 text-[1rem] font-semibold">
                          <span className={cn('size-2 rounded-full', st === 'In-stock' ? 'bg-brand' : st === 'Near expiry' ? 'bg-amber' : 'bg-red')} />
                          {b.batch}
                        </span>
                      </td>
                      <td className="px-4 py-4">{dmy(b.mfg)}</td>
                      <td className={cn('px-4 py-4', st !== 'In-stock' && 'font-semibold text-red')}>{dmy(b.exp)}</td>
                      <td className="px-4 py-4 text-right font-bold">{fmt(b.total)}</td>
                      <td className="px-4 py-4 text-right font-semibold text-blue">{fmt(b.available)}</td>
                      <td className="px-4 py-4 text-right">{fmt(b.reserved)}</td>
                      <td className="px-4 py-4 text-right">{fmt(b.hold)}</td>
                      <td className="px-4 py-4 text-center">
                        <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.78rem] font-semibold', st === 'In-stock' ? 'bg-muted' : st === 'Near expiry' ? 'bg-amber-soft text-[#b45309] dark:text-amber' : 'bg-red-soft text-red')}>
                          <span className={cn('size-1.5 rounded-full', st === 'In-stock' ? 'bg-brand' : 'bg-current')} /> {st}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="flex justify-center">
                          <IconBtn label={`Delete batch ${b.batch}`} onClick={() => setDel(b)} tone="red">
                            <Trash2 size={16} />
                          </IconBtn>
                        </span>
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-blue-soft/50 text-[1rem]">
                  <td colSpan={3} className="px-5 py-4 font-semibold">
                    Total Quantity Across Batches
                  </td>
                  <td className="px-4 py-4 text-right font-bold text-red">{fmt(sum('total'))}</td>
                  <td className="px-4 py-4 text-right font-bold text-blue">{fmt(sum('available'))}</td>
                  <td className="px-4 py-4 text-right font-bold">{fmt(sum('reserved'))}</td>
                  <td className="px-4 py-4 text-right font-bold text-red">{fmt(sum('hold'))}</td>
                  <td colSpan={2} className="px-4 py-4 text-center text-[0.76rem] font-semibold tracking-wider text-ink-2 uppercase">
                    {rows.length} valid batches
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No batches" body={d.batches.length ? 'Nothing matches this filter.' : 'This SKU has no stock on hand.'} />
        )}
        <div className="flex flex-wrap items-center gap-3 px-5 py-4 text-[0.84rem] text-ink-2">
          <p className="flex-1">
            Showing 1 to {rows.length} of {d.batches.length} batches <span className="mx-1">•</span> Storage Node: {s.storage}
          </p>
          <span className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-lg bg-surface-2 opacity-40">
              <ChevronLeft size={16} />
            </span>
            <span className="brand-gradient grid size-9 place-items-center rounded-lg font-semibold text-white">1</span>
            <span className="grid size-9 place-items-center rounded-lg bg-surface-2 opacity-40">
              <ChevronRight size={16} />
            </span>
          </span>
        </div>
      </section>

      <ConfirmDialog
        open={!!del}
        busy={busy}
        title={`Delete batch ${del?.batch ?? ''}?`}
        body={`${fmt(del?.total ?? 0)} ${s.uom.toLowerCase()} will be written off from ${s.sku}.`}
        onCancel={() => setDel(null)}
        onConfirm={async () => {
          if (!del) return;
          setBusy(true);
          try {
            await warehouseRepository.inventory.deleteBatch(s.sku, del.batch);
            toast.success('Batch deleted', del.batch);
            res.retry();
          } catch (e) {
            toast.error('Cannot delete batch', (e as Error).message);
          } finally {
            setBusy(false);
            setDel(null);
          }
        }}
      />
    </div>
  );
}
