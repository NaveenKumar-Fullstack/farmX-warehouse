'use client';
import Link from 'next/link';
import {Suspense, useMemo, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FlowCard, FlowPage, PrepaidTag, shipmentHref, StageTag} from '@/components/fulfilment/FlowKit';
import {Facts, OrderLookup, ReasonDialog, useCanGlobal} from '@/components/fulfilment/FlowScreens';
import {InvBtn} from '@/components/inventory/InvKit';
import {LiveMap, type MapPin} from '@/components/maps/LiveMap';
import {RTable, RTd, Tag} from '@/components/refill/RefillKit';
import {ComingSoon, PageSkeleton} from '@/components/ui/ApiStates';
import {toPoint} from '@/lib/maps';
import {fulfilmentFlowRepository as repo} from '@/repositories/fulfilment-flow.repository';
import type {AllocationCandidate, AllocationMap, Reallocation} from '@/repositories/fulfilment-flow.types';

const STEP_TONE = {SELECTED: 'green', STANDBY: 'blue', SKIPPED: 'grey', NOT_AVAILABLE: 'grey'} as const;
const STOCK_TONE = {ALL: 'green', PARTIAL: 'amber', NONE: 'red'} as const;
const REALLOC_TONE = {PENDING: 'amber', INVENTORY_DONE: 'blue', COMPLETED: 'green', FAILED: 'red', COMPENSATED: 'red'} as const;

/** Eligible warehouses and the customer; the road route starts at the assigned warehouse. */
function AllocationRoute({m}: {m: AllocationMap}) {
  const pins = useMemo<MapPin[]>(() => {
    const at = toPoint(m.delivery.lat, m.delivery.lng);
    const area = [m.delivery.district, m.delivery.pinCode].filter(Boolean).join(' ');
    return [
      ...m.nodes.map<MapPin>(n => ({key: n.warehouseId, kind: n.assigned ? 'warehouse' : 'origin', label: `${n.code} · ${n.name}`, sub: n.assigned ? 'Assigned warehouse' : n.inArea ? 'Covers this PIN' : 'Outside the area', at: toPoint(n.lat, n.lng)})),
      {key: 'customer', kind: 'stop', label: 'Delivery', sub: area || null, at, address: area || null, rough: true},
    ];
  }, [m]);
  const from = m.nodes.find(n => n.assigned)?.warehouseId;
  return <LiveMap pins={pins} routeKeys={from ? [from, 'customer'] : []} />;
}

