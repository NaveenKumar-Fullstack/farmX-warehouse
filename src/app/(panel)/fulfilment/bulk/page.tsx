'use client';
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {Block, label, minutesText, nf, PickWarehouse, useDashScope} from '@/components/dashboard/useDash';
import {FlowCard, FlowPage, StageTag} from '@/components/fulfilment/FlowKit';
import {CountTabs, FileButton, KpiRow, Rows, SearchBox, useList} from '@/components/fulfilment/FlowScreens';
import {Progress} from '@/components/ui/primitives';
import {RTable, RTd, Tag} from '@/components/refill/RefillKit';
import {ComingSoon} from '@/components/ui/ApiStates';
import {fulfilmentFlowRepository as repo} from '@/repositories/fulfilment-flow.repository';
import type {BulkTab} from '@/repositories/fulfilment-flow.types';

export default function BulkPage() {
  const {warehouseId} = useDashScope();
  const [tab, setTab] = useState<BulkTab>('all');
  const [q, setQ] = useState('');
  const kpis = useLoad(sig => repo.bulkKpis({warehouseId}, sig), [warehouseId]);
  const bays = useLoad(sig => (warehouseId ? repo.bulkBays(warehouseId, sig) : Promise.resolve(null)), [warehouseId]);
  const corridors = useLoad(sig => (warehouseId ? repo.bulkCorridors(warehouseId, sig) : Promise.resolve(null)), [warehouseId]);
  const filter = {tab, q: q || undefined, warehouseId};
  const list = useList((p, sig) => repo.bulkOrders(filter, p, sig), [JSON.stringify(filter)]);

  return (
    <FlowPage slug="bulk" section="Scheduled / Bulk Orders" sectionSub="Bulk consignments, direct-to-farm loads, bays and corridors. Scheduled and repeat orders are not available yet." sectionSmall>
      <Block s={kpis} h="h-24">
        {k => (
          <KpiRow
            items={[
              {label: 'Active consignments', value: nf(k.activeConsignments), hint: `${nf(k.newToday)} new today`},
              {label: 'Direct to farm', value: nf(k.directToFarm)},
              {label: 'Ready', value: nf(k.ready)},
              {label: 'In transit', value: nf(k.inTransit)},
              {label: 'Bulk trips', value: nf(k.tripsActive), hint: `${nf(k.tripsLoading)} loading`},
              {label: 'Vehicles', value: nf(k.vehicles)},
            ]}
          />
        )}
      </Block>

      <FlowCard
        title="Bulk consignments"
        action={
          <span className="flex items-center gap-2">
            <SearchBox value={q} onChange={setQ} placeholder="Consignment, order, customer" className="w-[220px]" />
            <FileButton load={() => repo.bulkCsv(filter)} fallbackName="bulk-orders.csv">
              Export CSV
            </FileButton>
          </span>
        }>
        <div className="mb-3">
          <CountTabs tabs={kpis.data?.tabs ?? [{key: 'all', label: 'All'}]} value={tab} onChange={setTab} />
        </div>
        <RTable head={['Consignment', 'Customer', 'Destination', 'Tonnes', 'Slot', 'Trucks', 'Status']} minW={960}>
          <Rows s={list} cols={7} empty="No bulk consignments.">
            {rows =>
              rows.map(o => (
                <tr key={o.shipmentId}>
                  <RTd>
                    <p className="font-bold">{o.consignmentNo}</p>
                    <p className="text-[0.72rem] text-ink-3">
                      {o.orderNo} {o.directToFarm ? <Tag tone="green">Direct to farm</Tag> : null}
                    </p>
                  </RTd>
                  <RTd>{o.customer ?? '—'}</RTd>
                  <RTd>
                    {o.destination.district ?? '—'} · {o.destination.pinCode ?? '—'}
                  </RTd>
                  <RTd>{nf(o.tonnes, 2)} t</RTd>
                  <RTd>{o.slot ?? '—'}</RTd>
                  <RTd className="text-[0.76rem]">{o.trucks.length ? o.trucks.map(t => `${t.label} ${t.vehicle ?? ''} (${label(t.status)})`).join(', ') : '—'}</RTd>
                  <RTd>
                    <StageTag stage={o.status} />
                  </RTd>
                </tr>
              ))
            }
          </Rows>
        </RTable>
        {list.pager}
      </FlowCard>

      <div className="grid gap-4 xl:grid-cols-3">
        <FlowCard title="Loading bays">
          {!warehouseId ? (
            <PickWarehouse what="bays" />
          ) : (
            <Block s={bays}>
              {b =>
                b ? (
                  <>
                    <p className="mb-2 text-[0.76rem] text-ink-2">Average turnaround {minutesText(b.avgTurnaroundMinutes)}</p>
                    <ul className="space-y-2 text-[0.8rem]">
                      {b.bays.map(x => (
                        <li key={x.dockDoorId}>
                          <div className="flex justify-between">
                            <span className="font-semibold">
                              {x.code} · {label(x.equipment)}
                            </span>
                            <span className="text-ink-3">{x.loadingTrip?.tripNo ?? (x.queue.length ? `${x.queue.length} queued` : 'Free')}</span>
                          </div>
                          <Progress value={x.loadingPct} />
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <span />
                )
              }
            </Block>
          )}
        </FlowCard>
        <FlowCard title="Corridors">
          {!warehouseId ? (
            <PickWarehouse what="corridors" />
          ) : (
            <Block s={corridors}>
              {cs =>
                cs?.length ? (
                  <ul className="space-y-1.5 text-[0.8rem]">
                    {cs.map(c => (
                      <li key={c.routeId} className="flex justify-between gap-2">
                        <span className="truncate">
                          <b>{c.code}</b> · {c.corridorName ?? c.name}
                        </span>
                        <span className="text-ink-2">
                          {c.activeTrips} trips · {c.consignments} loads
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[0.82rem] text-ink-3">No active corridors.</p>
                )
              }
            </Block>
          )}
        </FlowCard>
        <FlowCard title="Scheduled & repeat orders">
          <div className="grid h-28 place-items-center">
            <ComingSoon />
          </div>
        </FlowCard>
      </div>
    </FlowPage>
  );
}
