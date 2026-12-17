'use client';
import {useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {
  AlarmClock, ArrowLeft, ArrowLeftRight, ArrowRight, BadgeCheck, Building2, CalendarDays, Camera, CheckCircle2, ChevronDown, CircleAlert, CirclePlus, Clock3, Copy, Eye, FileText, FileUp, GripVertical,
  Info, Loader2, MapPin, Package, Phone, RectangleEllipsis, RotateCcw, ScanLine, ScanText, Search, ShieldCheck, Store, Trash2, Truck, User, X,
} from 'lucide-react';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {ApiErrorState, ComingSoon, PageSkeleton} from '@/components/ui/ApiStates';
import {Button} from '@/components/ui/primitives';
import {Modal} from '@/components/ui/Modal';
import {cn, fmt} from '@/lib/hooks';
import {
  gateShipmentsRepository as repo,
  type DocInput,
  type DocType,
  type GateBay,
  type GateLookups,
  type GateProduct,
  type GatePurchaseOrder,
  type Purpose,
  type Shipment,
  type ShipmentFields,
  type ShipmentPreview,
  type VehicleType,
} from '@/repositories/gate-shipments.repository';
import {toast, useScope} from '@/store';
import {SectionHead} from './GateParts';

type Errors = Partial<Record<string, string>>;

const ACCEPT = '.pdf,.jpg,.jpeg,.png,.tif,.tiff';
const STEPS = ['Basic Details', 'Items & Docs', 'Review'] as const;
const PLATE = /^[A-Za-z0-9 -]{4,16}$/;
const MOBILE = /^[6-9]\d{9}$/;

/** One product line of the form. */
type Line = {variantId: string; sku: string | null; name: string | null; packLabel: string | null; unitWeightKg: number | null; qty: number};
/** A document picked in the wizard: uploaded at once, its receipt goes with the create call. */
type Doc = {key: string; docType: DocType; fileName: string; sizeKb: number; receipt: string | null; url: string; uploading: boolean};
type Draft = {
  purpose: Purpose;
  restockRequestId: string | null;
  vendorId: string | null;
  vendorName: string | null;
  poLabel: string | null;
  vendorPoNo: string;
  transportType: VehicleType | '';
  sourceLocation: string;
  date: string;
  time: string;
  vehicle: string;
  driver: string;
  phone: string;
  dockDoorId: string;
  notes: string;
  lines: Line[];
  docs: Doc[];
};

const two = (n: number) => String(n).padStart(2, '0');
const localDate = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const localTime = (d: Date) => `${two(d.getHours())}:${two(d.getMinutes())}`;
const mt = (kg: number) => (kg / 1000).toFixed(2);
const kb = (n: number) => (n >= 1024 ? `${(n / 1024).toFixed(1)}MB` : `${n} KB`);
const fmtPhone = (p: string) => (p.length === 10 ? `+91 ${p.slice(0, 5)} ${p.slice(5)}` : p || '—');
const toIso = (date: string, time: string) => {
  const d = new Date(`${date}T${time || '00:00'}`);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
};
const fmtWhen = (date: string, time: string) => {
  const d = new Date(`${date}T${time || '00:00'}`);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('en-IN', {day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'});
};
const etaHint = (date: string, time: string) => {
  const mins = Math.round((new Date(`${date}T${time || '00:00'}`).getTime() - Date.now()) / 60000);
  if (Number.isNaN(mins)) return '';
  if (mins < -15) return `Overdue by ${Math.round(-mins / 60)} h`;
  if (mins <= 60) return `ETA within ${Math.max(mins, 0)} mins`;
  if (mins < 24 * 60) return `ETA in ${Math.round(mins / 60)} h`;
  return `ETA in ${Math.round(mins / 1440)} days`;
};

function draftOf(s?: Shipment): Draft {
  const eta = s ? new Date(s.etaAt) : new Date(Date.now() + 2 * 3600_000);
  return {
    purpose: (s?.purpose as Purpose | undefined) ?? 'INBOUND_CONSIGNMENT',
    restockRequestId: s?.restockRequestId ?? null,
    vendorId: s?.vendor.id ?? null,
    vendorName: s?.vendor.name ?? null,
    poLabel: s ? (s.poNo ?? s.restockRequestNo) : null,
    vendorPoNo: s?.vendorPoNo ?? '',
    transportType: (s?.transportType as VehicleType | undefined) ?? '',
    sourceLocation: s?.sourceLocation ?? '',
    date: localDate(eta),
    time: localTime(eta),
    vehicle: s?.plannedVehicleRegNo ?? '',
    driver: s?.plannedDriver.name ?? '',
    phone: (s?.plannedDriver.mobile ?? '').replace(/\D/g, '').slice(-10),
    dockDoorId: s?.bay.dockDoorId ?? '',
    notes: s?.notes ?? '',
    lines: (s?.lines ?? []).map(l => ({variantId: l.variantId, sku: l.sku, name: l.name, packLabel: l.packLabel, unitWeightKg: l.unitWeightKg, qty: l.expectedQty})),
    docs: [],
  };
}

function Field({label, required, icon, error, hint, children, invalidKey, className}: {label: string; required?: boolean; icon?: ReactNode; error?: string; hint?: ReactNode; children: ReactNode; invalidKey?: string; className?: string}) {
  return (
    <label className={cn('block min-w-0', className)} data-field={invalidKey}>
      <span className="mb-1.5 flex items-center gap-1 text-[0.86rem] font-semibold">
        {label}
        {required ? <span className="text-brand">*</span> : null}
        {hint ? <span className="ml-auto text-[0.72rem] font-semibold tracking-wider text-ink-3 uppercase">{hint}</span> : null}
      </span>
      <span className="field" data-invalid={!!error}>
        {icon ? <span className="shrink-0 text-ink-2">{icon}</span> : null}
        {children}
      </span>
      {error ? (
        <span className="mt-1 flex items-center gap-1 text-[0.78rem] font-medium text-red">
          <CircleAlert size={13} /> {error}
        </span>
      ) : null}
    </label>
  );
}

function Select({value, onChange, options, placeholder = 'Select…'}: {value: string; onChange: (v: string) => void; options: readonly {value: string; label: string}[]; placeholder?: string}) {
  return (
    <>
      <select value={value} onChange={e => onChange(e.target.value)}>
        <option value="">{placeholder}</option>
        {options.map(o => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown size={17} className="pointer-events-none shrink-0 text-ink-2" />
    </>
  );
}

function Stepper({step, onJump}: {step: number; onJump: (i: number) => void}) {
  return (
    <ol className="flex items-center gap-2 rounded-2xl border border-line bg-surface px-3 py-3 shadow-card sm:px-6 sm:py-4">
      {STEPS.map((label, i) => {
        const state = i < step ? 'done' : i === step ? 'active' : i === step + 1 ? 'pending' : 'upcoming';
        return (
          <li key={label} className={cn('flex items-center gap-2', i < STEPS.length - 1 && 'flex-1')}>
            <button disabled={i > step} onClick={() => onJump(i)} className="flex shrink-0 items-center gap-2.5 text-left disabled:cursor-default" aria-current={i === step ? 'step' : undefined}>
              <span className={cn('grid size-8 place-items-center rounded-full text-[0.95rem] font-semibold transition', i <= step ? 'brand-gradient text-white shadow-[0_6px_14px_-6px_var(--brand)]' : 'bg-blue-soft text-ink-2')}>{i + 1}</span>
              <span className="hidden sm:block">
                <span className={cn('block text-[1rem] leading-tight font-medium', i <= step ? 'text-ink' : 'text-ink-2')}>{label}</span>
                {step < 2 || i === step ? <span className={cn('block text-[0.76rem]', state === 'active' ? 'font-medium text-brand' : 'text-ink-3')}>{state === 'done' ? 'Completed' : state === 'active' ? 'In Progress' : state === 'pending' ? 'Pending' : 'Upcoming'}</span> : null}
              </span>
            </button>
            {i < STEPS.length - 1 ? (
              <span className="relative h-0.5 flex-1 overflow-hidden rounded bg-line-strong">
                <span className="absolute inset-y-0 left-0 bg-brand transition-[width] duration-500" style={{width: i < step ? '100%' : i === step ? '45%' : '0%'}} />
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

/** Preview of a file picked on this device (images show the real file). */
function DocPreview({doc, onClose}: {doc: Doc | null; onClose: () => void}) {
  return (
    <Modal open={!!doc} onClose={onClose} label="Document preview" className="max-w-lg">
      {doc ? (
        <div className="p-5">
          <div className="mb-4 flex items-center gap-3">
            <FileText size={18} className="text-brand" />
            <p className="min-w-0 flex-1 truncate font-semibold">{doc.fileName}</p>
            <button onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-lg hover:bg-muted">
              <X size={17} />
            </button>
          </div>
          {/\.(png|jpe?g)$/i.test(doc.fileName) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={doc.url} alt={doc.fileName} className="max-h-[60vh] w-full rounded-xl object-contain" />
          ) : (
            <iframe src={doc.url} title={doc.fileName} className="h-[60vh] w-full rounded-xl border border-line" />
          )}
          <p className="mt-3 text-center text-[0.82rem] text-ink-3">{kb(doc.sizeKb)} · uploaded from this device · verified at the gate</p>
        </div>
      ) : null}
    </Modal>
  );
}

/** W5.02–W5.04 create / edit an inbound shipment (POST / PATCH gate/shipments, preview on the review step). */
export function ShipmentWizard({open, onClose, initial, onSaved}: {open: boolean; onClose: () => void; initial?: Shipment; onSaved: (s: Shipment, created: boolean) => void}) {
  const warehouseId = useScope(s => s.warehouse);
  const wh = warehouseId && warehouseId !== 'all' ? warehouseId : '';
  const opts = useLoad(async sig => {
    if (!wh || !open) return null;
    const [lookups, bays, pos] = await Promise.all([repo.lookups(wh, {signal: sig}), repo.bays(wh, {signal: sig}), repo.purchaseOrders(wh, {}, {signal: sig})]);
    return {lookups, bays, pos};
  }, [wh, open]);

  return (
    <Modal open={open} onClose={onClose} label={initial ? `Edit ${initial.shipmentNo}` : 'Create shipment'} className="flex max-w-[1010px] flex-col">
      {!wh ? (
        <div className="p-8 text-center">
          <p className="font-semibold">Select a warehouse</p>
          <p className="mt-1 text-[0.88rem] text-ink-2">Pick the receiving warehouse in the switcher above to create a shipment.</p>
        </div>
      ) : opts.status === 'error' && !opts.data ? (
        <ApiErrorState error={opts.error} onRetry={opts.retry} className="m-5" />
      ) : !opts.data ? (
        <div className="p-6">
          <PageSkeleton />
        </div>
      ) : (
        <WizardBody key={initial?.id ?? 'new'} wh={wh} lookups={opts.data.lookups} bays={opts.data.bays} pos={opts.data.pos} initial={initial} onClose={onClose} onSaved={onSaved} />
      )}
    </Modal>
  );
}

function WizardBody({wh, lookups, bays, pos, initial, onClose, onSaved}: {wh: string; lookups: GateLookups; bays: GateBay[]; pos: GatePurchaseOrder[]; initial?: Shipment; onClose: () => void; onSaved: (s: Shipment, created: boolean) => void}) {
  const [d, setD] = useState<Draft>(() => draftOf(initial));
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [drag, setDrag] = useState(false);
  const [preview, setPreview] = useState<Doc | null>(null);
  const [review, setReview] = useState<{status: 'idle' | 'loading' | 'done' | 'error'; data?: ShipmentPreview; error?: unknown}>({status: 'idle'});
  const [search, setSearch] = useState('');
  const [found, setFound] = useState<GateProduct[]>([]);
  const [searching, setSearching] = useState(false);
  const w = useWrite();
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const slotRef = useRef<HTMLInputElement>(null);
  const slotTarget = useRef<DocType>('OTHER');
  const bodyRef = useRef<HTMLDivElement>(null);
  const editing = !!initial;

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD(p => ({...p, [k]: v}));
    if (errors[k as string]) setErrors(e => ({...e, [k]: undefined}));
  };
  const fe = (k: string) => errors[k] ?? w.fieldErrors[k] ?? w.fieldErrors[`body.${k}`];
  const required = useMemo(() => (lookups.requiredDocs[d.purpose] ?? []) as DocType[], [lookups, d.purpose]);
  const docLabel = (t: DocType) => lookups.docTypes.find(x => x.value === t)?.label ?? t;
  const missing = required.filter(t => !d.docs.some(x => x.docType === t && x.receipt));
  const units = d.lines.reduce((t, l) => t + (l.qty || 0), 0);
  const kg = d.lines.every(l => l.unitWeightKg !== null) ? d.lines.reduce((t, l) => t + (l.qty || 0) * (l.unitWeightKg ?? 0), 0) : null;
  const uploading = d.docs.some(x => x.uploading);
  const typeLabel = lookups.vehicleTypes.find(t => t.value === d.transportType)?.label ?? '—';
  const purposeLabel = lookups.purposes.find(t => t.value === d.purpose)?.label ?? d.purpose;
  const bayCode = bays.find(b => b.id === d.dockDoorId)?.code ?? review.data?.suggestedBay?.code ?? null;

  // product search (q ≥ 2 characters)
  useEffect(() => {
    const text = search.trim();
    if (text.length < 2) return setFound([]);
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setSearching(true);
      repo
        .products(wh, text, {signal: ctrl.signal})
        .then(r => !ctrl.signal.aborted && setFound(r))
        .catch(() => undefined)
        .finally(() => !ctrl.signal.aborted && setSearching(false));
    }, 300);
    return () => (clearTimeout(t), ctrl.abort());
  }, [search, wh]);

  const pickPo = (id: string) => {
    const po = pos.find(p => p.id === id);
    if (!po) return setD(p => ({...p, restockRequestId: null, poLabel: null, vendorId: null, vendorName: null}));
    setD(p => ({
      ...p,
      restockRequestId: po.id,
      poLabel: po.poNo ?? po.requestNo,
      vendorId: po.vendor?.id ?? null,
      vendorName: po.vendor?.name ?? null,
      lines: p.lines.length
        ? p.lines
        : po.lines.filter(l => l.remainingQty > 0).map(l => ({variantId: l.variantId, sku: l.sku, name: l.name, packLabel: l.packLabel, unitWeightKg: null, qty: l.remainingQty})),
    }));
    setErrors(e => ({...e, vendorId: undefined, restockRequestId: undefined}));
  };

  const addFiles = (files: FileList | File[], forceType?: DocType) => {
    for (const f of Array.from(files)) {
      if (!lookups.upload.types.includes(f.type) && !/\.(pdf|jpe?g|png|tiff?)$/i.test(f.name)) {
        toast.error('Unsupported file', `${f.name}: use PDF, JPEG, PNG or TIFF.`);
        continue;
      }
      if (f.size > lookups.upload.maxBytes) {
        toast.error('File too large', `${f.name} is over ${Math.round(lookups.upload.maxBytes / 1048576)} MB.`);
        continue;
      }
      const docType: DocType = forceType ?? required.find(t => !d.docs.some(x => x.docType === t)) ?? 'OTHER';
      const key = `up-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const doc: Doc = {key, docType, fileName: f.name, sizeKb: Math.max(1, Math.round(f.size / 1024)), receipt: null, url: URL.createObjectURL(f), uploading: true};
      setD(p => ({...p, docs: docType === 'OTHER' ? [...p.docs, doc] : [...p.docs.filter(x => x.docType !== docType), doc]}));
      repo
        .upload(f)
        .then(r => {
          setD(p => ({...p, docs: p.docs.map(x => (x.key === key ? {...x, receipt: r.receipt, uploading: false} : x))}));
          toast.success('Document uploaded', `${f.name} → ${docLabel(docType)}`);
        })
        .catch(e => {
          setD(p => ({...p, docs: p.docs.filter(x => x.key !== key)}));
          toast.error('Upload failed', errorMessage(e));
        });
    }
    setErrors(e => ({...e, docs: undefined}));
  };

  const validate = (s: number) => {
    const e: Errors = {};
    if (s === 0) {
      if (!d.transportType) e.transportType = 'Pick a transport type';
      if (!d.date) e.date = 'Enter the arrival date';
      if (!d.time) e.time = 'Enter the arrival time';
      if (d.vehicle && !PLATE.test(d.vehicle.trim())) e.vehicle = 'Enter a valid plate, e.g. AP 37 BC 2210';
      if (d.driver && d.driver.trim().length < 2) e.driver = 'Enter the driver’s full name';
      if (d.phone && !MOBILE.test(d.phone)) e.phone = 'Enter a 10-digit mobile number';
    }
    if (s === 1) {
      if (d.purpose === 'INBOUND_CONSIGNMENT' && !d.vendorId) e.restockRequestId = 'An inbound consignment needs a vendor: pick its purchase order';
      if (d.purpose !== 'DISPATCH_TRIP') {
        if (!d.lines.length) e.items = 'Add at least one product';
        else if (d.lines.some(l => !l.qty || l.qty < 1)) e.items = 'Every product needs a quantity above 0';
      }
      if (uploading) e.docs = 'Wait for the uploads to finish';
    }
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) {
      toast.error('Check the highlighted fields', e[first]);
      bodyRef.current?.querySelector(`[data-field="${first}"]`)?.scrollIntoView({behavior: 'smooth', block: 'center'});
    }
    return !first;
  };

  const fields = (): ShipmentFields & {etaAt: string; transportType: VehicleType} => ({
    purpose: d.purpose,
    vendorId: d.vendorId,
    restockRequestId: d.restockRequestId,
    vendorPoNo: d.vendorPoNo.trim() || null,
    sourceLocation: d.sourceLocation.trim() || null,
    transportType: (d.transportType || 'TRUCK') as VehicleType,
    etaAt: toIso(d.date, d.time),
    plannedVehicleRegNo: d.vehicle.trim().toUpperCase() || null,
    plannedDriverName: d.driver.trim() || null,
    plannedDriverMobile: d.phone || null,
    dockDoorId: d.dockDoorId || null,
    notes: d.notes.trim() || null,
  });
  const linesIn = () => d.lines.map(l => ({variantId: l.variantId, expectedQty: l.qty}));
  const docsIn = (): DocInput[] => d.docs.filter(x => x.receipt).map(x => ({docType: x.docType, receipt: x.receipt}));

  const runPreview = async () => {
    setReview({status: 'loading'});
    try {
      const data = await repo.preview({warehouseId: wh, ...fields(), lines: linesIn(), documents: editing ? undefined : docsIn()});
      setReview({status: 'done', data});
    } catch (error) {
      setReview({status: 'error', error});
    }
  };

  const goto = (i: number) => {
    setStep(i);
    bodyRef.current?.scrollTo({top: 0, behavior: 'smooth'});
    if (i === 2) void runPreview();
  };
  const nextStep = () => validate(step) && goto(step + 1);
  const reset = () => {
    setD(draftOf(initial));
    setErrors({});
    setReview({status: 'idle'});
    goto(0);
    toast.info('Form reset');
  };
  const save = async () => {
    if (!validate(0) || !validate(1)) return;
    const saved = initial
      ? await w.run(key => repo.update(initial.id, initial.version, {...fields(), lines: d.purpose === 'DISPATCH_TRIP' ? undefined : linesIn()}, key), {success: `${initial.shipmentNo} updated`})
      : await w.run(key => repo.create({warehouseId: wh, ...fields(), lines: linesIn(), documents: docsIn()}, key), {success: 'Shipment created'});
    if (saved) onSaved(saved, !initial);
  };

  const slotRow = (t: DocType, compact: boolean) => {
    const doc = d.docs.find(x => x.docType === t);
    if (compact)
      return (
        <li key={t} className={cn('flex h-12 items-center gap-2.5 rounded-xl px-3', doc ? 'bg-surface-2' : 'border border-dashed border-line-strong')}>
          {t === 'EWAY_BILL' ? <ScanText size={16} className="text-brand" /> : t === 'RC_BOOK' ? <FileText size={16} className="text-brand" /> : <ShieldCheck size={16} className="text-brand" />}
          <span className={cn('min-w-0 flex-1 truncate font-mono text-[0.78rem] font-semibold', !doc && 'text-ink-3')}>{doc?.fileName ?? `${docLabel(t)} — missing`}</span>
          {doc?.uploading ? <Loader2 size={16} className="shrink-0 animate-spin text-ink-3" /> : doc ? <CheckCircle2 size={17} className="shrink-0 text-green" /> : <CircleAlert size={16} className="shrink-0 text-amber" />}
        </li>
      );
    return (
      <li key={t} className={cn('flex flex-wrap items-center gap-3 rounded-xl px-3 py-2.5', doc ? 'bg-surface-2' : 'bg-red-soft/60')}>
        <FileText size={17} className={doc ? 'text-brand' : 'text-red'} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 font-mono text-[0.8rem] font-semibold">
            <span className="truncate">{doc ? `${doc.fileName} (${kb(doc.sizeKb)})` : `${docLabel(t)} not attached`}</span>
            {doc?.uploading ? <Loader2 size={15} className="shrink-0 animate-spin text-ink-3" /> : doc ? <CheckCircle2 size={16} className="shrink-0 text-green" /> : null}
          </span>
          <span className="text-[0.74rem] text-ink-3">{docLabel(t)}</span>
        </span>
        <button
          onClick={() => {
            slotTarget.current = t;
            slotRef.current?.click();
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-surface px-3 text-[0.84rem] font-semibold text-brand shadow-card">
          <FileUp size={15} /> {doc ? 'Replace' : 'Browse Files'}
        </button>
        <button disabled={!doc} onClick={() => setPreview(doc ?? null)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-surface px-3 text-[0.84rem] font-medium text-ink-2 shadow-card disabled:opacity-40">
          <Eye size={15} /> Preview
        </button>
      </li>
    );
  };

  const issuesOf = (s: 'BASIC' | 'ITEMS' | 'REVIEW') => review.data?.issues.filter(i => i.step === s) ?? [];
  const pv = review.data;
  const reviewLines = pv?.lines ?? [];

  return (
    <>
      <div className="flex items-center gap-3 px-4 pt-4 sm:px-6 sm:pt-6">
        <div className="min-w-0 flex-1">
          <Stepper step={step} onJump={goto} />
        </div>
        <button onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-muted hover:text-ink">
          <X size={18} />
        </button>
      </div>

      <div ref={bodyRef} className="thin-scroll min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        {step === 0 ? (
          <div key="s0" className="rise space-y-5">
            <section className="rounded-2xl border border-line p-4 sm:p-5">
              <SectionHead icon={<Store size={19} />} title="Vendor & Shipment Details" sub="Origin verification and purchase order linkages" tag="Mandatory Section" />
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Purchase order" icon={<Building2 size={17} />} error={fe('restockRequestId')} invalidKey="restockRequestId" hint={d.vendorName ? `Vendor: ${d.vendorName}` : undefined}>
                  <Select
                    value={d.restockRequestId ?? ''}
                    onChange={pickPo}
                    placeholder={pos.length ? 'No purchase order' : 'No open purchase orders'}
                    options={pos.map(p => ({value: p.id, label: `${p.poNo ?? p.requestNo} · ${p.vendor?.name ?? 'No vendor'} · ${fmt(p.remainingQty)} open`}))}
                  />
                </Field>
                <Field label="Vendor PO / invoice ref." icon={<FileText size={17} />} error={fe('vendorPoNo')} invalidKey="vendorPoNo">
                  <input value={d.vendorPoNo} onChange={e => set('vendorPoNo', e.target.value)} maxLength={40} placeholder="Optional" />
                </Field>
                <Field label="Transport Type" required icon={<Truck size={17} />} error={fe('transportType')} invalidKey="transportType">
                  <Select value={d.transportType} onChange={v => set('transportType', v as VehicleType)} options={lookups.vehicleTypes} />
                </Field>
                <Field label="Source Location" icon={<MapPin size={17} />} error={fe('sourceLocation')} invalidKey="sourceLocation">
                  <input value={d.sourceLocation} onChange={e => set('sourceLocation', e.target.value)} maxLength={160} placeholder="e.g. Vendor warehouse, Hyderabad" />
                </Field>
                <Field label="Expected Arrival Date" required icon={<CalendarDays size={17} />} error={fe('date') ?? fe('etaAt')} invalidKey="date">
                  <input type="date" value={d.date} onChange={e => set('date', e.target.value)} />
                </Field>
                <Field label="Expected Arrival Time" required icon={<Clock3 size={17} />} error={fe('time')} invalidKey="time">
                  <input type="time" value={d.time} onChange={e => set('time', e.target.value)} />
                </Field>
              </div>
            </section>

            <section className="rounded-2xl border border-line p-4 sm:p-5">
              <SectionHead icon={<Truck size={19} />} title="Transport & Driver Details" sub="Planned vehicle and driver (confirmed again at gate entry)" tag="Fast-Track Weigh" tagTone="blue" />
              <div className="grid gap-4 md:grid-cols-3">
                <Field
                  label="Vehicle License No."
                  icon={<RectangleEllipsis size={17} />}
                  error={fe('vehicle') ?? fe('plannedVehicleRegNo')}
                  invalidKey="vehicle"
                  hint={
                    <span className="inline-flex items-center gap-1">
                      <ScanLine size={12} /> ANPR <ComingSoon className="!px-1.5 !py-0 !text-[0.62rem]" />
                    </span>
                  }>
                  <input value={d.vehicle} onChange={e => set('vehicle', e.target.value.toUpperCase())} placeholder="AP 37 BC 2210" maxLength={16} className="uppercase" />
                </Field>
                <Field label="Driver Full Name" icon={<User size={17} />} error={fe('driver') ?? fe('plannedDriverName')} invalidKey="driver">
                  <input value={d.driver} onChange={e => set('driver', e.target.value)} placeholder="Full name as on licence" maxLength={120} />
                </Field>
                <Field label="Driver Mobile Contact" icon={<Phone size={17} />} error={fe('phone') ?? fe('plannedDriverMobile')} invalidKey="phone">
                  <input value={d.phone} onChange={e => set('phone', e.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric" placeholder="10-digit mobile" />
                </Field>
              </div>
            </section>

            {editing ? (
              <p className="rounded-xl bg-surface-2 px-4 py-3 text-[0.88rem] text-ink-2">Documents of a saved shipment are attached from its shipment page.</p>
            ) : (
              <section>
                <div className="mb-3 flex flex-wrap items-center gap-3">
                  <span className="grid size-8 place-items-center rounded-full bg-brand text-[0.78rem] font-bold text-white">03</span>
                  <h3 className="flex-1 text-[1.15rem] font-semibold tracking-tight">Documents</h3>
                  <span className={cn('text-[0.8rem] font-semibold', missing.length ? 'text-amber' : 'text-brand')}>
                    {required.length - missing.length}/{required.length} required attached
                  </span>
                </div>
                <div className="grid gap-3 md:grid-cols-[240px_1fr]">
                  <ul className="space-y-2.5">
                    {required.map(t => slotRow(t, true))}
                    {d.docs
                      .filter(x => !required.includes(x.docType))
                      .map(x => (
                        <li key={x.key} className="flex h-12 items-center gap-2.5 rounded-xl bg-surface-2 px-3">
                          <FileText size={16} className="text-ink-2" />
                          <span className="min-w-0 flex-1 truncate font-mono text-[0.78rem] font-semibold">{x.fileName}</span>
                          <button onClick={() => set('docs', d.docs.filter(y => y.key !== x.key))} aria-label={`Remove ${x.fileName}`} className="text-ink-3 hover:text-red">
                            <X size={15} />
                          </button>
                        </li>
                      ))}
                  </ul>
                  <div
                    onDragOver={e => (e.preventDefault(), setDrag(true))}
                    onDragLeave={() => setDrag(false)}
                    onDrop={e => {
                      e.preventDefault();
                      setDrag(false);
                      addFiles(e.dataTransfer.files);
                    }}
                    className={cn('flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition', drag ? 'border-brand bg-brand-soft' : 'border-transparent bg-surface-2')}>
                    <span className="relative grid size-14 place-items-center overflow-hidden rounded-full bg-surface text-brand shadow-card">
                      <ScanText size={26} />
                    </span>
                    <p className="mt-3 text-[1.05rem] font-semibold">Drag & Drop Documents</p>
                    <p className="mt-1 text-[0.8rem] text-ink-2">PDF, JPEG, PNG or TIFF up to {Math.round(lookups.upload.maxBytes / 1048576)}MB each. Each file fills the next missing required slot.</p>
                    <div className="mt-4 flex flex-wrap justify-center gap-3">
                      <button onClick={() => fileRef.current?.click()} className="inline-flex h-10 items-center gap-2 rounded-lg bg-surface px-4 text-[0.86rem] font-semibold text-brand shadow-card hover:shadow-pop">
                        <FileUp size={16} /> Browse Files
                      </button>
                      <button onClick={() => camRef.current?.click()} className="brand-gradient inline-flex h-10 items-center gap-2 rounded-lg px-4 text-[0.86rem] font-semibold text-white">
                        <Camera size={16} /> Camera
                      </button>
                    </div>
                    <input ref={fileRef} type="file" multiple accept={ACCEPT} hidden onChange={e => (e.target.files && addFiles(e.target.files), (e.target.value = ''))} />
                    <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={e => (e.target.files && addFiles(e.target.files), (e.target.value = ''))} />
                  </div>
                </div>
              </section>
            )}
          </div>
        ) : null}

        {step === 1 ? (
          <div key="s1" className="rise space-y-5">
            <section className="rounded-2xl border border-line p-4 sm:p-5">
              <SectionHead
                icon={<Package size={19} />}
                title="Products Details"
                sub="List item lines expected on vehicle weigh-in"
                tagTone="blue"
                tag={
                  <>
                    <Info size={13} /> Allocated Bay:
                    <select value={d.dockDoorId} onChange={e => set('dockDoorId', e.target.value)} aria-label="Allocated bay" className="bg-transparent font-semibold outline-none">
                      <option value="">Auto (first free)</option>
                      {bays.map(b => (
                        <option key={b.id} value={b.id}>
                          {b.code}
                          {b.status === 'BUSY' ? ' · busy now' : ''}
                        </option>
                      ))}
                    </select>
                  </>
                }
              />
              <div className="mb-5 grid gap-4 md:grid-cols-2">
                <Field label="Purpose" required icon={<ArrowLeftRight size={17} />} error={fe('purpose')} invalidKey="purpose">
                  <Select value={d.purpose} onChange={v => v && set('purpose', v as Purpose)} options={lookups.purposes} />
                </Field>
                <Field label="Notes" icon={<FileText size={17} />} error={fe('notes')} invalidKey="notes">
                  <input value={d.notes} onChange={e => set('notes', e.target.value)} maxLength={500} placeholder="Optional" />
                </Field>
              </div>
              {fe('restockRequestId') ? (
                <p className="mb-3 flex items-center gap-1 text-[0.8rem] font-medium text-red" data-field="restockRequestId">
                  <CircleAlert size={13} /> {fe('restockRequestId')}
                </p>
              ) : null}

              {d.purpose === 'DISPATCH_TRIP' ? (
                <p className="rounded-xl bg-surface-2 px-4 py-3 text-[0.88rem] text-ink-2">An outbound dispatch trip truck carries no expected products.</p>
              ) : (
                <>
                  <div className="thin-scroll overflow-x-auto" data-field="items">
                    <table className="w-full min-w-[640px] text-left text-[0.9rem]">
                      <thead className="bg-blue-soft text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
                        <tr>
                          <th className="rounded-l-xl px-4 py-3.5">Product Details</th>
                          <th className="px-4 py-3.5">SKU Code</th>
                          <th className="px-4 py-3.5">Expected Qty</th>
                          <th className="px-4 py-3.5">Pack</th>
                          <th className="rounded-r-xl px-4 py-3.5 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {d.lines.map((it, idx) => (
                          <tr key={it.variantId} className="rise">
                            <td className="px-4 py-4">
                              <span className="flex items-center gap-3">
                                <GripVertical size={16} className="shrink-0 text-ink-3" />
                                <span className="block font-semibold">{it.name ?? '—'}</span>
                              </span>
                            </td>
                            <td className="px-4 py-4">
                              <span className="rounded-md bg-blue-soft px-2 py-0.5 font-mono text-[0.8rem] font-semibold">{it.sku ?? '—'}</span>
                            </td>
                            <td className="px-4 py-4">
                              <input
                                type="number"
                                min={1}
                                value={it.qty || ''}
                                onChange={e => set('lines', d.lines.map((x, j) => (j === idx ? {...x, qty: Math.max(0, Math.floor(Number(e.target.value)))} : x)))}
                                aria-label={`${it.name ?? it.sku ?? 'Product'} quantity`}
                                className={cn('h-10 w-24 rounded-lg border bg-surface px-2 text-[1.1rem] font-semibold outline-none focus:border-brand', !it.qty ? 'border-red' : 'border-transparent hover:border-line')}
                              />
                            </td>
                            <td className="px-4 py-4 font-medium">{it.packLabel ?? '—'}</td>
                            <td className="px-4 py-4 text-center">
                              <button onClick={() => set('lines', d.lines.filter((_, j) => j !== idx))} aria-label={`Remove ${it.name ?? 'product'}`} className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-red-soft hover:text-red">
                                <Trash2 size={17} />
                              </button>
                            </td>
                          </tr>
                        ))}
                        {!d.lines.length ? (
                          <tr>
                            <td colSpan={5} className="px-4 py-8 text-center text-ink-2">
                              No products yet. Search below{d.restockRequestId ? '' : ' or pick a purchase order to prefill its open lines'}.
                            </td>
                          </tr>
                        ) : null}
                      </tbody>
                    </table>
                  </div>
                  {fe('items') ?? fe('lines') ? (
                    <p className="mt-2 flex items-center gap-1 text-[0.8rem] font-medium text-red">
                      <CircleAlert size={13} /> {fe('items') ?? fe('lines')}
                    </p>
                  ) : null}
                  <div className="mt-4 flex flex-wrap items-start gap-3 border-t border-line pt-4">
                    <div className="relative w-full sm:w-80">
                      <span className="field !h-10">
                        <CirclePlus size={17} className="shrink-0 text-brand" />
                        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Add product: name or SKU (2+ letters)" aria-label="Search products" />
                        {searching ? <Loader2 size={15} className="shrink-0 animate-spin text-ink-3" /> : <Search size={15} className="shrink-0 text-ink-3" />}
                      </span>
                      {found.length ? (
                        <ul className="absolute z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-pop">
                          {found.map(p => {
                            const on = d.lines.some(l => l.variantId === p.variantId);
                            return (
                              <li key={p.variantId}>
                                <button
                                  disabled={on}
                                  onClick={() => {
                                    set('lines', [...d.lines, {variantId: p.variantId, sku: p.sku, name: p.name, packLabel: p.packLabel, unitWeightKg: p.unitWeightKg, qty: 1}]);
                                    setSearch('');
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[0.86rem] hover:bg-muted disabled:opacity-40">
                                  <span className="min-w-0 flex-1 truncate font-semibold">{p.name ?? p.sku}</span>
                                  <span className="font-mono text-[0.76rem] text-ink-3">{p.sku}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      ) : null}
                    </div>
                    <p className="ml-auto text-[0.88rem] text-ink-2">
                      Total Units: <b className="text-[1.05rem] text-ink">{fmt(units)} packages</b> <span className="mx-2">•</span> Estimated Weight: <b className="text-[1.05rem] text-ink">{kg === null ? '—' : `${mt(kg)} MT`}</b>
                    </p>
                  </div>
                </>
              )}
            </section>

            {editing ? null : (
              <section data-field="docs">
                <SectionHead
                  icon={<BadgeCheck size={19} />}
                  title="Mandatory Compliance Documents"
                  sub="Required for this purpose; verified at the gate before the entry is approved"
                  tagTone={missing.length ? 'red' : 'green'}
                  tag={
                    missing.length ? (
                      `${required.length - missing.length} of ${required.length} attached`
                    ) : (
                      <>
                        <CheckCircle2 size={14} /> Ready ({required.length} of {required.length} required files attached)
                      </>
                    )
                  }
                />
                <ul className="space-y-2.5">{required.map(t => slotRow(t, false))}</ul>
                {missing.length ? <p className="mt-2 text-[0.8rem] text-ink-2">Missing documents can still be attached later; the gate blocks entry until they are verified.</p> : null}
                {errors.docs ? (
                  <p className="mt-2 flex items-center gap-1 text-[0.8rem] font-medium text-red">
                    <CircleAlert size={13} /> {errors.docs}
                  </p>
                ) : null}
                <input ref={slotRef} type="file" accept={ACCEPT} hidden onChange={e => (e.target.files && addFiles(e.target.files, slotTarget.current), (e.target.value = ''))} />
              </section>
            )}
          </div>
        ) : null}

        {step === 2 ? (
          <div key="s2" className="rise space-y-5">
            {review.status === 'loading' ? <PageSkeleton /> : null}
            {review.status === 'error' ? <ApiErrorState error={review.error} onRetry={runPreview} title="Couldn’t check the shipment" /> : null}
            {pv && !pv.valid ? (
              <div className="rounded-xl border border-red/30 bg-red-soft/60 px-4 py-3 text-[0.86rem]">
                <p className="font-semibold text-red">Fix these before saving</p>
                <ul className="mt-1 list-disc pl-5">
                  {(['BASIC', 'ITEMS', 'REVIEW'] as const).flatMap(s =>
                    issuesOf(s).map(i => (
                      <li key={`${i.path}${i.message}`}>
                        <button onClick={() => goto(s === 'BASIC' ? 0 : 1)} className="hover:underline">
                          {i.path.replace(/^body\./, '')}: {i.message}
                        </button>
                      </li>
                    )),
                  )}
                </ul>
              </div>
            ) : null}
            <div className="grid gap-5 lg:grid-cols-2">
              <section className="rounded-2xl border border-line p-4 sm:p-5">
                <div className="mb-5 flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
                    <Truck size={18} />
                  </span>
                  <h3 className="flex-1 text-[1.1rem] font-semibold">Shipment Information</h3>
                  <span className="rounded-md bg-orange-soft px-2 py-0.5 font-mono text-[0.78rem] font-bold text-brand">{initial?.shipmentNo ?? 'New · number on save'}</span>
                </div>
                <dl className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
                  <Info2 label="Vendor" value={pv?.vendor?.name ?? d.vendorName ?? '—'} sub={d.sourceLocation || undefined} />
                  <Info2
                    label="Purchase Order Number"
                    value={
                      d.poLabel ? (
                        <span className="inline-flex items-center gap-1.5">
                          {d.poLabel}
                          <button onClick={() => (navigator.clipboard?.writeText(d.poLabel ?? ''), toast.success('PO number copied'))} aria-label="Copy PO number" className="text-ink-3 hover:text-brand">
                            <Copy size={14} />
                          </button>
                        </span>
                      ) : (
                        (d.vendorPoNo || '—')
                      )
                    }
                    sub={purposeLabel}
                  />
                  <Info2
                    label="Expected Arrival Window"
                    value={fmtWhen(d.date, d.time)}
                    sub={
                      <span className="inline-flex items-center gap-1 text-red">
                        <AlarmClock size={13} /> {etaHint(d.date, d.time)}
                      </span>
                    }
                  />
                  <Info2
                    label="Vehicle Type & Registration"
                    value={
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[0.74rem] font-semibold">{typeLabel}</span>
                        {d.vehicle || '—'}
                      </span>
                    }
                  />
                  <Info2 label="Authorized Driver" value={d.driver || '—'} sub={`Mobile: ${fmtPhone(d.phone)}`} />
                  <Info2
                    label="Assigned Intake Location"
                    value={bayCode ? `Bay ${bayCode}` : '—'}
                    sub={!d.dockDoorId && pv?.suggestedBay ? `Suggested: ${new Date(pv.suggestedBay.slotStart).toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'})}–${new Date(pv.suggestedBay.slotEnd).toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'})}` : undefined}
                  />
                </dl>
              </section>
              <section className="rounded-2xl border border-line p-4 sm:p-5">
                <div className="mb-2 flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
                    <BadgeCheck size={18} />
                  </span>
                  <h3 className="flex-1 text-[1.1rem] font-semibold">Documents</h3>
                  <span className={cn('rounded-md px-2 py-0.5 text-[0.76rem] font-bold text-white', pv && pv.documents.missing.length === 0 ? 'bg-green' : 'bg-red')}>{pv?.documents.label ?? '—'}</span>
                </div>
                <p className="mb-4 flex flex-wrap items-center gap-2 text-[0.86rem] text-ink-2">
                  Verified by the gate at entry. Processed via OCR <ComingSoon />
                </p>
                {editing ? (
                  <p className="text-[0.86rem] text-ink-2">Attach documents from the shipment page.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {d.docs.map(x => (
                      <li key={x.key} className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2.5">
                        <span className="grid size-7 place-items-center rounded-full bg-surface text-green">
                          <FileText size={16} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{docLabel(x.docType)}</span>
                          <span className="block truncate text-[0.78rem] text-ink-2">
                            {x.fileName} • {kb(x.sizeKb)} • Pending verification
                          </span>
                        </span>
                        <button onClick={() => setPreview(x)} aria-label={`Preview ${x.fileName}`} className="text-ink-2 hover:text-ink">
                          <Eye size={17} />
                        </button>
                      </li>
                    ))}
                    {pv?.documents.missing.map(t => (
                      <li key={t} className="flex items-center gap-3 rounded-xl bg-red-soft/60 px-3 py-2.5 text-[0.86rem]">
                        <CircleAlert size={16} className="text-red" /> {docLabel(t)} missing
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
            <section className="rounded-2xl border border-line p-4 sm:p-5">
              <div className="mb-4 flex items-start gap-3">
                <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
                  <Package size={18} />
                </span>
                <div className="flex-1">
                  <h3 className="text-[1.1rem] font-semibold">Products Manifest</h3>
                  <p className="text-[0.84rem] text-ink-2">Line items expected on the vehicle</p>
                </div>
                <span className="rounded-md bg-muted px-2 py-1 text-[0.8rem] font-medium">
                  {reviewLines.length} Product Line{reviewLines.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-[0.9rem]">
                  <thead className="bg-blue-soft text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
                    <tr>
                      <th className="rounded-l-xl px-4 py-3.5">Product Desc</th>
                      <th className="px-4 py-3.5">SKU Code</th>
                      <th className="px-4 py-3.5">Quantity</th>
                      <th className="px-4 py-3.5">Packs</th>
                      <th className="rounded-r-xl px-4 py-3.5">Declared Net Wt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {reviewLines.map(it => (
                      <tr key={it.lineNo}>
                        <td className="px-4 py-4 font-medium">{it.name ?? '—'}</td>
                        <td className="px-4 py-4">
                          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.8rem] font-semibold">{it.sku ?? '—'}</span>
                        </td>
                        <td className="px-4 py-4 text-[1.1rem] font-semibold">{fmt(it.expectedQty)}</td>
                        <td className="px-4 py-4 text-ink-2">{it.packLabel ?? '—'}</td>
                        <td className="px-4 py-4">
                          {it.declaredNetKg === null ? (
                            '—'
                          ) : (
                            <>
                              <b>{fmt(it.declaredNetKg)} kg</b> <span className="text-[0.8rem] text-ink-3">({mt(it.declaredNetKg)} MT)</span>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button onClick={() => goto(1)} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-orange-soft px-3 text-[0.88rem] font-semibold text-brand">
                  <CirclePlus size={17} /> Add Another Product
                </button>
                <p className="ml-auto text-[0.88rem] text-ink-2">
                  Total Units: <b className="text-[1.05rem] text-ink">{fmt(pv?.totals.totalUnits ?? units)} packages</b> <span className="mx-2">•</span> Estimated Weight: <b className="text-[1.05rem] text-ink">{pv?.totals.estimatedWeightMt ?? '—'}</b>
                </p>
              </div>
            </section>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-4 sm:px-6">
        {step > 0 ? (
          <Button variant="ghost" onClick={() => goto(step - 1)}>
            <ArrowLeft size={16} /> Back
          </Button>
        ) : null}
        <span className="flex-1" />
        <button onClick={reset} className="inline-flex h-11 items-center gap-2 rounded-xl bg-muted px-5 text-[0.9rem] font-semibold text-ink-2 hover:text-ink">
          <RotateCcw size={16} /> Reset Form
        </button>
        {step < 2 ? (
          <Button size="lg" onClick={nextStep} className="min-w-36">
            Next <ArrowRight size={18} />
          </Button>
        ) : (
          <Button size="lg" onClick={save} loading={w.busy} disabled={uploading || review.status === 'loading' || (pv ? !pv.valid : false)} className="min-w-36">
            {initial ? 'Save changes' : 'Save'}
          </Button>
        )}
      </div>
      <DocPreview doc={preview} onClose={() => setPreview(null)} />
    </>
  );
}

function Info2({label, value, sub}: {label: string; value: ReactNode; sub?: ReactNode}) {
  return (
    <div className="min-w-0">
      <dt className="text-[0.72rem] font-semibold tracking-[0.06em] text-ink-2 uppercase">{label}</dt>
      <dd className="mt-1 font-semibold break-words">{value}</dd>
      {sub ? <dd className="text-[0.82rem] text-ink-2">{sub}</dd> : null}
    </div>
  );
}
