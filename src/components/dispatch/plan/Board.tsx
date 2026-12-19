'use client';
/** The dispatch board table (ready / assigned / in transit / completed) used by the dashboard, Ready and Assign screens. */
import Link from 'next/link';
import {Check} from 'lucide-react';
import {money} from '@/components/dashboard/useDash';
import {DR} from '@/components/dispatch/DispatchKit';
import {PTag} from '@/components/pickpack/PickKit';
import {cn} from '@/lib/hooks';
import type {BoardRow, BoardTab} from '@/repositories/dispatch-ops.repository';
import {ColdTag, dt, kg, ShipTag, TripTag, windowText} from './PlanKit';

export const BOARD_TABS = [
  {id: 'ready', label: 'Ready'},
  {id: 'assigned', label: 'Assigned'},
  {id: 'in_transit', label: 'In transit'},
  {id: 'completed', label: 'Completed'},
] as const satisfies readonly {id: BoardTab; label: string}[];

export const BOARD_EMPTY: Record<BoardTab, string> = {
  ready: 'Shipments appear here once packing and QC are passed and they are staged for dispatch.',
  assigned: 'Shipments planned on a trip that has not left yet appear here.',
  in_transit: 'Shipments on the road appear here after departure.',
  completed: 'Delivered, failed and returned shipments appear here.',
};

export function Tick({on, disabled, label, onToggle}: {on: boolean; disabled?: boolean; label: string; onToggle: () => void}) {
  return (
    <button type="button" role="checkbox" aria-checked={on} aria-label={label} disabled={disabled} onClick={onToggle} className={cn('grid size-5 place-items-center rounded-md border transition disabled:cursor-not-allowed disabled:opacity-40', on ? 'border-brand bg-brand text-white' : 'border-line-strong bg-surface hover:border-brand')}>
      {on ? <Check size={13} strokeWidth={3.5} /> : null}
    </button>
  );
}

export interface Picking {
  ids: ReadonlySet<string>;
  toggle: (r: BoardRow) => void;
  /** Why this row cannot be picked; null = can be. */
  block: (r: BoardRow) => string | null;
}

export function BoardTable({rows, tab, onOpen, pick, dim}: {rows: BoardRow[]; tab: BoardTab; onOpen?: (shipmentId: string) => void; pick?: Picking; dim?: boolean}) {
  const when = tab === 'ready' ? 'Due' : tab === 'assigned' ? 'Departure' : tab === 'in_transit' ? 'Dispatched' : 'Completed';
  const at = (r: BoardRow) => (tab === 'ready' ? r.slaDueAt : tab === 'assigned' ? r.trip?.plannedDepartAt : tab === 'in_transit' ? r.dispatchedAt : r.deliveredAt);
  return (
    <div className={cn('overflow-x-auto', dim && 'opacity-60')}>
      <table className="w-full min-w-[900px] text-left text-[0.84rem]">
        <thead className="border-b border-line text-[0.72rem] tracking-wide text-ink-3 uppercase">
          <tr>
            {pick ? <th className="w-10 px-3 py-3" aria-label="Select" /> : null}
            {['Shipment', 'Customer', 'Destination', 'Load', 'Value', tab === 'ready' ? 'Checks' : 'Trip', when, 'Status'].map(h => (
              <th key={h} className="px-3 py-3 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(r => {
            const why = pick?.block(r) ?? null;
            return (
              <tr key={r.shipmentId} className={cn('align-top hover:bg-muted/40', pick?.ids.has(r.shipmentId) && 'bg-orange-soft/40')}>
                {pick ? (
                  <td className="px-3 py-3.5" title={why ?? undefined}>
                    <Tick on={pick.ids.has(r.shipmentId)} disabled={why !== null && !pick.ids.has(r.shipmentId)} label={`Select ${r.shipmentNo}`} onToggle={() => pick.toggle(r)} />
                  </td>
                ) : null}
                <td className="px-3 py-3.5">
                  {onOpen ? (
                    <button type="button" onClick={() => onOpen(r.shipmentId)} className="font-bold whitespace-nowrap hover:text-brand">
                      {r.shipmentNo}
                    </button>
                  ) : (
                    <b className="whitespace-nowrap">{r.shipmentNo}</b>
                  )}
                  <p className="text-[0.74rem] whitespace-nowrap text-ink-3">{r.orderNo}</p>
                </td>
                <td className="max-w-[180px] px-3 py-3.5">
                  <p className="truncate font-medium" title={r.customer ?? undefined}>
                    {r.customer ?? '—'}
                  </p>
                  <span className="mt-1 flex flex-wrap gap-1">
                    {r.priority === 'PRIORITY' ? <PTag tone="orange">Priority</PTag> : null}
                    {r.coldRequired ? <ColdTag /> : null}
                    {r.isBulk ? <PTag tone="purple">Bulk</PTag> : null}
                  </span>
                </td>
                <td className="px-3 py-3.5">
                  <p>{r.destination.district ?? '—'}</p>
                  <p className="text-[0.74rem] text-ink-3">{r.destination.pinCode ?? ''}</p>
                </td>
                <td className="px-3 py-3.5 whitespace-nowrap">
                  <p className="font-medium">{kg(r.weightKg)}</p>
                  <p className="text-[0.74rem] text-ink-3">
                    {r.packages} boxes{r.pallets ? ` · ${r.pallets} pallets` : ''}
                  </p>
                </td>
                <td className="px-3 py-3.5 whitespace-nowrap">{money(r.value)}</td>
                <td className="px-3 py-3.5">
                  {tab === 'ready' ? (
                    <span className="flex max-w-[200px] flex-wrap gap-1">
                      <PTag tone={r.qcPassed ? 'green' : 'amber'}>{r.qcPassed ? 'QC passed' : 'QC pending'}</PTag>
                      {r.ewayBill.required ? <PTag tone={r.ewayBill.entered ? 'green' : 'amber'}>{r.ewayBill.entered ? 'E-way bill' : 'E-way bill needed'}</PTag> : null}
                    </span>
                  ) : r.trip ? (
                    <>
                      <Link href={`${DR.schedule}?trip=${r.trip.id}`} className="font-semibold whitespace-nowrap hover:text-brand">
                        {r.trip.tripNo}
                      </Link>
                      <p className="max-w-[170px] truncate text-[0.74rem] text-ink-3" title={`${r.trip.vehicleRegNo ?? 'No vehicle'} · ${r.trip.driverName ?? 'No driver'}`}>
                        {r.trip.vehicleRegNo ?? 'No vehicle'} · {r.trip.driverName ?? 'No driver'}
                      </p>
                    </>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="px-3 py-3.5 whitespace-nowrap">
                  {dt(at(r))}
                  {r.redelivery ? <p className="text-[0.74rem] text-[#2f5bd3] dark:text-blue">Re-delivery {windowText(r.redelivery.slotStart, r.redelivery.slotEnd)}</p> : null}
                </td>
                <td className="px-3 py-3.5">
                  {r.holdActive ? <PTag tone="red">On hold</PTag> : tab === 'assigned' && r.trip ? <TripTag status={r.trip.status} /> : <ShipTag status={r.status} />}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
