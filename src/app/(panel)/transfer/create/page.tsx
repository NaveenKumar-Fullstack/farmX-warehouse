'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useMemo, useState, type ReactNode} from 'react';
import {ArrowLeft, ArrowRight, ChevronDown, Search, Trash2} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {orangeBtn, RTable, RTd} from '@/components/refill/RefillKit';
import {KEY, nf, PickWarehouseNote, TRANSFER_FLOW, useTrScope} from '@/components/transfer/TransferFlow';
import {ComingSoon} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {stockRepository, type ProductRow} from '@/repositories/stock.repository';
import {PRIORITIES, transferRepository as repo, type Priority, type TransferPreview} from '@/repositories/transfer.repository';
import {useCan} from '@/store/shell';

const fieldCls = 'h-11 w-full appearance-none rounded-lg border bg-surface px-3 text-[0.84rem] outline-none focus:border-brand';
const STEPS = ['1. Choose nodes', '2. Items & stock', '3. Review transfer'];
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

function Field({label, error, children}: {label: string; error?: string; children: ReactNode}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[0.72rem] font-semibold">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-[0.7rem] text-red">{error}</span> : null}
    </label>
  );
}
function Select({value, onChange, options, label, bad}: {value: string; onChange: (v: string) => void; options: {value: string; label: string}[]; label: string; bad?: boolean}) {
  return (
    <span className="relative block">
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className={cn(fieldCls, 'pr-9', bad ? 'border-red' : 'border-line')}>
        {options.map(o => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
    </span>
  );
}

type Line = {variantId: string; sku: string; name: string; qty: string};

/** W12.02 preview row: stock on both ends for one SKU. */
function PreviewCells({src, dst, variantId, onSuggest}: {src: string; dst: string; variantId: string; onSuggest: (p: TransferPreview) => void}) {
  const res = useLoad(sig => repo.preview({sourceWarehouseId: src, destWarehouseId: dst, variantId}, {signal: sig}), [src, dst, variantId]);
  const p = res.data;
  useEffect(() => {
    if (p) onSuggest(p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p]);
  if (!p)
    return (
      <>
        <RTd className="text-ink-3">{res.status === 'error' ? 'No stock record' : '…'}</RTd>
        <RTd className="text-ink-3">—</RTd>
        <RTd className="text-ink-3">—</RTd>
      </>
    );
  return (
    <>
      <RTd>
        <b>{nf(p.source.available)}</b> <span className="text-[0.7rem] text-ink-3">avail.</span>
        <p className="text-[0.68rem] text-ink-3">
          safety {nf(p.source.safetyStock)}
          {p.source.vendorOwnedUnits ? ` · ${nf(p.source.vendorOwnedUnits)} vendor-owned` : ''}
        </p>
      </RTd>
      <RTd>
        <b>{nf(p.destination.available)}</b> <span className="text-[0.7rem] text-ink-3">+ {nf(p.destination.inbound)} inbound</span>
        <p className="text-[0.68rem] text-ink-3">
          reorder {nf(p.destination.reorderLevel)} · target {nf(p.destination.targetStock)}
        </p>
      </RTd>
      <RTd>
        <b>{nf(p.destination.suggestedQty)}</b>
        <p className="text-[0.68rem] text-ink-3">
          Bin capacity: {p.destination.capacity === 'NOT_AVAILABLE' ? <ComingSoon className="ml-1" /> : nf(p.destination.capacity)}
        </p>
      </RTd>
    </>
  );
}

function ProductSearch({warehouseId, onPick}: {warehouseId: string; onPick: (p: ProductRow) => void}) {
  const [text, setText] = useState('');
  const [hits, setHits] = useState<ProductRow[]>([]);
  useEffect(() => {
    if (text.trim().length < 2) return setHits([]);
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      stockRepository
        .search(text.trim(), warehouseId, {signal: ctrl.signal})
        .then(setHits)
        .catch(() => setHits([]));
    }, 250);
    return () => (clearTimeout(t), ctrl.abort());
  }, [text, warehouseId]);
  return (
    <div className="relative">
      <label className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3">
        <Search size={15} className="text-ink-3" />
        <input value={text} onChange={e => setText(e.target.value)} placeholder="Search product name or SKU to add" className="h-10 flex-1 bg-transparent text-[0.84rem] outline-none" aria-label="Search product" />
      </label>
      {hits.length ? (
        <ul className="absolute z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-line bg-surface shadow-card">
          {hits.map(h => (
            <li key={h.variantId}>
              <button
                type="button"
                onClick={() => {
                  onPick(h);
                  setText('');
                  setHits([]);
                }}
                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-[0.8rem] hover:bg-muted">
                <span>
                  <b>{h.name}</b> <span className="text-ink-3">· {h.sku}</span>
                </span>
                <span className="text-ink-2">{nf(h.available)} here</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function CreateTransferForm() {
  const router = useRouter();
  const q = useSearchParams();
  const editId = q.get('edit');
  const {warehouseId: dest, warehouses, single} = useTrScope();
  const can = useCan();
  const allowed = can(KEY.request);
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(false);
  const [src, setSrc] = useState(q.get('from') ?? '');
  const [requiredBy, setRequiredBy] = useState(inDays(3));
  const [priority, setPriority] = useState<Priority>('NORMAL');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [suggested, setSuggested] = useState<Record<string, TransferPreview>>({});
  const [draftId, setDraftId] = useState<string | null>(editId);
  const createW = useWrite();
  const submitW = useWrite();
  const busy = createW.busy || submitW.busy;
  const fe = {...createW.fieldErrors, ...submitW.fieldErrors};

  // Sources: lane rules into this destination + my other warehouses.
  const lanes = useLoad(sig => (dest ? repo.lanes({destWarehouseId: dest, active: true}, undefined, {signal: sig}) : Promise.resolve(null)), [dest]);
  const sources = useMemo(() => {
    const m = new Map<string, string>();
    for (const l of lanes.data?.items ?? []) if (l.source) m.set(l.source.id, `${l.source.name ?? l.source.code ?? l.source.id} · lane rule`);
    for (const w of warehouses) if (w.id !== dest && !m.has(w.id)) m.set(w.id, w.name);
    return [...m].map(([value, label]) => ({value, label}));
  }, [lanes.data, warehouses, dest]);
  useEffect(() => {
    if (!src && sources[0]) setSrc(sources[0].value);
  }, [sources, src]);

  // Edit a draft (?edit=id): load it once.
  const draft = useLoad(sig => (editId ? repo.request(editId, {signal: sig}) : Promise.resolve(null)), [editId]);
  useEffect(() => {
    const r = draft.data;
    if (!r) return;
    if (r.source) setSrc(r.source.id);
    if (r.requiredBy) setRequiredBy(r.requiredBy);
    setPriority(r.priority);
    setNotes(r.notes ?? '');
    setLines(r.lines.map(l => ({variantId: l.variantId, sku: l.sku ?? '—', name: l.name ?? '—', qty: String(l.requestedQty)})));
  }, [draft.data]);

  // Prefill from the destination (?variantId=… from replenishment / low stock).
  const preVariant = q.get('variantId');
  useEffect(() => {
    if (!preVariant || !dest || editId) return;
    stockRepository
      .product(preVariant)
      .then(p => setLines(ls => (ls.some(l => l.variantId === preVariant) ? ls : [...ls, {variantId: preVariant, sku: p.sku ?? '—', name: p.name ?? '—', qty: q.get('qty') ?? ''}])))
      .catch(() => undefined);
  }, [preVariant, dest, editId, q]);

  if (!single || !dest) {
    return (
      <GFPage cfg={TRANSFER_FLOW} slug="create" section="Create Transfer" sectionSub="Request stock from another warehouse into the selected one." sectionSmall>
        <GFCard title="Warehouse Transfer">
          <PickWarehouseNote what="request a transfer into it" />
        </GFCard>
      </GFPage>
    );
  }

  const destName = warehouses.find(w => w.id === dest)?.name ?? '—';
  const srcName = sources.find(s => s.value === src)?.label ?? '—';
  const parsed = lines.map(l => ({...l, n: Number(l.qty || 0), avail: suggested[l.variantId]?.source.available}));
  const e1 = {src: !src ? 'Choose the source warehouse.' : src === dest ? 'Source must differ from the receiving warehouse.' : '', requiredBy: requiredBy < inDays(0) ? 'Pick today or a later date.' : ''};
  const e2 = {
    items: parsed.some(l => l.n > 0) ? '' : 'Enter a transfer quantity for at least one item.',
    over: parsed.find(l => l.avail !== undefined && l.n > l.avail) ? 'Quantity cannot exceed what the source has available.' : '',
  };
  const stepErr = step === 0 ? Object.values(e1).some(Boolean) : step === 1 ? Object.values(e2).some(Boolean) : false;
  const err = (m: string, key?: string) => (tried ? m : '') || (key ? fe[key] : '') || '';
  const body = {
    destWarehouseId: dest,
    sourceWarehouseId: src,
    requiredBy,
    priority,
    notes: notes.trim() || null,
    lines: parsed.filter(l => l.n > 0).map(l => ({variantId: l.variantId, requestedQty: l.n})),
  };

  /** Create (or update the draft); returns its id. */
  const save = async (): Promise<string | undefined> => {
    if (draftId) {
      if (editId && draft.data) {
        const r = await createW.run(k => repo.updateRequest(draftId, draft.data!.version, {sourceWarehouseId: src, requiredBy, priority, notes: body.notes, lines: body.lines}, k), {reload: draft.retry});
        return r?.id;
      }
      return draftId;
    }
    const r = await createW.run(k => repo.createRequest(body, k));
    if (r) setDraftId(r.id);
    return r?.id;
  };
  const saveDraft = async () => {
    const id = await save();
    if (id) router.push('/transfer/approvals?status=DRAFT');
  };
  const submit = async () => {
    const id = await save();
    if (!id) return;
    const r = await submitW.run(k => repo.submitRequest(id, k), {success: 'Transfer request submitted for approval'});
    if (r) router.push('/transfer/approvals');
  };
  const next = async () => {
    setTried(true);
    if (stepErr) return;
    setTried(false);
    setStep(step + 1);
  };
  const back = () => {
    if (!step) return router.push('/transfer/flow');
    setTried(false);
    setStep(step - 1);
  };

  return (
    <GFPage cfg={TRANSFER_FLOW} slug="create" section={editId ? 'Edit Transfer Draft' : 'Create Transfer'} sectionSub="Request stock relocation; source/destination transfer reflects inventory, not customer sale." sectionSmall>
      <GFCard title={<>Warehouse Transfer · Step {step + 1} of 3</>} action={<span className="rounded-md bg-orange-soft px-2.5 py-1 text-[0.68rem] font-semibold text-brand">Into {destName}</span>}>
        {!allowed ? <p className="mb-4 rounded-lg bg-muted px-3 py-2 text-[0.8rem] text-ink-2">You can view stock here, but raising a transfer request needs the restock-request permission in this warehouse.</p> : null}
        <div className="mb-5 grid grid-cols-3 gap-2">
          {STEPS.map((s, i) => (
            <button key={s} type="button" onClick={() => i < step && setStep(i)} className={cn('border-b-[3px] pb-2.5 text-center text-[0.74rem] font-semibold', i === step ? 'border-brand text-brand' : 'border-line text-ink-3', i < step && 'cursor-pointer hover:text-ink')}>
              {s}
            </button>
          ))}
        </div>

        {step === 0 ? (
          <div className="grid gap-x-3 gap-y-4 sm:grid-cols-2">
            <Field label="Source warehouse" error={err(e1.src, 'sourceWarehouseId')}>
              {sources.length ? <Select label="Source warehouse" value={src} onChange={setSrc} options={sources} bad={!!err(e1.src, 'sourceWarehouseId')} /> : <p className="text-[0.8rem] text-ink-2">No lane rule or other warehouse is available as a source.</p>}
            </Field>
            <Field label="Receiving warehouse">
              <input value={destName} readOnly className={cn(fieldCls, 'border-line bg-muted')} />
            </Field>
            <Field label="Required by" error={err(e1.requiredBy, 'requiredBy')}>
              <input type="date" value={requiredBy} min={inDays(0)} onChange={e => setRequiredBy(e.target.value)} className={cn(fieldCls, err(e1.requiredBy, 'requiredBy') ? 'border-red' : 'border-line')} />
            </Field>
            <Field label="Priority" error={fe.priority}>
              <Select label="Priority" value={priority} onChange={v => setPriority(v as Priority)} options={PRIORITIES.map(p => ({value: p, label: p.charAt(0) + p.slice(1).toLowerCase()}))} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Notes (optional)" error={fe.notes}>
                <textarea value={notes} maxLength={500} onChange={e => setNotes(e.target.value)} className="min-h-20 w-full rounded-lg border border-line bg-surface px-3 py-2 text-[0.84rem] outline-none focus:border-brand" />
              </Field>
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-4">
            <ProductSearch warehouseId={dest} onPick={p => setLines(ls => (ls.some(l => l.variantId === p.variantId) ? ls : [...ls, {variantId: p.variantId, sku: p.sku, name: p.name, qty: ''}]))} />
            <RTable head={['Product & SKU', `Source · ${srcName}`, `Destination · ${destName}`, 'Suggested', 'Transfer qty', '']} minW={860}>
              {parsed.map(l => (
                <tr key={l.variantId}>
                  <RTd>
                    <p className="font-semibold">{l.name}</p>
                    <p className="text-[0.7rem] text-ink-3">{l.sku}</p>
                  </RTd>
                  <PreviewCells
                    src={src}
                    dst={dest}
                    variantId={l.variantId}
                    onSuggest={p => {
                      setSuggested(s => ({...s, [l.variantId]: p}));
                      setLines(ls => ls.map(x => (x.variantId === l.variantId && !x.qty && p.destination.suggestedQty > 0 ? {...x, qty: String(Math.min(p.destination.suggestedQty, p.source.available))} : x)));
                    }}
                  />
                  <RTd>
                    <input
                      aria-label={`Transfer quantity for ${l.name}`}
                      value={l.qty}
                      onChange={e => setLines(ls => ls.map(x => (x.variantId === l.variantId ? {...x, qty: e.target.value.replace(/\D/g, '')} : x)))}
                      inputMode="numeric"
                      placeholder="0"
                      className={cn('h-9 w-24 rounded-lg border bg-surface px-2.5 text-[0.82rem] outline-none focus:border-brand', l.avail !== undefined && l.n > l.avail ? 'border-red' : 'border-line')}
                    />
                  </RTd>
                  <RTd>
                    <button type="button" aria-label={`Remove ${l.name}`} onClick={() => setLines(ls => ls.filter(x => x.variantId !== l.variantId))} className="text-ink-3 hover:text-red">
                      <Trash2 size={15} />
                    </button>
                  </RTd>
                </tr>
              ))}
            </RTable>
            {!lines.length ? <p className="py-4 text-center text-[0.82rem] text-ink-2">Search and add the products to move.</p> : null}
            {suggested && Object.values(suggested).some(p => p.sorNote) ? <p className="rounded-lg bg-blue-soft px-3 py-2 text-[0.78rem] text-blue">{Object.values(suggested).find(p => p.sorNote)?.sorNote}</p> : null}
            {(tried && (e2.items || e2.over)) || fe.lines ? <p className="rounded-lg bg-red-soft px-3 py-2 text-[0.8rem] text-red">{(tried && (e2.items || e2.over)) || fe.lines}</p> : null}
          </div>
        ) : null}

        {step === 2 ? (
          <dl className="grid gap-x-8 sm:grid-cols-2">
            {(
              [
                ['Source warehouse', srcName],
                ['Receiving warehouse', destName],
                ['Required by', requiredBy],
                ['Priority', priority],
                ['Notes', notes || '—'],
                ['Items', body.lines.map(l => `${parsed.find(p => p.variantId === l.variantId)?.sku} · ${nf(l.requestedQty)}`).join(', ')],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-line py-3 text-[0.82rem]">
                <dt className="text-ink-2">{k}</dt>
                <dd className="text-right font-semibold">{v}</dd>
              </div>
            ))}
            <p className="mt-3 text-[0.76rem] text-ink-2 sm:col-span-2">Submitted requests wait for admin approval; the source warehouse then picks them FEFO.</p>
          </dl>
        ) : null}

        <div className="mt-5 flex items-center gap-2">
          <button type="button" onClick={back} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line bg-surface px-4 text-[0.8rem] font-semibold shadow-card hover:border-brand">
            <ArrowLeft size={13} /> Back
          </button>
          <span className="flex-1" />
          {step < 2 ? (
            <button type="button" onClick={next} className={cn(orangeBtn, 'h-10 rounded-lg px-4 text-[0.8rem]')}>
              Next step <ArrowRight size={13} />
            </button>
          ) : allowed ? (
            <>
              <button type="button" disabled={busy} onClick={saveDraft} className="inline-flex h-10 items-center rounded-lg border border-line bg-surface px-4 text-[0.8rem] font-semibold shadow-card hover:border-brand disabled:opacity-50">
                Save draft
              </button>
              <button type="button" disabled={busy} onClick={submit} className={cn(orangeBtn, 'h-10 rounded-lg px-4 text-[0.8rem]')}>
                {busy ? 'Submitting…' : 'Submit transfer'}
              </button>
            </>
          ) : null}
        </div>
      </GFCard>
    </GFPage>
  );
}

export default function CreateTransferPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CreateTransferForm />
    </Suspense>
  );
}
