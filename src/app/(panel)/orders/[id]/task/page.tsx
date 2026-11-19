'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useEffect, useState} from 'react';
import {CalendarClock, ChevronDown, ChevronRight, ClipboardList, Clock3, Flag, PackageCheck, ShoppingCart, Truck, UserRound, Warehouse} from 'lucide-react';
import {OrderSummaryCard, ProductThumb, ViewOrderLink, orderDate, totalQty} from '@/components/orders/OrderParts';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {FulfilmentTask} from '@/types';

const PRIORITIES: FulfilmentTask['priority'][] = ['High', 'Medium', 'Low'];
const dmy = (iso: string) => new Date(iso).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'});
const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const initials = (n: string) =>
  n
    .split(' (')[0]!
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2);

export default function AssignTaskPage() {
  const {id} = useParams<{id: string}>();
  const res = useResource(() => warehouseRepository.sales.pickList(id), [id]);
  const d = res.data;
  const [operator, setOperator] = useState('');
  const [priority, setPriority] = useState<FulfilmentTask['priority']>('High');
  const [deadline, setDeadline] = useState('');
  const [checks, setChecks] = useState<boolean[]>([]);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!d) return;
    const t = d.order.task;
    setOperator(t?.operator ?? d.operators[0] ?? '');
    setPriority(t?.priority ?? 'High');
    setDeadline(t?.deadline ?? localInput(new Date(Date.now() + d.slaHours * 36e5)));
    setChecks(t?.checklist ?? d.checklist.map(() => false));
  }, [d]);

  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d || !deadline) return <PageSkeleton />;
  const o = d.order;
  const assigned = !!o.task;
  const slaEnd = new Date(new Date(o.date).getTime() + d.slaHours * 36e5);
  const lateDeadline = new Date(deadline) > slaEnd;
  const blocked = !o.warehouse ? 'Allocate a warehouse first.' : o.payment !== 'Paid' ? 'Payment is pending for this order.' : '';

  const submit = async () => {
    if (!operator) return setErr('Choose an operator.');
    if (!deadline || new Date(deadline).getTime() < Date.now() - 6e4) return setErr('Deadline must be in the future.');
    setErr('');
    setSaving(true);
    try {
      await warehouseRepository.sales.assignTask(o.id, {operator, priority, deadline, checklist: checks});
      toast.success('Fulfilment task assigned', `${o.id} → ${operator.split(' (')[0]} · ${priority} priority`);
      res.retry();
    } catch (e) {
      toast.error('Could not assign task', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const toggle = async (i: number) => {
    const next = checks.map((c, j) => (j === i ? !c : c));
    setChecks(next);
    if (assigned) {
      await warehouseRepository.sales.updateChecklist(o.id, next);
      if (next.every(Boolean)) toast.success('Checklist complete', 'Order is ready at the dispatch area.');
    }
  };
  const done = checks.filter(Boolean).length;
  const fieldCls = 'h-12 w-full appearance-none rounded-lg bg-blue-soft/70 px-3.5 text-[0.95rem] font-medium outline-none focus:ring-2 focus:ring-brand/30';

  return (
    <div className="rise space-y-5">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[0.86rem] text-ink-2">
        <Link href="/orders" className="hover:text-brand">
          Order
        </Link>
        <ChevronRight size={13} />
        <Link href={`/orders/${o.id}/allocate`} className="hover:text-brand">
          Fulfilment
        </Link>
        <ChevronRight size={13} /> <span className="text-ink">Assign Fulfilment Task (W3.06)</span>
      </nav>
      <div>
        <h1 className="text-[clamp(1.6rem,2.8vw,2.1rem)] font-bold tracking-tight">Assign Fulfilment Task</h1>
        <p className="mt-1 text-ink-2">Assign a warehouse operator to pick and pack the order with bin details, priority and deadline.</p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.75fr_1fr]">
        <div className="space-y-5">
          <section className="rounded-2xl border border-line bg-surface card-pad shadow-card">
            <div className="mb-4 flex items-center gap-2">
              <ShoppingCart size={19} className="text-brand" />
              <h2 className="flex-1 text-[1.15rem] font-semibold">Order Details</h2>
              <span className={cn('rounded-md px-2 py-0.5 text-[0.78rem] font-semibold', assigned ? 'bg-blue-soft text-blue' : blocked ? 'bg-amber-soft text-[#b45309]' : 'bg-green-soft text-green')}>{assigned ? 'Task Assigned' : blocked ? 'Not Ready' : 'Ready for Fulfilment'}</span>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
              {(
                [
                  ['Order ID', <span key="id" className="text-[1.05rem] font-bold">{o.id}</span>],
                  ['Customer', o.customer],
                  ['PIN Code', o.pin],
                  ['Order Date', orderDate(o.date)],
                  ['Delivery Type', <span key="dt" className="inline-flex items-center gap-1.5"><Truck size={15} /> {o.deliveryType}</span>],
                  ['Fulfil From', <span key="ff" className="inline-flex items-center gap-1.5"><Warehouse size={15} /> {o.warehouse ?? '—'}</span>],
                  ['Total Items', o.items.length],
                  ['Total Qty', `${fmt(totalQty(o))} Units`],
                ] as const
              ).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">{k}</dt>
                  <dd className="mt-1 font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="rounded-2xl border border-line bg-surface card-pad shadow-card">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <PackageCheck size={19} className="text-brand" />
              <h2 className="flex-1 text-[1.15rem] font-semibold">Products &amp; Bin Allocation (FEFO)</h2>
              <span className="rounded-md bg-green-soft px-2 py-0.5 text-[0.78rem] font-semibold text-green">Allocation: FEFO (Earliest Expiry First)</span>
            </div>
            <div className="thin-scroll overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-[0.9rem]">
                <thead className="bg-table-head text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
                  <tr>
                    <th className="px-3 py-3.5">Sr.</th>
                    <th className="px-3 py-3.5">Product</th>
                    <th className="px-3 py-3.5">Batch No.</th>
                    <th className="px-3 py-3.5">Expiry</th>
                    <th className="px-3 py-3.5">Bin Location</th>
                    <th className="px-3 py-3.5 text-right">Pick Qty</th>
                    <th className="px-3 py-3.5 text-right">Available Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {d.lines.map((l, i) => {
                    const soon = (new Date(l.expiry).getTime() - Date.now()) / 864e5 < 60;
                    const short = l.available < l.pickQty;
                    return (
                      <tr key={l.sku}>
                        <td className="px-3 py-4 text-ink-2">{i + 1}</td>
                        <td className="px-3 py-4">
                          <span className="flex items-center gap-3">
                            <ProductThumb tone={l.tone} />
                            <span>
                              <span className="block font-semibold">{l.name}</span>
                              <span className="text-[0.8rem] text-ink-3">SKU: {l.sku}</span>
                            </span>
                          </span>
                        </td>
                        <td className="px-3 py-4 font-mono">{l.batch}</td>
                        <td className={cn('px-3 py-4 font-semibold', soon ? 'text-red' : 'text-green')}>{dmy(l.expiry)}</td>
                        <td className="px-3 py-4">
                          <span className="rounded-md bg-green-soft px-2 py-1 font-mono font-semibold text-[#0f6b47] dark:text-green">{l.bin}</span>
                        </td>
                        <td className="px-3 py-4 text-right font-bold">
                          {fmt(l.pickQty)} {l.unit}
                        </td>
                        <td className={cn('px-3 py-4 text-right', short ? 'font-semibold text-red' : 'text-ink-2')}>
                          {fmt(l.available)} {l.unit}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="space-y-5">
          <section className="rounded-2xl border border-line bg-surface card-pad shadow-card">
            <div className="mb-4 flex items-center gap-2 border-b border-line pb-4">
              <UserRound size={19} className="text-brand" />
              <h2 className="text-[1.15rem] font-semibold">Task Assignment</h2>
            </div>
            <div className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-[0.86rem] font-semibold">
                  Assign To (Warehouse Operator) <span className="text-brand">*</span>
                </span>
                <span className="relative block">
                  <span className="pointer-events-none absolute top-1/2 left-3 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-green text-[0.7rem] font-bold text-white">{initials(operator)}</span>
                  <select value={operator} disabled={assigned} onChange={e => setOperator(e.target.value)} className={cn(fieldCls, 'pl-12')}>
                    {d.operators.map(op => (
                      <option key={op}>{op}</option>
                    ))}
                  </select>
                  <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" />
                </span>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[0.86rem] font-semibold">
                  Priority <span className="text-brand">*</span>
                </span>
                <span className="relative block">
                  <Flag size={16} className={cn('pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2', priority === 'High' ? 'text-red' : priority === 'Medium' ? 'text-amber' : 'text-ink-3')} />
                  <select value={priority} disabled={assigned} onChange={e => setPriority(e.target.value as FulfilmentTask['priority'])} className={cn(fieldCls, 'pl-10')}>
                    {PRIORITIES.map(p => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                  <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" />
                </span>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[0.86rem] font-semibold">
                  Task Deadline <span className="text-brand">*</span>
                </span>
                <span className="relative block">
                  <CalendarClock size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-2" />
                  <input type="datetime-local" value={deadline} disabled={assigned} onChange={e => setDeadline(e.target.value)} className={cn(fieldCls, 'pl-10')} />
                </span>
              </label>
              <p className={cn('flex items-center gap-2 rounded-lg px-3.5 py-3 text-[0.88rem] font-semibold', lateDeadline ? 'bg-red-soft text-red' : 'bg-orange-soft text-[#c2410c] dark:text-orange')}>
                <Clock3 size={17} /> Order SLA: Dispatch within {d.slaHours} hours{lateDeadline ? ' — deadline is past the SLA' : ''}
              </p>
              {err || blocked ? <p className="text-[0.84rem] font-medium text-red">{err || blocked}</p> : null}
              {assigned ? (
                <p className="rounded-lg bg-green-soft px-3.5 py-3 text-[0.88rem] font-semibold text-green">
                  Assigned to {o.task!.operator.split(' (')[0]} · {new Date(o.task!.assignedAt).toLocaleString('en-IN', {hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short'})}
                </p>
              ) : (
                <Button className="w-full" size="lg" loading={saving} disabled={!!blocked} onClick={submit}>
                  Assign Task
                </Button>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface card-pad shadow-card">
            <div className="mb-3 flex items-center gap-2 border-b border-line pb-4">
              <ClipboardList size={19} className="text-brand" />
              <h2 className="flex-1 text-[1.15rem] font-semibold">Task Checklist</h2>
              <span className="text-[0.82rem] text-ink-2">
                {done}/{checks.length}
              </span>
            </div>
            <ul className="space-y-1">
              {d.checklist.map((c, i) => (
                <li key={c}>
                  <label className={cn('flex cursor-pointer items-start gap-3 rounded-lg px-1 py-2.5 text-[0.92rem] hover:bg-surface-2', checks[i] && 'text-ink-3 line-through')}>
                    <input type="checkbox" checked={!!checks[i]} onChange={() => toggle(i)} className="mt-0.5 size-[18px] shrink-0 accent-[var(--brand)]" />
                    {c}
                  </label>
                </li>
              ))}
            </ul>
            {!assigned ? <p className="mt-2 text-[0.78rem] text-ink-3">Ticks are saved once the task is assigned.</p> : null}
          </section>
        </div>
      </div>

      <OrderSummaryCard o={o} action={<ViewOrderLink href={`/orders/${o.id}/allocate`} />} />
    </div>
  );
}