function Allocation({orderId}: {orderId: string}) {
  const mayMove = useCanGlobal()('fulfilment.reallocate');
  const [tick, setTick] = useState(0);
  const reload = () => setTick(t => t + 1);
  const view = useLoad(sig => repo.allocation(orderId, sig), [orderId, tick]);
  const cands = useLoad(sig => repo.candidates(orderId, sig), [orderId, tick]);
  const map = useLoad(sig => repo.allocationMap(orderId, sig), [orderId, tick]);
  const [target, setTarget] = useState<AllocationCandidate | null>(null);
  const [saga, setSaga] = useState<Reallocation | null>(null);
  const w = useWrite();

  const submit = async (reason: string) => {
    if (!target) return;
    const r = await w.run(key => repo.allocate(orderId, {warehouseId: target.warehouseId, reason}, {idempotencyKey: key}), {reload});
    if (!r) return;
    setTarget(null);
    setSaga(r);
    reload();
  };
  const refreshSaga = async () => {
    if (!saga) return;
    const r = await w.run(() => repo.reallocation(saga.id));
    if (r) {
      setSaga(r);
      if (r.status !== 'PENDING') reload();
    }
  };

  return (
    <>
      <Block s={view} h="h-48">
        {v => (
          <FlowCard title={`Allocation decision for ${v.orderNo}`} action={<PrepaidTag paid={v.payment.verified} />}>
            <Facts
              className="sm:grid-cols-4"
              rows={[
                ['Customer', v.customerName ?? '—'],
                ['Customer PIN', v.pinCode ?? '—'],
                ['Delivery', label(v.deliveryType)],
                ['Due', timeText(v.dueAt)],
              ]}
            />
            <ol className="mt-4 grid gap-2 md:grid-cols-3">
              {v.steps.map(s => (
                <li key={s.key} className="rounded-xl border border-line bg-surface px-3 py-3 shadow-card">
                  <p className="text-[0.7rem] text-ink-3">Step {s.step}</p>
                  <p className="text-[0.84rem] font-semibold">{s.title}</p>
                  <p className="mt-1">{s.status === 'NOT_AVAILABLE' ? <ComingSoon label="Not available" /> : <Tag tone={STEP_TONE[s.status]}>{label(s.status)}</Tag>}</p>
                </li>
              ))}
            </ol>
            <RTable head={['Shipment', 'Warehouse', 'Allocated', 'State', 'Status', 'Reason', '']} minW={820}>
              {v.nodes.map(n => (
                <tr key={n.shipmentId}>
                  <RTd className="font-semibold">{n.shipmentNo}</RTd>
                  <RTd>
                    {n.warehouse.code ?? n.warehouse.name ?? '—'} <span className="text-[0.7rem] text-ink-3">{label(n.warehouse.type)}</span>
                  </RTd>
                  <RTd>
                    {nf(n.allocated)}/{nf(n.units)}
                  </RTd>
                  <RTd>
                    <Tag tone={n.state === 'ALLOCATED' ? 'green' : n.state === 'PARTIAL' ? 'amber' : 'orange'}>{label(n.state)}</Tag>
                  </RTd>
                  <RTd>
                    <StageTag stage={n.status} />
                  </RTd>
                  <RTd className="max-w-[220px] truncate text-[0.76rem] text-ink-2">{n.reason}</RTd>
                  <RTd>
                    <Link href={shipmentHref('fefo', n.shipmentId)} className="text-[0.76rem] font-semibold text-brand">
                      Stock &amp; FEFO →
                    </Link>
                  </RTd>
                </tr>
              ))}
            </RTable>
            <p className="mt-3 text-[0.72rem] text-ink-3">{v.stockPolicy.note}</p>
          </FlowCard>
        )}
      </Block>

      {saga ? (
        <FlowCard title="Reallocation" action={<InvBtn onClick={refreshSaga} disabled={w.busy}>Refresh status</InvBtn>}>
          <p className="text-[0.84rem]">
            <Tag tone={REALLOC_TONE[saga.status]}>{label(saga.status)}</Tag> · {saga.lines.length} line(s) · attempt {saga.attempts}
            {saga.lastError ? <span className="ml-2 text-red">{saga.lastError}</span> : null}
          </p>
        </FlowCard>
      ) : null}

      <FlowCard title="Eligible warehouses for this PIN">
        <Block s={cands}>
          {c =>
            !c.pinCode ? (
              <p className="py-4 text-center text-[0.84rem] text-ink-3">This order has no PIN code, so no coverage can be worked out.</p>
            ) : (
              <>
                {c.routing ? (
                  <p className="mb-2 text-[0.76rem] text-ink-2">
                    Rule {c.routing.ruleName ?? 'default'} · {label(c.routing.strategy)}
                    {c.routing.fallbackUsed ? ' · fallback used' : ''} · {nf(c.itemsPending)} item(s) pending
                  </p>
                ) : null}
                <RTable head={['#', 'Warehouse', 'Stock', 'Distance', 'Delivery', 'Cold chain', 'Score', 'Gate', '']} minW={900}>
                  {c.candidates.map(x => (
                    <tr key={x.warehouseId}>
                      <RTd>{x.rank}</RTd>
                      <RTd>
                        <p className="font-semibold">{x.code}</p>
                        <p className="text-[0.7rem] text-ink-3">
                          {x.name} · {label(x.type)}
                        </p>
                      </RTd>
                      <RTd>
                        <Tag tone={STOCK_TONE[x.stock]}>{label(x.stock)}</Tag>
                      </RTd>
                      <RTd>{x.distanceKm === null ? '—' : `${nf(x.distanceKm, 1)} km`}</RTd>
                      <RTd>{x.estimatedDelivery?.label ?? '—'}</RTd>
                      <RTd>{x.coldRequired ? (x.coldChain ? 'Yes' : 'Required · missing') : 'Not required'}</RTd>
                      <RTd>{nf(x.score)}</RTd>
                      <RTd className="text-[0.74rem]">{x.ruleGate ? label(x.ruleGate) : x.assigned ? <Tag tone="green">Assigned</Tag> : '—'}</RTd>
                      <RTd>
                        {mayMove && !x.assigned ? (
                          <InvBtn onClick={() => setTarget(x)} disabled={w.busy}>
                            Reallocate here
                          </InvBtn>
                        ) : null}
                      </RTd>
                    </tr>
                  ))}
                </RTable>
              </>
            )
          }
        </Block>
      </FlowCard>

      <FlowCard title="Allocation map">
        <Block s={map}>
          {m => (
            <>
              <p className="mb-2 text-[0.8rem] text-ink-2">
                Delivery: {m.header ?? '—'} · PIN {m.delivery.pinCode ?? '—'}
              </p>
              <AllocationRoute m={m} />
              <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {m.nodes.map(n => (
                  <li key={n.warehouseId} className="rounded-xl border border-line px-3 py-2 text-[0.8rem]">
                    <p className="font-semibold">
                      {n.code} · {n.name}
                    </p>
                    <p className="text-[0.72rem] text-ink-3">
                      {label(n.type)} · {n.distanceKm === null ? '—' : `${nf(n.distanceKm, 1)} km`} · {n.inArea ? 'Covers PIN' : 'Outside area'}
                      {n.assigned ? ' · Assigned' : ''}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Block>
      </FlowCard>

      <ReasonDialog open={!!target} title={`Reallocate to ${target?.code ?? ''}`} sub="Moves every unpicked line of this order to the chosen warehouse." primary="Reallocate" busy={w.busy} fieldErrors={w.fieldErrors} onClose={() => setTarget(null)} onSubmit={submit} />
    </>
  );
}

function Page() {
  const orderId = useSearchParams().get('order');
  return (
    <FlowPage slug="allocation" section="Automatic Warehouse Allocation" sectionSub="Find the primary node by customer PIN, then eligible alternates with stock and cold-chain capability. Vendor fallback is not available yet." sectionSmall>
      {orderId ? <Allocation orderId={orderId} /> : <OrderLookup slug="allocation" title="Choose an order to allocate" />}
    </FlowPage>
  );
}

export default function AllocationPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Page />
    </Suspense>
  );
}
