'use client';
import Link from 'next/link';
import {useMemo, useState} from 'react';
import {ChevronDown, FileText, Info, Lock, ReceiptText, RotateCcw, Search, SlidersHorizontal, Trash2} from 'lucide-react';
import {ConfirmDialog} from '@/components/gate/GateDialogs';
import {IconBtn} from '@/components/gate/GateParts';
import {ItemIcon} from '@/components/receiving/RecvParts';
import {Modal} from '@/components/ui/Modal';
import {PageHead} from '@/components/ui/PageHead';
import {Button, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {Reservation} from '@/types';

export default function ReservedStockPage() {
  const res = useResource(warehouseRepository.inventory.reservations);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [minQty, setMinQty] = useState(0);
  const [filters, setFilters] = useState(false);
  const [release, setRelease] = useState<Reservation | null>(null);
  const [policy, setPolicy] = useState(false);
  const [busy, setBusy] = useState(false);
  const d = res.data;

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (d?.rows ?? []).filter(r => (cat === 'all' || r.category === cat) && r.qty >= minQty && (!n || `${r.sku} ${r.name} ${r.so} ${r.customer}`.toLowerCase().includes(n)));
  }, [d, q, cat, minQty]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const totalQty = d.rows.reduce((t, r) => t + r.qty, 0);
  const sos = new Set(d.rows.map(r => r.so)).size;

  return (
    <div className="rise space-y-5">
      <PageHead
        back={{href: '/in-stock/products', label: 'Back to product details'}}
        title="Reserved Stock"
        badge={<span className="rounded-md bg-orange-soft px-2 py-0.5 text-[0.78rem] font-semibold text-[#c2410c] dark:text-orange">Stage W4.05</span>}
        subtitle="Live warehouse reservations earmarked for pending outbound dispatch, pick-lists, and verified sales orders.">
        <div className="flex gap-3">
          <div className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3 shadow-card">
            <span className="grid size-11 place-items-center rounded-xl bg-orange-soft text-red">
              <Lock size={20} />
            </span>
            <span>
              <span className="block text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">Total reserved</span>
              <span className="text-[1.25rem] font-bold">{fmt(totalQty)}</span> <span className="text-[0.84rem] text-ink-2">Units</span>
            </span>
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3 shadow-card">
            <span className="grid size-11 place-items-center rounded-xl bg-blue-soft text-blue">
              <ReceiptText size={20} />
            </span>
            <span>
              <span className="block text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">Linked SOs</span>
              <span className="text-[1.25rem] font-bold">{sos}</span> <span className="text-[0.84rem] text-ink-2">Orders</span>
            </span>
          </div>
        </div>
      </PageHead>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-center gap-3 p-3">
          <label className="flex h-11 min-w-0 flex-[1_1_260px] items-center gap-3 rounded-xl bg-surface-2 px-4">
            <Search size={18} className="text-ink-2" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by SKU or Product..." aria-label="Search reservations" className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none" />
          </label>
          <label className="relative flex h-11 items-center rounded-xl bg-surface-2">
            <select value={cat} onChange={e => setCat(e.target.value)} aria-label="Category" className="h-full min-w-44 cursor-pointer appearance-none bg-transparent pr-9 pl-4 text-[0.88rem] font-semibold outline-none">
              <option value="all">Category: All</option>
              {d.categories.map(c => (
                <option key={c} value={c}>
                  Category: {c}
                </option>
              ))}
            </select>
            <ChevronDown size={16} className="pointer-events-none absolute right-3 text-ink-2" />
          </label>
          <span className="flex-1" />
          <button onClick={() => (setQ(''), setCat('all'), setMinQty(0))} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-soft px-4 text-[0.88rem] font-semibold">
            <RotateCcw size={15} /> Reset
          </button>
          <div className="relative">
            <button onClick={() => setFilters(f => !f)} aria-expanded={filters} className={cn('inline-flex h-10 items-center gap-2 rounded-xl bg-surface-2 px-4 text-[0.88rem] font-semibold', minQty > 0 && 'text-brand')}>
              <SlidersHorizontal size={16} /> Filters
            </button>
            {filters ? (
              <div className="pop-in absolute right-0 z-20 mt-2 w-60 rounded-2xl border border-line bg-surface p-4 shadow-pop">
                <label className="block text-[0.84rem] font-semibold">
                  Minimum reserved qty: {minQty}
                  <input type="range" min={0} max={500} step={50} value={minQty} onChange={e => setMinQty(Number(e.target.value))} className="mt-2 w-full accent-[var(--brand)]" />
                </label>
              </div>
            ) : null}
          </div>
        </div>
        {rows.length ? (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[0.9rem]">
              <thead className="bg-table-head text-[0.74rem] font-semibold tracking-[0.05em] text-ink-2 uppercase">
                <tr>
                  <th className="px-5 py-4 text-center">#</th>
                  <th className="px-4 py-4">SKU / Product</th>
                  <th className="px-4 py-4">Batch No.</th>
                  <th className="px-4 py-4 text-right">Reserved Qty</th>
                  <th className="px-4 py-4">Reserved For</th>
                  <th className="px-4 py-4 text-center">Status</th>
                  <th className="px-4 py-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r, i) => (
                  <tr key={r.id} className="hover:bg-surface-2">
                    <td className="px-5 py-4 text-center text-ink-3">{i + 1}</td>
                    <td className="px-4 py-4">
                      <Link href={`/in-stock/products/${encodeURIComponent(r.sku)}`} className="flex items-center gap-3 hover:text-brand">
                        <ItemIcon name={r.icon} />
                        <span>
                          <span className="block text-[1rem] font-semibold">{r.sku}</span>
                          <span className="text-[0.82rem] text-ink-2">
                            {r.name} · {r.form}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-4 py-4">
                      <span className="rounded-md bg-blue-soft px-2 py-1 font-mono text-[0.84rem] font-semibold">{r.batch}</span>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <b className="text-[1.05rem]">{fmt(r.qty)}</b> <span className="text-[0.8rem] text-ink-3">Qty</span>
                    </td>
                    <td className="px-4 py-4">
                      <span className="flex items-center gap-1.5 font-semibold text-blue">
                        <FileText size={15} /> {r.so}
                      </span>
                      <span className="text-[0.82rem] text-ink-2">{r.customer}</span>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-green-soft px-2.5 py-1 text-[0.8rem] font-semibold text-green">
                        <span className="size-1.5 rounded-full bg-green" /> Active
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span className="flex justify-center">
                        <IconBtn label={`Release ${r.so}`} onClick={() => setRelease(r)} tone="red">
                          <Trash2 size={16} />
                        </IconBtn>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title={d.rows.length ? 'No reservations match' : 'No active reservations'} body={d.rows.length ? 'Reset the filters.' : 'Stock reserved for sales orders shows here.'} />
        )}
        <div className="flex items-center gap-3 px-5 py-4 text-[0.84rem] text-ink-2">
          <p className="flex-1">
            Showing <b className="text-ink">{rows.length}</b> of <b className="text-ink">{d.rows.length}</b> active reservations
          </p>
          <span className="text-ink-3">Previous</span>
          <span className="brand-gradient grid size-8 place-items-center rounded-lg font-semibold text-white">1</span>
          <span className="text-ink-3">Next</span>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-blue-soft/60 px-5 py-4 text-[0.88rem]">
        <Info size={18} className="text-red" />
        <p className="min-w-[240px] flex-1 text-ink-2">
          Stock in <b className="text-ink">Active Reserved</b> status cannot be fulfilled for standard orders or cycle counts without explicit de-allocation or SO release from warehouse command.
        </p>
        <button onClick={() => setPolicy(true)} className="font-semibold text-brand hover:underline">
          View Allocation Policy →
        </button>
      </div>

      <ConfirmDialog
        open={!!release}
        busy={busy}
        confirm="Release"
        title={`Release ${release?.so ?? ''}?`}
        body={`${fmt(release?.qty ?? 0)} units of ${release?.sku ?? ''} (batch ${release?.batch ?? ''}) go back to available stock.`}
        onCancel={() => setRelease(null)}
        onConfirm={async () => {
          if (!release) return;
          setBusy(true);
          await warehouseRepository.inventory.release(release.id);
          setBusy(false);
          toast.success('Reservation released', `${release.so} · ${fmt(release.qty)} units available`);
          setRelease(null);
          res.retry();
        }}
      />
      <Modal open={policy} onClose={() => setPolicy(false)} label="Allocation policy" className="max-w-md p-6">
        <p className="text-[1.15rem] font-semibold">Allocation Policy</p>
        <p className="mt-2 text-[0.92rem] text-ink-2">{d.policy}</p>
        <Button className="mt-5 w-full" onClick={() => setPolicy(false)}>
          Got it
        </Button>
      </Modal>
    </div>
  );
}
