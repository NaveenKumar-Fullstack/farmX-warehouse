'use client';
import Link from 'next/link';
import {ClipboardList, Eye} from 'lucide-react';
import type {RecentOrders} from '@/repositories/dashboard.repository';
import {Badge, Table, Td, Th} from '../ui/primitives';
import {label, nf, timeText} from './useDash';

type Row = RecentOrders['items'][number];

/** Recent orders (fulfilment/dashboard/recent-orders): one row per shipment, links to the order. */
export function OrdersTable({orders}: {orders: Row[]}) {
  return (
    <Table
      head={
        <tr>
          <Th>Order</Th>
          <Th>Customer</Th>
          <Th>Warehouse</Th>
          <Th>Items</Th>
          <Th>Status</Th>
          <Th className="text-right">ETA</Th>
          <Th className="text-center">Action</Th>
        </tr>
      }>
      {orders.map(o => (
        <tr key={o.shipmentId} className="hover:bg-surface-2">
          <Td>
            <span className="inline-flex items-center gap-2 font-semibold text-brand-deep dark:text-brand">
              <ClipboardList size={16} className="text-ink-3" /> {o.orderNo}
            </span>
            <p className="text-[0.78rem] text-ink-3">{o.shipmentNo}</p>
          </Td>
          <Td>
            <p className="font-medium">{o.customer ?? '—'}</p>
            <p className="text-[0.78rem] text-ink-3">{o.routeName ?? ''}</p>
          </Td>
          <Td>{o.warehouse ?? '—'}</Td>
          <Td>
            <p className="font-medium">{nf(o.itemsSummary.skuCount)} SKUs</p>
            <p className="text-[0.78rem] text-ink-3">{nf(o.itemsSummary.weightKg, 1)} kg</p>
          </Td>
          <Td>
            <Badge tone="blue">{label(o.status)}</Badge>
          </Td>
          <Td className="text-right font-medium">{timeText(o.eta)}</Td>
          <Td className="text-center">
            <Link href={`/fulfilment/allocation?order=${o.orderId}`} aria-label={`View ${o.orderNo}`} className="mx-auto grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-muted hover:text-brand">
              <Eye size={17} />
            </Link>
          </Td>
        </tr>
      ))}
      {!orders.length ? (
        <tr>
          <td colSpan={7} className="px-4 py-10 text-center text-ink-3">
            No recent orders.
          </td>
        </tr>
      ) : null}
    </Table>
  );
}
