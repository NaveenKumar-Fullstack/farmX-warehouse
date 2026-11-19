'use client';
import {useMemo, useRef, useState, type ReactNode} from 'react';
import {
  AlarmClock, ArrowLeft, ArrowLeftRight, ArrowRight, BadgeCheck, Building2, CalendarDays, Camera, CheckCircle2, ChevronDown, CircleAlert, CirclePlus, Clock3, Copy, Eye, FileText, FileUp, GripVertical,
  IdCard, Info, MapPin, Package, Phone, RectangleEllipsis, RotateCcw, ScanLine, ScanText, ShieldCheck, Store, Trash2, Truck, User, X,
} from 'lucide-react';
import {Button} from '@/components/ui/primitives';
import {Modal} from '@/components/ui/Modal';
import {cn, fmt} from '@/lib/hooks';
import {normalizePlate, warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {GateDoc, GateDraft, GateItem, GateShipment} from '@/types';
import {SectionHead} from './GateParts';

type Options = Awaited<ReturnType<typeof warehouseRepository.gate.formOptions>>;
type Errors = Partial<Record<string, string>>;

const MAX_MB = 25;
const ACCEPT = '.pdf,.jpg,.jpeg,.png,.tif,.tiff';
const STEPS = ['Basic Details', 'Items & Docs', 'Review'] as const;

const totals = (items: GateItem[]) => ({units: items.reduce((t, i) => t + (i.qty || 0), 0), kg: items.reduce((t, i) => t + (i.qty || 0) * i.unitKg, 0)});
const mt = (kg: number) => (kg / 1000).toFixed(2);
const kb = (n: number) => (n >= 1024 ? `${(n / 1024).toFixed(1)}MB` : `${n} KB`);
const fmtPhone = (p: string) => (p.length === 10 ? `+91 ${p.slice(0, 5)} ${p.slice(5)}` : p);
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
/** Guess the mandatory slot from a file name. */
const guessSlot = (name: string, docs: GateDoc[], slots: Options['docSlots']) => {
  const n = name.toLowerCase();
  const hit = n.includes('rc') ? 'rc' : n.includes('permit') ? 'permit' : n.includes('ins') ? 'insurance' : n.includes('eway') || n.includes('e-way') || n.includes('ewb') ? 'eway' : '';
  if (hit) return hit;
  return slots.find(s => !docs.some(d => d.slot === s.slot))?.slot ?? 'other';
};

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

function Select({value, onChange, options}: {value: string; onChange: (v: string) => void; options: readonly string[]}) {
  return (
    <>
      <select value={value} onChange={e => onChange(e.target.value)}>
        {value === '' ? <option value="">Select…</option> : null}
        {options.map(o => (
          <option key={o}>{o}</option>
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

/** Document preview (images from this device show the real file). */
function DocPreview({doc, url, onClose}: {doc: GateDoc | null; url?: string; onClose: () => void}) {
  return (
    <Modal open={!!doc} onClose={onClose} label="Document preview" className="max-w-lg">
      {doc ? (
        <div className="p-5">
          <div className="mb-4 flex items-center gap-3">
            <FileText size={18} className="text-brand" />
            <p className="min-w-0 flex-1 truncate font-semibold">{doc.name}</p>
            <button onClick={onClose} aria-label="Close" className="grid size-8 place-items-center rounded-lg hover:bg-muted">
              <X size={17} />
            </button>
          </div>
          {url && /\.(png|jpe?g)$/i.test(doc.name) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={doc.name} className="max-h-[60vh] w-full rounded-xl object-contain" />
          ) : (
            <div className="rounded-xl border border-line bg-surface-2 p-6">
              <div className="mx-auto max-w-xs space-y-2.5 rounded-lg bg-surface p-5 shadow-card">
                <div className="h-3 w-1/2 rounded bg-brand/70" />
                {[90, 75, 82, 60, 88, 70].map((w, i) => (
                  <div key={i} className="h-2 rounded bg-line-strong" style={{width: `${w}%`}} />
                ))}
                <div className="mt-4 flex justify-between">
                  <div className="size-10 rounded bg-muted" />
                  <BadgeCheck size={26} className="text-green" />
                </div>
              </div>
              <p className="mt-4 text-center text-[0.82rem] text-ink-3">{kb(doc.sizeKb)} · OCR verified · {url ? 'uploaded from this device' : 'stored copy'}</p>
            </div>
          )}
        </div>
      ) : null}
    </Modal>
  );
}

export function ShipmentWizard({open, onClose, options, initial, next, onSaved}: {open: boolean; onClose: () => void; options: Options; initial?: GateShipment; next: {id: string; po: string}; onSaved: (s: GateShipment, created: boolean) => void}) {
  const start = (): GateDraft => (initial ? structuredClone(initial) : structuredClone(options.draft));
  const [d, setD] = useState<GateDraft>(start);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [anpr, setAnpr] = useState(false);
  const [drag, setDrag] = useState(false);
  const [adding, setAdding] = useState(false);
  const [preview, setPreview] = useState<GateDoc | null>(null);
  const urls = useRef(new Map<string, string>());
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const slotRef = useRef<HTMLInputElement>(null);
  const slotTarget = useRef<string>('');
  const bodyRef = useRef<HTMLDivElement>(null);

  const set = <K extends keyof GateDraft>(k: K, v: GateDraft[K]) => {
    setD(p => ({...p, [k]: v}));
    if (errors[k as string]) setErrors(e => ({...e, [k]: undefined}));
  };
  const t = useMemo(() => totals(d.items), [d.items]);
  const missing = options.docSlots.filter(s => !d.docs.some(x => x.slot === s.slot));
  const shipId = initial?.id ?? next.id;
  const po = initial?.po ?? next.po;
  const rec = options.recipients.find(r => r.name === d.recipient);

  const addFiles = (files: FileList | File[], forceSlot?: string) => {
    const list = Array.from(files);
    let docs = [...d.docs];
    for (const f of list) {
      if (!new RegExp(`(${ACCEPT.replace(/\./g, '\\.').replace(/,/g, '|')})$`, 'i').test(f.name)) {
        toast.error('Unsupported file', `${f.name} — use PDF, JPEG, PNG or TIFF.`);
        continue;
      }
      if (f.size > MAX_MB * 1024 * 1024) {
        toast.error('File too large', `${f.name} is over ${MAX_MB}MB.`);
        continue;
      }
      const slot = forceSlot ?? guessSlot(f.name, docs, options.docSlots);
      const id = `up-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      urls.current.set(id, URL.createObjectURL(f));
      const doc: GateDoc = {id, slot, name: f.name, sizeKb: Math.max(1, Math.round(f.size / 1024)), verified: true};
      docs = slot === 'other' ? [...docs, doc] : [...docs.filter(x => x.slot !== slot), doc];
      toast.success('Document attached', `${f.name} → ${options.docSlots.find(s => s.slot === slot)?.label ?? 'Other'}`);
    }
    set('docs', docs);
  };

  const validate = (s: number) => {
    const e: Errors = {};
    if (s === 0) {
      if (!d.recipient) e.recipient = 'Pick the recipient or facility';
      if (!d.transport) e.transport = 'Pick a transport type';
      if (!d.source) e.source = 'Pick the source location';
      if (!d.date) e.date = 'Enter the arrival date';
      if (!d.time) e.time = 'Enter the arrival time';
      if (!/^[A-Z]{2}-\d{1,2}-[A-Z]{0,3}-?\d{1,4}$/.test(normalizePlate(d.vehicle)) || normalizePlate(d.vehicle).replace(/-/g, '').length < 8) e.vehicle = 'Enter a valid plate, e.g. AP 37 BC 2210';
      if (d.driver.trim().length < 3) e.driver = 'Enter the driver’s full name';
      if (!/^[6-9]\d{9}$/.test(d.phone)) e.phone = 'Enter a 10-digit mobile number';
    }
    if (s === 1) {
      if (!d.purpose) e.purpose = 'Pick the purpose';
      if (!d.items.length) e.items = 'Add at least one product';
      else if (d.items.some(i => !i.qty || i.qty < 1)) e.items = 'Every product needs a quantity above 0';
      if (missing.length) e.docs = `Attach: ${missing.map(m => m.label).join(', ')}`;
    }
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) {
      toast.error('Check the highlighted fields', e[first]);
      bodyRef.current?.querySelector(`[data-field="${first}"]`)?.scrollIntoView({behavior: 'smooth', block: 'center'});
    }
    return !first;
  };

  const goto = (i: number) => {
    setStep(i);
    bodyRef.current?.scrollTo({top: 0, behavior: 'smooth'});
  };
  const nextStep = () => validate(step) && goto(step + 1);
  const reset = () => {
    setD(start());
    setErrors({});
    goto(0);
    toast.info('Form reset');
  };
  const save = async () => {
    if (!validate(0) || !validate(1)) return;
    setSaving(true);
    try {
      const saved = await warehouseRepository.gate.saveShipment({...d, vehicle: d.vehicle.toUpperCase().trim(), driver: d.driver.trim()});
      onSaved(saved, !initial);
    } catch (err) {
      toast.error('Could not save', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const readAnpr = async () => {
    setAnpr(true);
    try {
      set('vehicle', await warehouseRepository.gate.anpr());
      toast.success('Plate read by ANPR camera', 'Gate 1 · lane A');
    } finally {
      setAnpr(false);
    }
  };

  const catalogueLeft = options.catalogue.filter(c => !d.items.some(i => i.sku === c.sku));
  const docLabel = (slot: string) => options.docSlots.find(s => s.slot === slot)?.label ?? 'Supporting document';

  return (
    <Modal open={open} onClose={onClose} label={initial ? `Edit ${initial.id}` : 'Create shipment'} className="flex max-w-[1010px] flex-col" dismissable={!saving && !preview}>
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
                <Field label="Recipient / facility" required icon={<Building2 size={17} />} error={errors.recipient} invalidKey="recipient">
                  <Select
                    value={d.recipient}
                    onChange={v => {
                      const r = options.recipients.find(x => x.name === v);
                      setD(p => ({...p, recipient: v, farmId: r?.farmId ?? p.farmId}));
                    }}
                    options={options.recipients.map(r => r.name)}
                  />
                </Field>
                <label className="block">
                  <span className="mb-1.5 block text-[0.86rem] font-semibold">Farm ID</span>
                  <span className="field !border-transparent !bg-blue-soft">
                    <IdCard size={17} className="shrink-0 text-ink-2" />
                    <input value={d.farmId} readOnly aria-readonly className="cursor-default" />
                    <span className="text-[0.72rem] text-ink-3">Auto</span>
                  </span>
                </label>
                <Field label="Transport Type" required icon={<Truck size={17} />} error={errors.transport} invalidKey="transport">
                  <Select value={d.transport} onChange={v => set('transport', v)} options={options.transport} />
                </Field>
                <Field label="Source Location" required icon={<MapPin size={17} />} error={errors.source} invalidKey="source">
                  <Select value={d.source} onChange={v => set('source', v)} options={options.sources} />
                </Field>
                <Field label="Expected Arrival Date" required icon={<CalendarDays size={17} />} error={errors.date} invalidKey="date">
                  <input type="date" value={d.date} onChange={e => set('date', e.target.value)} />
                </Field>
                <Field label="Expected Arrival Time" required icon={<Clock3 size={17} />} error={errors.time} invalidKey="time">
                  <input type="time" value={d.time} onChange={e => set('time', e.target.value)} />
                </Field>
              </div>
            </section>

            <section className="rounded-2xl border border-line p-4 sm:p-5">
              <SectionHead icon={<Truck size={19} />} title="Transport & Driver Details" sub="Gate entry authentication and automated plate recognition" tag="Fast-Track Weigh" tagTone="blue" />
              <div className="grid gap-4 md:grid-cols-3">
                <Field
                  label="Vehicle License No."
                  required
                  icon={<RectangleEllipsis size={17} />}
                  error={errors.vehicle}
                  invalidKey="vehicle"
                  hint={
                    <button type="button" onClick={readAnpr} disabled={anpr} className="inline-flex items-center gap-1 hover:text-brand">
                      <ScanLine size={12} className={cn(anpr && 'animate-pulse text-brand')} /> {anpr ? 'Reading…' : 'ANPR Sync'}
                    </button>
                  }>
                  <input value={d.vehicle} onChange={e => set('vehicle', e.target.value.toUpperCase())} placeholder="AP 37 BC 2210" maxLength={14} className="uppercase" />
                </Field>
                <Field label="Driver Full Name" required icon={<User size={17} />} error={errors.driver} invalidKey="driver">
                  <input value={d.driver} onChange={e => set('driver', e.target.value)} placeholder="Full name as on licence" />
                </Field>
                <Field label="Driver Mobile Contact" required icon={<Phone size={17} />} error={errors.phone} invalidKey="phone">
                  <input value={d.phone} onChange={e => set('phone', e.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric" placeholder="10-digit mobile" />
                </Field>
              </div>
            </section>

            <section>
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <span className="grid size-8 place-items-center rounded-full bg-brand text-[0.78rem] font-bold text-white">03</span>
                <h3 className="flex-1 text-[1.15rem] font-semibold tracking-tight">Documents</h3>
                <span className={cn('text-[0.8rem] font-semibold', missing.length ? 'text-amber' : 'text-brand')}>
                  {d.docs.filter(x => x.slot !== 'other').length}/{options.docSlots.length} Attached via Auto-Scan
                </span>
              </div>
              <div className="grid gap-3 md:grid-cols-[240px_1fr]">
                <ul className="space-y-2.5">
                  {options.docSlots.map(s => {
                    const doc = d.docs.find(x => x.slot === s.slot);
                    return (
                      <li key={s.slot} className={cn('flex h-12 items-center gap-2.5 rounded-xl px-3', doc ? 'bg-surface-2' : 'border border-dashed border-line-strong')}>
                        {s.slot === 'eway' ? <ScanText size={16} className="text-brand" /> : s.slot === 'rc' ? <FileText size={16} className="text-brand" /> : <ShieldCheck size={16} className="text-brand" />}
                        <span className={cn('min-w-0 flex-1 truncate font-mono text-[0.78rem] font-semibold', !doc && 'text-ink-3')}>{doc?.name ?? `${s.label} — missing`}</span>
                        {doc ? <CheckCircle2 size={17} className="shrink-0 text-green" /> : <CircleAlert size={16} className="shrink-0 text-amber" />}
                      </li>
                    );
                  })}
                  {d.docs
                    .filter(x => x.slot === 'other')
                    .map(x => (
                      <li key={x.id} className="flex h-12 items-center gap-2.5 rounded-xl bg-surface-2 px-3">
                        <FileText size={16} className="text-ink-2" />
                        <span className="min-w-0 flex-1 truncate font-mono text-[0.78rem] font-semibold">{x.name}</span>
                        <button onClick={() => set('docs', d.docs.filter(y => y.id !== x.id))} aria-label={`Remove ${x.name}`} className="text-ink-3 hover:text-red">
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
                    {drag ? <span className="scan-sweep absolute inset-0 bg-gradient-to-r from-transparent via-brand/25 to-transparent" /> : null}
                  </span>
                  <p className="mt-3 text-[1.05rem] font-semibold">Drag & Drop Documents</p>
                  <p className="mt-1 text-[0.8rem] text-ink-2">Supports (PDF, JPEG, TIFF up to {MAX_MB}MB each).</p>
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
                    <select value={d.bay} onChange={e => set('bay', e.target.value)} aria-label="Allocated bay" className="bg-transparent font-semibold outline-none">
                      {options.bays.map(b => (
                        <option key={b}>{b}</option>
                      ))}
                    </select>
                  </>
                }
              />
              <Field label="Purpose" required icon={<ArrowLeftRight size={17} />} error={errors.purpose} invalidKey="purpose" className="mb-5">
                <Select value={d.purpose} onChange={v => set('purpose', v)} options={options.purposes} />
              </Field>

              <div className="thin-scroll overflow-x-auto" data-field="items">
                <table className="w-full min-w-[640px] text-left text-[0.9rem]">
                  <thead className="bg-blue-soft text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">
                    <tr>
                      <th className="rounded-l-xl px-4 py-3.5">Product Details</th>
                      <th className="px-4 py-3.5">SKU Code</th>
                      <th className="px-4 py-3.5">Expected Qty</th>
                      <th className="px-4 py-3.5">Total Pack</th>
                      <th className="rounded-r-xl px-4 py-3.5 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {d.items.map((it, idx) => (
                      <tr key={it.sku} className="rise">
                        <td className="px-4 py-4">
                          <span className="flex items-center gap-3">
                            <GripVertical size={16} className="shrink-0 text-ink-3" />
                            <span>
                              <span className="block font-semibold">{it.name}</span>
                              <span className="text-[0.8rem] text-ink-2">{it.desc}</span>
                            </span>
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span className="rounded-md bg-blue-soft px-2 py-0.5 font-mono text-[0.8rem] font-semibold">{it.sku}</span>
                        </td>
                        <td className="px-4 py-4">
                          <input
                            type="number"
                            min={1}
                            value={it.qty || ''}
                            onChange={e => set('items', d.items.map((x, j) => (j === idx ? {...x, qty: Math.max(0, Math.floor(Number(e.target.value)))} : x)))}
                            aria-label={`${it.name} quantity`}
                            className={cn('h-10 w-24 rounded-lg border bg-surface px-2 text-[1.1rem] font-semibold outline-none focus:border-brand', !it.qty ? 'border-red' : 'border-transparent hover:border-line')}
                          />
                        </td>
                        <td className="px-4 py-4 font-medium">{it.pack}</td>
                        <td className="px-4 py-4 text-center">
                          <button onClick={() => set('items', d.items.filter((_, j) => j !== idx))} aria-label={`Remove ${it.name}`} className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-red-soft hover:text-red">
                            <Trash2 size={17} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {errors.items ? (
                <p className="mt-2 flex items-center gap-1 text-[0.8rem] font-medium text-red">
                  <CircleAlert size={13} /> {errors.items}
                </p>
              ) : null}
              <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
                {adding && catalogueLeft.length ? (
                  <span className="field !h-10 !w-auto">
                    <select
                      autoFocus
                      defaultValue=""
                      onChange={e => {
                        const c = options.catalogue.find(x => x.sku === e.target.value);
                        if (c) set('items', [...d.items, {...c}]);
                        setAdding(false);
                      }}
                      onBlur={() => setAdding(false)}
                      aria-label="Product to add">
                      <option value="" disabled>
                        Pick a product…
                      </option>
                      {catalogueLeft.map(c => (
                        <option key={c.sku} value={c.sku}>
                          {c.name} · {c.sku}
                        </option>
                      ))}
                    </select>
                  </span>
                ) : (
                  <button
                    onClick={() => (catalogueLeft.length ? setAdding(true) : toast.info('All catalogue products added'))}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-orange-soft px-3 text-[0.88rem] font-semibold text-brand hover:brightness-95">
                    <CirclePlus size={17} /> Add Another Product
                  </button>
                )}
                <p className="ml-auto text-[0.88rem] text-ink-2">
                  Total Units: <b className="text-[1.05rem] text-ink">{fmt(t.units)} packages</b> <span className="mx-2">•</span> Estimated Weight: <b className="text-[1.05rem] text-ink">{mt(t.kg)} MT</b>
                </p>
              </div>
            </section>

            <section data-field="docs">
              <SectionHead
                icon={<BadgeCheck size={19} />}
                title="Mandatory Compliance Documents"
                sub="Gate entry permits are conditionally generated upon file verification"
                tagTone={missing.length ? 'red' : 'green'}
                tag={
                  missing.length ? (
                    `${options.docSlots.length - missing.length} of ${options.docSlots.length} attached`
                  ) : (
                    <>
                      <CheckCircle2 size={14} /> Ready ({options.docSlots.length} of {options.docSlots.length} mandatory files attached)
                    </>
                  )
                }
              />
              <ul className="space-y-2.5">
                {options.docSlots.map(s => {
                  const doc = d.docs.find(x => x.slot === s.slot);
                  return (
                    <li key={s.slot} className={cn('flex flex-wrap items-center gap-3 rounded-xl px-3 py-2.5', doc ? 'bg-surface-2' : 'bg-red-soft/60')}>
                      <FileText size={17} className={doc ? 'text-brand' : 'text-red'} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 font-mono text-[0.8rem] font-semibold">
                          <span className="truncate">{doc ? `${doc.name} (${kb(doc.sizeKb)})` : `${s.label} not attached`}</span>
                          {doc ? <CheckCircle2 size={16} className="shrink-0 text-green" /> : null}
                        </span>
                        <span className="text-[0.74rem] text-ink-3">{s.label}</span>
                      </span>
                      <button
                        onClick={() => {
                          slotTarget.current = s.slot;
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
                })}
              </ul>
              {errors.docs ? (
                <p className="mt-2 flex items-center gap-1 text-[0.8rem] font-medium text-red">
                  <CircleAlert size={13} /> {errors.docs}
                </p>
              ) : null}
              <input ref={slotRef} type="file" accept={ACCEPT} hidden onChange={e => (e.target.files && addFiles(e.target.files, slotTarget.current), (e.target.value = ''))} />
            </section>
          </div>
        ) : null}

        {step === 2 ? (
          <div key="s2" className="rise space-y-5">
            <div className="grid gap-5 lg:grid-cols-2">
              <section className="rounded-2xl border border-line p-4 sm:p-5">
                <div className="mb-5 flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
                    <Truck size={18} />
                  </span>
                  <h3 className="flex-1 text-[1.1rem] font-semibold">Shipment Information</h3>
                  <span className="rounded-md bg-orange-soft px-2 py-0.5 font-mono text-[0.78rem] font-bold text-brand">{shipId}</span>
                </div>
                <dl className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
                  <Info2 label="Recipient / Facility" value={d.recipient} sub={`Farm ID: ${d.farmId}${rec ? ` • ${rec.location}` : ''}`} />
                  <Info2
                    label="Purchase Order Number"
                    value={
                      <span className="inline-flex items-center gap-1.5">
                        {po}
                        <button onClick={() => (navigator.clipboard?.writeText(po), toast.success('PO number copied'))} aria-label="Copy PO number" className="text-ink-3 hover:text-brand">
                          <Copy size={14} />
                        </button>
                      </span>
                    }
                    sub={d.purpose.toLowerCase()}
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
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[0.74rem] font-semibold">{d.transport.split(' (')[0]}</span>
                        {d.vehicle}
                      </span>
                    }
                    sub="Tare weight captured at weighbridge"
                  />
                  <Info2 label="Authorized Driver" value={d.driver} sub={`Mobile: ${fmtPhone(d.phone)}`} />
                  <Info2 label="Assigned Intake Location" value={`Weighbridge Terminal · ${d.bay}`} sub={options.intake} />
                </dl>
              </section>
              <section className="rounded-2xl border border-line p-4 sm:p-5">
                <div className="mb-2 flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
                    <BadgeCheck size={18} />
                  </span>
                  <h3 className="flex-1 text-[1.1rem] font-semibold">Documents Verification</h3>
                  <span className="rounded-md bg-red px-2 py-0.5 text-[0.76rem] font-bold text-white">
                    {d.docs.length}/{d.docs.length} Ready
                  </span>
                </div>
                <p className="mb-4 text-[0.86rem] text-ink-2">Statutory and transport compliance documents successfully processed via OCR and validated.</p>
                <ul className="space-y-2.5">
                  {d.docs.map(x => (
                    <li key={x.id} className="flex items-center gap-3 rounded-xl bg-green-soft px-3 py-2.5">
                      <span className="grid size-7 place-items-center rounded-full bg-surface text-green">
                        <CheckCircle2 size={16} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{docLabel(x.slot)}</span>
                        <span className="block truncate text-[0.78rem] text-ink-2">
                          {x.name} • {kb(x.sizeKb)}
                        </span>
                      </span>
                      <button onClick={() => setPreview(x)} aria-label={`Preview ${x.name}`} className="text-ink-2 hover:text-ink">
                        <Eye size={17} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
            <section className="rounded-2xl border border-line p-4 sm:p-5">
              <div className="mb-4 flex items-start gap-3">
                <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
                  <Package size={18} />
                </span>
                <div className="flex-1">
                  <h3 className="text-[1.1rem] font-semibold">Products Manifest</h3>
                  <p className="text-[0.84rem] text-ink-2">Line items registered in electronic shipping notice</p>
                </div>
                <span className="rounded-md bg-muted px-2 py-1 text-[0.8rem] font-medium">
                  {d.items.length} Product Line{d.items.length === 1 ? '' : 's'}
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
                    {d.items.map(it => (
                      <tr key={it.sku}>
                        <td className="px-4 py-4 font-medium">{it.name}</td>
                        <td className="px-4 py-4">
                          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.8rem] font-semibold">{it.sku}</span>
                        </td>
                        <td className="px-4 py-4 text-[1.1rem] font-semibold">{fmt(it.qty)}</td>
                        <td className="px-4 py-4 text-ink-2">{it.pack}</td>
                        <td className="px-4 py-4">
                          <b>{fmt(it.qty * it.unitKg)} kg</b> <span className="text-[0.8rem] text-ink-3">({mt(it.qty * it.unitKg)} MT)</span>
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
                  Total Units: <b className="text-[1.05rem] text-ink">{fmt(t.units)} packages</b> <span className="mx-2">•</span> Estimated Weight: <b className="text-[1.05rem] text-ink">{mt(t.kg)} MT</b>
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
          <Button size="lg" onClick={save} loading={saving} className="min-w-36">
            {initial ? 'Save changes' : 'Save'}
          </Button>
        )}
      </div>
      <DocPreview doc={preview} url={preview ? urls.current.get(preview.id) : undefined} onClose={() => setPreview(null)} />
    </Modal>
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
