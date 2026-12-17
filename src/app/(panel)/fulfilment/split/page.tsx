'use client';
import {Suspense, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, label, money, nf, timeText} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FlowField, fieldCls} from '@/components/gate/FieldModal';
import {FlowCard, FlowPage, StageTag} from '@/components/fulfilment/FlowKit';
import {Facts, OrderLookup, ReasonDialog, Rows, useList, useCanGlobal} from '@/components/fulfilment/FlowScreens';
import {InvBtn} from '@/components/inventory/InvKit';
import {MiniSelect, RTable, RTd, Tag} from '@/components/refill/RefillKit';
import {PageSkeleton} from '@/components/ui/ApiStates';
import {fulfilmentFlowRepository as repo} from '@/repositories/fulfilment-flow.repository';
import type {BackorderRow, SplitPlanBody, SplitPreview, SplitStrategy} from '@/repositories/fulfilment-flow.types';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const STRATEGY = {Nearest: 'NEAREST', 'Least cost': 'LEAST_COST', 'Fewest splits': 'FEWEST_SPLITS'} as const;
const FIT_TONE = {ALL: 'green', PARTIAL: 'amber', NONE: 'red'} as const;

function Split({orderId}: {orderId: string}) {
  const can = useCan();
  const realloc = useCanGlobal()('fulfilment.reallocate');
  const manage = can('fulfilment.manage');
  const [tick, setTick] = useState(0);
  const reload = () => setTick(t => t + 1);
  const [strategy, setStrategy] = useState<keyof typeof STRATEGY>('Nearest');
  const ctx = useLoad(sig => repo.splitContext(orderId, sig), [orderId, tick]);
  const proposal = useLoad(sig => repo.splitProposal(orderId, STRATEGY[strategy] as SplitStrategy, sig), [orderId, strategy, tick]);
  const map = useLoad(sig => repo.splitMap(orderId, sig), [orderId, tick]);
  const backorders = useList((p, sig) => repo.backorders({orderId}, p.cursor, sig), [orderId, tick], 'cursor');
  const firstShipment = ctx.data?.shipments[0]?.id;
  const manifest = useLoad(sig => (firstShipment ? repo.manifest(firstShipment, sig) : Promise.resolve(null)), [firstShipment, tick]);
  const slotWh = proposal.data?.legs[0]?.warehouseId;
  const slots = useLoad(sig => (slotWh ? repo.dispatchSlots(slotWh, 3, sig) : Promise.resolve([])), [slotWh]);
  const [consent, setConsent] = useState(false);
  const [preview, setPreview] = useState<SplitPreview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [dialog, setDialog] = useState<'split' | 'reroute' | 'partial' | null>(null);
  const [rerouteTo, setRerouteTo] = useState('');
  const [partialShip, setPartialShip] = useState('');
  const [shipQty, setShipQty] = useState<Record<string, number>>({});
  const [remainder, setRemainder] = useState<'BACKORDER' | 'CANCEL'>('BACKORDER');
  const [promise, setPromise] = useState('');
  const [boEdit, setBoEdit] = useState<{row: BackorderRow; mode: 'date' | 'cancel'} | null>(null);
  const [boDate, setBoDate] = useState('');
  const w = useWrite();

  const plan = (): SplitPlanBody | null => {
    const p = proposal.data;
    if (!p) return null;
    return {legs: p.legs.map(l => ({warehouseId: l.warehouseId, lines: l.lines, plannedAt: l.dispatchSlot?.at ?? null})), backorders: p.backorder.map(b => ({variantId: b.variantId, qty: b.qty})), consentLogged: consent};
  };
  const runPreview = async () => {
    const body = plan();
    if (!body) return;
    setPreviewing(true);
    try {
      setPreview(await repo.splitPreview(orderId, body));
    } catch (e) {
      toast.error('Preview failed', errorMessage(e));
    } finally {
      setPreviewing(false);
    }
  };
  const doSplit = async (reason: string) => {
    const body = plan();
    if (!body) return;
    const r = await w.run(key => repo.split(orderId, {...body, reason, notifyCustomer: true}, {idempotencyKey: key}), {reload});
    if (r) {
      toast.success('Split started', r.next ?? r.legs.map(l => `${l.index + 1}: ${label(l.status)}`).join(' · '));
      setDialog(null);
      setPreview(null);
      reload();
    }
  };
  const doReroute = async (reason: string) => {
    const r = await w.run(key => repo.reroute(orderId, {warehouseId: rerouteTo, reason}, {idempotencyKey: key}), {reload});
    if (r) {
      toast.success(`Re-route ${label(r.status)}`, r.lastError ?? undefined);
      setDialog(null);
      reload();
    }
  };
  const doPartial = async (reason: string) => {
    const lines = Object.entries(shipQty).map(([variantId, q]) => ({variantId, shipQty: q}));
    const r = await w.run(key => repo.partial(orderId, {shipmentId: partialShip, lines, remainder, promiseDate: promise || null, consentLogged: consent, reason}, {idempotencyKey: key}), {reload});
    if (r) {
      toast.success(remainder === 'BACKORDER' ? 'Partial shipment with backorder' : 'Partial shipment, remainder cancelled and refunded');
      setDialog(null);
      setShipQty({});
      reload();
    }
  };
  const doBackorder = async (reason: string) => {
    if (!boEdit) return;
    const r =
      boEdit.mode === 'date'
        ? await w.run(key => repo.patchBackorder(boEdit.row.id, {promiseDate: boDate || null, note: reason || null, expectedVersion: boEdit.row.version}, {idempotencyKey: key}), {reload})
        : await w.run(key => repo.cancelBackorder(boEdit.row.id, reason, {idempotencyKey: key}), {reload});
    if (r !== undefined) {
      toast.success(boEdit.mode === 'date' ? 'Promise date updated' : 'Backorder cancelled and refunded');
      setBoEdit(null);
      reload();
    }
  };

  return (
    <>
      <Block s={ctx} h="h-40">
        {c => (
          <FlowCard title={`${c.order.orderNo} · ${c.order.customerName ?? '—'}`} action={<span className="text-[0.8rem] font-semibold">{money(c.order.grandTotal)}</span>}>
            {c.banner.short ? <p className="mb-3 rounded-lg bg-red-soft/50 px-3 py-2 text-[0.8rem] text-red">{c.banner.message ?? `${c.banner.shortLines} line(s) short by ${c.banner.shortUnits} units`}</p> : null}
            <RTable head={['Product', 'Need', 'Here', 'Network', 'Short here']} minW={640}>
              {c.lines.map(l => (
                <tr key={l.variantId}>
                  <RTd>
                    <p className="font-semibold">{l.name ?? l.sku ?? l.variantId}</p>
                    <p className="text-[0.7rem] text-ink-3">{l.sku ?? ''}</p>
                  </RTd>
                  <RTd>{nf(l.need)}</RTd>
                  <RTd>{nf(l.availableHere)}</RTd>
                  <RTd>{nf(l.networkAvailable)}</RTd>
                  <RTd className={l.shortHere ? 'font-semibold text-red' : ''}>{nf(l.shortHere)}</RTd>
                </tr>
              ))}
            </RTable>
            <div className="mt-3 flex flex-wrap gap-2">
              {c.shipments.map(s => (
                <span key={s.id} className="inline-flex items-center gap-2 rounded-lg border border-line px-2.5 py-1 text-[0.76rem]">
                  {s.shipmentNo} <StageTag stage={s.status} />
                  {s.editable ? null : <Tag tone="grey">Locked</Tag>}
                </span>
              ))}
            </div>
            {manage && c.shipments.some(s => s.editable) ? (
              <InvBtn
                className="mt-3"
                onClick={() => {
                  setPartialShip(c.shipments.find(s => s.editable)!.id);
                  setDialog('partial');
                }}>
                Ship partial
              </InvBtn>
            ) : null}
          </FlowCard>
        )}
      </Block>

      <FlowCard title="Split proposal" action={<MiniSelect label="Strategy" value={strategy} options={Object.keys(STRATEGY)} onChange={v => (setStrategy(v as keyof typeof STRATEGY), setPreview(null))} className="w-[140px]" />}>
        <Block s={proposal}>
          {p => (
            <>
              <RTable head={['Leg', 'Warehouse', 'Units', 'Weight', 'Distance', 'Dispatch slot', 'Vehicle']} minW={820}>
                {p.legs.map((l, i) => (
                  <tr key={l.warehouseId}>
                    <RTd>{i + 1}</RTd>
                    <RTd>
                      {l.code ?? '—'} {l.isCurrent ? <Tag tone="green">Current</Tag> : null}
                    </RTd>
                    <RTd>{nf(l.units)}</RTd>
                    <RTd>{nf(l.weightKg, 1)} kg</RTd>
                    <RTd>{l.distanceKm === null ? '—' : `${nf(l.distanceKm, 1)} km`}</RTd>
                    <RTd>{l.dispatchSlot ? `${l.dispatchSlot.label} · ${timeText(l.dispatchSlot.at)}` : '—'}</RTd>
                    <RTd>{label(l.fleetSuggestion.vehicleClass)}</RTd>
                  </tr>
                ))}
              </RTable>
              {p.backorder.length ? <p className="mt-2 text-[0.78rem] text-ink-2">{nf(p.backorder.reduce((a, b) => a + b.qty, 0))} unit(s) cannot ship from any node and would be backordered.</p> : null}
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-1.5 text-[0.8rem]">
                  <input type="checkbox" checked={consent} onChange={e => (setConsent(e.target.checked), setPreview(null))} /> Customer consent logged
                </label>
                <InvBtn onClick={runPreview} disabled={previewing || !p.legs.length}>
                  {previewing ? 'Checking…' : 'Preview split'}
                </InvBtn>
                {realloc && preview?.ok ? (
                  <InvBtn variant="orange" onClick={() => setDialog('split')} disabled={w.busy}>
                    Split order
                  </InvBtn>
                ) : null}
              </div>
              {preview ? (
                <div className="mt-3 rounded-xl border border-line px-3 py-2 text-[0.8rem]">
                  <p className="font-semibold">
                    {preview.summary.legs} leg(s) · {nf(preview.summary.units)} units · {nf(preview.summary.moved)} moved · {nf(preview.summary.backorderUnits)} backordered
                  </p>
                  <ul className="mt-1 grid gap-1 sm:grid-cols-2">
                    {preview.checks.map(ch => (
                      <li key={ch.key} className={ch.pass ? 'text-green' : 'text-red'}>
                        {ch.pass ? '✓' : '✕'} {ch.label}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-[0.72rem] text-ink-3">{preview.freightPolicy}</p>
                </div>
              ) : null}
            </>
          )}
        </Block>
      </FlowCard>

      <div className="grid gap-4 xl:grid-cols-2">
        <FlowCard title="Nodes covering this PIN">
          <Block s={ctx}>
            {c => (
              <ul className="space-y-1.5 text-[0.8rem]">
                {c.fit.map(f => (
                  <li key={f.warehouseId} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2">
                    <span className="flex-1">
                      <b>{f.code}</b> · {f.name} · {f.distanceKm === null ? '—' : `${nf(f.distanceKm, 1)} km`}
                    </span>
                    <Tag tone={FIT_TONE[f.fit]}>{label(f.fit)}</Tag>
                    {realloc && f.routable && f.fit !== 'NONE' ? (
                      <InvBtn
                        onClick={() => {
                          setRerouteTo(f.warehouseId);
                          setDialog('reroute');
                        }}>
                        Re-route
                      </InvBtn>
                    ) : null}
                  </li>
                ))}
                {!c.fit.length ? <li className="text-ink-3">The order has no PIN, so no nodes can be matched.</li> : null}
              </ul>
            )}
          </Block>
          <Block s={map} h="h-10">
            {m => <p className="mt-3 text-[0.74rem] text-ink-3">{m.corridors.filter(x => x.active).length} active corridor(s) of {m.corridors.length} for PIN {m.delivery.pinCode ?? '—'}</p>}
          </Block>
        </FlowCard>
        <FlowCard title="Dispatch slots & manifest">
          <Block s={slots} h="h-16">
            {list => (
              <ul className="space-y-1 text-[0.8rem]">
                {list.map(s => (
                  <li key={s.at} className="flex justify-between">
                    <span>
                      {s.label} · {timeText(s.at)}
                    </span>
                    <span className="text-ink-2">
                      {s.bookings}/{s.docks} docks booked
                    </span>
                  </li>
                ))}
                {!list.length ? <li className="text-ink-3">—</li> : null}
              </ul>
            )}
          </Block>
          <Block s={manifest} h="h-16">
            {m =>
              m ? (
                <Facts
                  className="mt-3"
                  rows={[
                    ['Manifest', m.header.shipmentNo],
                    ['Lines', nf(m.totals.lines)],
                    ['Units', nf(m.totals.units)],
                    ['Packages', `${m.packages.length} (${m.packages.filter(p => p.sealed).length} sealed)`],
                  ]}
                />
              ) : (
                <span />
              )
            }
          </Block>
        </FlowCard>
      </div>

      <FlowCard title="Backorders">
        <RTable head={['Product', 'Qty', 'Promise date', 'Warehouse', 'Status', '']} minW={720}>
          <Rows s={backorders} cols={6} empty="No backorders for this order.">
            {rows =>
              rows.map(b => (
                <tr key={b.id}>
                  <RTd>{b.name ?? b.sku ?? b.variantId}</RTd>
                  <RTd>{nf(b.qty)}</RTd>
                  <RTd className={b.overdue ? 'text-red' : ''}>{b.promiseDate ?? '—'}</RTd>
                  <RTd>{b.warehouse?.code ?? '—'}</RTd>
                  <RTd>{label(b.status)}</RTd>
                  <RTd>
                    {manage && b.status === 'OPEN' ? (
                      <span className="flex gap-1.5">
                        <InvBtn
                          onClick={() => {
                            setBoDate(b.promiseDate ?? '');
                            setBoEdit({row: b, mode: 'date'});
                          }}>
                          Promise date
                        </InvBtn>
                        <InvBtn variant="outline-red" onClick={() => setBoEdit({row: b, mode: 'cancel'})}>
                          Cancel
                        </InvBtn>
                      </span>
                    ) : null}
                  </RTd>
                </tr>
              ))
            }
          </Rows>
        </RTable>
        {backorders.pager}
      </FlowCard>

      <ReasonDialog open={dialog === 'split'} title="Split order" sub="Moves each leg to its warehouse in turn and notifies the customer. FarmX absorbs the extra freight." primary="Split" busy={w.busy} fieldErrors={w.fieldErrors} onClose={() => setDialog(null)} onSubmit={doSplit} />
      <ReasonDialog open={dialog === 'reroute'} title="Re-route order" sub="Moves every unpicked line to the chosen warehouse." primary="Re-route" busy={w.busy} fieldErrors={w.fieldErrors} onClose={() => setDialog(null)} onSubmit={doReroute} />
      <ReasonDialog
        open={dialog === 'partial'}
        title="Ship partial"
        sub="Ship what is here now; the rest is backordered (needs consent) or cancelled and refunded."
        primary="Confirm partial"
        busy={w.busy}
        disabled={!Object.keys(shipQty).length || (remainder === 'BACKORDER' && !consent)}
        fieldErrors={w.fieldErrors}
        onClose={() => setDialog(null)}
        onSubmit={doPartial}>
        {ctx.data?.lines.map(l => (
          <FlowField key={l.variantId} label={`${l.name ?? l.sku ?? l.variantId} (need ${l.need}, here ${l.availableHere})`}>
            <input type="number" min={0} max={l.need} value={shipQty[l.variantId] ?? ''} onChange={e => setShipQty(s => ({...s, [l.variantId]: Math.max(0, Number(e.target.value) || 0)}))} className={fieldCls} />
          </FlowField>
        ))}
        <FlowField label="Remainder">
          <select value={remainder} onChange={e => setRemainder(e.target.value as 'BACKORDER' | 'CANCEL')} className={fieldCls}>
            <option value="BACKORDER">Backorder</option>
            <option value="CANCEL">Cancel and refund</option>
          </select>
        </FlowField>
        {remainder === 'BACKORDER' ? (
          <FlowField label="Promise date">
            <input type="date" value={promise} onChange={e => setPromise(e.target.value)} className={fieldCls} />
          </FlowField>
        ) : null}
        <label className="flex items-center gap-1.5 text-[0.84rem]">
          <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> Customer consent logged
        </label>
      </ReasonDialog>
      <ReasonDialog open={!!boEdit} title={boEdit?.mode === 'date' ? 'Change promise date' : 'Cancel backorder'} sub={boEdit?.mode === 'cancel' ? 'Cancels the line and refunds it through the order service.' : undefined} primary={boEdit?.mode === 'date' ? 'Save' : 'Cancel backorder'} tone={boEdit?.mode === 'cancel' ? 'red' : 'brand'} required={boEdit?.mode === 'cancel'} busy={w.busy} fieldErrors={w.fieldErrors} onClose={() => setBoEdit(null)} onSubmit={doBackorder}>
        {boEdit?.mode === 'date' ? (
          <FlowField label="Promise date">
            <input type="date" value={boDate} onChange={e => setBoDate(e.target.value)} className={fieldCls} />
          </FlowField>
        ) : null}
      </ReasonDialog>
    </>
  );
}

function Page() {
  const orderId = useSearchParams().get('order');
  return (
    <FlowPage slug="split" section="Split / Partial Orders" sectionSub="Split across warehouses, re-route, or ship partial with a backorder. Prepaid: FarmX absorbs extra freight." sectionSmall>
      {orderId ? <Split orderId={orderId} /> : <OrderLookup slug="split" title="Choose an order to split" />}
    </FlowPage>
  );
}

export default function SplitPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Page />
    </Suspense>
  );
}
