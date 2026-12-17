'use client';
/** W3.03 order detail drawer: header, customer, items, shelf-life check, activity (Load more) and audit. */
import Link from 'next/link';
import {useState} from 'react';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Drawer} from '@/components/dashboard/DashKit';
import {Block, label, money, nf, timeText} from '@/components/dashboard/useDash';
import {Pill} from '@/components/inventory/InvKit';
import {fulfilmentFlowRepository as repo} from '@/repositories/fulfilment-flow.repository';
import type {OrderActivity} from '@/repositories/fulfilment-flow.types';
import {toast} from '@/store';
import {flowHref, PrepaidTag, shipmentHref, StageTag} from './FlowKit';
import {Facts} from './FlowScreens';

const linkCls = 'rounded-lg border border-line bg-surface px-3 py-1.5 text-[0.76rem] font-semibold hover:border-brand';

export function OrderDrawer({orderId, onClose}: {orderId: string | null; onClose: () => void}) {
  const [tab, setTab] = useState<'items' | 'activity' | 'audit'>('items');
  const id = orderId ?? '';
  const order = useLoad(sig => (id ? repo.order(id, sig) : Promise.resolve(null)), [id]);
  const customer = useLoad(sig => (id ? repo.orderCustomer(id, sig) : Promise.resolve(null)), [id]);
  const items = useLoad(sig => (id && tab === 'items' ? repo.orderItems(id, sig) : Promise.resolve(null)), [id, tab]);
  const shelf = useLoad(sig => (id && tab === 'items' ? repo.shelfLife(id, sig) : Promise.resolve(null)), [id, tab]);
  const audit = useLoad(sig => (id && tab === 'audit' ? repo.orderAudit(id, null, sig) : Promise.resolve(null)), [id, tab]);
  const act = useLoad(sig => (id && tab === 'activity' ? repo.orderActivity(id, null, sig) : Promise.resolve(null)), [id, tab]);
  const [more, setMore] = useState<{rows: OrderActivity[]; cursor: string | null | undefined; busy: boolean}>({rows: [], cursor: undefined, busy: false});
  const cursor = more.cursor === undefined ? act.data?.meta.nextCursor : more.cursor;

  const loadMore = async () => {
    if (!cursor) return;
    setMore(m => ({...m, busy: true}));
    try {
      const r = await repo.orderActivity(id, cursor);
      setMore(m => ({rows: [...m.rows, ...r.items], cursor: r.meta.nextCursor ?? null, busy: false}));
    } catch (e) {
      setMore(m => ({...m, busy: false}));
      toast.error('Could not load more', errorMessage(e));
    }
  };

  return (
    <Drawer open={!!orderId} onClose={onClose} title={order.data?.orderNo ?? 'Order'} label="FarmX · Order detail">
      <Block s={order} h="h-64">
        {o =>
          o ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <PrepaidTag paid={o.paymentVerified} />
                {o.hold ? <Pill tone="amber">On hold · {o.hold.reasonLabel}</Pill> : null}
                <Pill tone={o.complianceStatus === 'APPROVED' || o.complianceStatus === 'NOT_REQUIRED' ? 'green' : 'orange'}>Compliance {label(o.complianceStatus)}</Pill>
              </div>
              <Facts
                rows={[
                  ['Customer', customer.data?.farm.name ?? customer.data?.name ?? '—'],
                  ['Phone', customer.data?.phone ?? '—'],
                  ['Ship to', customer.data?.address.formatted ?? ([customer.data?.address.district, customer.data?.address.pinCode].filter(Boolean).join(' · ') || '—')],
                  ['Payment', o.payment.label ?? label(o.paymentStatus)],
                  ['Placed', timeText(o.placedAt)],
                  ['Due', timeText(o.dueAt)],
                  ['Order value', money(o.totals.grandTotal)],
                  ['Customer PO', o.customerPoRef ?? '—'],
                ]}
              />
              <div className="space-y-1.5">
                {o.shipments.map(s => (
                  <div key={s.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-[0.8rem]">
                    <span className="font-semibold">{s.shipmentNo}</span>
                    <span className="text-ink-2">{s.warehouse.code ?? '—'}</span>
                    <span className="text-ink-3">
                      {nf(s.allocated)}/{nf(s.units)}
                    </span>
                    <span className="ml-auto">
                      <StageTag stage={s.status} />
                    </span>
                    {['RELEASED', 'ALLOCATED', 'ASSIGNED'].includes(s.status) ? (
                      <Link href={shipmentHref('fefo', s.id)} className="text-[0.74rem] font-semibold text-brand">
                        FEFO
                      </Link>
                    ) : null}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={flowHref('allocation', o.orderId)} className={linkCls}>
                  Allocation
                </Link>
                <Link href={flowHref('split', o.orderId)} className={linkCls}>
                  Split / partial
                </Link>
                <Link href={flowHref('holds', o.orderId)} className={linkCls}>
                  Hold / amend
                </Link>
              </div>
              <div className="flex gap-1.5 border-b border-line">
                {(['items', 'activity', 'audit'] as const).map(t => (
                  <button key={t} type="button" onClick={() => setTab(t)} className={`-mb-px border-b-2 px-3 py-2 text-[0.8rem] font-semibold ${tab === t ? 'border-brand text-brand' : 'border-transparent text-ink-2'}`}>
                    {label(t)}
                  </button>
                ))}
              </div>
              {tab === 'items' ? (
                <>
                  <Block s={items}>
                    {list => (
                      <ul className="space-y-2">
                        {(list ?? []).map(i => (
                          <li key={i.lineNo} className="rounded-xl border border-line bg-surface px-3 py-2 text-[0.8rem]">
                            <div className="flex items-center gap-2">
                              <span className="flex-1 truncate font-semibold">{i.name ?? i.sku ?? i.variantId}</span>
                              <Pill tone={i.stockStatus === 'SHORT' ? 'red' : i.stockStatus === 'ALLOCATED' ? 'green' : 'blue'}>{label(i.stockStatus)}</Pill>
                            </div>
                            <p className="text-[0.72rem] text-ink-3">
                              {i.sku ?? '—'} · {nf(i.qty)} × {i.unit ?? 'unit'} · {money(i.lineTotal)}
                              {i.cancelledQty ? ` · ${nf(i.cancelledQty)} cancelled` : ''}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Block>
                  <Block s={shelf} h="h-10">
                    {sl =>
                      sl ? (
                        <p className="text-[0.76rem]">
                          Shelf-life check: <b className={sl.status === 'FAILED' ? 'text-red' : 'text-green'}>{sl.status === 'FAILED' ? 'Failed' : 'Auto-validated'}</b> · {sl.lines.filter(l => l.pass === false).length} line(s) below minimum
                        </p>
                      ) : (
                        <span />
                      )
                    }
                  </Block>
                </>
              ) : null}
              {tab === 'activity' ? (
                <Block s={act}>
                  {pg => (
                    <>
                      <ol className="space-y-2 text-[0.78rem]">
                        {[...(pg?.items ?? []), ...more.rows].map(a => (
                          <li key={a.id} className="rounded-lg bg-surface px-3 py-2">
                            <p className="font-semibold">
                              {label(a.action)} · {a.from ? `${label(a.from)} → ` : ''}
                              {label(a.to)}
                            </p>
                            <p className="text-[0.7rem] text-ink-3">
                              {timeText(a.at)} · {label(a.actorType)}
                              {a.note ? ` · ${a.note}` : ''}
                            </p>
                          </li>
                        ))}
                        {pg && !pg.items.length ? <li className="text-ink-3">No activity yet.</li> : null}
                      </ol>
                      {cursor ? (
                        <button type="button" disabled={more.busy} onClick={loadMore} className="mt-2 w-full rounded-lg border border-line py-2 text-[0.78rem] font-semibold disabled:opacity-50">
                          {more.busy ? 'Loading…' : 'Load more'}
                        </button>
                      ) : null}
                    </>
                  )}
                </Block>
              ) : null}
              {tab === 'audit' ? (
                <Block s={audit}>
                  {pg => (
                    <ol className="space-y-2 text-[0.78rem]">
                      {(pg?.items ?? []).map(a => (
                        <li key={a.id} className="rounded-lg bg-surface px-3 py-2">
                          <p className="font-semibold">{a.action}</p>
                          <p className="text-[0.7rem] text-ink-3">
                            {timeText(a.createdAt)} · {a.actorUserId ? 'Staff' : 'System'}
                            {a.reason ? ` · ${a.reason}` : ''}
                          </p>
                        </li>
                      ))}
                      {pg && !pg.items.length ? <li className="text-ink-3">No audit entries.</li> : null}
                    </ol>
                  )}
                </Block>
              ) : null}
            </div>
          ) : (
            <span />
          )
        }
      </Block>
    </Drawer>
  );
}
