'use client';
import {useRouter} from 'next/navigation';
import {useMemo, useState} from 'react';
import {ChevronDown} from 'lucide-react';
import {OutlineBtn, Panel, StockHeader, StockTabs} from '@/components/stock/StockShell';
import {Modal} from '@/components/ui/Modal';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {RestockRequest, RestockStatus} from '@/types';

const STATUS_TONE: Record<RestockStatus, string> = {Draft: 'bg-orange-soft text-[#c2410c]', 'Pending approval': 'bg-amber-soft text-[#b45309] dark:text-amber', Approved: 'bg-green-soft text-green', Rejected: 'bg-red-soft text-red'};
const thisMonth = () => {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  return d.toISOString().slice(0, 7);
};

export default function MonthlyRestockPage() {
  const router = useRouter();
  const res = useResource(warehouseRepository.ledger.all);
  const [month, setMonth] = useState(thisMonth);
  const [vendor, setVendor] = useState('all');
  const [brand, setBrand] = useState('all');
  const [picked, setPicked] = useState<string[] | null>(null);
  const [view, setView] = useState<RestockRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const d = res.data;

  const rows = useMemo(() => (d?.records ?? []).filter(r => r.available < r.minimum && (vendor === 'all' || r.vendor === vendor) && (brand === 'all' || r.brand === brand)), [d, vendor, brand]);
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  // Default: the most urgent line (lowest available) pre-selected, as in the Figma.
  const selected = picked ?? (rows.length ? [rows.slice().sort((a, b) => b.available - a.available)[0]!.id] : []);
  const toggle = (id: string) => setPicked(selected.includes(id) ? selected.filter(x => x !== id) : [...selected, id]);
  const monthLabel = new Date(`${month}-01`).toLocaleDateString('en-IN', {month: 'long', year: 'numeric'});
  // Requests needed in the chosen month (or raised in it).
  const requests = d.requests.filter(q => q.requiredBy.slice(0, 7) === month || q.createdOn.slice(0, 7) === month);

  const decide = async (status: 'Approved' | 'Rejected') => {
    if (!view) return;
    setBusy(true);
    try {
      await warehouseRepository.ledger.decideRestock(view.id, status);
      toast.success(`Request ${status.toLowerCase()}`, view.id);
      setView(null);
      res.retry();
    } finally {
      setBusy(false);
    }
  };
  const sel = 'h-11 w-full appearance-none rounded-lg border border-line-strong bg-surface pr-9 pl-3 text-[0.9rem] outline-none focus:border-brand';

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Monthly Restock List" title="Monthly Restock List" badge="W4.07" subtitle="Review monthly stock requirements by vendor and brand." action={<OutlineBtn href="/in-stock/overview">Stock overview</OutlineBtn>} />
      <StockTabs />
      <Panel title="Monthly restock plan">
        <div className="space-y-4 px-5 pb-5">
          <div className="grid gap-4 sm:grid-cols-3 lg:max-w-3xl">
            <label className="block">
              <span className="mb-1.5 block text-[0.86rem] font-semibold">Month</span>
              <input type="month" value={month} onChange={e => setMonth(e.target.value || thisMonth())} aria-label={`Month: ${monthLabel}`} className={sel} />
            </label>
            {(
              [
                ['Vendor', vendor, setVendor, [...new Set(d.records.map(r => r.vendor))]],
                ['Brand', brand, setBrand, [...new Set(d.records.map(r => r.brand))]],
              ] as const
            ).map(([label, value, set, opts]) => (
              <label key={label} className="block">
                <span className="mb-1.5 block text-[0.86rem] font-semibold">{label}</span>
                <span className="relative block">
                  <select value={value} onChange={e => (set(e.target.value), setPicked(null))} className={sel}>
                    <option value="all">All</option>
                    {opts.map(o => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                  <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-3" />
                </span>
              </label>
            ))}
          </div>
          <p className="rounded-xl border border-green/30 bg-green-soft px-4 py-3 text-[0.88rem] text-[#166534] dark:text-green">{d.notes.restock}</p>
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                <tr>
                  <th className="px-4 py-3">Select</th>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3">Vendor / brand</th>
                  <th className="px-3 py-3">Warehouse</th>
                  <th className="px-3 py-3">Available</th>
                  <th className="px-3 py-3">Target</th>
                  <th className="px-3 py-3">Suggested</th>
                  <th className="px-3 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.length ? (
                  rows.map(r => (
                    <tr key={r.id}>
                      <td className="px-4 py-3.5">
                        <input type="checkbox" checked={selected.includes(r.id)} onChange={() => toggle(r.id)} aria-label={`Select ${r.product} ${r.warehouse}`} className="size-4 accent-[var(--blue)]" />
                      </td>
                      <td className="px-3 py-3.5 font-medium">{r.product}</td>
                      <td className="px-3 py-3.5">
                        {r.vendor}
                        <span className="block text-[0.78rem] text-ink-3">{r.brand}</span>
                      </td>
                      <td className="px-3 py-3.5">{r.warehouse}</td>
                      <td className="px-3 py-3.5">{fmt(r.available)}</td>
                      <td className="px-3 py-3.5">{fmt(d.target)}</td>
                      <td className="px-3 py-3.5">{fmt(Math.max(d.target - r.available, 0))}</td>
                      <td className="px-3 py-3.5">
                        <button onClick={() => router.push(`/in-stock/restock/request?records=${r.id}`)} className="font-semibold text-[#0f8a5f] hover:underline dark:text-green">
                          Review
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-ink-2">
                      No products need restock for these filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end">
            <Button disabled={!selected.length} onClick={() => router.push(`/in-stock/restock/request?records=${selected.join(',')}`)}>
              Create restock request{selected.length > 1 ? ` (${selected.length})` : ''}
            </Button>
          </div>
        </div>
      </Panel>

      <Panel title="Submitted requests">
        <div className="thin-scroll overflow-x-auto px-5 pb-5">
          <table className="w-full min-w-[700px] text-left text-[0.9rem]">
            <thead className="bg-surface-2 text-[0.86rem] font-semibold">
              <tr>
                <th className="px-4 py-3">Request ID</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3">Destination</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {requests.length ? (
                requests.map(q => (
                  <tr key={q.id}>
                    <td className="px-4 py-3.5 font-semibold">{q.id}</td>
                    <td className="px-3 py-3.5">{q.type}</td>
                    <td className="px-3 py-3.5">{q.destination}</td>
                    <td className="px-3 py-3.5">
                      <span className={cn('rounded-full px-2.5 py-0.5 text-[0.78rem] font-semibold', STATUS_TONE[q.status])}>{q.status}</span>
                    </td>
                    <td className="px-3 py-3.5">
                      <button onClick={() => setView(q)} className="font-semibold text-[#0f8a5f] hover:underline dark:text-green">
                        View
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-ink-2">
                    No records match your selection.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      <Modal open={!!view} onClose={() => setView(null)} label="Restock request" className="max-w-lg p-6">
        {view ? (
          <>
            <div className="flex items-center gap-3">
              <p className="flex-1 text-[1.2rem] font-semibold">{view.id}</p>
              <span className={cn('rounded-full px-2.5 py-0.5 text-[0.78rem] font-semibold', STATUS_TONE[view.status])}>{view.status}</span>
            </div>
            <p className="mt-1 text-[0.88rem] text-ink-2">
              {view.type} · {view.type === 'Procurement' ? `Vendor ${view.source}` : `From ${view.source}`} → {view.destination} · required by {view.requiredBy}
            </p>
            <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
              {view.lines.map(l => (
                <li key={l.recordId} className="flex justify-between gap-3 px-4 py-2.5 text-[0.9rem]">
                  <span>
                    {l.product} <span className="text-ink-3">· {l.warehouse}</span>
                  </span>
                  <b>{fmt(l.qty)} packs</b>
                </li>
              ))}
            </ul>
            {view.notes ? <p className="mt-3 rounded-xl bg-surface-2 p-3 text-[0.88rem]">{view.notes}</p> : null}
            {view.status === 'Pending approval' ? (
              <div className="mt-5 grid grid-cols-2 gap-3">
                <Button variant="outline" disabled={busy} onClick={() => decide('Rejected')}>
                  Reject
                </Button>
                <Button loading={busy} onClick={() => decide('Approved')}>
                  Approve
                </Button>
              </div>
            ) : (
              <Button variant="outline" className="mt-5 w-full" onClick={() => setView(null)}>
                Close
              </Button>
            )}
          </>
        ) : null}
      </Modal>
    </div>
  );
}
