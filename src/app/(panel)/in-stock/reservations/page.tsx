'use client';
import {useState} from 'react';
import {X} from 'lucide-react';
import {OutlineBtn, StatTile, StockHeader, StockTabs, recordHref} from '@/components/stock/StockShell';
import {Modal} from '@/components/ui/Modal';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {OrderReservation, ReservationState} from '@/types';

const TABS: {id: ReservationState; label: string}[] = [
  {id: 'Reserved', label: 'Active reservations'},
  {id: 'Picked', label: 'Picked'},
  {id: 'Released', label: 'Released history'},
];
const STATE_TONE: Record<ReservationState, string> = {Reserved: 'bg-green-soft text-green', Picked: 'bg-blue-soft text-blue', Released: 'bg-muted text-ink-2'};

export default function ReservationsPage() {
  const res = useResource(warehouseRepository.ledger.all);
  const [tab, setTab] = useState<ReservationState>('Reserved');
  const [view, setView] = useState<OrderReservation | null>(null);
  const [busy, setBusy] = useState<'' | 'pick' | 'release'>('');
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const active = d.reservations.filter(r => r.state === 'Reserved');
  const rows = d.reservations.filter(r => r.state === tab);
  const packs = active.reduce((t, r) => t + r.qty, 0);
  const batches = new Set(active.map(r => r.recordId)).size;
  const rec = view ? d.records.find(r => r.id === view.recordId) : undefined;

  const act = async (action: 'pick' | 'release') => {
    if (!view) return;
    setBusy(action);
    try {
      const x = await warehouseRepository.ledger.reservationAction(view.id, action);
      toast.success(action === 'pick' ? 'Marked as picked' : 'Reservation released', `${x.orderId} · ${fmt(x.qty)} packs ${action === 'pick' ? 'left the bin' : 'back to available'}`);
      setView(null);
      res.retry();
    } catch (e) {
      toast.error('Action failed', (e as Error).message);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Reserved Stock" title="Reserved Stock" badge="W4.05" subtitle="Review stock reserved for FarmX customer orders." action={<OutlineBtn href="/in-stock/overview">Stock overview</OutlineBtn>} />
      <StockTabs />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label="Reserved packs" value={packs} hint="All linked reservations" color="green" />
        <StatTile label="Reserved batches" value={batches} hint="Across selected warehouses" color="blue" />
        <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
          <p className="text-[0.84rem] text-ink-2">Stock release</p>
          <p className="mt-1 text-[1.75rem] leading-tight font-bold tracking-tight text-[#5f6b66] dark:text-ink-2">Controlled</p>
          <p className="text-[0.78rem] text-ink-3">Via OMS approval</p>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
          <div role="tablist" className="no-scrollbar flex flex-1 gap-1 overflow-x-auto">
            {TABS.map(t => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cn('shrink-0 rounded-lg px-3.5 py-2 text-[0.88rem] font-medium', tab === t.id ? 'brand-gradient text-white' : 'text-ink-2 hover:bg-muted')}>
                {t.label}
              </button>
            ))}
          </div>
          <OutlineBtn href="/in-stock/all">Back to stock</OutlineBtn>
        </div>
        {tab !== 'Reserved' ? <h2 className="px-5 pt-5 pb-3 text-[1.05rem] font-semibold">{tab === 'Picked' ? 'Picked reservations' : 'Released history'}</h2> : null}
        <div className="thin-scroll overflow-x-auto">
          {tab === 'Reserved' ? (
            <table className="w-full min-w-[860px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2 uppercase">
                <tr>
                  <th className="px-3 py-3.5 pl-5">Order ID</th>
                  <th className="px-3 py-3.5">Product Name</th>
                  <th className="px-3 py-3.5">Warehouse</th>
                  <th className="px-3 py-3.5">Batch / Bin</th>
                  <th className="px-3 py-3.5 text-center">Reserved Qty</th>
                  <th className="px-3 py-3.5 text-center">Status</th>
                  <th className="px-3 py-3.5 pr-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(r => (
                  <tr key={r.id} className="hover:bg-surface-2">
                    <td className="px-3 py-3.5 pl-5 font-medium">{r.orderId}</td>
                    <td className="px-3 py-3.5">{r.product}</td>
                    <td className="px-3 py-3.5">{r.warehouse}</td>
                    <td className="px-3 py-3.5">
                      {r.batch} / {r.bin}
                    </td>
                    <td className="px-3 py-3.5 text-center font-bold">{fmt(r.qty)}</td>
                    <td className="px-3 py-3.5 text-center">
                      <span className={cn('rounded-md px-2 py-0.5 text-[0.76rem] font-semibold', STATE_TONE[r.state])}>{r.state}</span>
                    </td>
                    <td className="px-3 py-3.5 pr-5 text-right">
                      <Button size="sm" onClick={() => setView(r)}>
                        View reservation
                      </Button>
                    </td>
                  </tr>
                ))}
                {!rows.length ? (
                  <tr>
                    <td colSpan={7} className="py-14 text-center text-ink-2">
                      No records match your selection.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          ) : (
            <table className="w-full min-w-[640px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                <tr>
                  <th className="px-3 py-3 pl-7">Order ID</th>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3">Quantity</th>
                  <th className="px-3 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(r => (
                  <tr key={r.id}>
                    <td className="px-3 py-3.5 pl-7 font-medium">{r.orderId}</td>
                    <td className="px-3 py-3.5">
                      {r.product} <span className="text-[0.8rem] text-ink-3">· {r.warehouse}</span>
                    </td>
                    <td className="px-3 py-3.5">{fmt(r.qty)}</td>
                    <td className="px-3 py-3.5">
                      <span className={cn('rounded-md px-2 py-0.5 text-[0.76rem] font-semibold', STATE_TONE[r.state])}>{r.state}</span>
                      {r.closedOn ? <span className="ml-2 text-[0.8rem] text-ink-3">{r.closedOn}</span> : null}
                    </td>
                  </tr>
                ))}
                {!rows.length ? (
                  <tr>
                    <td colSpan={4} className="py-16 text-center text-ink-2">
                      No records match your selection.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <Modal open={!!view} onClose={() => !busy && setView(null)} label="Reservation" className="max-w-[580px] p-6 sm:p-8">
        {view && rec ? (
          <>
            <div className="flex items-start gap-3">
              <div className="flex-1">
                <p className="text-[1.45rem] font-bold tracking-tight">Reservation {view.orderId}</p>
                <p className="text-[0.86rem] text-ink-2">FarmX · In-stock Management</p>
              </div>
              <button onClick={() => setView(null)} aria-label="Close" className="grid size-9 place-items-center rounded-full bg-surface-2 hover:bg-muted">
                <X size={16} />
              </button>
            </div>
            <dl className="mt-7 grid grid-cols-2 gap-x-8 gap-y-5">
              {(
                [
                  ['SKU', rec.sku],
                  ['Product', rec.product],
                  ['Warehouse', view.warehouse],
                  ['Batch', view.batch],
                  ['Bin', view.bin],
                  ['Available', fmt(rec.available)],
                  ['Reserved', fmt(view.qty)],
                  ['Ownership', rec.ownership],
                ] as const
              ).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[0.74rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">{k}</dt>
                  <dd className="mt-1 font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <div className="flex flex-1 gap-3 text-[0.86rem]">
                <button disabled={!!busy} onClick={() => act('pick')} className="font-semibold text-blue hover:underline disabled:opacity-50">
                  {busy === 'pick' ? 'Picking…' : 'Mark picked'}
                </button>
                <button disabled={!!busy} onClick={() => act('release')} className="font-semibold text-red hover:underline disabled:opacity-50">
                  {busy === 'release' ? 'Releasing…' : 'Release stock'}
                </button>
                <a href={recordHref(view.recordId)} className="font-semibold text-ink-2 hover:text-brand">
                  Open batch
                </a>
              </div>
              <Button variant="outline" onClick={() => setView(null)}>
                Cancel
              </Button>
              <Button onClick={() => setView(null)}>Done</Button>
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}
