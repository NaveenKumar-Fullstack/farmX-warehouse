'use client';
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {Drawer} from '@/components/dashboard/DashKit';
import {Block, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {FlowCard, FlowPage, StageTag} from '@/components/fulfilment/FlowKit';
import {CountTabs, Facts, RangeSelect, Rows, SearchBox, useList} from '@/components/fulfilment/FlowScreens';
import {TripMap} from '@/components/maps/PanelMaps';
import {RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {cn} from '@/lib/hooks';
import {toPoint} from '@/lib/maps';
import {fulfilmentFlowRepository as repo} from '@/repositories/fulfilment-flow.repository';
import type {DispatchedFilter, DispatchedRow} from '@/repositories/fulfilment-flow.types';

const TABS = [
  {key: 'all', label: 'All in transit'},
  {key: 'DISPATCHED', label: 'Dispatched'},
  {key: 'OUT_FOR_DELIVERY', label: 'Out for delivery'},
] as const;
const STOP_TONE = {PASSED: 'bg-green', NEXT: 'bg-brand', UPCOMING: 'bg-line'} as const;

export default function DispatchedPage() {
  const {warehouseId, period} = useDashScope();
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<DispatchedRow | null>(null);
  const filter: DispatchedFilter = {warehouseId, status: tab === 'all' ? undefined : tab, q: q || undefined, from: period.from, to: period.to};
  const list = useList((p, sig) => repo.dispatched(filter, p, sig), [JSON.stringify(filter)]);

  return (
    <FlowPage slug="dispatched" section="Dispatched Orders" sectionSub="Shipments that left the gate, with trip, vehicle and live tracking. Dispatch and delivery actions live in Dispatch." sectionSmall actions={<RangeSelect />}>
      <FlowCard title="In transit" action={<SearchBox value={q} onChange={setQ} placeholder="Order or shipment no" className="w-[220px]" />}>
        <div className="mb-3">
          <CountTabs tabs={TABS} value={tab} onChange={setTab} />
        </div>
        <RTable head={['Shipment', 'Customer / destination', 'Dispatched', 'Trip', 'Vehicle', 'ETA', 'Weight', 'Status', '']} minW={1000}>
          <Rows s={list} cols={9} empty="No dispatched shipments in this range.">
            {rows =>
              rows.map(r => (
                <tr key={r.shipmentId}>
                  <RTd>
                    <p className="font-bold">{r.shipmentNo}</p>
                    <p className="text-[0.72rem] text-ink-3">{r.orderNo}</p>
                  </RTd>
                  <RTd>
                    <p>{r.customer ?? '—'}</p>
                    <p className="text-[0.72rem] text-ink-3">
                      {r.destination.district ?? '—'} · {r.destination.pinCode ?? '—'}
                    </p>
                  </RTd>
                  <RTd className="whitespace-nowrap">{timeText(r.dispatchedAt)}</RTd>
                  <RTd>{r.trip ? `${r.trip.tripNo} · ${label(r.trip.status)}` : '—'}</RTd>
                  <RTd>{r.trip?.vehicle ?? '—'}</RTd>
                  <RTd className="whitespace-nowrap">{timeText(r.trip?.etaAt)}</RTd>
                  <RTd>{nf(r.weightKg, 1)} kg</RTd>
                  <RTd>
                    <StageTag stage={r.status} />
                  </RTd>
                  <RTd>
                    <SmallBtn arrow onClick={() => setOpen(r)}>
                      Track
                    </SmallBtn>
                  </RTd>
                </tr>
              ))
            }
          </Rows>
        </RTable>
        {list.pager}
      </FlowCard>
      {open ? <TrackDrawer row={open} onClose={() => setOpen(null)} /> : null}
    </FlowPage>
  );
}

function TrackDrawer({row, onClose}: {row: DispatchedRow; onClose: () => void}) {
  const id = row.shipmentId;
  const {warehouseId} = useDashScope();
  const summary = useLoad(sig => repo.dispatchSummary(id, sig), [id]);
  const info = useLoad(sig => repo.dispatchInfo(id, sig), [id]);
  const track = useLoad(sig => repo.tracking(id, sig), [id]);
  const vehicle = useLoad(sig => repo.vehicle(id, sig), [id]);
  return (
    <Drawer open onClose={onClose} title={row.shipmentNo} label="FarmX · Shipment tracking">
      <div className="space-y-5">
        <Block s={summary}>
          {s => (
            <Facts
              rows={[
                ['Order', s.orderNo ?? '—'],
                ['Status', <StageTag key="s" stage={s.status} />],
                ['Customer', s.customer.farmName ?? s.customer.name ?? '—'],
                ['Phone', s.customer.phone ?? '—'],
                ['Destination', s.destination.formatted ?? s.destination.district ?? '—'],
                ['Bay', s.bay ?? '—'],
                ['Gross weight', `${nf(s.grossWeightKg, 1)} kg`],
                ['Departed', timeText(s.transit?.departedAt)],
              ]}
            />
          )}
        </Block>
        <section>
          <h3 className="mb-2 text-[0.9rem] font-bold">Live tracking</h3>
          <Block s={track} h="h-20">
            {t =>
              t ? (
                <Facts
                  rows={[
                    ['Trip', `${t.tripNo} · ${label(t.status)}`],
                    ['ETA', timeText(t.etaAt)],
                    ['Speed', t.speedKmh === null ? '—' : `${nf(t.speedKmh)} km/h`],
                    ['Remaining', t.remainingKm === null ? '—' : `${nf(t.remainingKm, 1)} km`],
                    ['Last ping', t.pingAgeSec === null ? '—' : `${nf(Math.round(t.pingAgeSec / 60))} min ago`],
                    ['Next stop', t.nextMilestone?.name ?? '—'],
                    ['Network', t.network ?? '—'],
                    ['Battery', t.batteryPct === null ? '—' : `${nf(t.batteryPct)}%`],
                  ]}
                />
              ) : (
                <p className="text-[0.82rem] text-ink-3">No trip holds this shipment, so there is nothing to track.</p>
              )
            }
          </Block>
        </section>
        <section>
          <h3 className="mb-2 text-[0.9rem] font-bold">Route</h3>
          <Block s={info} h="h-20">
            {d => (
              <>
                <p className="mb-2 text-[0.76rem] text-ink-2">
                  {d.corridorName ?? 'No corridor'} · assigned {timeText(d.assignedAt)} · gate out {d.gateOut ? `${timeText(d.gateOut.at)}${d.gateOut.onTime === false ? ' (late)' : ''}` : '—'}
                </p>
                {d.routePath.length ? (
                  <TripMap
                    warehouseId={warehouseId}
                    status={track.data?.status ?? row.trip?.status}
                    stops={d.routePath}
                    position={toPoint(track.data?.position?.lat, track.data?.position?.lng)}
                    vehicleNo={row.trip?.vehicle}
                    lastPingAt={track.data?.lastPingAt}
                    className="mb-4 h-[400px]"
                  />
                ) : null}
                {d.routePath.length ? (
                  <ol className="space-y-1.5">
                    {d.routePath.map((s, i) => (
                      <li key={`${s.name}-${i}`} className="flex items-center gap-2 text-[0.8rem]">
                        <span className={cn('size-2.5 shrink-0 rounded-full', STOP_TONE[s.state])} />
                        <span className={cn('flex-1 truncate', s.shipmentId === id && 'font-bold')}>{s.name}</span>
                        {s.outcome ? <Tag tone={s.outcome === 'DELIVERED' ? 'green' : s.outcome === 'FAILED' ? 'red' : 'grey'}>{label(s.outcome)}</Tag> : null}
                        <span className="w-16 text-right text-[0.72rem] text-ink-3">{s.distanceKm === null ? '' : `${nf(s.distanceKm, 1)} km`}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-[0.82rem] text-ink-3">No route stops yet.</p>
                )}
              </>
            )}
          </Block>
        </section>
        <section>
          <h3 className="mb-2 text-[0.9rem] font-bold">Vehicle &amp; driver</h3>
          <Block s={vehicle} h="h-20">
            {v => (
              <Facts
                rows={[
                  ['Carrier', v.partner ? `${v.partner.name} · ${label(v.partner.type)}` : '—'],
                  ['Vehicle', v.vehicle ? `${v.vehicle.regNo} · ${label(v.vehicle.vehicleClass)}` : '—'],
                  ['Capacity', v.vehicle ? `${nf(v.vehicle.capacityKg)} kg${v.vehicle.refrigerated ? ' · reefer' : ''}` : '—'],
                  ['Driver', v.driver?.name ?? '—'],
                  ['Driver phone', v.driver?.phone ?? '—'],
                  ['Trip type', v.trip ? label(v.trip.type) : '—'],
                ]}
              />
            )}
          </Block>
        </section>
      </div>
    </Drawer>
  );
}
