'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {ArrowLeft, ArrowRight, Box, Building2, Check, ChevronDown, CircleCheck, FileText, FileUp, Info, Layers, Loader2, MapPin, Plus, ShieldPlus, Trash2, UserPlus, Users} from 'lucide-react';
import {useWrite} from '@/components/dashboard/useWrite';
import {ApiErrorState} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {useLoad} from '@/api/useOp';
import {cn} from '@/lib/hooks';
import {DOC_LABEL, setupRepository, TEMP_LABEL, type AreaPriority, type Lookups, type TempClass, type Warehouse, type WarehouseDocType, type WarehouseFields, type WarehouseType} from '@/repositories/setup.repository';
import {teamRepository} from '@/repositories/team.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const STEPS = ['Basic Details', 'Service Area', 'Storage area', 'Team', 'Activate'] as const;
const DOC_TYPES: WarehouseDocType[] = ['GST_CERTIFICATE', 'ADDRESS_PROOF', 'AGREEMENT'];
const TEMPS: TempClass[] = ['AMB', 'AMB_CTL', 'CC_REF', 'CC_FRZ', 'HAZ'];
type Errors = Record<string, string | undefined>;
const humanize = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ');

// ── Shared UI bits ──────────────────────────────────────────────────────────
const inputCls = (err?: string) =>
  cn(
    'h-10 w-full rounded-lg border bg-surface px-3 text-[0.84rem] text-ink outline-none transition placeholder:text-ink-3/80 focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:bg-muted',
    err ? 'border-red' : 'border-line-strong',
  );
const primaryBtn =
  'inline-flex h-11 min-w-36 items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-[#ff4a12] to-[#f03000] px-6 text-[0.95rem] font-semibold text-white shadow-[0_6px_14px_-6px_rgba(240,48,0,0.7)] transition hover:brightness-105 disabled:opacity-60';
const smallBtn = 'inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[0.8rem] font-semibold hover:border-brand hover:text-brand disabled:opacity-60';

