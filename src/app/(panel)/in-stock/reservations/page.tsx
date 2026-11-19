'use client';
import Link from 'next/link';
import {useState} from 'react';
import {OutlineBtn, Panel, StatTile, StockHeader, StockTabs, SubTabs, recordHref} from '@/components/stock/StockShell';
import {Modal} from '@/components/ui/Modal';
import {Button, EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {OrderReservation, ReservationState} from '@/types';

const STATE_TONE: Record<ReservationState, string> = {Reserved: 'bg-blue-soft text-blue', Picked: 'bg-green-soft text-green', Released: 'bg-muted text-ink-2'};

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
      <StockHeader crumb="Reserved Stock" title="Reserved Stock" subtitle="Review stock reserved for FarmX customer orders." action={<OutlineBtn href="/in-stock/overview">Stock overview</OutlineBtn>} />
      <StockTabs />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile label="Reserved packs" value={packs} hint="All linked reservations" color="green" />
        <StatTile label="Reserved batches" value={batches} hint="Across selected warehouses" color="blue" />
        <StatTile label="Stock release" value="Controlled" hint="Via OMS approval" color="orange" />
      </div>
      <SubTabs
        tabs={[
          {id: 'Reserved', label: 'Active reservations', count: active.length},
          {id: 'Picked', label: 'Picked', count: d.reservations.filter(r => r.state === 'Picked').length},
          {id: 'Released', label: 'Released history', count: d.reservations.filter(r => r.state === 'Released').length},
        ]}
        value={tab}
        onChange={setTab}
      />
      <Panel title={tab === 'Reserved' ? 'Active reservations' : tab === 'Picked' ? 'Picked orders' : 'Released history'} action={<OutlineBtn href="/in-stock/all">Back to stock</OutlineBtn>}>
        {rows.length ? (
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-[0.9rem]">
              <thead className="bg-surface-2 text-[0.86rem] font-semibold">
                <tr>
                  <th className="px-3 py-3 pl-5">Order ID</th>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3">Warehouse</th>
                  <th className="px-3 py-3">Batch / bin</th>
                  <th className="px-3 py-3">Reserved qty</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 pr-5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(r => (
                  <tr key={r.id} className="hover:bg-surface-2">
                    <td className="px-3 py-3.5 pl-5">{r.orderId}</td>
                    <td className="px-3 py-3.5 font-semibold">{r.product}</td>
                    <td className="px-3 py-3.5">{r.warehouse}</td>
                    <td className="px-3 py-3.5">
                      {r.batch} / {r.bin}
                    </td>
                    <td className="px-3 py-3.5">{fmt(r.qty)}</td>
                    <td className="px-3 py-3.5">
                      <span className={cn('rounded-md px-2 py-0.5 text-[0.78rem] font-semibold', STATE_TONE[r.state])}>{r.state}</span>
                    </td>
                    <td className="px-3 py-3.5 pr-5">
                      <OutlineBtn onClick={() => setView(r)}>View reservation</OutlineBtn>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title={tab === 'Reserved' ? 'No active reservations' : `Nothing ${tab.toLowerCase()} yet`} />
        )}
      </Panel>

      <Modal open={!!view} onClose={() => !busy && setView(null)} label="Reservation" className="max-w-md p-6">
        {view ? (
          <>
            <div className="flex items-center gap-3">
              <p className="flex-1 text-[1.2rem] font-semibold">{view.orderId}</p>
              <span className={cn('rounded-md px-2 py-0.5 text-[0.78rem] font-semibold', STATE_TONE[view.state])}>{view.state}</span>
            </div>
            <dl className="mt-4 space-y-2.5 text-[0.9rem]">
              {(
                [
                  ['Customer', view.customer],
                  ['Product', view.product],
                  ['Warehouse', view.warehouse],
                  ['Batch / bin', `${view.batch} / ${view.bin}`],
                  ['Quantity', `${fmt(view.qty)} packs`],
                  ['Reserved on', view.reservedOn],
                  ...(view.closedOn ? [[view.state === 'Picked' ? 'Picked on' : 'Released on', view.closedOn]] : []),
                ] as [string, string][]
              ).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-line pb-2">
                  <dt className="text-ink-2">{k}</dt>
                  <dd className="text-right font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
            <Link href={recordHref(view.recordId)} className="mt-3 inline-block text-[0.86rem] font-semibold text-brand hover:underline">
              Open batch {view.batch} →
            </Link>
            {view.state === 'Reserved' ? (
              <div className="mt-5 grid grid-cols-2 gap-3">
                <Button variant="outline" loading={busy === 'release'} disabled={!!busy} onClick={() => act('release')}>
                  Release stock
                </Button>
                <Button loading={busy === 'pick'} disabled={!!busy} onClick={() => act('pick')}>
                  Mark picked
                </Button>
              </div>
            ) : (
              <Button className="mt-5 w-full" variant="outline" onClick={() => setView(null)}>
                Close
              </Button>
            )}
          </>
        ) : null}
      </Modal>
    </div>
  );
}
