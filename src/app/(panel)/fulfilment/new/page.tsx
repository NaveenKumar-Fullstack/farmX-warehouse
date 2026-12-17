'use client';
import Image from 'next/image';
import {useState} from 'react';
import {CreditCard, Diamond, Grid3x3, House, RefreshCw} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, money, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {FlowCard, FlowPage, FlowTabs, PrepaidTag, StageTag, StepStrip} from '@/components/fulfilment/FlowKit';
import {CountTabs, FileButton, RangeSelect, Rows, SearchBox, useList} from '@/components/fulfilment/FlowScreens';
import {OrderDrawer} from '@/components/fulfilment/OrderDrawer';
import {MiniSelect, RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {periodLabel} from '@/lib/dateRange';
import {fulfilmentFlowRepository as repo} from '@/repositories/fulfilment-flow.repository';
import {CHANNELS, type OrderFilter, type OrdersTab} from '@/repositories/fulfilment-flow.types';

const JOURNEY = ['Order received', 'Prepaid confirmed', 'PIN allocation', 'Auto FEFO', 'Picker assigned'];
const PAYMENT = {'All payments': undefined, Paid: 'paid', Pending: 'pending', Refunded: 'refunded'} as const;
const HELD = {'Any hold state': undefined, 'On hold': true, 'Not held': false} as const;
const TAG = {PRIORITY: ['orange', 'Priority'], HIGH_VALUE: ['purple', 'High value'], REGULAR: ['grey', 'Regular']} as const;

export default function NewOrdersPage() {
  const {warehouseId, period} = useDashScope();
  const [tab, setTab] = useState<OrdersTab>('all');
  const [q, setQ] = useState('');
  const [payment, setPayment] = useState<keyof typeof PAYMENT>('All payments');
  const [channel, setChannel] = useState('All channels');
  const [held, setHeld] = useState<keyof typeof HELD>('Any hold state');
  const [pin, setPin] = useState('All PINs');
  const [open, setOpen] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const kpis = useLoad(sig => repo.orderKpis({warehouseId}, sig), [warehouseId, tick]);
  const pins = useLoad(sig => repo.filterOptions('pin', undefined, sig), []);
  const pinValue = pins.data?.find(p => p.label === pin)?.value;
  const filter: OrderFilter = {tab, q: q || undefined, warehouseId, payment: PAYMENT[payment], channel: channel === 'All channels' ? undefined : channel, held: HELD[held], pin: pinValue, from: period.from, to: period.to};
  const list = useList((p, sig) => repo.orders(filter, p, sig), [JSON.stringify(filter), tick]);

  const hero = (
    <>
      <section className="grid overflow-hidden rounded-[20px] border border-line bg-surface shadow-card md:grid-cols-[1.75fr_1fr]">
        <div className="p-5">
          <p className="flex items-center gap-1.5 text-[0.7rem] font-semibold text-brand">
            <span className="grid size-3.5 place-items-center rounded-sm bg-green text-[0.5rem] text-white">✓</span> FarmX Warehouse · Order Fulfilment
          </p>
          <h2 className="mt-1.5 text-[1.7rem] font-bold tracking-tight">Order Fulfilment</h2>
          <p className="mt-1 text-[0.72rem] text-ink-2">ERP → prepaid confirmation → PIN-based allocation → automatic FEFO → picker.</p>
          <div className="mt-3 flex gap-2 text-[0.72rem] font-semibold">
            <span className="rounded-md bg-orange-soft px-2.5 py-1 text-brand">{periodLabel(period)}</span>
          </div>
        </div>
        <div className="relative hidden min-h-[150px] md:block">
          <Image src="/Warehouse Isometric Exterior.png" alt="" fill sizes="420px" className="object-cover" />
          <button type="button" onClick={() => setTick(t => t + 1)} className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-surface/85 px-2.5 py-1 text-[0.72rem] text-ink-2 backdrop-blur hover:text-brand">
            Updated {kpis.data ? timeText(kpis.data.asOf) : '—'} <RefreshCw size={11} />
          </button>
        </div>
      </section>
      <FlowTabs />
      <Block s={kpis} h="h-24">
        {k => (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {label: 'New orders', value: k.newOrders, hint: `${nf(k.activeCount)} active`, Icon: Grid3x3},
              {label: 'Paid (prepaid)', value: k.paid, hint: 'Ready for allocation', Icon: House},
              {label: 'Pending payment', value: k.pendingPayment, hint: 'Held until paid', Icon: CreditCard},
              {label: 'Needs allocation', value: k.needsAllocation, hint: 'No warehouse yet', Icon: Diamond},
            ].map(({label, value, hint, Icon}) => (
              <div key={label} className="flex items-start gap-4 rounded-[20px] border border-line bg-surface p-5 shadow-card">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-orange-soft text-brand">
                  <Icon size={16} />
                </span>
                <div>
                  <p className="text-[0.74rem] text-ink-2">{label}</p>
                  <p className="text-[1.45rem] leading-tight font-bold">{nf(value)}</p>
                  <p className="mt-1 text-[0.7rem] font-medium text-green">{hint}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Block>
      <FlowCard title="Order journey">
        <StepStrip steps={JOURNEY} />
      </FlowCard>
    </>
  );

  return (
    <FlowPage slug="new" hero={hero} actions={<RangeSelect />}>
      <FlowCard title="ERP orders" action={<FileButton load={() => repo.ordersCsv(filter)} fallbackName="orders.csv">Export CSV</FileButton>}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <CountTabs tabs={kpis.data?.tabs ?? [{key: 'all', label: 'All'}]} value={tab} onChange={setTab} />
          <SearchBox value={q} onChange={setQ} placeholder="Order no, customer, PIN" className="ml-auto w-[240px]" />
        </div>
        <div className="mb-3 flex flex-wrap gap-2">
          <MiniSelect label="Payment" value={payment} options={Object.keys(PAYMENT)} onChange={v => setPayment(v as keyof typeof PAYMENT)} className="w-[140px]" />
          <MiniSelect label="Channel" value={channel} options={['All channels', ...CHANNELS]} onChange={setChannel} className="w-[130px]" />
          <MiniSelect label="Hold" value={held} options={Object.keys(HELD)} onChange={v => setHeld(v as keyof typeof HELD)} className="w-[140px]" />
          <MiniSelect label="PIN" value={pin} options={['All PINs', ...(pins.data ?? []).map(p => p.label)]} onChange={setPin} className="w-[180px]" />
        </div>
        <RTable head={['ERP Order', 'Customer / PIN', 'Product', 'Amount', 'Payment', 'Warehouse', 'Stage', 'Action']} minW={980}>
          <Rows s={list} cols={8} empty="No orders match these filters.">
            {rows =>
              rows.map(o => (
                <tr key={o.orderId}>
                  <RTd>
                    <p className="font-bold">{o.orderNo}</p>
                    <p className="text-[0.72rem] text-ink-3">
                      <Tag tone={TAG[o.priorityTag][0]}>{TAG[o.priorityTag][1]}</Tag> {o.holdActive ? <Tag tone="amber">On hold</Tag> : null}
                    </p>
                  </RTd>
                  <RTd>
                    <p>{o.customer.farmName ?? o.customer.name ?? '—'}</p>
                    <p className="text-[0.72rem] text-ink-3">
                      {o.pinCode ?? '—'}
                      {o.district ? ` · ${o.district}` : ''}
                    </p>
                  </RTd>
                  <RTd>
                    <p className="max-w-[180px] truncate">{o.product.name ?? '—'}</p>
                    <p className="text-[0.72rem] text-ink-3">
                      {o.quantityLabel}
                      {o.product.moreCount ? ` · +${o.product.moreCount} more` : ''}
                    </p>
                  </RTd>
                  <RTd className="font-semibold">{money(o.amount)}</RTd>
                  <RTd>
                    <PrepaidTag paid={o.paymentStatus === 'PAID' || o.paymentStatus === 'PARTIALLY_REFUNDED'} />
                  </RTd>
                  <RTd>{o.warehouses.map(w => w.code ?? w.name).join(', ') || '—'}</RTd>
                  <RTd>{o.shipmentStatuses[0] ? <StageTag stage={o.shipmentStatuses[0]} /> : <Tag tone="orange">Unassigned</Tag>}</RTd>
                  <RTd>
                    <SmallBtn arrow onClick={() => setOpen(o.orderId)}>
                      Open order
                    </SmallBtn>
                  </RTd>
                </tr>
              ))
            }
          </Rows>
        </RTable>
        {list.pager}
      </FlowCard>
      <OrderDrawer key={open ?? 'none'} orderId={open} onClose={() => setOpen(null)} />
    </FlowPage>
  );
}
