'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useMemo, useState} from 'react';
import {ChevronDown, Trash2, X} from 'lucide-react';
import {OutlineBtn, Panel, StockHeader, StockTabs} from '@/components/stock/StockShell';
import {Modal} from '@/components/ui/Modal';
import {Button, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {restockLine} from '@/repositories/ledger.repository';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {RestockLine, RestockRequest} from '@/types';

const in12 = () => new Date(Date.now() + 12 * 864e5).toISOString().slice(0, 10);

function RequestView() {
  const router = useRouter();
  const params = useSearchParams();
  const res = useResource(warehouseRepository.ledger.all);
  const d = res.data;
  const [type, setType] = useState<RestockRequest['type']>('Procurement');
  const [destination, setDestination] = useState('');
  const [source, setSource] = useState('');
  const [requiredBy, setRequiredBy] = useState(in12);
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<RestockLine[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(false);

  // Seed lines / destination / vendor from ?records=rec-2,rec-5.
  useEffect(() => {
    if (!d || lines) return;
    const ids = (params.get('records') ?? '').split(',').filter(Boolean);
    const recs = d.records.filter(r => ids.includes(r.id));
    const seed = recs.length ? recs : d.records.filter(r => r.available < r.minimum).slice(0, 1);
    setLines(seed.map(r => restockLine(r, d.target)));
    setDestination(seed[0]?.warehouse ?? d.warehouses[0] ?? '');
    setSource(seed[0]?.vendor ?? '');
  }, [d, lines, params]);

  const vendors = useMemo(() => [...new Set((d?.records ?? []).map(r => r.vendor))], [d]);
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d || !lines) return <PageSkeleton />;
  const total = lines.reduce((t, l) => t + (l.qty || 0), 0);
  const candidates = d.records.filter(r => !lines.some(l => l.recordId === r.id));

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!destination) e.destination = 'Pick the destination';
    if (!source) e.source = type === 'Procurement' ? 'Enter the vendor' : 'Pick the source warehouse';
    if (type === 'Warehouse transfer' && source === destination) e.source = 'Source and destination must differ';
    if (!requiredBy || requiredBy < new Date().toISOString().slice(0, 10)) e.requiredBy = 'Pick a date from today onwards';
    if (!lines.length) e.lines = 'Add at least one product';
    else if (lines.some(l => !(l.qty > 0))) e.lines = 'Every product needs a requested quantity above 0';
    setErrors(e);
    if (Object.keys(e).length) return toast.error('Check the request', Object.values(e)[0]);
    setConfirm(true);
  };
  const send = async () => {
    setSaving(true);
    try {
      const r = await warehouseRepository.ledger.submitRestock({type, destination, source: source.trim(), requiredBy, notes: notes.trim(), lines});
      toast.success(`${r.id} submitted for approval`, `${fmt(total)} packs · ${r.destination}`);
      router.push('/in-stock/restock');
    } catch (x) {
      toast.error('Could not submit', (x as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const field = (k: string) => cn('h-12 w-full rounded-lg border bg-surface px-3.5 text-[0.95rem] outline-none focus:border-brand', errors[k] ? 'border-red' : 'border-line-strong');
  const Err = ({k}: {k: string}) => (errors[k] ? <span className="mt-1 block text-[0.76rem] text-red">{errors[k]}</span> : null);

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Restock Request" title="Restock Request" badge="W4.08" subtitle="Request stock replenishment from procurement or another warehouse." action={<OutlineBtn href="/in-stock/overview">Stock overview</OutlineBtn>} />
      <StockTabs />
      <div className="grid gap-5 lg:grid-cols-[1.75fr_1fr]">
        <Panel title="Request details">
          <div className="grid gap-4 px-6 pb-6 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[0.88rem] font-semibold">Request type</span>
              <span className="relative block">
                <select value={type} onChange={e => {
                    const t = e.target.value as RestockRequest['type'];
                    setType(t);
                    // Procurement defaults to the first product's vendor; transfers need a source warehouse.
                    setSource(t === 'Procurement' ? (d.records.find(r => r.id === lines[0]?.recordId)?.vendor ?? '') : (d.warehouses.find(w => w !== destination) ?? ''));
                  }} className={cn(field('type'), 'appearance-none pr-9')}>
                  <option>Procurement</option>
                  <option>Warehouse transfer</option>
                </select>
                <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" />
              </span>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[0.88rem] font-semibold">Destination</span>
              <span className="relative block">
                <select value={destination} onChange={e => setDestination(e.target.value)} className={cn(field('destination'), 'appearance-none pr-9')}>
                  {d.warehouses.map(w => (
                    <option key={w}>{w}</option>
                  ))}
                </select>
                <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" />
              </span>
              <Err k="destination" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[0.88rem] font-semibold">{type === 'Procurement' ? 'Vendor' : 'Source warehouse'}</span>
              {type === 'Procurement' ? (
                <>
                  <input list="restock-vendors" value={source} onChange={e => setSource(e.target.value)} placeholder="Vendor name" className={field('source')} />
                  <datalist id="restock-vendors">
                    {vendors.map(v => (
                      <option key={v} value={v} />
                    ))}
                  </datalist>
                </>
              ) : (
                <span className="relative block">
                  <select value={source} onChange={e => setSource(e.target.value)} className={cn(field('source'), 'appearance-none pr-9')}>
                    <option value="">Select warehouse…</option>
                    {d.warehouses
                      .filter(w => w !== destination)
                      .map(w => (
                        <option key={w}>{w}</option>
                      ))}
                  </select>
                  <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" />
                </span>
              )}
              <Err k="source" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[0.88rem] font-semibold">Required by</span>
              <input type="date" value={requiredBy} min={new Date().toISOString().slice(0, 10)} onChange={e => setRequiredBy(e.target.value)} className={field('requiredBy')} />
              <Err k="requiredBy" />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-[0.88rem] font-semibold">Notes</span>
              <textarea value={notes} onChange={e => setNotes(e.target.value.slice(0, 300))} rows={4} placeholder="Reason for replenishment" className="w-full resize-none rounded-lg border border-line-strong bg-surface p-3.5 text-[0.95rem] outline-none focus:border-brand" />
            </label>
          </div>
        </Panel>
        <Panel title="Approval summary">
          <div className="flex h-[calc(100%-4.5rem)] flex-col px-6 pb-6">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-5 text-[0.9rem]">
              <div>
                <dt className="text-ink-2">Products</dt>
                <dd className="mt-1 text-[1.1rem] font-bold">{lines.length}</dd>
              </div>
              <div>
                <dt className="text-ink-2">Requested packs</dt>
                <dd className="mt-1 text-[1.1rem] font-bold">{fmt(total)}</dd>
              </div>
              <div>
                <dt className="text-ink-2">Request type</dt>
                <dd className="mt-1 font-bold">{type}</dd>
              </div>
              <div>
                <dt className="text-ink-2">Status</dt>
                <dd className="mt-1">
                  <span className="rounded-full bg-orange-soft px-2.5 py-0.5 text-[0.78rem] font-semibold text-[#c2410c] dark:text-orange">Draft</span>
                </dd>
              </div>
            </dl>
            <p className="mt-auto rounded-xl border border-green/30 bg-green-soft px-4 py-3 text-[0.86rem] text-[#166534] dark:text-green">Inventory is not updated until approved stock is received.</p>
          </div>
        </Panel>
      </div>

      <Panel title="Products to replenish" action={<OutlineBtn onClick={() => setAdding(true)}>Add products</OutlineBtn>}>
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[0.92rem]">
            <thead className="bg-surface-2 text-[0.84rem] font-semibold">
              <tr>
                <th className="px-3 py-3 pl-2">Product / SKU</th>
                <th className="px-3 py-3">Warehouse</th>
                <th className="px-3 py-3">Available</th>
                <th className="px-3 py-3">Suggested qty</th>
                <th className="px-3 py-3">Requested qty</th>
                <th className="w-12 px-3 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {lines.map((l, i) => (
                <tr key={l.recordId}>
                  <td className="px-3 py-4 pl-2">
                    {l.product}
                    <span className="block text-[0.78rem] text-ink-3">{l.sku}</span>
                  </td>
                  <td className="px-3 py-4">{l.warehouse}</td>
                  <td className="px-3 py-4">{fmt(l.available)}</td>
                  <td className="px-3 py-4">{fmt(l.suggested)}</td>
                  <td className="px-3 py-4">
                    <input
                      type="number"
                      min={1}
                      value={l.qty || ''}
                      onChange={e => setLines(ls => ls!.map((x, j) => (j === i ? {...x, qty: Math.max(0, Math.floor(Number(e.target.value) || 0))} : x)))}
                      aria-label={`${l.product} requested quantity`}
                      className={cn('h-10 w-24 rounded-lg border bg-surface px-3 outline-none focus:border-brand', !l.qty ? 'border-red' : 'border-line-strong')}
                    />
                  </td>
                  <td className="px-3 py-4">
                    <button onClick={() => setLines(ls => ls!.filter((_, j) => j !== i))} aria-label={`Remove ${l.product}`} className="text-ink-3 hover:text-red">
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {!lines.length ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-ink-2">
                    No products yet — use “Add products”.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        {errors.lines ? <p className="px-5 pt-2 text-[0.8rem] text-red">{errors.lines}</p> : null}
        <div className="h-4" />
      </Panel>

      <div className="flex justify-end gap-3">
        <OutlineBtn onClick={() => router.back()} className="h-11 px-5">
          Back
        </OutlineBtn>
        <Button size="lg" loading={saving} onClick={submit}>
          Submit for approval
        </Button>
      </div>

      <Modal open={confirm} onClose={() => !saving && setConfirm(false)} label="Confirm restock request" className="max-w-[530px] p-6">
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <p className="text-[1.25rem] font-semibold">Confirm restock request</p>
            <p className="text-[0.86rem] text-ink-2">FarmX · In-stock Management</p>
          </div>
          <button onClick={() => setConfirm(false)} aria-label="Close" className="grid size-8 place-items-center rounded-full bg-surface-2 hover:bg-muted">
            <X size={15} />
          </button>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4">
          {(
            [
              ['Type', type],
              ['Destination', destination],
              ['Required by', requiredBy],
              ['Products', String(lines.length)],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <dt className="text-[0.84rem] text-ink-2">{k}</dt>
              <dd className="font-bold">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 rounded-xl border border-green/30 bg-green-soft px-4 py-3 text-[0.88rem] text-[#166534] dark:text-green">Submit for approval? This does not create available stock.</p>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="outline" disabled={saving} onClick={() => setConfirm(false)}>
            Cancel
          </Button>
          <Button loading={saving} onClick={send}>
            Submit request
          </Button>
        </div>
      </Modal>
      <Modal open={adding} onClose={() => setAdding(false)} label="Add products" className="max-w-lg p-5">
        <p className="text-[1.1rem] font-semibold">Add products</p>
        <ul className="thin-scroll mt-3 max-h-80 divide-y divide-line overflow-y-auto rounded-xl border border-line">
          {candidates.map(r => (
            <li key={r.id} className="flex items-center gap-3 px-4 py-3 text-[0.9rem]">
              <span className="min-w-0 flex-1">
                <b>{r.product}</b>
                <span className="block text-[0.8rem] text-ink-3">
                  {r.warehouse} · available {fmt(r.available)}
                </span>
              </span>
              <Button size="sm" variant="outline" onClick={() => setLines(ls => [...ls!, restockLine(r, d.target)])}>
                Add
              </Button>
            </li>
          ))}
          {!candidates.length ? <li className="px-4 py-6 text-center text-ink-2">All stock records are already in this request.</li> : null}
        </ul>
        <Button className="mt-4 w-full" onClick={() => setAdding(false)}>
          Done
        </Button>
      </Modal>
    </div>
  );
}

export default function RestockRequestPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RequestView />
    </Suspense>
  );
}
