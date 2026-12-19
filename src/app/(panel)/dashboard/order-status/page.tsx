'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowDown, ArrowUpRight} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {DashHero, DashTabs} from '@/components/dashboard/Hero';
import {Chip, FBtn, FLink, IconStat, Panel} from '@/components/dashboard/DashKit';
import {Block, label, money, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {Pager} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {dashboardRepository as R, type OpsOrderRow, type OrderRow, type OrdersTab} from '@/repositories/dashboard.repository';
import {toast} from '@/store';
import type {StatusTone} from '@/types';

const TAG: Record<OrderRow['priorityTag'], {text: string; tone: StatusTone}> = {PRIORITY: {text: 'Priority', tone: 'red'}, HIGH_VALUE: {text: 'High value', tone: 'purple'}, REGULAR: {text: 'Regular', tone: 'grey'}};
const PAY_TONE: Record<string, StatusTone> = {PAID: 'green', PENDING: 'amber', REFUNDED: 'grey'};
const OPS_TABS = [
  {id: 'all', label: 'All', count: 'all'},
  {id: 'priority', label: 'Priority', count: 'priority'},
  {id: 'high_value', label: 'High value', count: 'highValue'},
  {id: 'delayed', label: 'Delayed', count: 'delayed'},
] as const;

export default function OrderStatusPage() {
  const {warehouseId} = useDashScope();
  const [tab, setTab] = useState<OrdersTab>('all');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [opsTab, setOpsTab] = useState<(typeof OPS_TABS)[number]['id']>('all');
  const [tick, setTick] = useState(0);
  const [exporting, setExporting] = useState(false);

  const kpis = useLoad(sig => R.orderKpis({warehouseId}, {signal: sig}), [warehouseId, tick]);
  const orders = useLoad(sig => R.orders({warehouseId, tab, page, limit}, {signal: sig}), [warehouseId, tab, page, limit, tick]);
  const ops = useLoad(sig => R.opsOrders({warehouseId, tab: opsTab}, undefined, {signal: sig}), [warehouseId, opsTab, tick]);
  const opsCounts = ops.data?.meta.counts ?? null;

  const exportCsv = async () => {
    setExporting(true);
    try {
      saveFile(await R.ordersCsv({warehouseId, tab}), 'farmx-orders.csv');
    } catch (e) {
      toast.error('Export failed', errorMessage(e));
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <DashHero title="Order Status" subtitle="Real-time warehouse stock, orders, activities and next actions." onRefresh={() => setTick(t => t + 1)} />
      <DashTabs />
      <div className="rise space-y-6">
        <Block s={kpis} h="h-24">
          {k => (
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <IconStat label="New Orders" value={nf(k.newOrders)} icon="clipboard" color="ink" />
              <IconStat label="Paid" value={nf(k.paid)} icon="check" color="maroon" />
              <IconStat label="Pending payment" value={nf(k.pendingPayment)} icon="packageCheck" color="ink" />
              <IconStat label="Needs allocation" value={nf(k.needsAllocation)} icon="truck" color="blue" />
            </div>
          )}
        </Block>

        <Panel className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-[1.07rem] font-semibold">Orders synced from ERP</h3>
            <div className="flex gap-2">
              <FBtn onClick={exportCsv} disabled={exporting} className="h-[34px] rounded-[10px] text-[0.8rem]">
                Export CSV <ArrowDown size={14} />
              </FBtn>
              <FLink href="/dashboard/orders" variant="maroon" className="h-[34px] rounded-[10px] text-[0.8rem]">
                View fulfilment
              </FLink>
            </div>
          </div>
          <div role="tablist" className="no-scrollbar mt-4 flex gap-1 overflow-x-auto">
            {(kpis.data?.tabs ?? [{key: 'all' as const, label: 'All Orders', count: 0}]).map(t => (
              <button
                key={t.key}
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => (setTab(t.key), setPage(1))}
                className={cn('h-9 shrink-0 rounded-[10px] px-3 text-[0.86rem] font-semibold', tab === t.key ? 'bg-maroon text-white' : 'text-ink-2 hover:bg-muted')}>
                {t.label} {kpis.data ? <span className="opacity-70">({nf(t.count)})</span> : null}
              </button>
            ))}
          </div>
          <Block s={orders} h="h-64" className="mt-5">
            {p => (
              <>
                <div className="thin-scroll mt-5 overflow-x-auto">
                  <table className="w-full min-w-[920px] text-left">
                    <thead className="bg-table-head text-[0.72rem] font-semibold text-ink-2">
                      <tr>
                        <th className="px-2.5 py-3">ERP Order</th>
                        <th className="px-2.5 py-3">Customer / PIN</th>
                        <th className="px-2.5 py-3">Amount</th>
                        <th className="px-2.5 py-3">Payment</th>
                        <th className="px-2.5 py-3">Allocated warehouse</th>
                        <th className="px-2.5 py-3">Stage</th>
                        <th className="px-2.5 py-3">SLA due</th>
                        <th className="px-2.5 py-3">Action</th>
                      </tr>
                    </thead>
                    <tbody className="text-[0.88rem] [&>tr]:border-b [&>tr]:border-line">
                      {p.items.map(o => (
                        <tr key={o.orderId}>
                          <td className="px-2.5 py-3">
                            <p className="font-semibold">{o.orderNo}</p>
                            <Chip tone={TAG[o.priorityTag].tone} className="mt-1 px-1.5 py-0.5 text-[0.7rem]">
                              {TAG[o.priorityTag].text}
                            </Chip>
                          </td>
                          <td className="px-2.5 py-3">
                            <p className="text-ink-2">{o.customer.farmName ?? o.customer.name ?? '—'}</p>
                            <p className="text-[0.78rem] text-ink-3">{o.pinCode ?? '—'}</p>
                          </td>
                          <td className="px-2.5 py-3 font-semibold">{money(o.amount)}</td>
                          <td className="px-2.5 py-3">
                            <Chip tone={PAY_TONE[o.paymentStatus] ?? 'grey'} className="text-[0.76rem]">
                              {label(o.paymentStatus)}
                            </Chip>
                          </td>
                          <td className="px-2.5 py-3 text-ink-2">{o.warehouses.map(w => w.code ?? w.name).filter(Boolean).join(', ') || '—'}</td>
                          <td className="px-2.5 py-3">
                            <Chip tone={o.holdActive ? 'red' : o.needsAllocation ? 'amber' : 'blue'} className="text-[0.76rem]">
                              {o.holdActive ? 'On hold' : label(o.shipmentStatuses[0] ?? o.orderStatus)}
                            </Chip>
                          </td>
                          <td className="px-2.5 py-3 text-ink-2">{timeText(o.slaDueAt)}</td>
                          <td className="px-2.5 py-3">
                            <Link href={`/fulfilment/allocation?order=${o.orderId}`} className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-3.5 text-[0.76rem] font-semibold shadow-card hover:border-line-strong">
                              Open order <ArrowUpRight size={12} strokeWidth={2.6} />
                            </Link>
                          </td>
                        </tr>
                      ))}
                      {!p.items.length ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-10 text-center text-[0.92rem] text-ink-3">
                            No orders in this tab.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
                <Pager meta={p.meta} page={page} limit={limit} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} rowsShown={p.items.length} />
              </>
            )}
          </Block>
        </Panel>

        <Panel className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-[1.07rem] font-semibold">Priority orders · soonest SLA first</h3>
            <div role="tablist" className="flex gap-1">
              {OPS_TABS.map(t => (
                <button key={t.id} role="tab" aria-selected={opsTab === t.id} onClick={() => setOpsTab(t.id)} className={cn('h-8 rounded-lg px-3 text-[0.82rem] font-semibold', opsTab === t.id ? 'bg-maroon text-white' : 'text-ink-2 hover:bg-muted')}>
                  {t.label} {opsCounts ? <span className="opacity-70">({nf(opsCounts[t.count])})</span> : null}
                </button>
              ))}
            </div>
          </div>
          <Block s={ops} h="h-40" className="mt-4">
            {p => (
              <ul className="mt-4 divide-y divide-line">
                {p.items.map((o: OpsOrderRow) => (
                  <li key={o.shipmentId} className="flex flex-wrap items-center gap-3 py-3 text-[0.88rem]">
                    <span className="w-36 font-semibold">{o.orderNo}</span>
                    <span className="min-w-0 flex-1 truncate text-ink-2">{o.customerName ?? '—'}</span>
                    <span className="w-24 font-semibold">{money(o.value)}</span>
                    <Chip tone={o.delayed ? 'red' : o.atRisk ? 'amber' : 'blue'} className="text-[0.74rem]">
                      {label(o.status)}
                    </Chip>
                    <span className="w-32 text-right text-ink-3">{timeText(o.slaDueAt)}</span>
                  </li>
                ))}
                {!p.items.length ? <li className="py-8 text-center text-ink-3">No open orders in this tab.</li> : null}
              </ul>
            )}
          </Block>
        </Panel>
      </div>
    </>
  );
}
