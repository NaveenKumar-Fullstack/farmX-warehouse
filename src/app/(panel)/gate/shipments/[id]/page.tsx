'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useEffect, useRef, useState} from 'react';
import {AlarmClock, ArrowLeft, ArrowRight, ClipboardCheck, Copy, FileText, Loader2, MapPin, Package, Pencil, PlusCircle, Receipt, Search, Trash2, Truck, Warehouse, X} from 'lucide-react';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {Chip} from '@/components/dashboard/DashKit';
import {ShipmentWizard} from '@/components/gate/ShipmentWizard';
import {InboundMap} from '@/components/maps/PanelMaps';
import {ApiErrorState, PageSkeleton} from '@/components/ui/ApiStates';
import {Modal} from '@/components/ui/Modal';
import {Button} from '@/components/ui/primitives';
import {cn, fmt} from '@/lib/hooks';
import {
  ADD_LINE_STAGES,
  DOC_TYPES,
  STAGE_TONE,
  dateTimeOf,
  gateShipmentsRepository as repo,
  type DocType,
  type GateDocument,
  type GateProduct,
  type Purpose,
  type Shipment,
} from '@/repositories/gate-shipments.repository';
import {useCan} from '@/store/shell';
import {toast} from '@/store';

function Info({label, value, sub}: {label: string; value: React.ReactNode; sub?: React.ReactNode}) {
  return (
    <div className="min-w-0 border-b border-line pb-3">
      <p className="text-[0.66rem] font-medium tracking-[0.08em] text-ink-3 uppercase">{label}</p>
      <div className="mt-0.5 font-semibold">{value}</div>
      {sub ? <div className="text-[0.84rem] text-ink-2">{sub}</div> : null}
    </div>
  );
}

const inp = 'h-10 w-full rounded-lg border border-line bg-surface px-3 text-[0.9rem] outline-none focus:border-brand';

