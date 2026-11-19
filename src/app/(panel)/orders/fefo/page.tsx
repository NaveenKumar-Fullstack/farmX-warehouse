'use client';
import {useMemo, useState} from 'react';
import {ArrowLeft, ArrowRightLeft, ArrowUp, Calendar, Check, ChevronDown, FileText, Info, Lock, MapPin, MoreVertical, ShieldCheck, User, Warehouse} from 'lucide-react';
import {Box, OpsHead, Tag} from '@/components/ops/OpsKit';
import {ProductThumb} from '@/components/orders/OrderParts';
import {Modal} from '@/components/ui/Modal';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {type OpsDb, useOps} from '@/repositories/ops.repository';
import {toast} from '@/store';

type Item = OpsDb['fefo']['items'][number];
type Sort = 'expiry-asc' | 'expiry-desc' | 'available';
const dmy = (iso: string) => new Date(iso).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'});
const allocated = (it: Item) => it.batches.reduce((t, b) => t + b.reserve, 0);

/** FEFO: fill from earliest expiry; `first` batch (manual change) is filled before the rest. */
function fefo(it: Item, first?: string): Item {
  const order = [...it.batches].sort((a, b) => (a.batch === first ? -1 : b.batch === first ? 1 : a.expiry.localeCompare(b.expiry)));
  let left = it.ordered;
  const take = new Map(order.map(b => {
    const q = Math.min(b.available, left);
    left -= q;
    return [b.batch, q];
  }));
  return {...it, batches: it.batches.map(b => ({...b, reserve: take.get(b.batch) ?? 0}))};
}

