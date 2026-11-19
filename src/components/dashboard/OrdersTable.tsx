'use client';
import {useState} from 'react';
import {ClipboardList, Eye, RefreshCw, Truck, X} from 'lucide-react';
import type {Order} from '@/types';
import {cn, useHydrated} from '@/lib/hooks';
import {toast} from '@/store';
import {Badge, StatusBadge, Table, Td, Th} from '../ui/primitives';

const WH_DOT: Record<string, string> = {'Nuzvid C&F': 'bg-brand-deep', 'Mother WH': 'bg-ink-2', 'Tanuku C&F': 'bg-blue', 'Anaparthy C&F': 'bg-green', 'Gannavaram C&F': 'bg-purple', 'Bhimavaram C&F': 'bg-amber'};

/** Orders table (Order Fulfilment + Alerts › Orders) with a detail drawer and the dock footer. */
export function OrdersTable({orders, note, autoRefresh = 42}: {orders: Order[]; note: string; autoRefresh?: number}) {
  const [open, setOpen] = useState<Order | null>(null);
  const hydrated = useHydrated();
  return (
    <>
      <Table
        head={
          <tr>
            <Th>Order ID</Th>
            <Th>Customer</Th>
            <Th>Warehouse</Th>
            <Th>SKU items</Th>
            <Th>Status</Th>
            <Th className="text-right">ETA</Th>
            <Th className="text-center">Action</Th>
          </tr>
        }>
        {orders.map((o, i) => (
          <tr key={`${o.id}-${i}`} className="hover:bg-surface-2">
            <Td>
              <span className="inline-flex items-center gap-2 font-semibold text-brand-deep dark:text-brand">
                <ClipboardList size={16} className="text-ink-3" /> {o.id}
              </span>
            </Td>
            <Td>
              <p className="font-medium">{o.customer}</p>
              <p className="text-[0.78rem] text-ink-3">{o.route}</p>
            </Td>
            <Td>
              <span className="inline-flex items-center gap-2">
                <span className={cn('size-2 rounded-full', WH_DOT[o.warehouse] ?? 'bg-grey')} /> {o.warehouse}
              </span>
            </Td>
            <Td>
              <p className="font-medium">{o.skus} SKUs</p>
              <p className="text-[0.78rem] text-ink-3">({o.detail})</p>
            </Td>
            <Td>
              <StatusBadge status={o.status} />
            </Td>
            <Td className="text-right font-medium">{o.eta}</Td>
            <Td className="text-center">
              <button onClick={() => setOpen(o)} aria-label={`View ${o.id}`} className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-muted hover:text-brand">
                <Eye size={17} />
              </button>
            </Td>
          </tr>
        ))}
      </Table>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-2xl bg-blue-soft px-5 py-3 text-[0.86rem]">
        <span className="flex items-center gap-2">
          <Truck size={16} className="text-brand" /> {note}
        </span>
        <span className="flex items-center gap-3 text-ink-2">
          Auto-refresh in {hydrated ? autoRefresh : '—'}s
          <button onClick={() => toast.success('Orders synced')} className="inline-flex items-center gap-1 font-semibold text-brand">
            <RefreshCw size={14} /> SYNC
          </button>
        </span>
      </div>

      {open ? (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={`Order ${open.id}`}>
          <button aria-label="Close" className="absolute inset-0 bg-black/40" onClick={() => setOpen(null)} />
          <aside className="rise absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-surface shadow-pop">
            <div className="flex items-center justify-between border-b border-line p-5">
              <div>
                <p className="text-[0.76rem] text-ink-3">Order</p>
                <p className="text-[1.2rem] font-bold">{open.id}</p>
              </div>
              <button onClick={() => setOpen(null)} aria-label="Close" className="grid size-9 place-items-center rounded-lg hover:bg-muted">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-4 p-5 text-[0.9rem]">
              {[
                ['Customer', open.customer],
                ['Route', open.route],
                ['Warehouse', open.warehouse],
                ['Items', `${open.skus} SKUs · ${open.detail}`],
                ['ETA', open.eta],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-line pb-3">
                  <span className="text-ink-3">{k}</span>
                  <span className="text-right font-medium">{v}</span>
                </div>
              ))}
              <div className="flex items-center justify-between">
                <span className="text-ink-3">Status</span>
                <StatusBadge status={open.status} />
              </div>
              <div className="rounded-xl bg-surface-2 p-4">
                <p className="mb-2 font-semibold">Timeline</p>
                {['New', 'Allocated', 'Picking', 'Packing', 'Dispatched', 'Delivered'].map((st, i, arr) => {
                  const cur = arr.indexOf(open.status === 'Fulfilled' ? 'Delivered' : open.status);
                  const done = cur >= 0 && i <= cur;
                  return (
                    <div key={st} className="flex items-center gap-3 py-1.5">
                      <span className={cn('size-2.5 rounded-full', done ? 'bg-green' : 'bg-track')} />
                      <span className={cn(done ? 'font-medium' : 'text-ink-3')}>{st}</span>
                      {i === cur ? <Badge tone="green">Current</Badge> : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