export default function ShipmentDetailPage() {
  const {id} = useParams<{id: string}>();
  const can = useCan();
  const res = useLoad(sig => repo.get(id, {signal: sig}), [id]);
  const lines = useLoad(sig => repo.lines(id, {signal: sig}), [id]);
  const whId = res.data?.warehouse.id;
  const lookups = useLoad(sig => (whId ? repo.lookups(whId, {signal: sig}) : Promise.resolve(null)), [whId]);
  const [edit, setEdit] = useState(false);
  const [cancel, setCancel] = useState(false);
  const [addLine, setAddLine] = useState(false);
  const [attached, setAttached] = useState<GateDocument[]>([]);

  if (res.status === 'error' && !res.data) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!res.data) return <PageSkeleton />;
  const s = res.data;
  const reload = () => (res.retry(), lines.retry());
  const operate = can('gate.operate');
  const closed = s.stage === 'COMPLETED' || s.stage === 'CANCELLED';
  const canAddLine = operate && ADD_LINE_STAGES.includes(s.stage) && s.purpose !== 'DISPATCH_TRIP';
  const po = s.poNo ?? s.poRef;
  const m = lines.data ?? s;
  const required: DocType[] = lookups.data?.requiredDocs[s.purpose as Purpose] ?? [];
  const docLabel = (t: DocType) => lookups.data?.docTypes.find(x => x.value === t)?.label ?? t;

  return (
    <div className="rise space-y-5">
      <Link href="/gate" className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold tracking-[0.14em] text-ink-3 uppercase hover:text-brand">
        <ArrowLeft size={13} /> Back to gate
      </Link>

      <section className="rounded-2xl border border-line bg-surface card-pad shadow-card">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-[1.05rem] font-medium">
              <Truck size={20} className="text-brand" /> Shipment Information
            </p>
            <h1 className="mt-2 text-[clamp(1.6rem,3vw,2.1rem)] font-bold tracking-tight">{s.shipmentNo}</h1>
            <p className="text-[0.86rem] text-ink-2">{s.stageHint}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone={s.delayed ? 'red' : STAGE_TONE[s.stage]} className="!rounded-full">
              {s.delayed ? 'Delayed' : s.stageLabel}
            </Chip>
            {operate && s.actions.edit ? (
              <Button variant="outline" onClick={() => setEdit(true)}>
                <Pencil size={15} /> Edit
              </Button>
            ) : null}
            {operate && s.actions.delete ? (
              <Button variant="outline" onClick={() => setCancel(true)}>
                <Trash2 size={15} /> Cancel shipment
              </Button>
            ) : null}
            {s.activeEntryId ? (
              <Button href={`/gate/entry?entry=${encodeURIComponent(s.activeEntryId)}`}>
                Open gate entry <ArrowRight size={16} />
              </Button>
            ) : operate && s.stage === 'EXPECTED' ? (
              <Button href={`/gate/entry?shipment=${encodeURIComponent(s.id)}`}>
                Gate In <ArrowRight size={16} />
              </Button>
            ) : null}
          </div>
        </div>
        {s.rebookingRequired ? <p className="mt-3 rounded-lg bg-amber-soft px-3 py-2 text-[0.86rem] font-medium text-amber">Turned away earlier: book a new dock appointment before the next attempt.</p> : null}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-surface card-pad shadow-card">
          <h2 className="mb-4 text-[1.1rem] font-semibold">Shipment Details</h2>
          <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
            <Info label="Driver name" value={s.plannedDriver.name ?? '—'} sub={s.plannedDriver.mobile ? `Mobile: ${s.plannedDriver.mobile}` : undefined} />
            <Info
              label="Purchase order number"
              value={
                po ? (
                  <span className="inline-flex items-center gap-1.5">
                    {po}
                    <button onClick={() => (navigator.clipboard?.writeText(po), toast.success('PO number copied'))} aria-label="Copy PO number" className="text-ink-3 hover:text-brand">
                      <Copy size={14} />
                    </button>
                  </span>
                ) : (
                  '—'
                )
              }
              sub={s.purposeLabel}
            />
            <Info label="Origin" value={s.vendor.name ?? '—'} sub={s.sourceLocation ?? undefined} />
            <Info label="Destination" value={s.warehouse.name ?? '—'} />
            <Info
              label="Scheduled"
              value={dateTimeOf(s.etaAt)}
              sub={
                s.etaWithinMins !== null ? (
                  <span className="inline-flex items-center gap-1">
                    <AlarmClock size={13} /> ETA within {s.etaWithinMins} mins
                  </span>
                ) : undefined
              }
            />
            <Info
              label="Vehicle"
              value={
                <span className="flex flex-wrap items-center gap-2">
                  {s.vehicleDisplay ?? s.plannedVehicleRegNo ?? '—'} <span className="rounded bg-muted px-1.5 py-0.5 text-[0.74rem]">{s.transportTypeLabel}</span>
                </span>
              }
              sub={s.tareOnRecord ? `Tare on record: ${fmt(s.tareOnRecord.kg)} kg · ${s.tareOnRecord.entryNo}` : 'No tare on record'}
            />
            <Info label="Assigned location" value={s.bay.code ? `Bay ${s.bay.code}` : '—'} sub={s.attemptNo > 1 ? `Attempt ${s.attemptNo}` : undefined} />
            <Info label="Load" value={`${fmt(s.totals.totalUnits)} units`} sub={s.totals.estimatedWeightMt ? `${s.totals.estimatedWeightMt} weight` : 'Weight not declared'} />
          </div>
          <div className="mt-4 rounded-xl bg-surface-2 p-4">
            <p className="text-[0.66rem] font-medium tracking-[0.08em] text-ink-3 uppercase">Warehouse notes</p>
            <p className="mt-2 text-[0.9rem]">{s.cancelReason ? `Cancelled: ${s.cancelReason}` : (s.notes ?? '—')}</p>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-surface shadow-card">
          <div className="flex flex-wrap items-center gap-3 border-b border-line bg-blue-soft/50 px-5 py-4">
            <ClipboardCheck size={19} className="text-brand" />
            <h2 className="flex-1 text-[1.05rem] font-semibold">Statutory Document Verification Checklist</h2>
            <span className="rounded-md bg-blue-soft px-2 py-0.5 text-[0.76rem] font-semibold text-[#1e3a8a] dark:text-[#9db8ff]">
              {s.docsReady.verified} of {s.docsReady.total} Verified
            </span>
          </div>
          <div className="card-pad">
            <p className="mb-3 text-[0.9rem] text-ink-2">Documents are verified by the gate at entry{s.activeEntryId ? '' : ' once the vehicle arrives'}.</p>
            {required.length ? (
              <p className="mb-4 flex flex-wrap gap-1.5 text-[0.8rem]">
                <span className="text-ink-3">Required for {s.purposeLabel.toLowerCase()}:</span>
                {required.map(t => (
                  <span key={t} className="rounded bg-surface-2 px-1.5 py-0.5 font-medium">
                    {docLabel(t)}
                  </span>
                ))}
              </p>
            ) : null}
            {s.activeEntryId ? (
              <Link href={`/gate/entry?entry=${encodeURIComponent(s.activeEntryId)}`} className="mb-4 inline-flex items-center gap-1 text-[0.86rem] font-semibold text-brand hover:underline">
                Review documents at the gate entry <ArrowRight size={14} />
              </Link>
            ) : null}
            {attached.length ? (
              <ul className="mb-4 space-y-3">
                {attached.map(d => (
                  <AttachedDoc key={d.id} shipmentId={s.id} doc={d} canRemove={operate} onRemoved={() => (setAttached(a => a.filter(x => x.id !== d.id)), res.retry())} />
                ))}
              </ul>
            ) : null}
            {operate && !closed ? (
              <AttachForm shipmentId={s.id} docTypes={lookups.data?.docTypes ?? DOC_TYPES.map(t => ({value: t, label: t}))} maxBytes={lookups.data?.upload.maxBytes} onAttached={d => (setAttached(a => [d, ...a]), res.retry())} />
            ) : null}
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-line bg-surface card-pad shadow-card">
        <div className="mb-4 flex flex-wrap items-start gap-3">
          <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
            <Package size={18} />
          </span>
          <div className="flex-1">
            <h2 className="text-[1.1rem] font-semibold">Products Manifest</h2>
            <p className="text-[0.84rem] text-ink-2">Line items expected on the vehicle</p>
          </div>
          {canAddLine ? (
            <button onClick={() => setAddLine(true)} className="inline-flex items-center gap-1.5 rounded-full bg-orange-soft px-4 py-2 text-[0.86rem] font-semibold text-brand hover:brightness-95">
              <PlusCircle size={15} /> Add product
            </button>
          ) : null}
          <Link href="/gate/weighbridge" className="rounded-full bg-surface-2 px-4 py-2 text-[0.86rem] font-medium underline underline-offset-2 hover:text-brand">
            View weighbridge
          </Link>
        </div>
        {lines.status === 'error' && !lines.data ? <ApiErrorState error={lines.error} onRetry={lines.retry} /> : null}
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[0.9rem]">
            <thead className="bg-table-head text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
              <tr>
                <th className="px-3 py-3.5">Product Desc</th>
                <th className="px-3 py-3.5">SKU Code</th>
                <th className="px-3 py-3.5">Quantity</th>
                <th className="px-3 py-3.5">Packs</th>
                <th className="px-3 py-3.5">Declared Net Wt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {m.lines.map(i => (
                <tr key={i.lineNo}>
                  <td className="px-3 py-4 font-medium">{i.name ?? '—'}</td>
                  <td className="px-3 py-4">
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.8rem] font-semibold">{i.sku ?? '—'}</span>
                  </td>
                  <td className="px-3 py-4 text-[1.1rem] font-semibold">{fmt(i.expectedQty)}</td>
                  <td className="px-3 py-4 text-ink-2">{i.packLabel ?? '—'}</td>
                  <td className="px-3 py-4">
                    {i.declaredNetKg === null ? (
                      '—'
                    ) : (
                      <>
                        <b>{fmt(i.declaredNetKg)} kg</b> <span className="text-[0.8rem] text-ink-3">({i.declaredNetMt})</span>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {!m.lines.length ? (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-ink-2">
                    No products on this shipment.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-[0.9rem] text-ink-2">
          Total Units: <b className="text-[1.05rem] text-ink">{fmt(m.totals.totalUnits)} packages</b> <span className="mx-2">•</span> Estimated Weight: <b className="text-[1.05rem] text-ink">{m.totals.estimatedWeightMt ?? '—'}</b>
        </p>
      </section>

      <section className="grid gap-5 rounded-2xl border border-line bg-surface card-pad shadow-card lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div>
          <p className="mb-3 font-semibold">Current stage</p>
          <div className="rounded-xl bg-orange-soft/60 px-4 py-3">
            <p className="font-semibold">{s.stageLabel}</p>
            <p className="text-[0.86rem] text-ink-2">{s.stageHint}</p>
          </div>
          <ol className="mt-5">
            <li className="relative flex gap-3 pb-5">
              <span aria-hidden className="absolute top-9 bottom-0 left-[17px] border-l-2 border-dashed border-line-strong" />
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-soft text-blue">
                <MapPin size={17} />
              </span>
              <span className="min-w-0">
                <span className="block text-[0.76rem] text-ink-3">From</span>
                <span className="block font-semibold break-words">{s.vendor.name ?? '—'}</span>
                <span className="block text-[0.84rem] break-words text-ink-2">{s.sourceLocation ?? 'No pickup address saved'}</span>
              </span>
            </li>
            <li className="flex gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-orange-soft text-brand">
                <Warehouse size={17} />
              </span>
              <span className="min-w-0">
                <span className="block text-[0.76rem] text-ink-3">To</span>
                <span className="block font-semibold break-words">{s.warehouse.name ?? '—'}</span>
                <span className="block text-[0.84rem] text-ink-2">{s.bay.code ? `Bay ${s.bay.code}` : 'Bay not assigned'}</span>
              </span>
            </li>
          </ol>
          <p className="mt-5 text-[0.86rem] text-ink-2">
            Created {dateTimeOf(s.createdAt)} · last updated {dateTimeOf(s.updatedAt)}
          </p>
          {s.activeEntryId ? (
            <Link href={`/gate/entry?entry=${encodeURIComponent(s.activeEntryId)}`} className="mt-3 inline-flex items-center gap-1 text-[0.86rem] font-semibold text-brand hover:underline">
              Gate entry timeline and actions <ArrowRight size={14} />
            </Link>
          ) : null}
        </div>
        <InboundMap warehouseId={s.warehouse.id} vendorName={s.vendor.name} source={s.sourceLocation} arrived={s.stage !== 'EXPECTED' && s.stage !== 'CANCELLED'} className="h-[460px]" />
      </section>

      {edit ? (
        <ShipmentWizard
          open
          initial={s}
          onClose={() => setEdit(false)}
          onSaved={() => {
            setEdit(false);
            reload();
          }}
        />
      ) : null}
      <CancelDialog open={cancel} shipment={s} onClose={() => setCancel(false)} onDone={() => (setCancel(false), reload())} reload={reload} />
      {addLine ? <AddLineDialog shipment={s} onClose={() => setAddLine(false)} onDone={() => (setAddLine(false), reload())} reload={reload} /> : null}
    </div>
  );
}

function CancelDialog({open, shipment, onClose, onDone, reload}: {open: boolean; shipment: Shipment; onClose: () => void; onDone: () => void; reload: () => void}) {
  const [reason, setReason] = useState('');
  const w = useWrite();
  return (
    <Modal open={open} onClose={onClose} label="Cancel shipment" className="max-w-md p-5">
      <p className="text-[1.05rem] font-semibold">Cancel {shipment.shipmentNo}?</p>
      <p className="mt-1 text-[0.86rem] text-ink-2">The shipment is kept as cancelled and its dock booking is released.</p>
      <label className="mt-4 block text-[0.84rem] font-semibold">
        Reason <span className="text-brand">*</span>
        <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} maxLength={500} className="mt-1 w-full rounded-lg border border-line bg-surface p-3 text-[0.9rem] font-normal outline-none focus:border-brand" />
      </label>
      {w.fieldErrors['body.reason'] ?? w.fieldErrors.reason ? <p className="mt-1 text-[0.8rem] text-red">{w.fieldErrors['body.reason'] ?? w.fieldErrors.reason}</p> : null}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Keep
        </Button>
        <Button variant="danger" loading={w.busy} disabled={reason.trim().length < 3} onClick={async () => (await w.run(k => repo.cancel(shipment.id, reason.trim(), k), {success: `${shipment.shipmentNo} cancelled`, reload})) && onDone()}>
          Cancel shipment
        </Button>
      </div>
    </Modal>
  );
}

/** D13: one more product on a shipment before unloading is approved (needs a reason). */
function AddLineDialog({shipment, onClose, onDone, reload}: {shipment: Shipment; onClose: () => void; onDone: () => void; reload: () => void}) {
  const [text, setText] = useState('');
  const [found, setFound] = useState<GateProduct[]>([]);
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState<GateProduct | null>(null);
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState('');
  const w = useWrite();
  useEffect(() => {
    const t0 = text.trim();
    if (t0.length < 2) return setFound([]);
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setBusy(true);
      repo
        .products(shipment.warehouse.id, t0, {signal: ctrl.signal})
        .then(r => !ctrl.signal.aborted && setFound(r))
        .catch(() => undefined)
        .finally(() => !ctrl.signal.aborted && setBusy(false));
    }, 300);
    return () => (clearTimeout(t), ctrl.abort());
  }, [text, shipment.warehouse.id]);
  const fe = (k: string) => w.fieldErrors[`body.${k}`] ?? w.fieldErrors[k];
  return (
    <Modal open onClose={onClose} label="Add product" className="max-w-lg p-5">
      <div className="flex items-center gap-3">
        <p className="flex-1 text-[1.05rem] font-semibold">Add a product to {shipment.shipmentNo}</p>
        <button onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-lg hover:bg-muted">
          <X size={17} />
        </button>
      </div>
      <p className="mt-1 text-[0.84rem] text-ink-2">The same product adds to its quantity. {shipment.restockRequestId ? 'Checked against the open PO quantity.' : ''}</p>
      <label className="mt-4 block text-[0.84rem] font-semibold">Product</label>
      {pick ? (
        <div className="mt-1 flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2">
          <span className="min-w-0 flex-1 truncate font-semibold">{pick.name ?? pick.sku}</span>
          <span className="font-mono text-[0.78rem] text-ink-3">{pick.sku}</span>
          <button onClick={() => setPick(null)} aria-label="Change product" className="text-ink-3 hover:text-ink">
            <X size={15} />
          </button>
        </div>
      ) : (
        <div className="relative mt-1">
          <span className="flex h-10 items-center gap-2 rounded-lg border border-line px-3 focus-within:border-brand">
            <Search size={15} className="text-ink-3" />
            <input value={text} onChange={e => setText(e.target.value)} placeholder="Name or SKU (2+ letters)" className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none" aria-label="Search products" />
            {busy ? <Loader2 size={15} className="animate-spin text-ink-3" /> : null}
          </span>
          {found.length ? (
            <ul className="absolute z-10 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-pop">
              {found.map(p => (
                <li key={p.variantId}>
                  <button onClick={() => (setPick(p), setFound([]), setText(''))} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[0.86rem] hover:bg-muted">
                    <span className="min-w-0 flex-1 truncate font-semibold">{p.name ?? p.sku}</span>
                    <span className="font-mono text-[0.76rem] text-ink-3">{p.sku}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
      {fe('variantId') ? <p className="mt-1 text-[0.8rem] text-red">{fe('variantId')}</p> : null}
      <label className="mt-3 block text-[0.84rem] font-semibold">
        Expected quantity
        <input type="number" min={1} value={qty || ''} onChange={e => setQty(Math.max(0, Math.floor(Number(e.target.value))))} className={cn(inp, 'mt-1')} />
      </label>
      {fe('expectedQty') ? <p className="mt-1 text-[0.8rem] text-red">{fe('expectedQty')}</p> : null}
      <label className="mt-3 block text-[0.84rem] font-semibold">
        Reason <span className="text-brand">*</span>
        <input value={reason} onChange={e => setReason(e.target.value)} maxLength={500} placeholder="e.g. Vendor sent an extra SKU on the same truck" className={cn(inp, 'mt-1 font-normal')} />
      </label>
      {fe('reason') ? <p className="mt-1 text-[0.8rem] text-red">{fe('reason')}</p> : null}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
        <Button
          loading={w.busy}
          disabled={!pick || qty < 1 || reason.trim().length < 3}
          onClick={async () => {
            if (!pick) return;
            const r = await w.run(k => repo.addLine(shipment.id, {variantId: pick.variantId, expectedQty: qty, reason: reason.trim()}, shipment.version, k), {success: 'Product added', reload});
            if (r) onDone();
          }}>
          Add product
        </Button>
      </div>
    </Modal>
  );
}

/** Attach one document: file (→ /v1/upload receipt) and/or a reference number. */
function AttachForm({shipmentId, docTypes, maxBytes, onAttached}: {shipmentId: string; docTypes: {value: string; label: string}[]; maxBytes?: number; onAttached: (d: GateDocument) => void}) {
  const [docType, setDocType] = useState<DocType | ''>('');
  const [refNo, setRefNo] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const w = useWrite();
  const ready = !!docType && (!!file || refNo.trim().length > 0);
  const submit = async () => {
    if (!docType) return;
    let receipt: string | null = null;
    if (file) {
      setUploading(true);
      try {
        receipt = (await repo.upload(file)).receipt;
      } catch (e) {
        toast.error('Upload failed', errorMessage(e));
        return;
      } finally {
        setUploading(false);
      }
    }
    const d = await w.run(k => repo.attachDocument(shipmentId, {docType, receipt, refNo: refNo.trim() || null, validUntil: validUntil || null}, k), {success: 'Document attached'});
    if (d) {
      onAttached(d);
      setDocType('');
      setRefNo('');
      setValidUntil('');
      setFile(null);
    }
  };
  return (
    <div className="rounded-xl border border-dashed border-line-strong p-3">
      <p className="mb-2 text-[0.84rem] font-semibold">Attach a document</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <select value={docType} onChange={e => setDocType(e.target.value as DocType)} aria-label="Document type" className={inp}>
          <option value="">Document type…</option>
          {docTypes.map(t => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        <input value={refNo} onChange={e => setRefNo(e.target.value)} maxLength={60} placeholder="Reference no. (optional with a file)" className={inp} />
        <label className="flex items-center gap-2 text-[0.8rem] text-ink-2">
          Valid until
          <input type="date" value={validUntil} onChange={e => setValidUntil(e.target.value)} className={cn(inp, 'flex-1')} />
        </label>
        <button onClick={() => fileRef.current?.click()} className="flex h-10 items-center gap-2 truncate rounded-lg bg-surface-2 px-3 text-[0.86rem] font-medium text-brand">
          <Receipt size={15} /> {file ? file.name : 'Choose file (PDF / image)'}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.tif,.tiff"
          hidden
          onChange={e => {
            const f = e.target.files?.[0] ?? null;
            e.target.value = '';
            if (f && maxBytes && f.size > maxBytes) return toast.error('File too large', `${f.name} is over ${Math.round(maxBytes / 1048576)} MB.`);
            setFile(f);
          }}
        />
      </div>
      {Object.values(w.fieldErrors)[0] ? <p className="mt-1 text-[0.8rem] text-red">{Object.values(w.fieldErrors)[0]}</p> : null}
      <div className="mt-2 flex justify-end">
        <Button size="sm" loading={uploading || w.busy} disabled={!ready} onClick={submit}>
          <FileText size={14} /> Attach
        </Button>
      </div>
    </div>
  );
}

function AttachedDoc({shipmentId, doc, canRemove, onRemoved}: {shipmentId: string; doc: GateDocument; canRemove: boolean; onRemoved: () => void}) {
  const w = useWrite();
  return (
    <li className="flex items-center gap-3 rounded-xl bg-surface-2 p-3">
      <span className="grid size-10 place-items-center rounded-lg bg-surface text-brand shadow-card">{doc.docType === 'EWAY_BILL' ? <Receipt size={18} /> : <FileText size={18} />}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{doc.label}</span>
        <span className="block truncate text-[0.8rem] text-ink-2">{[doc.fileName, doc.sizeLabel, doc.refNo, doc.validUntil ? `valid until ${doc.validUntil}` : null].filter(Boolean).join(' • ') || '—'}</span>
      </span>
      <span className={cn('text-[0.84rem] font-semibold', doc.status === 'VERIFIED' ? 'text-green' : doc.status === 'REJECTED' ? 'text-red' : 'text-amber')}>{doc.status === 'PENDING' ? 'Pending verification' : doc.status}</span>
      {canRemove && doc.status === 'PENDING' ? (
        <button disabled={w.busy} onClick={async () => (await w.run(k => repo.removeDocument(shipmentId, doc.id, k).then(() => true), {success: 'Document removed'})) && onRemoved()} aria-label={`Remove ${doc.label}`} className="grid size-9 place-items-center rounded-lg bg-surface text-ink-2 shadow-card hover:text-red disabled:opacity-40">
          <Trash2 size={16} />
        </button>
      ) : null}
    </li>
  );
}
