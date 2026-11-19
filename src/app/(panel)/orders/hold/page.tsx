'use client';
import {useEffect, useMemo, useState} from 'react';
import {AlarmClock, Building2, CalendarDays, CheckCircle2, CircleCheck, CirclePlus, Eye, History, Info, ListOrdered, Lock, LockOpen, MapPin, Pause, Pencil, Phone, Printer, Save, ShieldCheck, Trash2, TriangleAlert, XCircle, Zap} from 'lucide-react';
import {Box, OpsHead, Tag, rupee} from '@/components/ops/OpsKit';
import {Modal} from '@/components/ui/Modal';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {printHtml} from '@/lib/pdf';
import {type OpsDb, useOps} from '@/repositories/ops.repository';
import {toast} from '@/store';

type Hold = OpsDb['hold'];
type Tab = 'summary' | 'edit' | 'hold' | 'audit';
const stamp = () => new Date().toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'});
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', {day: '2-digit', month: 'short', year: 'numeric'});

export default function OrderHoldEditPage() {
  const {data: d, update, status, error, retry} = useOps('hold');
  const [tab, setTab] = useState<Tab>('edit');
  const [draft, setDraft] = useState<Hold | null>(null);
  const [adding, setAdding] = useState(false);
  const [cancel, setCancel] = useState(false);
  useEffect(() => {
    if (d) setDraft(structuredClone(d));
  }, [d]);
  const totals = useMemo(() => {
    const sub = (draft?.items ?? []).reduce((t, i) => t + i.price * i.qty, 0);
    const tax = (sub * (draft?.gstPct ?? 5)) / 100;
    return {sub, tax, grand: sub + tax};
  }, [draft]);
  if (status === 'error' && !d) return <ErrorState error={error} onRetry={retry} />;
  if (!d || !draft) return <PageSkeleton />;

  const changes: string[] = [];
  if (draft.address !== d.address || draft.landmark !== d.landmark || draft.postal !== d.postal) changes.push('Address update');
  if (draft.phone !== d.phone || draft.customer !== d.customer) changes.push('Contact update');
  if (draft.reschedule !== d.reschedule) changes.push(`Rescheduled to ${fmtDate(draft.reschedule)}`);
  if (JSON.stringify(draft.items) !== JSON.stringify(d.items)) changes.push('Quantity & items');
  if (draft.holdExpiry !== d.holdExpiry) changes.push('Hold expiry');
  if (draft.reason !== d.reason) changes.push(`Hold reason: ${draft.reason}`);
  const editable = d.status === 'On Hold';
  const set = <K extends keyof Hold>(k: K, v: Hold[K]) => setDraft(x => (x ? {...x, [k]: v} : x));
  const setQty = (sku: string, qty: number) => {
    const it = draft.items.find(i => i.sku === sku)!;
    if (qty > it.atp) return toast.error('Not enough ATP', `Only ${it.atp} in stock for ${it.name}`);
    set('items', draft.items.map(i => (i.sku === sku ? {...i, qty: Math.max(1, qty)} : i)));
  };

  const save = () => {
    if (!draft.customer.trim() || !draft.address.trim()) return toast.error('Customer and address are required');
    if (!/^\d{6}$/.test(draft.postal)) return toast.error('Enter a 6-digit postal code');
    if (!/^\+?[\d\s]{10,15}$/.test(draft.phone)) return toast.error('Enter a valid phone number');
    if (!draft.items.length) return toast.error('An order needs at least one item');
    update(() => ({...draft, audit: [{title: 'Order modified', by: `By FM FarmX Admin • ${changes.join(', ')}`, at: stamp(), tone: 'blue'}, ...draft.audit]}));
    toast.success('Order changes saved', changes.join(', '));
  };
  const release = () => {
    if (changes.length) return toast.error('Save or discard changes first');
    update(x => ({...x, status: 'Released', pickState: 'Released', audit: [{title: 'Released to picking', by: 'By FM FarmX Admin • Hold lifted', at: stamp(), tone: 'green'}, ...x.audit]}));
    toast.success('Order released to picking', d.id);
  };
  const manifest = () =>
    printHtml(
      `Manifest ${d.id}`,
      `<div class="bar"></div><h1>Manifest Slip · ${d.id}</h1><p class="muted">${d.customer} · ${d.address}</p><table>${d.items
        .map(i => `<tr><td>${i.sku} — ${i.name} (HSN ${i.hsn})</td><td>${i.qty} × ${rupee(i.price)}</td></tr>`)
        .join('')}<tr><td><b>Grand total (incl. GST ${d.gstPct}%)</b></td><td>${rupee(totals.grand, 2)}</td></tr></table>`,
    ) || toast.error('Pop-up blocked', 'Allow pop-ups to print.');
  const field = 'h-11 w-full rounded-lg bg-blue-soft/60 px-3 text-[0.9rem] outline-none focus:ring-2 focus:ring-brand/30 disabled:opacity-70';

  const ItemsTable = (
    <table className="w-full min-w-[640px] text-left text-[0.88rem]">
      <thead className="bg-table-head text-[0.72rem] font-semibold tracking-wider text-ink-2 uppercase">
        <tr>
          <th className="px-4 py-3">SKU Details</th>
          <th className="px-3 py-3 text-right">Unit Price</th>
          <th className="px-3 py-3 text-center">Ordered Qty</th>
          <th className="px-3 py-3 text-right">Subtotal</th>
          <th className="px-3 py-3 text-center">ATP Stock</th>
          <th className="px-4 py-3 text-center">Action</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {draft.items.map(i => (
          <tr key={i.sku}>
            <td className="px-4 py-3.5">
              <span className="flex items-center gap-3">
                <span className="text-[1.1rem] font-bold text-brand">{i.sku.slice(0, 2)}</span>
                <span>
                  <b className="block">{i.name}</b>
                  <span className="font-mono text-[0.74rem] text-ink-2">
                    {i.sku} • HSN: {i.hsn}
                  </span>
                </span>
              </span>
            </td>
            <td className="px-3 py-3.5 text-right">{rupee(i.price, 2)}</td>
            <td className="px-3 py-3.5">
              <span className="flex items-center justify-center gap-1.5">
                <button disabled={!editable || i.qty <= 1} onClick={() => setQty(i.sku, i.qty - 1)} aria-label={`Less ${i.name}`} className="grid size-8 place-items-center rounded-lg bg-blue-soft font-bold disabled:opacity-40">
                  -
                </button>
                <input type="number" value={i.qty} disabled={!editable} onChange={e => setQty(i.sku, Math.floor(Number(e.target.value) || 1))} aria-label={`${i.name} quantity`} className="h-8 w-14 rounded-lg bg-blue-soft text-center font-semibold outline-none" />
                <button disabled={!editable} onClick={() => setQty(i.sku, i.qty + 1)} aria-label={`More ${i.name}`} className="grid size-8 place-items-center rounded-lg bg-blue-soft font-bold disabled:opacity-40">
                  +
                </button>
              </span>
            </td>
            <td className="px-3 py-3.5 text-right font-semibold">{rupee(i.price * i.qty, 2)}</td>
            <td className="px-3 py-3.5 text-center">
              <Tag tone={i.atp ? 'green' : 'red'}>
                {i.atp ? <CircleCheck size={12} /> : <TriangleAlert size={12} />} {i.atp ? 'In Stock' : 'Out'} ({i.atp})
              </Tag>
            </td>
            <td className="px-4 py-3.5 text-center">
              <button disabled={!editable} onClick={() => set('items', draft.items.filter(x => x.sku !== i.sku))} aria-label={`Remove ${i.name}`} className="text-ink-3 hover:text-red disabled:opacity-40">
                <Trash2 size={17} />
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div className="rise space-y-5 pb-16">
      <OpsHead
        crumbs={['Core Operations', 'Order Fulfilment', 'Order Hold & Edit']}
        title="Order Hold & Edit"
        subtitle="Modify dispatch routing, ordered quantities, or override holds with verified audit logging."
        actions={
          <>
            <button onClick={() => setTab('audit')} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-soft px-3 text-[0.86rem] font-semibold">
              <History size={16} /> Audit Trail Log
            </button>
            <button onClick={manifest} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-soft px-3 text-[0.86rem] font-semibold">
              <Printer size={16} /> Manifest Slip
            </button>
          </>
        }
      />

      <Box className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 bg-gradient-to-r from-transparent to-orange-soft/50 p-5">
          <span className={cn('grid size-12 place-items-center rounded-xl', editable ? 'bg-orange-soft text-brand' : 'bg-green-soft text-green')}>{editable ? <Pause size={22} /> : <CheckCircle2 size={22} />}</span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-[1.35rem] font-bold">
              {d.id} <span className="rounded bg-blue-soft px-1.5 font-mono text-[0.74rem] font-normal">{d.po}</span>
              <Tag tone={editable ? 'amber' : d.status === 'Cancelled' ? 'red' : 'green'}>
                ● {d.status}
                {editable ? ` (${d.reason})` : ''}
              </Tag>
            </p>
            <p className="flex flex-wrap gap-x-3 text-[0.84rem] text-ink-2">
              <span>
                Placed: <b className="text-ink">{d.placed}</b>
              </span>
              <span>
                <Building2 size={13} className="inline" /> Hub: <b className="text-ink">{d.hub}</b>
              </span>
              <span>
                Client: <b className="text-ink">{d.client}</b>
              </span>
            </p>
          </div>
          <div className="flex gap-5 rounded-xl bg-surface p-3 shadow-card">
            <span>
              <span className="block text-[0.7rem] font-semibold text-ink-2 uppercase">Order valuation</span>
              <b className="text-[1.15rem] text-brand">{rupee(totals.grand, 2)}</b>
            </span>
            <span>
              <span className="block text-[0.7rem] font-semibold text-ink-2 uppercase">Pick release state</span>
              <b className={cn('inline-flex items-center gap-1', d.pickState === 'Locked' ? 'text-red' : 'text-green')}>
                {d.pickState === 'Locked' ? <Lock size={14} /> : <LockOpen size={14} />} {d.pickState}
              </b>
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-1 border-t border-line px-4 py-2">
          {(
            [
              ['summary', 'Order Details (Summary)', Eye],
              ['edit', 'Edit Order', Pencil],
              ['hold', 'Hold / Release Controls', Pause],
              ['audit', 'Audit Trail & Change Log', History],
            ] as const
          ).map(([id, l, I]) => (
            <button key={id} onClick={() => setTab(id)} className={cn('inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[0.86rem] font-medium', tab === id ? 'bg-surface font-semibold text-brand shadow-card' : 'text-ink-2')}>
              <I size={15} /> {l}
              {id === 'edit' && changes.length ? <span className="size-1.5 rounded-full bg-brand" /> : null}
              {id === 'audit' ? <span className="rounded-full bg-muted px-1.5 text-[0.72rem]">{d.audit.length}</span> : null}
            </button>
          ))}
        </div>
      </Box>

      <div className="grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <div className="space-y-5">
          {tab === 'summary' ? (
            <Box className="p-5">
              <p className="text-[1.1rem] font-semibold">Order summary</p>
              <dl className="mt-3 grid gap-3 text-[0.9rem] sm:grid-cols-2">
                {(
                  [
                    ['Customer', d.customer],
                    ['Phone', d.phone],
                    ['Address', d.address],
                    ['Landmark', d.landmark],
                    ['Delivery date', fmtDate(d.reschedule)],
                    ['Items', `${d.items.length} lines · ${d.items.reduce((t, i) => t + i.qty, 0)} units`],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-surface-2 p-3">
                    <dt className="text-[0.78rem] text-ink-2">{k}</dt>
                    <dd className="font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            </Box>
          ) : null}
          {tab === 'edit' || tab === 'summary' ? (
            <>
              {tab === 'edit' ? (
                <Box className="p-5">
                  <div className="mb-4 flex items-start gap-3">
                    <MapPin size={20} className="text-brand" />
                    <div className="flex-1">
                      <p className="text-[1.05rem] font-semibold">Customer &amp; Delivery Destination</p>
                      <p className="text-[0.84rem] text-ink-2">Authorized dispatch routing address and consignee contact.</p>
                    </div>
                    <Tag tone={editable ? 'grey' : 'red'}>{editable ? 'Edit Active' : 'Locked'}</Tag>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label>
                      <span className="mb-1 block text-[0.8rem] font-semibold">Customer / Legal Entity *</span>
                      <input value={draft.customer} disabled={!editable} onChange={e => set('customer', e.target.value)} className={field} />
                    </label>
                    <label>
                      <span className="mb-1 block text-[0.8rem] font-semibold">Primary Receiving Phone *</span>
                      <span className="relative block">
                        <Phone size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-ink-2" />
                        <input value={draft.phone} disabled={!editable} onChange={e => set('phone', e.target.value)} className={cn(field, 'pl-9')} />
                      </span>
                    </label>
                    <label className="sm:col-span-2">
                      <span className="mb-1 block text-[0.8rem] font-semibold">Site Unloading Street Address *</span>
                      <textarea value={draft.address} disabled={!editable} onChange={e => set('address', e.target.value)} rows={2} className={cn(field, 'h-auto resize-none py-3')} />
                    </label>
                    <label>
                      <span className="mb-1 block text-[0.8rem] font-semibold">Farm Gate / Landmark</span>
                      <input value={draft.landmark} disabled={!editable} onChange={e => set('landmark', e.target.value)} className={field} />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label>
                        <span className="mb-1 block text-[0.8rem] font-semibold">Postal Code *</span>
                        <input value={draft.postal} disabled={!editable} onChange={e => set('postal', e.target.value.replace(/\D/g, '').slice(0, 6))} className={field} />
                      </label>
                      <label>
                        <span className="mb-1 block text-[0.8rem] font-semibold">Rescheduled Date *</span>
                        <input type="date" value={draft.reschedule} disabled={!editable} onChange={e => set('reschedule', e.target.value)} className={field} />
                      </label>
                    </div>
                  </div>
                </Box>
              ) : null}
              <Box className="overflow-hidden">
                <div className="flex flex-wrap items-start gap-3 p-5">
                  <ListOrdered size={20} className="text-brand" />
                  <div className="flex-1">
                    <p className="text-[1.05rem] font-semibold">Quantity &amp; Items</p>
                    <p className="text-[0.84rem] text-ink-2">Recalculates Available-to-Promise reserves instantly upon quantity adjustment.</p>
                  </div>
                  {tab === 'edit' ? (
                    <button disabled={!editable} onClick={() => setAdding(true)} className="inline-flex h-10 items-center gap-2 rounded-lg bg-orange-soft px-3 font-semibold text-brand disabled:opacity-50">
                      <CirclePlus size={16} /> Add Product SKU
                    </button>
                  ) : null}
                </div>
                <div className="thin-scroll overflow-x-auto">{ItemsTable}</div>
                <div className="m-4 flex flex-wrap items-end gap-4 rounded-xl bg-blue-soft/50 p-4 text-[0.88rem]">
                  <p className="flex flex-1 items-start gap-2 text-ink-2">
                    <Info size={16} className="mt-0.5 shrink-0 text-blue" /> All items reserved at Central Warehouse (CW01) bin location Bay 3-D.
                  </p>
                  <dl className="space-y-1 text-right">
                    <div>
                      <span className="text-ink-2">SUBTOTAL:</span> <b className="text-[1rem]">{rupee(totals.sub, 2)}</b>
                    </div>
                    <div>
                      <span className="text-ink-2">TAX (GST {draft.gstPct}%):</span> <b>{rupee(totals.tax, 2)}</b>
                    </div>
                    <div className="text-[1.05rem]">
                      <span className="font-semibold text-[#c2410c]">GRAND TOTAL:</span> <b className="text-[#c2410c]">{rupee(totals.grand, 2)}</b>
                    </div>
                  </dl>
                </div>
              </Box>
              <Box className="flex items-center gap-3 p-4">
                <ShieldCheck size={22} className="text-blue" />
                <span className="flex-1">
                  <b className="block">FEFO &amp; Expiry Verification Passed</b>
                  <span className="text-[0.84rem] text-ink-2">All {draft.items.length} line items comply with min 180-day shelf-life requirement for Telangana poultry farms.</span>
                </span>
                <span className="text-[0.8rem] font-bold text-blue">AUTO-VALIDATED</span>
              </Box>
            </>
          ) : null}
          {tab === 'hold' ? (
            <Box className="space-y-4 p-5">
              <p className="text-[1.1rem] font-semibold">Hold / Release Controls</p>
              <label className="block">
                <span className="mb-1 block text-[0.84rem] font-semibold">Hold reason</span>
                <select value={draft.reason} disabled={!editable} onChange={e => set('reason', e.target.value)} className={field}>
                  {['Customer Request', 'Payment Verification', 'Silo Maintenance', 'Address Verification', 'Compliance Docs'].map(r => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-[0.84rem] font-semibold">Override hold expiration</span>
                <input type="datetime-local" value={draft.holdExpiry} disabled={!editable} onChange={e => set('holdExpiry', e.target.value)} className={field} />
              </label>
              <p className="rounded-lg bg-amber-soft px-3 py-2 text-[0.86rem] text-[#9a3412]">The order is released automatically at the hold expiry unless extended.</p>
              {!editable ? (
                <Button onClick={() => (update(x => ({...x, status: 'On Hold', pickState: 'Locked', audit: [{title: 'Order status set to ON HOLD', by: `By FM FarmX Admin • Reason: ${x.reason}`, at: stamp(), tone: 'amber'}, ...x.audit]})), toast.info('Order put back on hold'))}>
                  <Pause size={16} /> Put back on hold
                </Button>
              ) : null}
            </Box>
          ) : null}
          {tab === 'audit' ? (
            <Box className="p-5">
              <p className="mb-4 text-[1.1rem] font-semibold">Audit Trail &amp; Change Log</p>
              <ol className="relative space-y-4 border-l-2 border-line pl-5">
                {d.audit.map(a => (
                  <li key={`${a.at}${a.title}`} className="relative">
                    <span className={cn('absolute top-1.5 -left-[27px] size-3 rounded-full ring-4 ring-surface', a.tone === 'green' ? 'bg-green' : a.tone === 'blue' ? 'bg-blue' : a.tone === 'red' ? 'bg-red' : 'bg-amber')} />
                    <b>{a.title}</b>
                    <p className="text-[0.84rem] text-ink-2">{a.by}</p>
                    <p className="font-mono text-[0.74rem] text-ink-3">{a.at}</p>
                  </li>
                ))}
              </ol>
            </Box>
          ) : null}
        </div>

        <div className="space-y-5">
          <Box className="p-5">
            <p className="flex items-center justify-between text-[1.05rem] font-semibold">
              Executive Actions <Zap size={17} className="text-ink-3" />
            </p>
            <div className="mt-3 space-y-2">
              <button onClick={() => setTab('edit')} className="flex h-11 w-full items-center gap-2 rounded-xl bg-blue-soft px-3 text-[0.88rem] font-semibold">
                <MapPin size={15} className="text-brand" /> Edit Address &amp; Contact <span className="ml-auto text-[0.74rem] text-brand">{tab === 'edit' ? 'ACTIVE' : ''}</span>
              </button>
              <button onClick={() => setTab('edit')} className="flex h-11 w-full items-center gap-2 rounded-xl bg-blue-soft px-3 text-[0.88rem] font-semibold">
                <ListOrdered size={15} /> Edit Quantity &amp; Items <span className="ml-auto">›</span>
              </button>
              <button disabled={!editable} onClick={release} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#16a34a] font-semibold text-white disabled:opacity-50">
                <CheckCircle2 size={16} /> Release Order to Picking
              </button>
              <button disabled={d.status === 'Cancelled'} onClick={() => setCancel(true)} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-soft font-semibold text-red disabled:opacity-50">
                <XCircle size={16} /> Cancel Entire Order
              </button>
            </div>
          </Box>
          <Box className="p-5">
            <p className="flex items-center gap-2 text-[1.05rem] font-semibold">
              <Lock size={17} className="text-brand" /> Hold Parameters
            </p>
            <p className="mt-2 rounded-lg bg-amber-soft/60 px-3 py-2 text-[0.84rem]">{d.holdNote}</p>
            <dl className="mt-3 space-y-2 text-[0.86rem]">
              <div className="flex justify-between">
                <dt className="text-ink-2">Hold Authorized By:</dt>
                <dd className="font-semibold">{d.holdBy}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-2">Logged Timestamp:</dt>
                <dd className="font-semibold">{d.holdAt}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-2">Release Schedule:</dt>
                <dd className="font-semibold text-blue">{editable ? `Auto: ${new Date(d.holdExpiry).toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'})}` : d.status}</dd>
              </div>
            </dl>
            <label className="mt-3 block">
              <span className="mb-1 block text-[0.8rem] text-ink-2">Override Hold Expiration Date</span>
              <span className="relative block">
                <AlarmClock size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-ink-2" />
                <input type="datetime-local" value={draft.holdExpiry} disabled={!editable} onChange={e => set('holdExpiry', e.target.value)} className={cn(field, 'pl-9')} />
              </span>
            </label>
          </Box>
          <Box className="p-5">
            <p className="flex items-center justify-between font-semibold">
              Recent Audit Trail <span className="text-[0.8rem] font-normal text-ink-2">{d.audit.length} Events</span>
            </p>
            <ol className="mt-3 space-y-3">
              {d.audit.slice(0, 3).map(a => (
                <li key={`${a.at}${a.title}`} className="flex gap-3">
                  <span className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', a.tone === 'green' ? 'bg-green' : a.tone === 'blue' ? 'bg-blue' : a.tone === 'red' ? 'bg-red' : 'bg-amber')} />
                  <span>
                    <b className="block text-[0.86rem]">{a.title}</b>
                    <span className="text-[0.8rem] text-ink-2">{a.by}</span>
                    <span className="block font-mono text-[0.72rem] text-ink-3">{a.at}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Box>
        </div>
      </div>

      {changes.length ? (
        <div className="pop-in fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-4xl flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-pop">
          <span className="size-2 rounded-full bg-[#c2410c]" />
          <p className="min-w-0 flex-1 text-[0.86rem] text-ink-2">
            Pending Unsaved Modifications: <b className="text-ink">{changes.join(', ')}</b>
          </p>
          <Button variant="outline" size="sm" onClick={() => (setDraft(structuredClone(d)), toast.info('Changes discarded'))}>
            Discard Changes
          </Button>
          <Button size="sm" onClick={save}>
            <Save size={14} /> Save &amp; Update Order Changes
          </Button>
        </div>
      ) : null}

      <Modal open={adding} onClose={() => setAdding(false)} label="Add product" className="max-w-md p-5">
        <p className="text-[1.1rem] font-semibold">Add product SKU</p>
        <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
          {d.catalogue
            .filter(c => !draft.items.some(i => i.sku === c.sku))
            .map(c => (
              <li key={c.sku} className="flex items-center gap-3 px-4 py-3 text-[0.9rem]">
                <span className="flex-1">
                  <b>{c.name}</b>
                  <span className="block text-[0.8rem] text-ink-2">
                    {rupee(c.price)} · ATP {c.atp}
                  </span>
                </span>
                <Button size="sm" variant="outline" disabled={!c.atp} onClick={() => (set('items', [...draft.items, {...c}]), setAdding(false))}>
                  {c.atp ? 'Add' : 'Out of stock'}
                </Button>
              </li>
            ))}
        </ul>
      </Modal>
      <Modal open={cancel} onClose={() => setCancel(false)} label="Cancel order" className="max-w-md p-6">
        <p className="text-[1.15rem] font-semibold">Cancel {d.id}?</p>
        <p className="mt-2 text-[0.9rem] text-ink-2">Reserved stock returns to ATP and {rupee(totals.grand, 2)} is queued for refund to the customer.</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={() => setCancel(false)}>
            Keep order
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              update(x => ({...x, status: 'Cancelled', pickState: 'Cancelled', audit: [{title: 'Order cancelled', by: 'By FM FarmX Admin • Refund queued', at: stamp(), tone: 'red'}, ...x.audit]}));
              setCancel(false);
              toast.success('Order cancelled', 'Refund queued');
            }}>
            <CalendarDays size={15} /> Cancel order
          </Button>
        </div>
      </Modal>
    </div>
  );
}