function Field({label, req, err, children, className}: {label: string; req?: boolean; err?: string; children: ReactNode; className?: string}) {
  return (
    <label className={cn('block min-w-0', className)}>
      <span className="mb-1.5 block text-[0.8rem] font-semibold text-ink">
        {label}
        {req ? <span className="text-red"> *</span> : null}
      </span>
      {children}
      {err ? <span className="mt-1 block text-[0.72rem] font-medium text-red">{err}</span> : null}
    </label>
  );
}
function SelectBox({value, onChange, placeholder, options, err, disabled}: {value: string; onChange: (v: string) => void; placeholder: string; options: {v: string; l: string}[]; err?: string; disabled?: boolean}) {
  return (
    <div className="relative">
      <select value={value} disabled={disabled} onChange={e => onChange(e.target.value)} className={cn(inputCls(err), 'appearance-none pr-9', !value && 'text-ink-3')}>
        <option value="">{placeholder}</option>
        {options.map(o => (
          <option key={o.v} value={o.v}>
            {o.l}
          </option>
        ))}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-3" />
    </div>
  );
}
function SectionCard({icon, title, sub, chip, children}: {icon: ReactNode; title: string; sub: string; chip?: string; children: ReactNode}) {
  return (
    <section className="rounded-2xl border border-line/70 bg-surface p-5 shadow-[0_1px_8px_rgba(16,24,40,0.04)]">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#ffe6dc] text-brand">{icon}</span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[1.08rem] leading-tight font-semibold">{title}</h3>
          <p className="mt-0.5 text-[0.8rem] text-ink-2">{sub}</p>
        </div>
        {chip ? <span className="shrink-0 rounded-md bg-chip px-2 py-1 text-[0.72rem] font-semibold text-ink-2">{chip}</span> : null}
      </div>
      {children}
    </section>
  );
}
function Note({children}: {children?: ReactNode}) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-[#cfe9db] bg-[#e9f6ef] px-4 py-2.5 text-[0.8rem] text-ink-2 dark:border-green/30 dark:bg-green-soft">
      <Info size={15} className="shrink-0 fill-[#13795b] text-white" />
      <span>{children ?? <><b className="font-semibold text-ink">Note:</b> Fields marked with an asterisk (*) are required. Each step is saved when you press Next, so you can resume later.</>}</span>
    </div>
  );
}
function Stepper({step, done, onJump}: {step: number; done: boolean[]; onJump: (i: number) => void}) {
  return (
    <div className="rounded-2xl border border-line/70 bg-surface px-4 py-4 shadow-[0_1px_8px_rgba(16,24,40,0.04)]">
      <ol className="flex items-center">
        {STEPS.map((s, i) => {
          const current = i === step;
          const completed = done[i] && !current;
          const reachable = i === 0 || done.slice(0, i).every(Boolean);
          const active = current || completed;
          return (
            <li key={s} className={cn('flex min-w-0 items-center', i < STEPS.length - 1 && 'flex-1')}>
              <button type="button" disabled={!reachable || current} onClick={() => onJump(i)} className="flex min-w-0 items-center gap-2.5 text-left disabled:cursor-default">
                <span className={cn('grid size-8 shrink-0 place-items-center rounded-full text-[0.9rem] font-semibold transition', active ? 'bg-gradient-to-b from-[#ff4a12] to-[#e62e00] text-white shadow-[0_4px_10px_-3px_rgba(230,46,0,0.6)]' : 'bg-[#e8edf6] text-ink-3 dark:bg-muted')}>
                  {completed ? <Check size={15} strokeWidth={3} /> : i + 1}
                </span>
                <span className="hidden min-w-0 md:block">
                  <span className={cn('block truncate text-[0.95rem] leading-tight font-medium', active ? 'text-ink' : 'text-ink-3')}>{s}</span>
                  <span className={cn('block text-[0.72rem] font-medium', current ? 'text-brand' : completed ? 'text-[#13795b]' : 'text-ink-3')}>{current ? 'In Progress' : completed ? 'Completed' : 'Pending'}</span>
                </span>
              </button>
              {i < STEPS.length - 1 ? <span className={cn('mx-3 h-0.5 min-w-4 flex-1 rounded-full', completed ? 'bg-brand' : 'bg-[#e6ebf3] dark:bg-muted')} /> : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ── Wizard ──────────────────────────────────────────────────────────────────
/** Server-backed, resumable Add Warehouse wizard: step 1 creates the SETUP draft (or patches it), later steps write live, Activate flips it to ACTIVE. `?id=` resumes a draft. */
export function AddWarehouseWizard() {
  const router = useRouter();
  const can = useCan();
  const [whId, setWhId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('id');
    if (id) setWhId(id);
    setReady(true);
  }, []);
  const wh = useLoad(sig => (whId ? setupRepository.get(whId, {signal: sig}) : Promise.resolve(null)), [whId]);
  const lookups = useLoad(sig => setupRepository.lookups({signal: sig}), []);
  const w = wh.data ?? null;
  const st = (k: string) => w?.setup.steps.find(s => s.key === k)?.done ?? false;
  const done = [!!w && st('details'), !!w && st('serviceArea'), !!w && step > 2, !!w && step > 3, w?.status === 'ACTIVE'];
  const go = (i: number) => {
    setStep(i);
    top.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };
  const created = (x: Warehouse) => {
    setWhId(x.id);
    window.history.replaceState(window.history.state, '', `${window.location.pathname}?id=${x.id}`);
    wh.retry();
  };
  if (!ready || (whId && wh.data === undefined && wh.status !== 'error') || !lookups.data) {
    if (lookups.status === 'error') return <ApiErrorState error={lookups.error} onRetry={lookups.retry} />;
    return <PageSkeleton />;
  }
  if (wh.status === 'error' && !w) return <ApiErrorState error={wh.error} onRetry={wh.retry} />;
  if (!can('warehouse.create') && !w) return <Note>Adding a warehouse needs warehouse.create (central administration).</Note>;
  return (
    <div ref={top} className="scroll-mt-6 space-y-5 rounded-3xl bg-surface p-5 shadow-card sm:p-6">
      <Stepper step={step} done={done} onJump={go} />
      {w && w.status !== 'SETUP' ? <Note>{w.name} is {humanize(w.status)}. Changes here apply to the live warehouse.</Note> : null}
      {step === 0 ? <StepBasic w={w} lookups={lookups.data} onSaved={x => (w ? wh.retry() : created(x), go(1))} /> : null}
      {step === 1 && w ? <StepService w={w} lookups={lookups.data} onChange={wh.retry} onBack={() => go(0)} onNext={() => go(2)} /> : null}
      {step === 2 && w ? <StepStorage w={w} onBack={() => go(1)} onNext={() => go(3)} /> : null}
      {step === 3 && w ? <StepTeam w={w} onBack={() => go(2)} onNext={() => go(4)} /> : null}
      {step === 4 && w ? (
        <StepActivate
          w={w}
          onEdit={go}
          onChange={wh.retry}
          onDone={() => router.push('/setup')}
          onDiscarded={() => {
            toast.success('Draft discarded', w.name);
            router.push('/setup');
          }}
        />
      ) : null}
    </div>
  );
}

function NavRow({onBack, children}: {onBack?: () => void; children: ReactNode}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-3">
      {onBack ? (
        <button type="button" onClick={onBack} className="mr-auto inline-flex h-11 items-center gap-2 rounded-lg px-4 text-[0.88rem] font-semibold text-ink-2 transition hover:bg-muted">
          <ArrowLeft size={17} /> Back
        </button>
      ) : null}
      {children}
    </div>
  );
}

// ── Step 1: Basic Details ───────────────────────────────────────────────────
type Basic = {
  name: string;
  code: string;
  type: string;
  phone: string;
  email: string;
  capacity: string;
  unit: 'KG' | 'TONNES';
  temps: TempClass[];
  gstin: string;
  addressLine: string;
  landmark: string;
  city: string;
  stateCode: string;
  district: string;
  pinCode: string;
  area: string;
};
const fromWarehouse = (w: Warehouse | null): Basic => ({
  name: w?.name ?? '',
  code: w?.code ?? '',
  type: w?.type ?? '',
  phone: w?.phone?.replace(/^\+91/, '') ?? '',
  email: w?.email ?? '',
  capacity: w?.capacityKg ? String(Number(w.capacityKg)) : '',
  unit: 'KG',
  temps: w?.temperatureClasses ?? ['AMB'],
  gstin: w?.gstin ?? '',
  addressLine: w?.addressLine ?? '',
  landmark: w?.landmark ?? '',
  city: w?.city ?? '',
  stateCode: w?.stateCode ?? '',
  district: w?.district ?? '',
  pinCode: w?.pinCode ?? '',
  area: w?.totalAreaSqft ? String(w.totalAreaSqft) : '',
});
function localErrors(b: Basic, isNew: boolean): Errors {
  const e: Errors = {};
  if (b.name.trim().length < 3) e.name = 'At least 3 characters.';
  if (isNew && !/^[A-Za-z0-9][A-Za-z0-9_-]{1,19}$/.test(b.code.trim())) e.code = '2–20 letters, digits, “-” or “_”.';
  if (!b.type) e.type = 'Select the type.';
  if (b.phone && !/^[6-9]\d{9}$/.test(b.phone)) e.phone = '10-digit mobile number.';
  if (b.capacity && !(Number(b.capacity) > 0)) e.capacity = 'A number above 0.';
  if (!b.temps.length) e.temps = 'Pick at least one.';
  if (b.gstin && b.gstin.trim().length !== 15) e.gstin = '15 characters.';
  if (b.addressLine.trim().length < 5) e.addressLine = 'Enter the address.';
  if (b.city.trim().length < 2) e.city = 'Enter the city.';
  if (!b.stateCode) e.stateCode = 'Select the state.';
  if (!b.district) e.district = 'Select the district.';
  if (!/^[1-9]\d{5}$/.test(b.pinCode)) e.pinCode = '6-digit PIN code.';
  return e;
}
function StepBasic({w, lookups, onSaved}: {w: Warehouse | null; lookups: Lookups; onSaved: (x: Warehouse) => void}) {
  const can = useCan();
  const write = useWrite();
  const [b, setB] = useState<Basic>(() => fromWarehouse(w));
  const [show, setShow] = useState(false);
  const [files, setFiles] = useState<Partial<Record<WarehouseDocType, File>>>({});
  const [bank, setBank] = useState({holderName: '', accountNumber: '', ifsc: ''});
  const [codeFree, setCodeFree] = useState<boolean | null>(null);
  const districts = useLoad(sig => (b.stateCode ? setupRepository.districts(b.stateCode, {signal: sig}) : Promise.resolve([] as string[])), [b.stateCode]);
  const set = <K extends keyof Basic>(k: K, v: Basic[K]) => setB(x => ({...x, [k]: v}));
  const local = localErrors(b, !w);
  const err = (k: string) => write.fieldErrors[`body.${k}`] ?? (show ? local[k] : undefined);
  const checkCode = async () => {
    if (w || local.code) return;
    try {
      setCodeFree((await setupRepository.codeAvailable(b.code.trim())).available);
    } catch {
      setCodeFree(null);
    }
  };
  const canBank = !w && can('warehouse.bank_manage');
  const save = async () => {
    setShow(true);
    if (Object.keys(local).length) return toast.error('Please fix the highlighted fields', Object.values(local)[0]);
    if (codeFree === false) return toast.error('Code taken', 'Codes are never reused; pick another.');
    const fields: WarehouseFields = {
      name: b.name.trim(),
      type: b.type as WarehouseType,
      phone: b.phone || null,
      email: b.email.trim() || null,
      addressLine: b.addressLine.trim(),
      landmark: b.landmark.trim() || null,
      city: b.city.trim(),
      stateCode: b.stateCode,
      district: b.district,
      pinCode: b.pinCode,
      gstin: b.gstin.trim().toUpperCase() || null,
      totalAreaSqft: b.area ? Number(b.area) : null,
      capacity: b.capacity ? {value: Number(b.capacity), unit: b.unit} : null,
      temperatureClasses: b.temps,
    };
    const r = await write.run(async k => {
      const documents = await Promise.all(DOC_TYPES.filter(t => files[t]).map(async t => ({docType: t, receipt: await setupRepository.uploadDocument(files[t]!)})));
      const withDocs = documents.length ? {...fields, documents} : fields;
      if (w) return setupRepository.update(w.id, {...withDocs, expectedVersion: w.version}, {idempotencyKey: k});
      const bankAccount = canBank && bank.accountNumber.trim() ? {holderName: bank.holderName.trim(), accountNumber: bank.accountNumber.trim(), ifsc: bank.ifsc.trim().toUpperCase()} : undefined;
      return setupRepository.create({...withDocs, code: b.code.trim().toUpperCase(), ...(bankAccount ? {bankAccount} : {})}, {idempotencyKey: k});
    }, {success: w ? 'Details saved' : 'Draft warehouse created'});
    setBank(x => ({...x, accountNumber: ''}));
    if (r) onSaved(r);
  };
  return (
    <>
      <SectionCard icon={<Building2 size={17} />} title="Warehouse details" sub="Name, code, type and contact." chip={w ? w.code : 'New'}>
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Warehouse name" req err={err('name')}>
            <input value={b.name} onChange={e => set('name', e.target.value)} className={inputCls(err('name'))} placeholder="Central Warehouse Pune" />
          </Field>
          <Field label="Warehouse code" req err={err('code') ?? (codeFree === false ? 'This code is taken.' : undefined)}>
            <input value={b.code} disabled={!!w} onBlur={checkCode} onChange={e => (set('code', e.target.value.toUpperCase()), setCodeFree(null))} className={inputCls(err('code'))} placeholder="CW-PUN-01" />
            {codeFree ? <span className="mt-1 block text-[0.72rem] font-medium text-green">Available</span> : null}
          </Field>
          <Field label="Type" req err={err('type')}>
            <SelectBox value={b.type} disabled={!!w && w.status !== 'SETUP'} onChange={v => set('type', v)} placeholder="Select type" options={lookups.types.map(t => ({v: t.code, l: t.label}))} err={err('type')} />
          </Field>
          <Field label="Phone" err={err('phone')}>
            <input value={b.phone} inputMode="numeric" onChange={e => set('phone', e.target.value.replace(/\D/g, '').slice(0, 10))} className={inputCls(err('phone'))} placeholder="10-digit mobile" />
          </Field>
          <Field label="Email" err={err('email')}>
            <input value={b.email} onChange={e => set('email', e.target.value)} className={inputCls(err('email'))} />
          </Field>
          <Field label="Total area (sq ft)" err={err('totalAreaSqft')}>
            <input value={b.area} inputMode="numeric" onChange={e => set('area', e.target.value.replace(/\D/g, ''))} className={inputCls(err('totalAreaSqft'))} />
          </Field>
          <Field label="Storage capacity" err={err('capacity') ?? err('capacity.value')}>
            <div className="flex gap-2">
              <input value={b.capacity} inputMode="decimal" onChange={e => set('capacity', e.target.value)} className={inputCls(err('capacity'))} />
              <select value={b.unit} onChange={e => set('unit', e.target.value as Basic['unit'])} className={cn(inputCls(), 'w-28')}>
                <option value="KG">kg</option>
                <option value="TONNES">tonnes</option>
              </select>
            </div>
          </Field>
          <Field label="GSTIN" err={err('gstin')}>
            <input value={b.gstin} onChange={e => set('gstin', e.target.value.toUpperCase())} className={inputCls(err('gstin'))} placeholder="27AAACF1234A1Z5" />
          </Field>
          <div>
            <span className="mb-1.5 block text-[0.8rem] font-semibold">
              Temperature classes <span className="text-red">*</span>
            </span>
            <div className="flex flex-wrap gap-1.5">
              {TEMPS.map(t => {
                const on = b.temps.includes(t);
                return (
                  <button key={t} type="button" onClick={() => set('temps', on ? b.temps.filter(x => x !== t) : [...b.temps, t])} className={cn('rounded-lg border px-2.5 py-1.5 text-[0.76rem] font-semibold', on ? 'border-brand bg-orange-soft text-brand' : 'border-line text-ink-2')}>
                    {lookups.temperatureClasses.find(x => x.code === t)?.label ?? TEMP_LABEL[t]}
                  </button>
                );
              })}
            </div>
            {err('temperatureClasses') ?? err('temps') ? <span className="mt-1 block text-[0.72rem] text-red">{err('temperatureClasses') ?? err('temps')}</span> : null}
          </div>
        </div>
      </SectionCard>
      <SectionCard icon={<MapPin size={17} />} title="Address" sub="Used for GST, routing and the warehouse timezone.">
        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Address" req err={err('addressLine')} className="md:col-span-2">
            <input value={b.addressLine} onChange={e => set('addressLine', e.target.value)} className={inputCls(err('addressLine'))} />
          </Field>
          <Field label="Landmark" err={err('landmark')}>
            <input value={b.landmark} onChange={e => set('landmark', e.target.value)} className={inputCls()} />
          </Field>
          <Field label="State" req err={err('stateCode')}>
            <SelectBox value={b.stateCode} onChange={v => setB(x => ({...x, stateCode: v, district: ''}))} placeholder="Select state" options={lookups.states.map(s => ({v: s.code, l: s.name}))} err={err('stateCode')} />
          </Field>
          <Field label="District" req err={err('district')}>
            <SelectBox value={b.district} disabled={!b.stateCode} onChange={v => set('district', v)} placeholder={districts.status === 'loading' ? 'Loading…' : 'Select district'} options={(districts.data ?? []).map(d => ({v: d, l: d}))} err={err('district')} />
          </Field>
          <Field label="City" req err={err('city')}>
            <input value={b.city} onChange={e => set('city', e.target.value)} className={inputCls(err('city'))} />
          </Field>
          <Field label="PIN code" req err={err('pinCode')}>
            <input value={b.pinCode} inputMode="numeric" onChange={e => set('pinCode', e.target.value.replace(/\D/g, '').slice(0, 6))} className={inputCls(err('pinCode'))} />
          </Field>
        </div>
      </SectionCard>
      <SectionCard icon={<FileText size={17} />} title="Firm documents" sub="GST certificate, address proof and agreement (PDF or image, sent again replaces the file).">
        <div className="grid gap-3 md:grid-cols-3">
          {DOC_TYPES.map(t => {
            const have = w?.documents.find(d => d.docType === t);
            return (
              <label key={t} className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line px-3 py-3 text-[0.82rem] hover:border-brand">
                <FileUp size={15} className="shrink-0 text-ink-3" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{DOC_LABEL[t]}</span>
                  <span className="block truncate text-[0.72rem] text-ink-3">{files[t]?.name ?? (have ? `On file: ${have.fileName ?? 'uploaded'}` : 'No file')}</span>
                </span>
                {files[t] || have ? <Check size={14} className="text-green" /> : null}
                <input
                  type="file"
                  hidden
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={e => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    if (f.size > 10 * 1024 * 1024) return toast.error('File too large', 'Maximum 10 MB per document.');
                    setFiles(x => ({...x, [t]: f}));
                  }}
                />
              </label>
            );
          })}
        </div>
      </SectionCard>
      {canBank ? (
        <SectionCard icon={<ShieldPlus size={17} />} title="Bank account (optional)" sub="Shown masked after saving. Needs central bank management rights.">
          <div className="grid gap-4 md:grid-cols-3">
            <Field label="Account holder" err={err('bankAccount.holderName')}>
              <input value={bank.holderName} onChange={e => setBank(x => ({...x, holderName: e.target.value}))} className={inputCls()} />
            </Field>
            <Field label="Account number" err={err('bankAccount.accountNumber')}>
              <input value={bank.accountNumber} autoComplete="off" inputMode="numeric" onChange={e => setBank(x => ({...x, accountNumber: e.target.value.replace(/\D/g, '')}))} className={inputCls()} />
            </Field>
            <Field label="IFSC" err={err('bankAccount.ifsc')}>
              <input value={bank.ifsc} onChange={e => setBank(x => ({...x, ifsc: e.target.value.toUpperCase()}))} className={inputCls()} />
            </Field>
          </div>
        </SectionCard>
      ) : w?.bankAccount ? (
        <Note>
          Bank account on file: {w.bankAccount.holderName} · •••• {w.bankAccount.last4} · {w.bankAccount.ifsc}. Change it on the warehouse’s Documents tab.
        </Note>
      ) : null}
      <Note />
      <NavRow>
        <button type="button" disabled={write.busy || (!!w && !can('warehouse.configure'))} onClick={save} className={primaryBtn}>
          {write.busy ? <Loader2 size={17} className="animate-spin" /> : null} {w ? 'Save & next' : 'Create draft'} <ArrowRight size={18} />
        </button>
      </NavRow>
    </>
  );
}

// ── Step 2: Service Area ────────────────────────────────────────────────────
const splitPins = (s: string) => s.split(/[\s,;]+/).map(p => p.trim()).filter(Boolean);
function StepService({w, lookups, onChange, onBack, onNext}: {w: Warehouse; lookups: Lookups; onChange: () => void; onBack: () => void; onNext: () => void}) {
  const can = useCan();
  const write = useWrite();
  const areas = useLoad(sig => setupRepository.areas(w.id, {signal: sig}), [w.id]);
  const [f, setF] = useState({stateCode: w.stateCode, district: w.district ?? '', priority: 'HIGH' as AreaPriority, pins: w.pinCode});
  const districts = useLoad(sig => (f.stateCode ? setupRepository.districts(f.stateCode, {signal: sig}) : Promise.resolve([] as string[])), [f.stateCode]);
  const err = (k: string) => write.fieldErrors[`body.${k}`];
  const reload = () => {
    areas.retry();
    onChange();
  };
  const add = async () => {
    if (!areas.data) return;
    const r = await write.run(k => setupRepository.createArea(w.id, {expectedVersion: areas.data!.coverageVersion, stateCode: f.stateCode, district: f.district, priority: f.priority, pins: splitPins(f.pins)}, {idempotencyKey: k}), {success: 'Service area added', reload});
    if (r) {
      setF(x => ({...x, pins: ''}));
      reload();
    }
  };
  const remove = async (areaId: string) => {
    if (!areas.data) return;
    const r = await write.run(k => setupRepository.deleteArea(w.id, areaId, areas.data!.coverageVersion, {idempotencyKey: k}), {success: 'Service area removed', reload});
    if (r) reload();
  };
  const d = areas.data;
  const pinCount = d?.summary.pinCodes ?? 0;
  return (
    <>
      <SectionCard icon={<MapPin size={17} />} title="Service area" sub="Districts and PIN codes this warehouse serves. Orders are routed by PIN; priority sets the allocation rank." chip={d ? `${pinCount} PINs` : undefined}>
        {areas.status === 'error' && !d ? <ApiErrorState error={areas.error} onRetry={areas.retry} /> : null}
        {d ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[0.84rem]">
              <thead className="text-[0.72rem] font-semibold text-ink-3 uppercase">
                <tr>
                  <th className="py-2">District</th>
                  <th className="py-2">PINs</th>
                  <th className="py-2">Range</th>
                  <th className="py-2">Priority</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {d.areas.map(a => (
                  <tr key={a.id}>
                    <td className="py-2 font-semibold">
                      {a.district ?? 'Imported'}
                      {a.stateName ? <span className="font-normal text-ink-3">, {a.stateName}</span> : null}
                    </td>
                    <td className="py-2">{a.pinCount}</td>
                    <td className="py-2 font-mono text-[0.78rem]">{a.firstPin && a.lastPin ? `${a.firstPin}–${a.lastPin}` : '—'}</td>
                    <td className="py-2">{humanize(a.priority)}</td>
                    <td className="py-2 text-right">
                      {can('warehouse.configure') ? (
                        <button type="button" aria-label="Remove area" disabled={write.busy} onClick={() => remove(a.id)} className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-red-soft hover:text-red">
                          <Trash2 size={14} />
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
                {!d.areas.length ? (
                  <tr>
                    <td colSpan={5} className="py-4 text-center text-ink-3">
                      No service area yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        ) : null}
        {can('warehouse.configure') ? (
          <div className="mt-4 grid gap-3 rounded-xl border border-line p-3 md:grid-cols-[1fr_1fr_140px_2fr_auto] md:items-end">
            <Field label="State" err={err('stateCode')}>
              <SelectBox value={f.stateCode} onChange={v => setF(x => ({...x, stateCode: v, district: ''}))} placeholder="State" options={lookups.states.map(s => ({v: s.code, l: s.name}))} />
            </Field>
            <Field label="District" err={err('district')}>
              <SelectBox value={f.district} onChange={v => setF(x => ({...x, district: v}))} placeholder="District" options={(districts.data ?? []).map(x => ({v: x, l: x}))} />
            </Field>
            <Field label="Priority" err={err('priority')}>
              <SelectBox value={f.priority} onChange={v => setF(x => ({...x, priority: v as AreaPriority}))} placeholder="Priority" options={lookups.areaPriorities.map(p => ({v: p.code, l: p.label}))} />
            </Field>
            <Field label="PIN codes or ranges" err={err('pins') ?? err('pins.0')}>
              <input value={f.pins} onChange={e => setF(x => ({...x, pins: e.target.value}))} className={inputCls()} placeholder="411001, 411002, 411010-411045" />
            </Field>
            <button type="button" disabled={write.busy || !f.district || !splitPins(f.pins).length || !d} onClick={add} className={cn(smallBtn, 'h-10')}>
              <Plus size={14} /> Add area
            </button>
          </div>
        ) : null}
        <p className="mt-3 text-[0.74rem] text-ink-3">Delivery radius and delivery days are not stored by the backend yet.</p>
      </SectionCard>
      <NavRow onBack={onBack}>
        <button type="button" disabled={!pinCount} onClick={onNext} className={primaryBtn}>
          Next <ArrowRight size={18} />
        </button>
      </NavRow>
    </>
  );
}

// ── Step 3: Storage ─────────────────────────────────────────────────────────
function StepStorage({w, onBack, onNext}: {w: Warehouse; onBack: () => void; onNext: () => void}) {
  const can = useCan();
  const write = useWrite();
  const zones = useLoad(sig => setupRepository.zones(w.id, {signal: sig}), [w.id]);
  const racks = useLoad(sig => setupRepository.racks(w.id, undefined, {signal: sig}), [w.id]);
  const [z, setZ] = useState({code: '', name: '', temperatureClass: (w.temperatureClasses[0] ?? 'AMB') as TempClass, isFoodGrade: true});
  const [rk, setRk] = useState({zoneId: '', maxWeightKg: '3000', volumeM3: '12', bins: '4', binWeight: '700', binVolume: '3'});
  const err = (k: string) => write.fieldErrors[`body.${k}`];
  const reload = () => {
    zones.retry();
    racks.retry();
  };
  const addZone = async () => {
    const r = await write.run(k => setupRepository.createZone(w.id, {code: z.code.trim().toUpperCase(), name: z.name.trim(), temperatureClass: z.temperatureClass, isFoodGrade: z.isFoodGrade}, {idempotencyKey: k}), {success: 'Zone added', reload});
    if (r) {
      setZ(x => ({...x, code: '', name: ''}));
      setRk(x => ({...x, zoneId: r.id}));
      reload();
    }
  };
  const addRack = async () => {
    const count = Number(rk.bins);
    const r = await write.run(
      k =>
        setupRepository.createRack(
          w.id,
          rk.zoneId,
          {maxWeightKg: Number(rk.maxWeightKg), volumeM3: Number(rk.volumeM3), ...(count > 0 ? {generateBins: {count, maxWeightKg: Number(rk.binWeight), volumeM3: Number(rk.binVolume)}} : {})},
          {idempotencyKey: k},
        ),
      {success: 'Rack added', reload},
    );
    if (r) reload();
  };
  const del = async (kind: 'zone' | 'rack', id: string) => {
    const r = await write.run(
      async k => {
        await (kind === 'zone' ? setupRepository.deleteZone(w.id, id, {idempotencyKey: k}) : setupRepository.deleteRack(w.id, id, {idempotencyKey: k}));
        return true;
      },
      {success: kind === 'zone' ? 'Zone removed' : 'Rack removed', reload},
    );
    if (r) reload();
  };
  const zl = zones.data ?? [];
  const rl = racks.data ?? [];
  const bins = zl.reduce((n, x) => n + x.binCount, 0);
  const configure = can('warehouse.configure');
  return (
    <>
      <SectionCard icon={<Layers size={17} />} title="Storage layout" sub="Zones → racks → bins. Rack limits must cover their bins." chip={`${zl.length} zones · ${rl.length} racks · ${bins} bins`}>
        {zones.status === 'error' && !zones.data ? <ApiErrorState error={zones.error} onRetry={zones.retry} /> : null}
        <div className="space-y-3">
          {zl.map(zone => (
            <div key={zone.id} className="rounded-xl border border-line p-3">
              <div className="flex items-center gap-2">
                <Box size={15} className="text-brand" />
                <b className="text-[0.9rem]">
                  {zone.code} · {zone.name}
                </b>
                <span className="text-[0.74rem] text-ink-3">
                  {TEMP_LABEL[zone.temperatureClass]}
                  {zone.isFoodGrade ? ' · food grade' : ''} · {zone.binCount} bins
                </span>
                {configure && zone.rackCount === 0 ? (
                  <button type="button" aria-label="Remove zone" disabled={write.busy} onClick={() => del('zone', zone.id)} className="ml-auto grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-red-soft hover:text-red">
                    <Trash2 size={14} />
                  </button>
                ) : null}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {rl
                  .filter(r => r.zoneId === zone.id)
                  .map(r => (
                    <span key={r.id} className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1 text-[0.76rem]">
                      <b>{r.code}</b> {r.binCount} bins · {Number(r.maxWeightKg).toLocaleString('en-IN')} kg · {Number(r.volumeM3)} m³
                      {configure && r.binCount === 0 ? (
                        <button type="button" aria-label={`Remove rack ${r.code}`} disabled={write.busy} onClick={() => del('rack', r.id)} className="text-ink-3 hover:text-red">
                          <Trash2 size={12} />
                        </button>
                      ) : null}
                    </span>
                  ))}
              </div>
            </div>
          ))}
          {zones.data && !zl.length ? <p className="py-2 text-center text-[0.82rem] text-ink-3">No zones yet. Add the first one below.</p> : null}
        </div>
        {configure ? (
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-line p-3">
              <p className="mb-2 text-[0.82rem] font-semibold">Add zone</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Code" err={err('code')}>
                  <input value={z.code} onChange={e => setZ(x => ({...x, code: e.target.value.toUpperCase()}))} className={inputCls()} placeholder="A" />
                </Field>
                <Field label="Name" err={err('name')}>
                  <input value={z.name} onChange={e => setZ(x => ({...x, name: e.target.value}))} className={inputCls()} placeholder="Feed" />
                </Field>
                <Field label="Temperature">
                  <SelectBox value={z.temperatureClass} onChange={v => setZ(x => ({...x, temperatureClass: v as TempClass}))} placeholder="Temperature" options={TEMPS.map(t => ({v: t, l: TEMP_LABEL[t]}))} />
                </Field>
                <label className="flex items-center gap-2 pt-6 text-[0.82rem]">
                  <input type="checkbox" checked={z.isFoodGrade} onChange={e => setZ(x => ({...x, isFoodGrade: e.target.checked}))} className="accent-[#ff5a14]" /> Food grade
                </label>
              </div>
              <button type="button" disabled={write.busy || !z.code.trim() || !z.name.trim()} onClick={addZone} className={cn(smallBtn, 'mt-3')}>
                <Plus size={14} /> Add zone
              </button>
            </div>
            <div className="rounded-xl border border-line p-3">
              <p className="mb-2 text-[0.82rem] font-semibold">Add rack (with bins)</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Zone" className="sm:col-span-3">
                  <SelectBox value={rk.zoneId} onChange={v => setRk(x => ({...x, zoneId: v}))} placeholder="Select zone" options={zl.map(x => ({v: x.id, l: `${x.code} · ${x.name}`}))} />
                </Field>
                <Field label="Rack max kg" err={err('maxWeightKg')}>
                  <input value={rk.maxWeightKg} inputMode="decimal" onChange={e => setRk(x => ({...x, maxWeightKg: e.target.value}))} className={inputCls()} />
                </Field>
                <Field label="Rack m³" err={err('volumeM3')}>
                  <input value={rk.volumeM3} inputMode="decimal" onChange={e => setRk(x => ({...x, volumeM3: e.target.value}))} className={inputCls()} />
                </Field>
                <Field label="Bins" err={err('generateBins.count')}>
                  <input value={rk.bins} inputMode="numeric" onChange={e => setRk(x => ({...x, bins: e.target.value.replace(/\D/g, '')}))} className={inputCls()} />
                </Field>
                <Field label="Bin max kg" err={err('generateBins.maxWeightKg')}>
                  <input value={rk.binWeight} inputMode="decimal" onChange={e => setRk(x => ({...x, binWeight: e.target.value}))} className={inputCls()} />
                </Field>
                <Field label="Bin m³" err={err('generateBins.volumeM3')}>
                  <input value={rk.binVolume} inputMode="decimal" onChange={e => setRk(x => ({...x, binVolume: e.target.value}))} className={inputCls()} />
                </Field>
              </div>
              <button type="button" disabled={write.busy || !rk.zoneId} onClick={addRack} className={cn(smallBtn, 'mt-3')}>
                <Plus size={14} /> Add rack
              </button>
            </div>
          </div>
        ) : null}
      </SectionCard>
      <NavRow onBack={onBack}>
        <button type="button" onClick={onNext} className={primaryBtn}>
          Next <ArrowRight size={18} />
        </button>
      </NavRow>
    </>
  );
}

// ── Step 4: Team ────────────────────────────────────────────────────────────
function StepTeam({w, onBack, onNext}: {w: Warehouse; onBack: () => void; onNext: () => void}) {
  const can = useCan();
  const write = useWrite();
  const team = useLoad(sig => teamRepository.members(w.id, {signal: sig}), [w.id]);
  const roles = useLoad(sig => teamRepository.roles({signal: sig}), []);
  const [f, setF] = useState({fullName: '', email: '', phone: '', roleId: ''});
  const err = (k: string) => write.fieldErrors[`body.${k}`];
  const invite = async () => {
    const r = await write.run(k => teamRepository.addMember(w.id, {fullName: f.fullName.trim(), email: f.email.trim(), phone: f.phone || null, roleId: f.roleId}, {idempotencyKey: k}), {success: 'Invite sent', reload: team.retry});
    if (r) {
      setF({fullName: '', email: '', phone: '', roleId: f.roleId});
      team.retry();
    }
  };
  return (
    <>
      <SectionCard icon={<Users size={17} />} title="Team" sub="Invite the manager and staff. Each gets an email invite; work areas and shifts can be set later on Team → Members." chip={team.data ? `${team.data.length} members` : undefined}>
        {team.status === 'error' && !team.data ? <ApiErrorState error={team.error} onRetry={team.retry} /> : null}
        <ul className="divide-y divide-line">
          {(team.data ?? []).map(m => (
            <li key={m.userId} className="flex items-center gap-3 py-2 text-[0.84rem]">
              <span className="grid size-8 place-items-center rounded-full bg-orange-soft text-[0.76rem] font-bold text-brand">{(m.fullName ?? '?').slice(0, 1)}</span>
              <span className="min-w-0 flex-1">
                <b>{m.fullName ?? '—'}</b>
                <span className="block text-[0.72rem] text-ink-3">{m.roles.map(r => r.roleName).join(', ') || '—'}</span>
              </span>
              <span className="text-[0.74rem] text-ink-3">{humanize(m.accountStatus)}</span>
            </li>
          ))}
          {team.data && !team.data.length ? <li className="py-3 text-center text-[0.82rem] text-ink-3">No one yet.</li> : null}
        </ul>
        {can('warehouse.team_manage') ? (
          <div className="mt-4 grid gap-3 rounded-xl border border-line p-3 md:grid-cols-[1fr_1fr_160px_1fr_auto] md:items-end">
            <Field label="Full name" err={err('fullName')}>
              <input value={f.fullName} onChange={e => setF(x => ({...x, fullName: e.target.value}))} className={inputCls()} />
            </Field>
            <Field label="Email" err={err('email')}>
              <input value={f.email} type="email" onChange={e => setF(x => ({...x, email: e.target.value}))} className={inputCls()} />
            </Field>
            <Field label="Phone" err={err('phone')}>
              <input value={f.phone} inputMode="numeric" onChange={e => setF(x => ({...x, phone: e.target.value.replace(/\D/g, '').slice(0, 10)}))} className={inputCls()} />
            </Field>
            <Field label="Role" err={err('roleId')}>
              <SelectBox value={f.roleId} onChange={v => setF(x => ({...x, roleId: v}))} placeholder="Select role" options={(roles.data?.roles ?? []).map(r => ({v: r.id, l: r.name}))} />
            </Field>
            <button type="button" disabled={write.busy || !f.fullName.trim() || !f.email.trim() || !f.roleId} onClick={invite} className={cn(smallBtn, 'h-10')}>
              <UserPlus size={14} /> Invite
            </button>
          </div>
        ) : (
          <p className="mt-3 text-[0.78rem] text-ink-3">Inviting staff needs warehouse.team_manage.</p>
        )}
      </SectionCard>
      <NavRow onBack={onBack}>
        <button type="button" onClick={onNext} className={primaryBtn}>
          Next <ArrowRight size={18} />
        </button>
      </NavRow>
    </>
  );
}

// ── Step 5: Activate ────────────────────────────────────────────────────────
const STEP_LABEL: Record<string, string> = {details: 'Basic details', serviceArea: 'Service area', review: 'Imported data reviewed'};
function StepActivate({w, onEdit, onChange, onDone, onDiscarded}: {w: Warehouse; onEdit: (i: number) => void; onChange: () => void; onDone: () => void; onDiscarded: () => void}) {
  const can = useCan();
  const write = useWrite();
  const [confirm, setConfirm] = useState(false);
  const [reason, setReason] = useState('');
  const ready = w.setup.steps.every(s => s.done);
  const activate = async () => {
    const r = await write.run(k => setupRepository.status(w.id, 'activate', {expectedVersion: w.version, ...(reason.trim() ? {reason: reason.trim()} : {})}, {idempotencyKey: k}), {success: 'Warehouse activated', reload: onChange});
    if (r) onDone();
  };
  const discard = async () => {
    const r = await write.run(
      async k => {
        await setupRepository.discard(w.id, w.version, {idempotencyKey: k});
        return true;
      },
      {reload: onChange},
    );
    if (r) onDiscarded();
  };
  return (
    <>
      <SectionCard icon={<CircleCheck size={17} />} title="Review & activate" sub="The backend checks each step; activation needs every one done." chip={`${w.setup.done}/${w.setup.total}`}>
        <ul className="space-y-2">
          {w.setup.steps.map(s => (
            <li key={s.key} className="rounded-xl border border-line px-3 py-2.5 text-[0.84rem]">
              <div className="flex items-center gap-2">
                <span className={cn('grid size-6 place-items-center rounded-full', s.done ? 'bg-green-soft text-green' : 'bg-amber-soft text-amber')}>{s.done ? <Check size={13} strokeWidth={3} /> : '!'}</span>
                <b className="flex-1">{STEP_LABEL[s.key] ?? s.key}</b>
                {!s.done && s.key !== 'review' ? (
                  <button type="button" onClick={() => onEdit(s.key === 'details' ? 0 : 1)} className="text-[0.78rem] font-semibold text-brand hover:underline">
                    Fix
                  </button>
                ) : null}
              </div>
              {s.issues.length ? (
                <ul className="mt-1 list-disc pl-10 text-[0.76rem] text-ink-2">
                  {s.issues.map(i => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
        <dl className="mt-4 grid gap-3 text-[0.82rem] sm:grid-cols-4">
          {[
            ['Warehouse', `${w.name} (${w.code})`],
            ['Type', humanize(w.type)],
            ['Location', `${w.city}${w.stateName ? `, ${w.stateName}` : ''} ${w.pinCode}`],
            ['Status', humanize(w.status)],
          ].map(([l, v]) => (
            <div key={l}>
              <dt className="text-ink-3">{l}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        {w.status === 'SETUP' && can('warehouse.status_change') ? (
          <div className="mt-4 space-y-3">
            <Field label="Note (optional)" err={write.fieldErrors['body.reason']}>
              <input value={reason} onChange={e => setReason(e.target.value)} className={inputCls()} placeholder="Shown in the audit log" />
            </Field>
            <label className="flex items-center gap-2 text-[0.84rem]">
              <input type="checkbox" checked={confirm} onChange={e => setConfirm(e.target.checked)} className="accent-[#ff5a14]" /> I have checked the details; make this warehouse live.
            </label>
          </div>
        ) : null}
      </SectionCard>
      <NavRow onBack={() => onEdit(3)}>
        {w.status === 'SETUP' && can('warehouse.create') ? (
          <button type="button" disabled={write.busy} onClick={discard} className="inline-flex h-11 items-center gap-2 rounded-lg border border-line px-5 text-[0.86rem] font-semibold text-red hover:bg-red-soft">
            <Trash2 size={15} /> Discard draft
          </button>
        ) : null}
        {w.status === 'SETUP' && can('warehouse.status_change') ? (
          <button type="button" onClick={activate} disabled={write.busy || !ready || !confirm} className={primaryBtn}>
            {write.busy ? <Loader2 size={17} className="animate-spin" /> : <CircleCheck size={17} />} Activate warehouse
          </button>
        ) : w.status === 'SETUP' ? (
          <span className="text-[0.8rem] text-ink-3">Activation needs warehouse.status_change.</span>
        ) : null}
      </NavRow>
    </>
  );
}
