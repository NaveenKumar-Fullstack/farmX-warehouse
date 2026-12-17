'use client';
import {Suspense, useState} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, label, money, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FlowField, fieldCls} from '@/components/gate/FieldModal';
import {FlowCard, flowHref, FlowPage, StageTag} from '@/components/fulfilment/FlowKit';
import {Facts, ReasonDialog, Rows, SearchBox, useList} from '@/components/fulfilment/FlowScreens';
import {InvBtn} from '@/components/inventory/InvKit';
import {RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {PageSkeleton} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {fulfilmentFlowRepository as repo} from '@/repositories/fulfilment-flow.repository';
import type {AmendQuote, HoldReason} from '@/repositories/fulfilment-flow.types';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

function HeldList({selected}: {selected: string | null}) {
  const router = useRouter();
  const {warehouseId} = useDashScope();
  const [q, setQ] = useState('');
  const list = useList((p, sig) => repo.orders({held: true, warehouseId, q: q || undefined}, p, sig), [warehouseId, q]);
  return (
    <FlowCard title="Orders on hold" action={<SearchBox value={q} onChange={setQ} placeholder="Order no or customer" className="w-[220px]" />}>
      <RTable head={['Order', 'Customer', 'Amount', 'Stage', 'Due', '']} minW={760}>
        <Rows s={list} cols={6} empty="No orders are on hold.">
          {rows =>
            rows.map(o => (
              <tr key={o.orderId} className={cn(o.orderId === selected && 'bg-orange-soft/40')}>
                <RTd className="font-bold">{o.orderNo}</RTd>
                <RTd>{o.customer.farmName ?? o.customer.name ?? '—'}</RTd>
                <RTd>{money(o.amount)}</RTd>
                <RTd>{o.shipmentStatuses[0] ? <StageTag stage={o.shipmentStatuses[0]} /> : '—'}</RTd>
                <RTd className="whitespace-nowrap">{timeText(o.slaDueAt)}</RTd>
                <RTd>
                  <SmallBtn arrow onClick={() => router.push(flowHref('holds', o.orderId))}>
                    Open
                  </SmallBtn>
                </RTd>
              </tr>
            ))
          }
        </Rows>
      </RTable>
      {list.pager}
    </FlowCard>
  );
}

function Hold({orderId}: {orderId: string}) {
  const can = useCan();
  const manage = can('fulfilment.manage');
  const [tick, setTick] = useState(0);
  const reload = () => setTick(t => t + 1);
  const hold = useLoad(sig => repo.hold(orderId, sig), [orderId, tick]);
  const order = useLoad(sig => repo.order(orderId, sig), [orderId, tick]);
  const items = useLoad(sig => repo.orderItems(orderId, sig), [orderId, tick]);
  const [dialog, setDialog] = useState<'place' | 'edit' | 'release' | 'amend' | null>(null);
  const [reason, setReason] = useState<HoldReason>('CUSTOMER_REQUEST');
  const [autoRelease, setAutoRelease] = useState('');
  const [keepHours, setKeepHours] = useState('');
  const [qty, setQty] = useState<Record<string, number>>({});
  const [quote, setQuote] = useState<AmendQuote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const w = useWrite();
  const active = hold.data?.active;

  const place = async (note: string) => {
    const r = await w.run(key => repo.placeHold(orderId, {reasonCode: reason, note: note || null, autoReleaseAt: autoRelease ? new Date(autoRelease).toISOString() : null, keepAllocationHours: keepHours ? Number(keepHours) : undefined}, {idempotencyKey: key}), {reload});
    if (r) {
      toast.success('Order placed on hold');
      setDialog(null);
      reload();
    }
  };
  const edit = async (note: string) => {
    if (!active) return;
    const r = await w.run(key => repo.patchHold(orderId, {autoReleaseAt: autoRelease ? new Date(autoRelease).toISOString() : null, note: note || null, expectedVersion: active.version}, {idempotencyKey: key}), {reload});
    if (r) {
      toast.success('Hold updated');
      setDialog(null);
      reload();
    }
  };
  const release = async (note: string) => {
    const r = await w.run(key => repo.releaseHold(orderId, note || null, {idempotencyKey: key}), {reload});
    if (r) {
      toast.success('Hold released');
      setDialog(null);
      reload();
    }
  };
  const lines = () => Object.entries(qty).map(([variantId, q]) => ({variantId, qty: q}));
  const runQuote = async () => {
    setQuoting(true);
    try {
      setQuote(await repo.amendQuote(orderId, {lines: lines()}));
    } catch (e) {
      toast.error('Could not quote', errorMessage(e));
    } finally {
      setQuoting(false);
    }
  };
  const amend = async (why: string) => {
    const r = await w.run(key => repo.amend(orderId, {lines: lines(), reason: why}, {idempotencyKey: key}), {reload});
    if (r) {
      toast.success('Order amended', `Refund estimate ${money(r.refundEstimate)}`);
      setDialog(null);
      setQty({});
      setQuote(null);
      reload();
    }
  };

  return (
    <>
      <Block s={hold} h="h-40">
        {h => (
          <FlowCard
            title={`${order.data?.orderNo ?? 'Order'} · ${h.active ? 'On hold' : 'Not on hold'}`}
            action={
              manage ? (
                h.active ? (
                  <span className="flex gap-2">
                    <InvBtn
                      onClick={() => {
                        setAutoRelease('');
                        setDialog('edit');
                      }}>
                      Edit hold
                    </InvBtn>
                    <InvBtn variant="orange" onClick={() => setDialog('release')}>
                      Release hold
                    </InvBtn>
                  </span>
                ) : (
                  <InvBtn variant="orange" onClick={() => setDialog('place')}>
                    Place hold
                  </InvBtn>
                )
              ) : null
            }>
            {h.active ? (
              <Facts
                className="sm:grid-cols-4"
                rows={[
                  ['Reason', h.active.reasonLabel],
                  ['Placed', timeText(h.active.placedAt)],
                  ['Auto release', timeText(h.active.autoReleaseAt)],
                  ['Stock kept until', timeText(h.active.keepAllocationUntil)],
                  ['Note', h.active.note ?? '—'],
                ]}
              />
            ) : (
              <p className="text-[0.82rem] text-ink-3">Holding keeps allocated stock for up to {h.parameters.keepAllocationHours} h; held orders may borrow at most {h.parameters.holdReserveCapPct}% of reserve.</p>
            )}
            {h.history.length ? (
              <ol className="mt-3 space-y-1 text-[0.76rem] text-ink-2">
                {h.history.map(x => (
                  <li key={x.id}>
                    {timeText(x.placedAt)} · {x.reasonLabel}
                    {x.releasedAt ? ` · released ${timeText(x.releasedAt)}` : ' · active'}
                  </li>
                ))}
              </ol>
            ) : null}
          </FlowCard>
        )}
      </Block>

      <FlowCard
        title="Amend order (prepaid: decreases only)"
        action={
          <span className="flex gap-2">
            <InvBtn onClick={runQuote} disabled={quoting || !Object.keys(qty).length}>
              {quoting ? 'Quoting…' : 'Quote change'}
            </InvBtn>
            {manage && quote?.ok ? (
              <InvBtn variant="orange" onClick={() => setDialog('amend')} disabled={w.busy}>
                Apply amendment
              </InvBtn>
            ) : null}
          </span>
        }>
        <Block s={items}>
          {list => (
            <RTable head={['Product', 'Ordered', 'Unit price', 'New quantity']} minW={620}>
              {list.map(i => (
                <tr key={i.lineNo}>
                  <RTd>
                    <p className="font-semibold">{i.name ?? i.sku ?? i.variantId}</p>
                    <p className="text-[0.7rem] text-ink-3">{i.sku ?? ''}</p>
                  </RTd>
                  <RTd>{nf(i.qty)}</RTd>
                  <RTd>{money(i.unitPrice)}</RTd>
                  <RTd>
                    <input
                      type="number"
                      min={0}
                      max={i.qty}
                      value={qty[i.variantId] ?? ''}
                      placeholder={String(i.qty)}
                      aria-label={`New quantity for ${i.name ?? i.sku}`}
                      onChange={e => {
                        setQuote(null);
                        const v = e.target.value;
                        setQty(s => {
                          const n = {...s};
                          if (v === '') delete n[i.variantId];
                          else n[i.variantId] = Math.min(i.qty, Math.max(0, Number(v) || 0));
                          return n;
                        });
                      }}
                      className="h-8 w-24 rounded-lg border border-line bg-surface px-2 text-[0.8rem]"
                    />
                  </RTd>
                </tr>
              ))}
            </RTable>
          )}
        </Block>
        <p className="mt-2 text-[0.72rem] text-ink-3">Increases need a balance payment, which prepaid orders do not support yet.</p>
        {quote ? (
          <div className="mt-3 rounded-xl border border-line px-3 py-2 text-[0.8rem]">
            <p className="font-semibold">Refund estimate {money(quote.refundEstimate)}</p>
            {quote.issues.length ? (
              <ul className="mt-1 text-red">
                {quote.issues.map(i => (
                  <li key={i.code}>{i.message}</li>
                ))}
              </ul>
            ) : (
              <p className="text-green">No blocking issues.</p>
            )}
          </div>
        ) : null}
      </FlowCard>

      <ReasonDialog open={dialog === 'place'} title="Place hold" primary="Place hold" required={false} busy={w.busy} fieldErrors={w.fieldErrors} onClose={() => setDialog(null)} onSubmit={place}>
        <FlowField label="Reason" required>
          <select value={reason} onChange={e => setReason(e.target.value as HoldReason)} className={fieldCls}>
            {(hold.data?.reasons ?? []).map(r => (
              <option key={r.code} value={r.code}>
                {r.label}
              </option>
            ))}
          </select>
        </FlowField>
        <FlowField label="Auto release at">
          <input type="datetime-local" value={autoRelease} onChange={e => setAutoRelease(e.target.value)} className={fieldCls} />
        </FlowField>
        <FlowField label={`Keep stock reserved (hours, max 24; default ${hold.data?.parameters.keepAllocationHours ?? 4})`}>
          <input type="number" min={0} max={24} value={keepHours} onChange={e => setKeepHours(e.target.value)} className={fieldCls} />
        </FlowField>
      </ReasonDialog>
      <ReasonDialog open={dialog === 'edit'} title="Edit hold" primary="Save" required={false} busy={w.busy} fieldErrors={w.fieldErrors} onClose={() => setDialog(null)} onSubmit={edit}>
        <FlowField label="Auto release at (blank clears it)">
          <input type="datetime-local" value={autoRelease} onChange={e => setAutoRelease(e.target.value)} className={fieldCls} />
        </FlowField>
      </ReasonDialog>
      <ReasonDialog open={dialog === 'release'} title="Release hold" sub="Shipments return to the fulfilment queue." primary="Release" required={false} busy={w.busy} fieldErrors={w.fieldErrors} onClose={() => setDialog(null)} onSubmit={release} />
      <ReasonDialog open={dialog === 'amend'} title="Apply amendment" sub={quote ? `Refund estimate ${money(quote.refundEstimate)}. The customer is refunded through the order service.` : undefined} primary="Amend" min={10} busy={w.busy} fieldErrors={w.fieldErrors} onClose={() => setDialog(null)} onSubmit={amend} />
      {order.data ? (
        <div className="flex flex-wrap gap-2 text-[0.78rem]">
          {order.data.shipments.map(s => (
            <Tag key={s.id} tone="grey">
              {s.shipmentNo} · {label(s.status)}
            </Tag>
          ))}
        </div>
      ) : null}
    </>
  );
}

function Page() {
  const orderId = useSearchParams().get('order');
  return (
    <FlowPage slug="holds" section="Order Holds" sectionSub="Place, edit and release holds; amend prepaid orders (quantity decreases and removals only)." sectionSmall>
      {orderId ? <Hold orderId={orderId} /> : null}
      <HeldList selected={orderId} />
    </FlowPage>
  );
}

export default function HoldsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Page />
    </Suspense>
  );
}