export default function FefoAllocationPage() {
  const {data: d, update, status, error, retry} = useOps('fefo');
  const [tab, setTab] = useState<'alloc' | 'summary'>('alloc');
  const [onlyRec, setOnlyRec] = useState(false);
  const [sort, setSort] = useState<Sort>('expiry-asc');
  const [open, setOpen] = useState<string[]>(['CF-20KG']);
  const [selected, setSelected] = useState<{sku: string; batch: string} | null>(null);
  const [menu, setMenu] = useState('');
  const [confirm, setConfirm] = useState(false);
  const totals = useMemo(() => {
    const items = d?.items ?? [];
    const ordered = items.reduce((t, i) => t + i.ordered, 0);
    return {ordered, allocated: items.reduce((t, i) => t + allocated(i), 0)};
  }, [d]);

  if (status === 'error' && !d) return <ErrorState error={error} onRetry={retry} />;
  if (!d) return <PageSkeleton />;
  const toAllocate = totals.ordered - totals.allocated;
  const locked = d.reserved;
  const fefoFirst = (it: Item) => [...it.batches].sort((a, b) => a.expiry.localeCompare(b.expiry));
  const recommended = (it: Item, batch: string) => fefo({...it, batches: it.batches}).batches.find(b => b.batch === batch)!.reserve > 0;

  const setItem = (sku: string, fn: (it: Item) => Item) => update(x => ({...x, items: x.items.map(i => (i.sku === sku ? fn(i) : i))}));
  const setReserve = (it: Item, batch: string, raw: number) => {
    const others = it.batches.filter(b => b.batch !== batch).reduce((t, b) => t + b.reserve, 0);
    const b = it.batches.find(x => x.batch === batch)!;
    const q = Math.max(0, Math.min(Math.floor(raw) || 0, b.available, it.ordered - others));
    if (q !== Math.floor(raw)) toast.info('Quantity adjusted', `Max ${Math.min(b.available, it.ordered - others)} for ${batch}`);
    setItem(it.sku, i => ({...i, batches: i.batches.map(x => (x.batch === batch ? {...x, reserve: q} : x))}));
  };
  const changeBatch = (sku: string, batch: string) => {
    setItem(sku, i => fefo(i, batch));
    setSelected({sku, batch});
    toast.success('Batch changed', `${batch} is now filled first (FEFO override)`);
  };
  const reserve = () => {
    update(x => ({...x, reserved: true, order: {...x.order, status: 'Reserved'}}));
    setConfirm(false);
    toast.success('Stock reserved', `${fmt(totals.allocated)} units held across ${d.items.reduce((t, i) => t + i.batches.filter(b => b.reserve).length, 0)} batches for ${d.order.id}`);
  };

  return (
    <div className="rise space-y-5">
      <OpsHead back={{href: '/orders', label: 'Back to dashboard'}} title="FEFO Stock Allocation" subtitle="Reserve stock for this order based on First Expiry First Out (earliest expiry used first)." />

      <Box className="p-5">
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-4">
          {(
            [
              [FileText, 'Order ID', <span key="o" className="flex items-center gap-2">{d.order.id} <Tag tone={locked ? 'green' : 'red'}>{d.order.status}</Tag></span>],
              [User, 'Customer', d.order.customer],
              [MapPin, 'Delivery PIN', d.order.pin],
              [Calendar, 'Order Date', d.order.date],
              [Warehouse, 'Fulfilment From', d.order.from],
            ] as const
          ).map(([I, k, v], i) => (
            <div key={k} className="flex items-center gap-3">
              <span className={cn('grid size-10 shrink-0 place-items-center rounded-full', i === 0 ? 'rounded-xl bg-orange-soft text-brand' : 'bg-blue-soft text-ink-2')}>
                <I size={18} />
              </span>
              <span>
                <span className="block text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">{k}</span>
                <span className="block text-[1rem] font-semibold">{v}</span>
              </span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl bg-blue-soft/50 px-4 py-3 text-[0.88rem]">
          <span>
            Total Items: <b className="text-[1.05rem]">{d.items.length}</b>
          </span>
          <span>
            Total Order Qty: <b className="text-[1.05rem]">{fmt(totals.ordered)}</b>
          </span>
          <span>
            {locked ? 'Reserved' : 'To be Allocated'}: <b className={cn('text-[1.05rem]', locked ? 'text-green' : 'text-brand')}>{fmt(locked ? totals.allocated : totals.ordered)}</b>
            {!locked && toAllocate > 0 ? <span className="ml-2 text-[0.8rem] text-red">({toAllocate} unallocated)</span> : null}
          </span>
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-blue/30 bg-surface px-3 py-1.5 text-[0.82rem] font-semibold text-blue">
            <ShieldCheck size={15} /> Allocation Mode: FEFO (Earliest Expiry First)
          </span>
        </div>
      </Box>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-2">
          {(
            [
              ['alloc', 'Stock Allocation (FEFO)'],
              ['summary', 'Allocation Summary'],
            ] as const
          ).map(([id, l]) => (
            <button key={id} onClick={() => setTab(id)} className={cn('h-10 rounded-lg px-4 text-[0.88rem] font-semibold', tab === id ? 'brand-gradient text-white' : 'bg-surface text-ink-2 shadow-card')}>
              {l}
            </button>
          ))}
        </div>
        <span className="flex-1" />
        <label className="flex cursor-pointer items-center gap-2.5 text-[0.88rem] font-medium">
          <button role="switch" aria-checked={onlyRec} onClick={() => setOnlyRec(v => !v)} className={cn('relative h-6 w-11 rounded-full transition', onlyRec ? 'bg-brand' : 'bg-line-strong')}>
            <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', onlyRec ? 'left-[22px]' : 'left-0.5')} />
          </button>
          Show only recommended (FEFO) batches
        </label>
        <label className="relative flex h-10 items-center rounded-lg bg-surface px-3 text-[0.86rem] shadow-card">
          <span className="text-ink-2">Sort by:&nbsp;</span>
          <select value={sort} onChange={e => setSort(e.target.value as Sort)} className="appearance-none bg-transparent pr-6 font-semibold outline-none">
            <option value="expiry-asc">Expiry Date (Earliest First)</option>
            <option value="expiry-desc">Expiry Date (Latest First)</option>
            <option value="available">Available Qty (Highest)</option>
          </select>
          <ChevronDown size={15} className="pointer-events-none absolute right-2.5" />
        </label>
      </div>

      {tab === 'alloc' ? (
        <div className="space-y-3">
          {d.items.map(it => {
            const isOpen = open.includes(it.sku);
            const done = allocated(it);
            const rows = [...it.batches]
              .filter(b => !onlyRec || recommended(it, b.batch) || b.reserve > 0)
              .sort((a, b) => (sort === 'available' ? b.available - a.available : sort === 'expiry-desc' ? b.expiry.localeCompare(a.expiry) : a.expiry.localeCompare(b.expiry)));
            return (
              <Box key={it.sku} className="overflow-hidden">
                <button onClick={() => setOpen(o => (isOpen ? o.filter(x => x !== it.sku) : [...o, it.sku]))} aria-expanded={isOpen} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                  <ProductThumb tone={it.tone} className="size-12" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[1.05rem] font-semibold">{it.name}</span>
                    <span className="text-[0.84rem] text-ink-2">
                      SKU: <b className="text-ink">{it.sku}</b> <span className="mx-2 text-ink-3">|</span> Ordered Qty: <b className="text-brand">{it.ordered}</b>
                    </span>
                  </span>
                  <span className={cn('inline-flex items-center gap-1 rounded-full px-3 py-1 text-[0.84rem] font-semibold', done === it.ordered ? 'bg-blue-soft text-blue' : 'bg-red-soft text-red')}>
                    {done === it.ordered ? <Check size={14} /> : null} {done} / {it.ordered} Allocated
                  </span>
                  <ChevronDown size={18} className={cn('text-ink-2 transition', isOpen && 'rotate-180')} />
                </button>
                {isOpen ? (
                  <div className="thin-scroll overflow-x-auto border-t border-line">
                    <table className="w-full min-w-[880px] text-left text-[0.9rem]">
                      <thead className="bg-blue-soft/50 text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
                        <tr>
                          <th className="px-4 py-3">Batch No.</th>
                          <th className="px-3 py-3">
                            <span className="inline-flex items-center gap-1">
                              Expiry Date <ArrowUp size={14} className={cn('text-red transition', sort === 'expiry-desc' && 'rotate-180')} />
                            </span>
                          </th>
                          <th className="px-3 py-3">Bin Location</th>
                          <th className="px-3 py-3 text-right">Available Qty</th>
                          <th className="px-3 py-3 text-center">
                            <span className="inline-flex items-center gap-1">
                              Reserve Qty <span title="Edit to override FEFO quantities"><Info size={14} /></span>
                            </span>
                          </th>
                          <th className="px-3 py-3 text-right">Remaining Qty</th>
                          <th className="px-3 py-3 text-center">Action</th>
                          <th className="w-10" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {rows.map(b => {
                          const sel = selected?.sku === it.sku && selected.batch === b.batch;
                          return (
                            <tr key={b.batch} onClick={() => setSelected({sku: it.sku, batch: b.batch})} className={cn('cursor-pointer', sel ? 'bg-orange-soft/50' : 'hover:bg-surface-2')}>
                              <td className="px-4 py-3">
                                <span className="flex items-center gap-3">
                                  {recommended(it, b.batch) ? <span className="rounded-md bg-blue-soft px-2 py-1 text-[0.74rem] leading-tight font-semibold text-blue">Recommended<br />(FEFO)</span> : <span className="w-[86px]" />}
                                  <b>{b.batch}</b>
                                </span>
                              </td>
                              <td className="px-3 py-3">{dmy(b.expiry)}</td>
                              <td className="px-3 py-3">
                                <span className="rounded bg-muted px-2 py-0.5 font-mono text-[0.8rem]">{b.bin}</span>
                              </td>
                              <td className="px-3 py-3 text-right">{fmt(b.available)}</td>
                              <td className="px-3 py-3 text-center" onClick={e => e.stopPropagation()}>
                                <input type="number" min={0} value={b.reserve} disabled={locked} onChange={e => setReserve(it, b.batch, Number(e.target.value))} aria-label={`Reserve qty ${b.batch}`} className="h-9 w-20 rounded-lg border border-line bg-surface text-center font-semibold shadow-card outline-none focus:border-brand disabled:opacity-70" />
                              </td>
                              <td className="px-3 py-3 text-right">{fmt(b.available - b.reserve)}</td>
                              <td className="px-3 py-3 text-center" onClick={e => e.stopPropagation()}>
                                {b.reserve > 0 && b.reserve >= b.available ? (
                                  <Tag tone="blue">
                                    <Check size={13} /> Reserved
                                  </Tag>
                                ) : (
                                  <button disabled={locked} onClick={() => changeBatch(it.sku, b.batch)} className="inline-flex items-center gap-2 rounded-lg bg-surface px-3 py-1 text-[0.8rem] leading-tight font-semibold shadow-card disabled:opacity-50">
                                    <ArrowRightLeft size={14} /> Change
                                    <br />
                                    Batch
                                  </button>
                                )}
                              </td>
                              <td className="relative pr-3" onClick={e => e.stopPropagation()}>
                                <button onClick={() => setMenu(menu === b.batch ? '' : b.batch)} aria-label={`More for ${b.batch}`} className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-muted">
                                  <MoreVertical size={16} />
                                </button>
                                {menu === b.batch ? (
                                  <div className="pop-in absolute right-2 z-20 mt-1 w-44 rounded-xl border border-line bg-surface p-1 text-[0.86rem] shadow-pop">
                                    <button disabled={locked} onClick={() => (setReserve(it, b.batch, Math.min(b.available, it.ordered - (done - b.reserve))), setMenu(''))} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-muted">Fill from this batch</button>
                                    <button disabled={locked} onClick={() => (setReserve(it, b.batch, 0), setMenu(''))} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-muted">Clear reservation</button>
                                  </div>
                                ) : null}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </Box>
            );
          })}
        </div>
      ) : (
        <Box className="overflow-hidden">
          <table className="w-full text-left text-[0.9rem]">
            <thead className="bg-table-head text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
              <tr>
                <th className="px-5 py-3">Product</th>
                <th className="px-3 py-3">Batches used (FEFO order)</th>
                <th className="px-3 py-3 text-right">Allocated</th>
                <th className="px-3 py-3 text-right">Ordered</th>
                <th className="px-5 py-3">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {d.items.map(it => (
                <tr key={it.sku}>
                  <td className="px-5 py-3.5 font-semibold">{it.name}</td>
                  <td className="px-3 py-3.5 text-ink-2">
                    {fefoFirst(it)
                      .filter(b => b.reserve)
                      .map(b => `${b.batch} × ${b.reserve}`)
                      .join(', ') || '—'}
                  </td>
                  <td className="px-3 py-3.5 text-right font-bold">{allocated(it)}</td>
                  <td className="px-3 py-3.5 text-right">{it.ordered}</td>
                  <td className="px-5 py-3.5">{allocated(it) === it.ordered ? <Tag tone="green">Complete</Tag> : <Tag tone="red">Short {it.ordered - allocated(it)}</Tag>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Box>
      )}

      <Box className="flex flex-wrap items-center gap-3 px-5 py-4">
        <Button variant="soft" className="!bg-blue-soft !text-ink" href="/orders">
          <ArrowLeft size={16} /> Back to Order
        </Button>
        <span className="flex-1" />
        <button
          disabled={locked || !selected}
          onClick={() => selected && changeBatch(selected.sku, selected.batch)}
          title={selected ? `${selected.batch} first` : 'Click a batch row first'}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-surface px-4 text-[0.88rem] font-semibold shadow-card disabled:opacity-50">
          <ArrowRightLeft size={16} /> Change Batch (Selected)
        </button>
        {locked ? (
          <Button variant="outline" onClick={() => (update(x => ({...x, reserved: false, order: {...x.order, status: 'New'}})), toast.info('Reservation released'))}>
            Release reservation
          </Button>
        ) : (
          <Button onClick={() => (toAllocate > 0 ? setConfirm(true) : reserve())}>
            <Lock size={16} /> Reserve Stock
          </Button>
        )}
      </Box>

      <Modal open={confirm} onClose={() => setConfirm(false)} label="Partial reservation" className="max-w-md p-6">
        <p className="text-[1.15rem] font-semibold">Reserve with {toAllocate} units short?</p>
        <p className="mt-2 text-[0.9rem] text-ink-2">The unallocated balance will be sent to the backorder queue. You can also go back and fill it from another batch.</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={() => setConfirm(false)}>
            Go back
          </Button>
          <Button onClick={reserve}>Reserve anyway</Button>
        </div>
      </Modal>
    </div>
  );
}
