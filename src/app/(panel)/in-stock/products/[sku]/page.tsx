'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useMemo, useState} from 'react';
import {CircleCheck, ClipboardCheck, Download, Lock, Search, SlidersHorizontal, TriangleAlert} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, nf, useDashScope} from '@/components/dashboard/useDash';
import {productHref, recordHref} from '@/components/stock/StockShell';
import {PageHead} from '@/components/ui/PageHead';
import {cn} from '@/lib/hooks';
import {resolveVariant, stockRepository as S, type ProductBatch} from '@/repositories/stock.repository';
import {toast} from '@/store';

type BatchState = 'In-stock' | 'Near expiry' | 'Expired' | 'No expiry';
const stateOf = (b: ProductBatch): BatchState => {
  if (!b.expiryDate) return 'No expiry';
  const days = (new Date(b.expiryDate).getTime() - Date.now()) / 864e5;
  return days < 0 ? 'Expired' : days < 120 ? 'Near expiry' : 'In-stock';
};
const DOT: Record<BatchState, string> = {'In-stock': 'bg-brand', 'Near expiry': 'bg-amber', Expired: 'bg-red', 'No expiry': 'bg-ink-3'};

/** Batches of one SKU (stock/products/{variantId}/batches + kpis). The list is the whole set (FEFO), so search and the expiry filter run here. */
export default function SkuBatchesPage() {
  const {sku} = useParams<{sku: string}>();
  const raw = decodeURIComponent(sku);
  const v = useLoad(sig => resolveVariant(raw, {signal: sig}), [raw]);
  return (
    <Block s={v} h="h-96">
      {id => (id ? <Batches variantId={id} /> : <p className="rounded-xl bg-muted px-4 py-10 text-center text-ink-3">No product found for “{raw}”.</p>)}
    </Block>
  );
}

function Batches({variantId}: {variantId: string}) {
  const {warehouseId} = useDashScope();
  const [q, setQ] = useState('');
  const [only, setOnly] = useState<'all' | BatchState>('all');
  const [busy, setBusy] = useState(false);
  const head = useLoad(sig => S.product(variantId, {signal: sig}), [variantId]);
  const kpis = useLoad(sig => S.productKpis(variantId, warehouseId, {signal: sig}), [variantId, warehouseId]);
  const res = useLoad(sig => S.productBatches(variantId, warehouseId, {signal: sig}), [variantId, warehouseId]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (res.data ?? []).filter(b => (only === 'all' || stateOf(b) === only) && (!s || `${b.batchNo} ${b.mfgDate ?? ''} ${b.warehouse.code ?? ''}`.toLowerCase().includes(s)));
  }, [res.data, q, only]);
  const k = kpis.data;
  const tiles = [
    {label: 'Aggregate Stock', value: k?.onHand, icon: ClipboardCheck, cls: 'bg-orange-soft text-brand'},
    {label: 'Available for Pick', value: k?.available, icon: CircleCheck, cls: 'bg-green-soft text-green'},
    {label: 'Reserved Stock', value: k?.reserved, icon: Lock, cls: 'bg-blue-soft text-blue'},
    {label: 'On Hold / QC', value: k ? k.onHold : undefined, icon: TriangleAlert, cls: 'bg-amber-soft text-amber'},
  ];
  const exportCsv = async () => {
    if (!head.data) return;
    setBusy(true);
    try {
      saveFile(await S.recordsCsv({q: head.data.sku, warehouseId}), `batches-${head.data.sku}.csv`);
    } catch (e) {
      toast.error('Export failed', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHead back={{href: productHref(variantId), label: 'Back to product details'}} title={head.data ? `${head.data.name} · batches` : 'Batches'} subtitle={head.data ? `${head.data.sku} · ${head.data.packLabel} · ${head.data.brand.name ?? ''}` : ''} />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {tiles.map(t => (
          <div key={t.label} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card">
            <span className={cn('grid size-11 place-items-center rounded-xl', t.cls)}>
              <t.icon size={20} />
            </span>
            <span>
              <span className="block text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">{t.label}</span>
              <span className="text-[1.25rem] font-bold">{kpis.status === 'loading' ? '…' : nf(t.value)}</span> <span className="text-[0.8rem] text-ink-3">Qty</span>
            </span>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-center gap-3 p-3">
          <label className="flex h-11 min-w-0 flex-[1_1_260px] items-center gap-3 rounded-xl bg-surface-2 px-4 sm:max-w-md">
            <Search size={18} className="text-ink-2" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search batch no., mfg date, warehouse..." aria-label="Search batches" className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none" />
          </label>
          <span className="flex-1" />
          <label className="relative inline-flex h-10 items-center gap-2 rounded-xl bg-surface-2 px-3 text-[0.86rem] font-semibold">
            <SlidersHorizontal size={16} />
            <select value={only} onChange={e => setOnly(e.target.value as typeof only)} aria-label="Filter status" className="cursor-pointer bg-transparent outline-none">
              <option value="all">Filter Status</option>
              <option>In-stock</option>
              <option>Near expiry</option>
              <option>Expired</option>
              <option>No expiry</option>
            </select>
          </label>
          <button onClick={exportCsv} disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-xl bg-surface-2 px-3 text-[0.86rem] font-semibold disabled:opacity-50">
            <Download size={16} /> Export CSV
          </button>
        </div>
        <Block s={res} h="h-64" className="m-3">
          {() => (
            <div className="thin-scroll overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-[0.9rem]">
                <thead className="bg-table-head text-[0.74rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
                  <tr>
                    <th className="px-5 py-4">Batch No.</th>
                    <th className="px-4 py-4">Warehouse · Bin</th>
                    <th className="px-4 py-4">Mfg. Date</th>
                    <th className="px-4 py-4">Expiry Date</th>
                    <th className="px-4 py-4 text-right">Total Qty</th>
                    <th className="px-4 py-4 text-right">Available Qty</th>
                    <th className="px-4 py-4 text-right">Reserved Qty</th>
                    <th className="px-4 py-4 text-center">Quality</th>
                    <th className="px-4 py-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map(b => {
                    const st = stateOf(b);
                    return (
                      <tr key={`${b.batchId}${b.warehouse.id}`} className="hover:bg-surface-2">
                        <td className="px-5 py-4">
                          <span className="flex items-center gap-2.5 font-semibold" title={st}>
                            <span className={cn('size-2 rounded-full', DOT[st])} />
                            {b.batchNo}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          {b.warehouse.code ?? b.warehouse.name} · {b.bin?.code ?? '—'}
                        </td>
                        <td className="px-4 py-4">{b.mfgDate ?? '—'}</td>
                        <td className="px-4 py-4">{b.expiryDate ?? (b.isOpening ? 'Opening stock' : '—')}</td>
                        <td className="px-4 py-4 text-right font-semibold">{nf(b.onHand)}</td>
                        <td className="px-4 py-4 text-right text-green">{nf(b.available)}</td>
                        <td className="px-4 py-4 text-right">{nf(b.reserved)}</td>
                        <td className="px-4 py-4 text-center">{b.quality.label}</td>
                        <td className="px-4 py-4 text-center">
                          <Link href={recordHref(b.batchId)} className="font-semibold text-brand hover:underline">
                            Traceability
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                  {!rows.length ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-ink-3">
                        No batches match.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          )}
        </Block>
      </section>
    </div>
  );
}
