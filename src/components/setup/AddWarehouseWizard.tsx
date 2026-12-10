'use client';
import {useRouter} from 'next/navigation';
import {useMemo, useRef, useState, type ReactNode} from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Box,
  Building2,
  Camera,
  Check,
  CircleCheck,
  ChevronDown,
  FileText,
  FileUp,
  Info,
  Layers,
  List,
  Loader2,
  MapPin,
  Move,
  Pencil,
  Phone,
  Plus,
  QrCode,
  RotateCcw,
  ScanText,
  ShieldPlus,
  Snowflake,
  Square,
  Store,
  Thermometer,
  Trash2,
  Truck,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {Modal} from '@/components/ui/Modal';
import {cn, fmt} from '@/lib/hooks';
import {CAPACITY_UNITS, INDIAN_STATES, TEAM_ROLES, WAREHOUSE_MANAGERS, WAREHOUSE_TYPES} from '@/mocks/setup.mock';
import {setupRepository} from '@/repositories/setup.repository';
import {toast} from '@/store';

// ── Types & validation ──────────────────────────────────────────────────────
type Temp = 'Normal' | 'Cool' | 'Cold';
type StorageType = 'Normal' | 'Cold' | 'Special';
type DocKind = 'GST' | 'Address Proof' | 'Agreement' | 'Bank details';
type Upload = {id: string; name: string; size: number; kind: DocKind};

type Basic = {
  name: string;
  code: string;
  type: string;
  manager: string;
  phone: string;
  capacity: string;
  unit: string;
  temp: Temp;
  gst: string;
  holder: string;
  account: string;
  ifsc: string;
  address: string;
  city: string;
  state: string;
  pin: string;
};
type Service = {pins: string[]; radius: string; days: string};
type Zone = {id: string; code: string; name: string; product: string; storage: StorageType};
type Rack = {id: string; code: string; zoneId: string; maxWeight: number; volume: number; avail: number; pct: number};
type Bin = {id: string; code: string; rackId: string; volume: number; avail: number; pct: number};
type Member = {id: string; name: string; role: string; phone: string; shift: string};

const EMPTY_BASIC: Basic = {name: '', code: '', type: '', manager: '', phone: '', capacity: '', unit: 'Units', temp: 'Normal', gst: '', holder: '', account: '', ifsc: '', address: '', city: '', state: '', pin: ''};
const EMPTY_SERVICE: Service = {pins: [], radius: '25', days: '1'};

const RE = {
  phone: /^\d{10}$/,
  gst: /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
  ifsc: /^[A-Z]{4}0[A-Z0-9]{6}$/,
  pin: /^[1-9]\d{5}$/,
  account: /^\d{9,18}$/,
};

type Errors = Record<string, string>;

function validateBasic(b: Basic): Errors {
  const e: Errors = {};
  if (!b.name.trim()) e.name = 'Enter the warehouse name.';
  if (!b.code.trim()) e.code = 'Enter a unique warehouse code.';
  else if (!/^[A-Za-z0-9-]{2,12}$/.test(b.code.trim())) e.code = 'Use 2–12 letters, digits or “-”.';
  if (!b.type) e.type = 'Select the warehouse type.';
  if (!b.manager) e.manager = 'Select the manager / in-charge.';
  if (!b.phone) e.phone = 'Enter the phone number.';
  else if (!RE.phone.test(b.phone)) e.phone = 'Phone number must be exactly 10 digits.';
  const cap = Number(b.capacity.replace(/,/g, ''));
  if (!b.capacity.trim()) e.capacity = 'Enter the storage capacity.';
  else if (!Number.isFinite(cap) || cap <= 0) e.capacity = 'Capacity must be a number above 0.';
  else if (b.unit === 'Units') e.capacity = 'Select the capacity unit.';
  if (!b.gst) e.gst = 'Enter the GST number.';
  else if (!RE.gst.test(b.gst)) e.gst = 'GSTIN must be 15 characters, e.g. 37AABCF1234K1Z5.';
  if (!b.holder.trim()) e.holder = 'Enter the account holder name.';
  if (!b.account) e.account = 'Enter the account number.';
  else if (!RE.account.test(b.account)) e.account = 'Account number must be 9–18 digits.';
  if (b.ifsc && !RE.ifsc.test(b.ifsc)) e.ifsc = 'IFSC is 4 letters, 0, then 6 letters/digits.';
  if (!b.address.trim()) e.address = 'Enter the complete address.';
  if (!b.city.trim()) e.city = 'Enter the city.';
  if (!b.state) e.state = 'Select the state.';
  if (!b.pin) e.pin = 'Enter the PIN code.';
  else if (!RE.pin.test(b.pin)) e.pin = 'PIN code must be 6 digits.';
  return e;
}
function validateService(s: Service): Errors {
  const e: Errors = {};
  if (!s.pins.length) e.pins = 'Add at least one service PIN code.';
  const r = Number(s.radius);
  if (!s.radius) e.radius = 'Enter the coverage radius.';
  else if (!Number.isFinite(r) || r < 1 || r > 200) e.radius = 'Radius must be between 1 and 200 km.';
  if (!s.days) e.days = 'Select the delivery time.';
  return e;
}
function validateStorage(z: Zone[], r: Rack[], b: Bin[]): Errors {
  const e: Errors = {};
  if (!z.length) e.layout = 'Add at least one zone.';
  else if (!r.length) e.layout = 'Add at least one rack to a zone.';
  else if (!b.length) e.layout = 'Add at least one bin to a rack.';
  return e;
}
function validateTeam(m: Member[]): Errors {
  const e: Errors = {};
  if (!m.length) e.team = 'Add at least one team member.';
  m.forEach(x => {
    if (!x.name.trim()) e[`${x.id}.name`] = 'Enter a name.';
    if (!x.role) e[`${x.id}.role`] = 'Select a role.';
    if (!RE.phone.test(x.phone)) e[`${x.id}.phone`] = x.phone ? '10 digits required.' : 'Enter phone.';
  });
  if (m.length && !m.some(x => x.role === 'Warehouse Manager')) e.team = 'Assign at least one Warehouse Manager.';
  return e;
}

let seq = 0;
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${++seq}`;

const seedZones = (): Zone[] => [
  {id: 'z-a', code: 'A', name: 'Feed', product: 'Feed, Supplements', storage: 'Normal'},
  {id: 'z-b', code: 'B', name: 'Seeds', product: 'Fodder & Field Seeds', storage: 'Cold'},
];
const seedRacks = (): Rack[] =>
  ['A', 'B'].flatMap(z => [1, 2, 3].map(n => ({id: `r-${z}${n}`, code: `${z}-0${n}`, zoneId: `z-${z.toLowerCase()}`, maxWeight: 3000, volume: 12, avail: 7.5, pct: 62})));
const seedBins = (): Bin[] => seedRacks().flatMap(r => [1, 2, 3].map(n => ({id: `b-${r.code}-${n}`, code: `${r.code}-0${n}`, rackId: r.id, volume: 12, avail: 2.5, pct: 62})));

const STEPS = ['Basic Details', 'Service Area', 'Storage area', 'Team', 'Activate'] as const;

// ── Shared UI bits ──────────────────────────────────────────────────────────
const inputCls = (err?: string) =>
  cn(
    'h-10 w-full rounded-lg border bg-surface px-3 text-[0.84rem] text-ink outline-none transition placeholder:text-ink-3/80 focus:border-brand focus:ring-2 focus:ring-brand/15',
    err ? 'border-red' : 'border-line-strong',
  );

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

function SelectBox({value, onChange, placeholder, options, icon, err, className}: {value: string; onChange: (v: string) => void; placeholder: string; options: (string | {v: string; l: string})[]; icon?: ReactNode; err?: string; className?: string}) {
  return (
    <div className={cn('relative', className)}>
      {icon ? <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3">{icon}</span> : null}
      <select value={value} onChange={e => onChange(e.target.value)} className={cn(inputCls(err), 'appearance-none pr-9', icon ? 'pl-9' : '', !value && 'text-ink-3')}>
        <option value="">{placeholder}</option>
        {options.map(o => (typeof o === 'string' ? {v: o, l: o} : o)).map(o => (
          <option key={o.v} value={o.v}>
            {o.l}
          </option>
        ))}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-3" />
    </div>
  );
}

function SectionCard({icon, title, sub, chip, chipCls, children}: {icon: ReactNode; title: string; sub: string; chip?: string; chipCls?: string; children: ReactNode}) {
  return (
    <section className="rounded-2xl border border-line/70 bg-surface p-5 shadow-[0_1px_8px_rgba(16,24,40,0.04)]">
      <div className="mb-4 flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#ffe6dc] text-brand">{icon}</span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[1.08rem] leading-tight font-semibold">{title}</h3>
          <p className="mt-0.5 text-[0.8rem] text-ink-2">{sub}</p>
        </div>
        {chip ? <span className={cn('shrink-0 rounded-md px-2 py-1 text-[0.72rem] font-semibold', chipCls ?? 'bg-chip text-ink-2')}>{chip}</span> : null}
      </div>
      {children}
    </section>
  );
}

function Note() {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-[#cfe9db] bg-[#e9f6ef] px-4 py-2.5 text-[0.8rem] text-ink-2 dark:border-green/30 dark:bg-green-soft">
      <Info size={15} className="shrink-0 fill-[#13795b] text-white" />
      <span>
        <b className="font-semibold text-ink">Note:</b> Fields marked with an asterisk (*) are required.
      </span>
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
          const reachable = i <= step || done.slice(0, i).every(Boolean);
          const active = current || completed;
          return (
            <li key={s} className={cn('flex min-w-0 items-center', i < STEPS.length - 1 && 'flex-1')}>
              <button type="button" disabled={!reachable || current} onClick={() => onJump(i)} className="flex min-w-0 items-center gap-2.5 text-left disabled:cursor-default">
                <span
                  className={cn(
                    'grid size-8 shrink-0 place-items-center rounded-full text-[0.9rem] font-semibold transition',
                    active ? 'bg-gradient-to-b from-[#ff4a12] to-[#e62e00] text-white shadow-[0_4px_10px_-3px_rgba(230,46,0,0.6)]' : 'bg-[#e8edf6] text-ink-3 dark:bg-muted',
                  )}>
                  {i + 1}
                </span>
                <span className="hidden min-w-0 md:block">
                  <span className={cn('block truncate text-[0.95rem] leading-tight font-medium', active ? 'text-ink' : 'text-ink-3')}>{s}</span>
                  <span className={cn('block text-[0.72rem] font-medium', current ? 'text-brand' : completed ? 'text-[#13795b]' : 'text-ink-3')}>{current ? 'In Progress' : completed ? 'Completed' : 'Pending'}</span>
                </span>
              </button>
              {i < STEPS.length - 1 ? <span className={cn('mx-3 h-0.5 min-w-4 flex-1 rounded-full', i < step || completed ? 'bg-brand' : 'bg-[#e6ebf3] dark:bg-muted')} /> : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ── Wizard ──────────────────────────────────────────────────────────────────
export function AddWarehouseWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [maxStep, setMaxStep] = useState(0);
  const [show, setShow] = useState<boolean[]>([false, false, false, false, false]);
  const [basic, setBasic] = useState<Basic>(EMPTY_BASIC);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [service, setService] = useState<Service>(EMPTY_SERVICE);
  const [zones, setZones] = useState<Zone[]>(seedZones);
  const [racks, setRacks] = useState<Rack[]>(seedRacks);
  const [bins, setBins] = useState<Bin[]>(seedBins);
  const [team, setTeam] = useState<Member[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const top = useRef<HTMLDivElement>(null);

  const errs = useMemo(
    () => [validateBasic(basic), validateService(service), validateStorage(zones, racks, bins), validateTeam(team), confirm ? {} : {confirm: 'Confirm the details to activate.'}],
    [basic, service, zones, racks, bins, team, confirm],
  );
  const valid = errs.map(e => Object.keys(e).length === 0);
  const done = valid.map((v, i) => v && i < maxStep);

  const scrollTop = () => top.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  const go = (i: number) => {
    setStep(i);
    setMaxStep(m => Math.max(m, i));
    if (i === 3 && !team.length && basic.manager) setTeam([{id: uid('m'), name: basic.manager, role: 'Warehouse Manager', phone: basic.phone, shift: 'General'}]);
    scrollTop();
  };
  const next = () => {
    if (!valid[step]) {
      setShow(s => s.map((v, i) => (i === step ? true : v)));
      toast.error('Please fix the highlighted fields', Object.values(errs[step])[0]);
      return;
    }
    go(step + 1);
  };
  const reset = () => {
    setShow(s => s.map((v, i) => (i === step ? false : v)));
    if (step === 0) {
      setBasic(EMPTY_BASIC);
      setUploads([]);
    } else if (step === 1) setService(EMPTY_SERVICE);
    else if (step === 2) {
      setZones([]);
      setRacks([]);
      setBins([]);
    } else if (step === 3) setTeam([{id: uid('m'), name: '', role: '', phone: '', shift: 'General'}]);
    else setConfirm(false);
    toast.info('Form reset', `${STEPS[step]} cleared.`);
  };
  const activate = async () => {
    const firstBad = valid.findIndex(v => !v);
    if (firstBad !== -1) {
      setShow(s => s.map((v, i) => (i === firstBad ? true : v)));
      if (firstBad !== 4) go(firstBad);
      toast.error('Cannot activate yet', Object.values(errs[firstBad])[0]);
      return;
    }
    setBusy(true);
    try {
      const cap = Number(basic.capacity.replace(/,/g, ''));
      await setupRepository.addWarehouse({name: basic.name.trim(), type: basic.type, pins: service.pins, capacity: `${fmt(cap)} ${basic.unit.toLowerCase()}`});
      toast.success('Warehouse activated', `${basic.name.trim()} is now live.`);
      router.push('/setup');
    } catch (e) {
      toast.error('Activation failed', (e as Error).message);
      setBusy(false);
    }
  };

  const e = show[step] ? errs[step] : {};

  return (
    <div ref={top} className="scroll-mt-6 space-y-5 rounded-3xl bg-surface p-5 shadow-card sm:p-6">
      <Stepper step={step} done={done} onJump={go} />

      {step === 0 ? <StepBasic b={basic} set={setBasic} e={e} uploads={uploads} setUploads={setUploads} /> : null}
      {step === 1 ? <StepService s={service} set={setService} e={e} basePin={basic.pin} city={basic.city} name={basic.name} /> : null}
      {step === 2 ? <StepStorage zones={zones} setZones={setZones} racks={racks} setRacks={setRacks} bins={bins} setBins={setBins} e={e} /> : null}
      {step === 3 ? <StepTeam team={team} setTeam={setTeam} e={e} /> : null}
      {step === 4 ? <StepActivate basic={basic} uploads={uploads} service={service} zones={zones} racks={racks} bins={bins} team={team} confirm={confirm} setConfirm={setConfirm} e={e} onEdit={go} /> : null}

      <Note />

      <div className="flex flex-wrap items-center justify-end gap-3">
        {step > 0 ? (
          <button type="button" onClick={() => go(step - 1)} className="mr-auto inline-flex h-11 items-center gap-2 rounded-lg px-4 text-[0.88rem] font-semibold text-ink-2 transition hover:bg-muted">
            <ArrowLeft size={17} /> Back
          </button>
        ) : null}
        <button type="button" onClick={reset} className="inline-flex h-11 items-center gap-2 rounded-lg border border-line bg-[#f1f2f4] px-6 text-[0.86rem] font-semibold text-ink-2 transition hover:brightness-95 dark:bg-muted">
          <RotateCcw size={15} /> Reset Form
        </button>
        {step < 4 ? (
          <button
            type="button"
            onClick={next}
            className="inline-flex h-11 min-w-36 items-center justify-center gap-3 rounded-lg bg-gradient-to-b from-[#ff4a12] to-[#f03000] px-8 text-[0.95rem] font-semibold text-white shadow-[0_6px_14px_-6px_rgba(240,48,0,0.7)] transition hover:brightness-105">
            Next <ArrowRight size={18} />
          </button>
        ) : (
          <button
            type="button"
            onClick={activate}
            disabled={busy}
            className="inline-flex h-11 min-w-36 items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-[#ff4a12] to-[#f03000] px-6 text-[0.95rem] font-semibold text-white shadow-[0_6px_14px_-6px_rgba(240,48,0,0.7)] transition hover:brightness-105 disabled:opacity-70">
            {busy ? <Loader2 size={17} className="animate-spin" /> : <CircleCheck size={17} />} Activate warehouse
          </button>
        )}
      </div>
    </div>
  );
}

// ── Step 1: Basic Details ───────────────────────────────────────────────────
const DOC_KINDS: {kind: DocKind; icon: ReactNode}[] = [
  {kind: 'GST', icon: <FileText size={15} />},
  {kind: 'Address Proof', icon: <ShieldPlus size={15} />},
  {kind: 'Agreement', icon: <ShieldPlus size={15} />},
  {kind: 'Bank details', icon: <QrCode size={15} />},
];
const MAX_FILE = 25 * 1024 * 1024;
const OK_TYPES = /\.(pdf|jpe?g|tiff?)$/i;

function StepBasic({b, set, e, uploads, setUploads}: {b: Basic; set: (f: (b: Basic) => Basic) => void; e: Errors; uploads: Upload[]; setUploads: (f: (u: Upload[]) => Upload[]) => void}) {
  const up = <K extends keyof Basic>(k: K, v: Basic[K]) => set(x => ({...x, [k]: v}));
  const [kind, setKind] = useState<DocKind>('GST');
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);

  const add = (files: FileList | null) => {
    if (!files?.length) return;
    const ok: Upload[] = [];
    Array.from(files).forEach(f => {
      if (!OK_TYPES.test(f.name)) toast.error('Unsupported file', `${f.name}: use PDF, JPEG or TIFF.`);
      else if (f.size > MAX_FILE) toast.error('File too large', `${f.name} is over 25MB.`);
      else ok.push({id: uid('f'), name: f.name, size: f.size, kind});
    });
    if (ok.length) {
      setUploads(u => [...u, ...ok]);
      const nextMissing = DOC_KINDS.find(d => d.kind !== kind && !uploads.some(u => u.kind === d.kind));
      if (nextMissing) setKind(nextMissing.kind);
    }
  };

  return (
    <div className="space-y-6">
      <SectionCard icon={<Store size={18} />} title="Warehouse Details" sub="Origin verification and purchase order linkages" chip="Mandatory Section">
        <div className="grid gap-x-5 gap-y-4 md:grid-cols-2">
          <Field label="Warehouse name" req err={e.name}>
            <input className={inputCls(e.name)} value={b.name} onChange={x => up('name', x.target.value)} placeholder="Enter warehouse name (e.g., Central Warehouse)" maxLength={60} />
          </Field>
          <Field label="Warehouse code" req err={e.code}>
            <input className={inputCls(e.code)} value={b.code} onChange={x => up('code', x.target.value.toUpperCase())} placeholder="Enter unique code (e.g., CW001)" maxLength={12} />
          </Field>
        </div>
        <div className="mt-4 grid gap-x-4 gap-y-4 md:grid-cols-3">
          <Field label="Warehouse Type" req err={e.type}>
            <SelectBox value={b.type} onChange={v => up('type', v)} placeholder="Select warehouse type" options={WAREHOUSE_TYPES} icon={<Building2 size={15} />} err={e.type} />
          </Field>
          <Field label="Manager / In-charge" req err={e.manager}>
            <SelectBox value={b.manager} onChange={v => up('manager', v)} placeholder="Select manager" options={WAREHOUSE_MANAGERS} icon={<User size={15} />} err={e.manager} />
          </Field>
          <Field label="Phone number" req err={e.phone}>
            <div className="relative">
              <Phone size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
              <input className={cn(inputCls(e.phone), 'pl-9')} inputMode="numeric" value={b.phone} onChange={x => up('phone', x.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="Enter 10-digit mobile number" />
            </div>
          </Field>
        </div>
        <div className="mt-4 grid gap-x-5 gap-y-4 md:grid-cols-2">
          <Field label="Storage capacity" req err={e.capacity}>
            <div className={cn('flex h-10 overflow-hidden rounded-lg border bg-surface focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15', e.capacity ? 'border-red' : 'border-line-strong')}>
              <span className="grid place-items-center pl-3 text-ink-3">
                <Layers size={15} />
              </span>
              <input
                className="min-w-0 flex-1 bg-transparent px-2.5 text-[0.84rem] outline-none placeholder:text-ink-3/80"
                inputMode="numeric"
                value={b.capacity}
                onChange={x => {
                  const n = x.target.value.replace(/\D/g, '').slice(0, 9);
                  up('capacity', n ? Number(n).toLocaleString('en-IN') : '');
                }}
                placeholder="Enter total storage capacity (e.g., 10,000)"
              />
              <div className="relative border-l border-line-strong">
                <select value={b.unit} onChange={x => up('unit', x.target.value)} className="h-full appearance-none bg-surface-2 pr-8 pl-3 text-[0.84rem] text-ink-2 outline-none" aria-label="Capacity unit">
                  <option value="Units">Units</option>
                  {CAPACITY_UNITS.map(u => (
                    <option key={u}>{u}</option>
                  ))}
                </select>
                <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-ink-3" />
              </div>
            </div>
          </Field>
          <Field label="Temperature capability" req>
            <div role="radiogroup" className="grid grid-cols-3 gap-2">
              {(
                [
                  ['Normal', <Thermometer key="t" size={14} className="text-brand" />],
                  ['Cool', <Snowflake key="c" size={14} className="text-[#3b5bdb]" />],
                  ['Cold', <Snowflake key="d" size={14} className="text-[#0ea5c6]" />],
                ] as const
              ).map(([t, icon]) => {
                const on = b.temp === t;
                return (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => up('temp', t)}
                    className={cn('flex h-10 items-center justify-center gap-1.5 rounded-lg border text-[0.84rem] font-medium transition', on ? 'border-brand bg-[#fff1ec] ring-1 ring-brand/40' : 'border-line-strong hover:border-ink-3')}>
                    <span className={cn('grid size-4 place-items-center rounded-full border', on ? 'border-brand bg-brand' : 'border-ink-3/60')}>{on ? <span className="size-1.5 rounded-full bg-white" /> : null}</span>
                    {icon}
                    {t}
                  </button>
                );
              })}
            </div>
          </Field>
        </div>
      </SectionCard>

      {/* Firm documents */}
      <section>
        <h3 className="mb-3 flex items-center gap-2.5 text-[1.15rem] font-semibold">
          <span className="grid size-6 place-items-center rounded-full bg-gradient-to-b from-[#ff4a12] to-[#e62e00] text-[0.68rem] font-bold text-white">03</span>
          upload Documents To add Firm Details
        </h3>
        <div className="grid gap-4 md:grid-cols-4">
          <Field label="GST Number" req err={e.gst}>
            <input className={inputCls(e.gst)} value={b.gst} maxLength={15} onChange={x => up('gst', x.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="Enter GST number" />
          </Field>
          <Field label="Account Holder Name" req err={e.holder}>
            <input className={inputCls(e.holder)} value={b.holder} onChange={x => up('holder', x.target.value)} placeholder="Enter Account Holder Name" />
          </Field>
          <Field label="Account Number" req err={e.account}>
            <input className={inputCls(e.account)} inputMode="numeric" value={b.account} onChange={x => up('account', x.target.value.replace(/\D/g, '').slice(0, 18))} placeholder="Enter Account number" />
          </Field>
          <Field label="IFSC Code" err={e.ifsc}>
            <input className={inputCls(e.ifsc)} value={b.ifsc} maxLength={11} onChange={x => up('ifsc', x.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="Enter IFSC Code" />
          </Field>
        </div>

        <div className="mt-3 grid gap-2.5 md:grid-cols-[200px_minmax(0,1fr)]">
          <ul className="space-y-2.5">
            {DOC_KINDS.map(d => {
              const has = uploads.some(u => u.kind === d.kind);
              const sel = kind === d.kind;
              return (
                <li key={d.kind}>
                  <button
                    type="button"
                    onClick={() => setKind(d.kind)}
                    aria-pressed={sel}
                    title={`Upload files as ${d.kind}`}
                    className={cn('flex h-11 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[0.76rem] font-semibold transition', sel ? 'bg-[#fff1ec] ring-1 ring-brand/40' : 'bg-surface-2 hover:bg-muted')}>
                    <span className="text-red">{d.icon}</span>
                    <span className="flex-1">{d.kind}</span>
                    {has ? <CircleCheck size={16} className="fill-[#10b981] text-white" /> : <CircleCheck size={16} className="text-ink-3/50" />}
                  </button>
                </li>
              );
            })}
          </ul>
          <div
            onDragOver={x => {
              x.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={x => {
              x.preventDefault();
              setDrag(false);
              add(x.dataTransfer.files);
            }}
            className={cn('flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-5 text-center transition', drag ? 'border-brand bg-brand-soft' : 'border-transparent bg-surface-2')}>
            <span className="grid size-14 place-items-center rounded-full bg-surface text-brand shadow-card">
              <ScanText size={26} />
            </span>
            <p className="mt-3 text-[0.95rem] font-semibold">Drag &amp; Drop Documents</p>
            <p className="mt-1 text-[0.72rem] text-ink-2">Supports (PDF, JPEG, TIFF up to 25MB each).</p>
            <p className="mt-1 text-[0.7rem] text-ink-3">
              Uploading as <b className="text-brand">{kind}</b>
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-surface px-3.5 text-[0.78rem] font-semibold text-brand shadow-card hover:brightness-95">
                <FileUp size={15} /> Browse Files
              </button>
              <button type="button" onClick={() => camRef.current?.click()} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-gradient-to-b from-[#ff4a12] to-[#ea3200] px-3.5 text-[0.78rem] font-semibold text-white hover:brightness-105">
                <Camera size={15} /> Camera
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept=".pdf,.jpg,.jpeg,.tif,.tiff,application/pdf,image/jpeg,image/tiff"
              className="hidden"
              onChange={x => {
                add(x.target.files);
                x.target.value = '';
              }}
            />
            <input
              ref={camRef}
              type="file"
              accept="image/jpeg"
              capture="environment"
              className="hidden"
              onChange={x => {
                add(x.target.files);
                x.target.value = '';
              }}
            />
            {uploads.length ? (
              <ul className="mt-3 flex max-w-full flex-wrap justify-center gap-1.5">
                {uploads.map(u => (
                  <li key={u.id} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-surface py-1 pr-1 pl-2.5 text-[0.72rem]">
                    <FileText size={12} className="shrink-0 text-brand" />
                    <span className="truncate">
                      <b className="font-semibold">{u.kind}:</b> {u.name}
                    </span>
                    <span className="shrink-0 text-ink-3">{(u.size / 1024 / 1024).toFixed(1)}MB</span>
                    <button type="button" aria-label={`Remove ${u.name}`} onClick={() => setUploads(l => l.filter(x => x.id !== u.id))} className="grid size-5 shrink-0 place-items-center rounded-full hover:bg-red-soft hover:text-red">
                      <X size={12} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      </section>

      <SectionCard icon={<Truck size={18} />} title="Address & Location" sub="Gate entry authentication and automated plate recognition" chip="Fast-Track Weigh" chipCls="bg-[#e3e8ff] text-[#1e2a78] dark:bg-blue-soft dark:text-blue">
        <Field label="Address" req err={e.address}>
          <textarea className={cn(inputCls(e.address), 'h-auto min-h-14 resize-y py-2.5')} rows={2} value={b.address} onChange={x => up('address', x.target.value)} placeholder="Enter complete address (building, area, landmark, etc.)" />
        </Field>
        <div className="mt-4 grid gap-x-5 gap-y-4 md:grid-cols-3">
          <Field label="City" req err={e.city}>
            <input className={inputCls(e.city)} value={b.city} onChange={x => up('city', x.target.value)} placeholder="Enter city" />
          </Field>
          <Field label="State" req err={e.state}>
            <SelectBox value={b.state} onChange={v => up('state', v)} placeholder="Select state" options={INDIAN_STATES} err={e.state} />
          </Field>
          <Field label="PIN code" req err={e.pin}>
            <input className={inputCls(e.pin)} inputMode="numeric" value={b.pin} onChange={x => up('pin', x.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Enter 6-digit PIN code" />
          </Field>
        </div>
      </SectionCard>
    </div>
  );
}

// ── Step 2: Service Area ────────────────────────────────────────────────────
const DAY_OPTS = [
  {v: '0', label: 'Same day'},
  {v: '1', label: '1 day'},
  {v: '2', label: '2 days'},
  {v: '3', label: '3+ days'},
];

function StepService({s, set, e, basePin, city, name}: {s: Service; set: (f: (s: Service) => Service) => void; e: Errors; basePin: string; city: string; name: string}) {
  const [draft, setDraft] = useState('');
  const [err, setErr] = useState('');
  const addPins = (raw: string) => {
    const parts = raw.split(/[\s,;]+/).filter(Boolean);
    if (!parts.length) return;
    const bad = parts.find(p => !RE.pin.test(p));
    if (bad) {
      setErr(`“${bad}” is not a valid 6-digit PIN code.`);
      return;
    }
    const fresh = parts.filter((p, i) => !s.pins.includes(p) && parts.indexOf(p) === i);
    if (!fresh.length) {
      setErr('That PIN code is already added.');
      return;
    }
    set(x => ({...x, pins: [...x.pins, ...fresh]}));
    setDraft('');
    setErr('');
  };
  const radius = Math.min(200, Math.max(1, Number(s.radius) || 1));
  const ringR = 30 + (radius / 200) * 95;
  const suggestions = RE.pin.test(basePin) ? [basePin, String(Number(basePin) + 1), String(Number(basePin) + 2)].filter(p => RE.pin.test(p) && !s.pins.includes(p)) : [];

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <SectionCard icon={<MapPin size={18} />} title="Service PIN Codes" sub="PIN codes this warehouse delivers to" chip="Mandatory Section">
        <Field label="Service PIN codes" req err={err || e.pins}>
          <div className={cn('flex min-h-11 flex-wrap items-center gap-1.5 rounded-lg border bg-surface p-1.5 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/15', err || e.pins ? 'border-red' : 'border-line-strong')}>
            {s.pins.map(p => (
              <span key={p} className="inline-flex items-center gap-1 rounded-full bg-brand-soft py-1 pr-1 pl-2.5 text-[0.78rem] font-semibold text-brand">
                {p}
                <button type="button" aria-label={`Remove ${p}`} onClick={() => set(x => ({...x, pins: x.pins.filter(y => y !== p)}))} className="grid size-4.5 place-items-center rounded-full hover:bg-brand hover:text-white">
                  <X size={11} />
                </button>
              </span>
            ))}
            <input
              value={draft}
              onChange={x => {
                setDraft(x.target.value.replace(/[^\d,\s;]/g, ''));
                setErr('');
              }}
              onKeyDown={x => {
                if (x.key === 'Enter' || x.key === ',') {
                  x.preventDefault();
                  addPins(draft);
                } else if (x.key === 'Backspace' && !draft && s.pins.length) set(y => ({...y, pins: y.pins.slice(0, -1)}));
              }}
              onBlur={() => draft && addPins(draft)}
              placeholder={s.pins.length ? 'Add another…' : 'Type a 6-digit PIN and press Enter'}
              className="h-8 min-w-40 flex-1 bg-transparent px-1.5 text-[0.84rem] outline-none placeholder:text-ink-3/80"
            />
          </div>
        </Field>
        {suggestions.length ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[0.74rem] text-ink-3">
            Suggested:
            {suggestions.map(p => (
              <button key={p} type="button" onClick={() => addPins(p)} className="inline-flex items-center gap-1 rounded-full border border-dashed border-line-strong px-2 py-0.5 font-semibold text-ink-2 hover:border-brand hover:text-brand">
                <Plus size={11} /> {p}
              </button>
            ))}
          </div>
        ) : null}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Coverage radius (km)" req err={e.radius}>
            <input className={inputCls(e.radius)} inputMode="numeric" value={s.radius} onChange={x => set(y => ({...y, radius: x.target.value.replace(/\D/g, '').slice(0, 3)}))} placeholder="e.g., 25" />
          </Field>
          <Field label="Adjust radius">
            <input type="range" min={1} max={200} value={radius} onChange={x => set(y => ({...y, radius: x.target.value}))} className="mt-3 w-full accent-[var(--brand)]" aria-label="Coverage radius" />
          </Field>
        </div>
        <Field label="Delivery time" req err={e.days} className="mt-4">
          <div role="radiogroup" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DAY_OPTS.map(o => {
              const on = s.days === o.v;
              return (
                <button
                  key={o.v}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set(y => ({...y, days: o.v}))}
                  className={cn('flex h-10 items-center justify-center gap-1.5 rounded-lg border text-[0.82rem] font-medium transition', on ? 'border-brand bg-[#fff1ec] ring-1 ring-brand/40' : 'border-line-strong hover:border-ink-3')}>
                  <span className={cn('grid size-4 place-items-center rounded-full border', on ? 'border-brand bg-brand' : 'border-ink-3/60')}>{on ? <span className="size-1.5 rounded-full bg-white" /> : null}</span>
                  {o.label}
                </button>
              );
            })}
          </div>
        </Field>
      </SectionCard>

      <section className="flex flex-col rounded-2xl border border-line/70 bg-surface p-5 shadow-[0_1px_8px_rgba(16,24,40,0.04)]">
        <div className="mb-3 flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-lg bg-[#e6f6ee] text-[#13795b]">
            <MapPin size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-[1.08rem] leading-tight font-semibold">Coverage Map</h3>
            <p className="mt-0.5 truncate text-[0.8rem] text-ink-2">
              {name || 'New warehouse'}
              {city ? ` · ${city}` : ''} · {radius} km radius
            </p>
          </div>
          <span className="rounded-md bg-chip px-2 py-1 text-[0.72rem] font-semibold text-ink-2">{s.pins.length} PINs</span>
        </div>
        <div className="relative flex-1 overflow-hidden rounded-xl border border-line bg-[#eef3ea] dark:bg-surface-2">
          <svg viewBox="0 0 300 260" className="size-full min-h-64" aria-label="Coverage map preview">
            <defs>
              <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M20 0H0V20" fill="none" stroke="#d7e0d2" strokeWidth="0.7" />
              </pattern>
            </defs>
            <rect width="300" height="260" fill="url(#grid)" />
            <path d="M0 190 C60 170 90 210 150 185 S250 150 300 170" stroke="#a9cbe8" strokeWidth="10" fill="none" opacity="0.8" />
            <path d="M20 0 L120 260" stroke="#fff" strokeWidth="5" />
            <path d="M0 80 L300 110" stroke="#fff" strokeWidth="6" />
            <path d="M230 0 L180 260" stroke="#fff" strokeWidth="3.5" />
            <circle cx="150" cy="125" r={ringR} fill="rgba(255,74,18,0.10)" stroke="#ff4a12" strokeDasharray="5 4" strokeWidth="1.5" className="transition-[r] duration-500" />
            {s.pins.map((p, i) => {
              const a = (i / Math.max(1, s.pins.length)) * Math.PI * 2 + 0.6;
              const d = ringR * (0.5 + (i % 3) * 0.2);
              const x = 150 + Math.cos(a) * d;
              const y = 125 + Math.sin(a) * d;
              return (
                <g key={p}>
                  <circle cx={x} cy={y} r="4.5" fill="#10b981" stroke="#fff" strokeWidth="1.5" />
                  <rect x={x + 6} y={y - 8} width="40" height="14" rx="4" fill="#fff" opacity="0.92" />
                  <text x={x + 26} y={y + 2} fontSize="8.5" textAnchor="middle" fill="#1f2937" fontWeight="600">
                    {p}
                  </text>
                </g>
              );
            })}
            <g transform="translate(150 125)">
              <path d="M0 0 C-9 -12 -11 -16 -11 -21 A11 11 0 0 1 11 -21 C11 -16 9 -12 0 0Z" fill="#ff4a12" stroke="#fff" strokeWidth="1.5" />
              <circle cy="-21" r="4" fill="#fff" />
            </g>
          </svg>
          <div className="absolute bottom-2 left-2 flex gap-3 rounded-md bg-surface/90 px-2.5 py-1 text-[0.7rem] text-ink-2">
            <span className="inline-flex items-center gap-1">
              <span className="size-2 rounded-full bg-brand" /> Warehouse
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-2 rounded-full bg-green" /> Service PIN
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

// ── Step 3: Storage area ────────────────────────────────────────────────────
const ZONE_STYLE: Record<StorageType, {box: string; title: string; rack: string; head: string}> = {
  Normal: {box: 'border-[#34c08a] bg-[#effaf4] dark:bg-green-soft', title: 'text-[#0f5f45] dark:text-green', rack: 'border-[#4b9e86] bg-[#d7efe4]', head: 'bg-[#13705a]'},
  Cold: {box: 'border-[#3fb6e0] bg-[#eef8fd] dark:bg-sky-soft', title: 'text-[#0b5a7a] dark:text-sky', rack: 'border-[#4b9e96] bg-[#d6ece9]', head: 'bg-[#13705a]'},
  Special: {box: 'border-[#b69cf2] bg-[#f6f1ff] dark:bg-purple-soft', title: 'text-[#5b3aa8] dark:text-purple', rack: 'border-[#9d86d6] bg-[#ebe3fb]', head: 'bg-[#6d4fc2]'},
};
const PILL: Record<StorageType, string> = {
  Normal: 'border-[#9bdcbf] bg-[#eafaf2] text-[#0f7a55]',
  Cold: 'border-[#9fd0f2] bg-[#ecf6fe] text-[#1d6fa8]',
  Special: 'border-[#cdbdf5] bg-[#f4efff] text-[#6d4fc2]',
};

type EditTarget = {kind: 'zone'; item?: Zone} | {kind: 'rack'; item?: Rack} | {kind: 'bin'; item?: Bin} | null;

function StepStorage({
  zones,
  setZones,
  racks,
  setRacks,
  bins,
  setBins,
  e,
}: {
  zones: Zone[];
  setZones: (f: (z: Zone[]) => Zone[]) => void;
  racks: Rack[];
  setRacks: (f: (r: Rack[]) => Rack[]) => void;
  bins: Bin[];
  setBins: (f: (b: Bin[]) => Bin[]) => void;
  e: Errors;
}) {
  const [zoneSel, setZoneSel] = useState('');
  const [rackSel, setRackSel] = useState('');
  const [edit, setEdit] = useState<EditTarget>(null);
  const zone = zones.find(z => z.id === zoneSel) ?? zones[0];
  const zoneRacks = racks.filter(r => r.zoneId === zone?.id);
  const rack = racks.find(r => r.id === rackSel) ?? zoneRacks[0] ?? racks[0];
  const rackBins = bins.filter(b => b.rackId === rack?.id);
  const zoneOf = (id: string) => zones.find(z => z.id === id);
  const rackOf = (id: string) => racks.find(r => r.id === id);

  const delZone = (z: Zone) => {
    const rIds = racks.filter(r => r.zoneId === z.id).map(r => r.id);
    setZones(l => l.filter(x => x.id !== z.id));
    setRacks(l => l.filter(r => r.zoneId !== z.id));
    setBins(l => l.filter(b => !rIds.includes(b.rackId)));
    toast.info('Zone deleted', `Zone ${z.code} and its racks/bins were removed.`);
  };
  const delRack = (r: Rack) => {
    setRacks(l => l.filter(x => x.id !== r.id));
    setBins(l => l.filter(b => b.rackId !== r.id));
    toast.info('Rack deleted', `Rack ${r.code} and its bins were removed.`);
  };
  const delBin = (b: Bin) => {
    setBins(l => l.filter(x => x.id !== b.id));
    toast.info('Bin deleted', `Bin ${b.code} was removed.`);
  };

  const th = 'px-3 py-2.5 text-[0.68rem] leading-[1.35] font-semibold tracking-wider text-ink-2 uppercase align-middle';
  const td = 'px-3 py-3 text-[0.8rem] align-middle';
  const actions = (onEdit: () => void, onDel: () => void, label: string) => (
    <div className="flex items-center gap-2">
      <button type="button" aria-label={`Edit ${label}`} onClick={onEdit} className="text-ink-2 hover:text-brand">
        <Pencil size={15} />
      </button>
      <button type="button" aria-label={`Delete ${label}`} onClick={onDel} className="text-red hover:brightness-75">
        <Trash2 size={15} />
      </button>
    </div>
  );

  return (
    <div className="space-y-3">
      {e.layout ? <p className="rounded-lg bg-red-soft px-4 py-2 text-[0.8rem] font-medium text-red">{e.layout}</p> : null}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
        {/* Layout */}
        <section className="self-start rounded-xl border border-line-strong/70 bg-surface p-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-7 place-items-center rounded-md bg-[#e6f6ee] text-[#13795b]">
              <Building2 size={15} />
            </span>
            <h3 className="text-[0.9rem] font-semibold">Warehouse Layout (Example)</h3>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {(['zone', 'rack', 'bin'] as const).map(k => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  if (k === 'rack' && !zones.length) return toast.error('Add a zone first');
                  if (k === 'bin' && !racks.length) return toast.error('Add a rack first');
                  setEdit({kind: k});
                }}
                className="h-7 rounded-md border border-brand px-2.5 text-[0.78rem] font-semibold text-brand transition hover:bg-brand-soft">
                + Add {k}
              </button>
            ))}
          </div>
          <div className="mt-3 rounded-xl border-4 border-[#cfd6e0] p-3 dark:border-line-strong">
            {zones.length ? (
              <div className="space-y-3">
                {zones.map(z => {
                  const st = ZONE_STYLE[z.storage];
                  const zr = racks.filter(r => r.zoneId === z.id);
                  return (
                    <div key={z.id} className={cn('rounded-lg border-2 p-2.5', st.box)}>
                      <p className={cn('mb-2 flex items-center justify-center gap-1.5 text-[0.78rem] font-semibold', st.title)}>
                        Zone {z.code} – {z.name} ({z.storage}){z.storage === 'Cold' ? <Move size={12} className="text-sky" /> : null}
                      </p>
                      {zr.length ? (
                        <div className="grid grid-cols-3 gap-2">
                          {zr.map(r => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => {
                                setZoneSel(z.id);
                                setRackSel(r.id);
                              }}
                              className={cn('rounded-md border p-1 text-left transition', st.rack, rack?.id === r.id ? 'ring-2 ring-brand/60' : 'hover:brightness-95')}>
                              <span className={cn('block rounded-sm py-0.5 text-center text-[0.68rem] font-bold text-white', st.head)}>{r.code}</span>
                              <span className="mt-1 block space-y-1">
                                {bins
                                  .filter(b => b.rackId === r.id)
                                  .map(b => (
                                    <span key={b.id} className="block truncate rounded-sm border border-line bg-surface py-1 text-center text-[0.64rem] font-medium text-ink">
                                      {b.code}
                                    </span>
                                  ))}
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="py-3 text-center text-[0.72rem] text-ink-3">No racks yet — use “+ Add rack”.</p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="py-10 text-center text-[0.8rem] text-ink-3">No zones yet — start with “+ Add zone”.</p>
            )}
            <div className="mt-6 flex items-center justify-center gap-2 rounded-md border border-dashed border-line-strong py-2.5 text-[0.8rem] text-ink-2">
              <ArrowLeftRight size={14} /> Receiving / Dispatch
            </div>
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-2 border-t border-line pt-3 text-[0.72rem] text-ink-2">
            {[
              ['Normal Storage', 'border-[#7fd3ad] bg-[#c9f0dc]'],
              ['Cold Storage', 'border-[#8ccdea] bg-[#cfeefb]'],
              ['Special Storage', 'border-[#c9b3f2] bg-[#ece3fc]'],
              ['Rack', 'border-[#aab4c3] bg-[#e1e6ee]'],
              ['Bin', 'border-line-strong bg-surface'],
            ].map(([l, c]) => (
              <span key={l} className="inline-flex items-center gap-1.5">
                <span className={cn('size-3.5 rounded-sm border', c)} /> {l}
              </span>
            ))}
          </div>
        </section>

        {/* Tables */}
        <div className="min-w-0 space-y-3">
          <TableCard icon={<Square size={13} />} title={`Zones (${zones.length})`}>
            <table className="w-full border-collapse text-left">
              <thead className="bg-[#f6f8fb] dark:bg-surface-2">
                <tr>
                  <th className={th}>Zone code</th>
                  <th className={th}>Zone name</th>
                  <th className={th}>Product type</th>
                  <th className={th}>Storage type</th>
                  <th className={th}>Total racks</th>
                  <th className={th}>Total bins</th>
                  <th className={th}>Action</th>
                </tr>
              </thead>
              <tbody>
                {zones.map(z => {
                  const zr = racks.filter(r => r.zoneId === z.id);
                  return (
                    <tr key={z.id} className="hover:bg-surface-2">
                      <td className={cn(td, 'font-semibold')}>{z.code}</td>
                      <td className={td}>{z.name}</td>
                      <td className={td}>{z.product}</td>
                      <td className={td}>
                        <span className={cn('rounded-full border px-2 py-0.5 text-[0.7rem] font-semibold', PILL[z.storage])}>{z.storage}</span>
                      </td>
                      <td className={cn(td, 'text-center')}>{zr.length}</td>
                      <td className={cn(td, 'text-center')}>{bins.filter(b => zr.some(r => r.id === b.rackId)).length}</td>
                      <td className={td}>{actions(() => setEdit({kind: 'zone', item: z}), () => delZone(z), `zone ${z.code}`)}</td>
                    </tr>
                  );
                })}
                {!zones.length ? <EmptyRow cols={7} text="No zones added." /> : null}
              </tbody>
            </table>
          </TableCard>

          <TableCard
            icon={<List size={13} />}
            title={`Racks (Example – Zone ${zone?.code ?? '—'})`}
            right={
              <MiniSelect
                label="Zone:"
                value={zone?.id ?? ''}
                onChange={v => {
                  setZoneSel(v);
                  setRackSel('');
                }}
                options={zones.map(z => ({v: z.id, l: `${z.code} - ${z.name}`}))}
              />
            }>
            <table className="w-full border-collapse text-left">
              <thead className="bg-[#f6f8fb] dark:bg-surface-2">
                <tr>
                  <th className={th}>Rack code</th>
                  <th className={th}>Zone name</th>
                  <th className={th}>No. of bins</th>
                  <th className={th}>
                    Max weight<span className="text-[0.55rem]">(kg)</span>
                  </th>
                  <th className={th}>Volume (m³)</th>
                  <th className={th}>Available space</th>
                  <th className={th}>Action</th>
                </tr>
              </thead>
              <tbody>
                {zoneRacks.map(r => (
                  <tr key={r.id} className={cn('cursor-pointer hover:bg-surface-2', rack?.id === r.id && 'bg-brand-soft/40')} onClick={() => setRackSel(r.id)}>
                    <td className={cn(td, 'font-semibold')}>{r.code}</td>
                    <td className={td}>
                      {zoneOf(r.zoneId)?.code}-{zoneOf(r.zoneId)?.name}
                    </td>
                    <td className={td}>{bins.filter(b => b.rackId === r.id).length}</td>
                    <td className={td}>{fmt(r.maxWeight)}</td>
                    <td className={td}>{r.volume.toFixed(1)}</td>
                    <td className={cn(td, 'font-semibold text-[#13a06f]')}>
                      {r.avail} ({r.pct}%)
                    </td>
                    <td className={td} onClick={x => x.stopPropagation()}>
                      {actions(() => setEdit({kind: 'rack', item: r}), () => delRack(r), `rack ${r.code}`)}
                    </td>
                  </tr>
                ))}
                {!zoneRacks.length ? <EmptyRow cols={7} text="No racks in this zone." /> : null}
              </tbody>
            </table>
          </TableCard>

          <TableCard
            icon={<Box size={13} />}
            title={`Bins (Example – Rack ${rack?.code ?? '—'})`}
            right={<MiniSelect label="Rack:" value={rack?.id ?? ''} onChange={setRackSel} options={racks.map(r => ({v: r.id, l: `Rack: ${r.code}`}))} />}>
            <table className="w-full border-collapse text-left">
              <thead className="bg-[#f6f8fb] dark:bg-surface-2">
                <tr>
                  <th className={th}>Bin code</th>
                  <th className={th}>Zone name</th>
                  <th className={th}>Rack</th>
                  <th className={th}>Storage type</th>
                  <th className={th}>Volume (m³)</th>
                  <th className={th}>Available space</th>
                  <th className={th}>Action</th>
                </tr>
              </thead>
              <tbody>
                {rackBins.map(b => {
                  const r = rackOf(b.rackId);
                  const z = r ? zoneOf(r.zoneId) : undefined;
                  return (
                    <tr key={b.id} className="hover:bg-surface-2">
                      <td className={cn(td, 'font-semibold whitespace-nowrap')}>{b.code}</td>
                      <td className={td}>
                        {z?.code}-{z?.name}
                      </td>
                      <td className={td}>{r?.code}</td>
                      <td className={td}>{z ? <span className={cn('rounded-full border px-2 py-0.5 text-[0.68rem] font-semibold', PILL[z.storage])}>{z.storage}</span> : null}</td>
                      <td className={td}>{b.volume.toFixed(1)}</td>
                      <td className={cn(td, 'font-semibold whitespace-nowrap text-[#13a06f]')}>
                        {b.avail} ({b.pct}%)
                      </td>
                      <td className={td}>{actions(() => setEdit({kind: 'bin', item: b}), () => delBin(b), `bin ${b.code}`)}</td>
                    </tr>
                  );
                })}
                {!rackBins.length ? <EmptyRow cols={7} text="No bins in this rack." /> : null}
              </tbody>
            </table>
          </TableCard>
        </div>
      </div>

      <LayoutEditor
        target={edit}
        onClose={() => setEdit(null)}
        zones={zones}
        racks={racks}
        bins={bins}
        defaultZone={zone?.id}
        defaultRack={rack?.id}
        onZone={z => {
          setZones(l => (l.some(x => x.id === z.id) ? l.map(x => (x.id === z.id ? z : x)) : [...l, z]));
          setZoneSel(z.id);
        }}
        onRack={r => {
          setRacks(l => (l.some(x => x.id === r.id) ? l.map(x => (x.id === r.id ? r : x)) : [...l, r]));
          setZoneSel(r.zoneId);
          setRackSel(r.id);
        }}
        onBin={b => {
          setBins(l => (l.some(x => x.id === b.id) ? l.map(x => (x.id === b.id ? b : x)) : [...l, b]));
          setRackSel(b.rackId);
        }}
      />
    </div>
  );
}

function TableCard({icon, title, right, children}: {icon: ReactNode; title: string; right?: ReactNode; children: ReactNode}) {
  return (
    <section className="overflow-hidden rounded-xl border border-line-strong/70 bg-surface">
      <div className="flex items-center gap-2.5 border-b border-line px-3.5 py-2.5">
        <span className="grid size-5 place-items-center rounded-[5px] bg-[#e6f6ee] text-[#13795b]">{icon}</span>
        <h3 className="min-w-0 flex-1 truncate text-[0.86rem] font-semibold">{title}</h3>
        {right}
      </div>
      <div className="thin-scroll overflow-x-auto">{children}</div>
    </section>
  );
}

function MiniSelect({label, value, onChange, options}: {label: string; value: string; onChange: (v: string) => void; options: {v: string; l: string}[]}) {
  return (
    <label className="flex shrink-0 items-center gap-2 text-[0.78rem] text-ink-2">
      {label}
      <span className="relative">
        <select value={value} onChange={x => onChange(x.target.value)} className="h-7 appearance-none rounded-md border border-line-strong bg-surface pr-6 pl-2 text-[0.76rem] font-medium text-ink outline-none focus:border-brand">
          {options.map(o => (
            <option key={o.v} value={o.v}>
              {o.l}
            </option>
          ))}
        </select>
        <ChevronDown size={13} className="pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2 text-ink-3" />
      </span>
    </label>
  );
}

const EmptyRow = ({cols, text}: {cols: number; text: string}) => (
  <tr>
    <td colSpan={cols} className="px-3 py-5 text-center text-[0.78rem] text-ink-3">
      {text}
    </td>
  </tr>
);

/** Add / edit dialog for a zone, rack or bin. */
function LayoutEditor({
  target,
  onClose,
  zones,
  racks,
  bins,
  defaultZone,
  defaultRack,
  onZone,
  onRack,
  onBin,
}: {
  target: EditTarget;
  onClose: () => void;
  zones: Zone[];
  racks: Rack[];
  bins: Bin[];
  defaultZone?: string;
  defaultRack?: string;
  onZone: (z: Zone) => void;
  onRack: (r: Rack) => void;
  onBin: (b: Bin) => void;
}) {
  return (
    <Modal open={!!target} onClose={onClose} label={target ? `${target.item ? 'Edit' : 'Add'} ${target.kind}` : 'Edit'} className="max-w-md">
      {target ? <EditorForm key={`${target.kind}-${target.item?.id ?? 'new'}`} target={target} onClose={onClose} {...{zones, racks, bins, defaultZone, defaultRack, onZone, onRack, onBin}} /> : null}
    </Modal>
  );
}

function EditorForm({
  target,
  onClose,
  zones,
  racks,
  bins,
  defaultZone,
  defaultRack,
  onZone,
  onRack,
  onBin,
}: {
  target: NonNullable<EditTarget>;
  onClose: () => void;
  zones: Zone[];
  racks: Rack[];
  bins: Bin[];
  defaultZone?: string;
  defaultRack?: string;
  onZone: (z: Zone) => void;
  onRack: (r: Rack) => void;
  onBin: (b: Bin) => void;
}) {
  const nextZoneCode = () => {
    for (let i = 0; i < 26; i++) {
      const c = String.fromCharCode(65 + i);
      if (!zones.some(z => z.code === c)) return c;
    }
    return '';
  };
  const nextCode = (prefix: string, existing: string[]) => {
    for (let n = 1; n < 100; n++) {
      const c = `${prefix}-${String(n).padStart(2, '0')}`;
      if (!existing.includes(c)) return c;
    }
    return `${prefix}-99`;
  };
  const t = target;
  const [f, setF] = useState<Record<string, string>>((): Record<string, string> => {
    if (t.kind === 'zone') return t.item ? {code: t.item.code, name: t.item.name, product: t.item.product, storage: t.item.storage} : {code: nextZoneCode(), name: '', product: '', storage: 'Normal'};
    if (t.kind === 'rack') {
      if (t.item) return {zoneId: t.item.zoneId, code: t.item.code, maxWeight: String(t.item.maxWeight), volume: String(t.item.volume), avail: String(t.item.avail)};
      const zid = defaultZone ?? zones[0]?.id ?? '';
      const z = zones.find(x => x.id === zid);
      return {zoneId: zid, code: z ? nextCode(z.code, racks.map(r => r.code)) : '', maxWeight: '3000', volume: '12', avail: '12'};
    }
    if (t.item) return {rackId: t.item.rackId, code: t.item.code, volume: String(t.item.volume), avail: String(t.item.avail)};
    const rid = defaultRack ?? racks[0]?.id ?? '';
    const r = racks.find(x => x.id === rid);
    return {rackId: rid, code: r ? nextCode(r.code, bins.map(b => b.code)) : '', volume: '4', avail: '4'};
  });
  const [err, setErr] = useState<Errors>({});
  const up = (k: string, v: string) => setF(x => ({...x, [k]: v}));
  const num = (k: string) => Number(f[k]);

  const save = () => {
    const e: Errors = {};
    const code = (f.code ?? '').trim().toUpperCase();
    if (!code) e.code = 'Enter a code.';
    if (t.kind === 'zone') {
      if (zones.some(z => z.code === code && z.id !== t.item?.id)) e.code = 'Zone code already exists.';
      if (!f.name.trim()) e.name = 'Enter the zone name.';
      if (!f.product.trim()) e.product = 'Enter the product type.';
    } else {
      if (t.kind === 'rack') {
        if (!f.zoneId) e.zoneId = 'Select a zone.';
        if (racks.some(r => r.code === code && r.id !== t.item?.id)) e.code = 'Rack code already exists.';
        if (!(num('maxWeight') > 0)) e.maxWeight = 'Enter a weight above 0.';
      } else {
        if (!f.rackId) e.rackId = 'Select a rack.';
        if (bins.some(b => b.code === code && b.id !== t.item?.id)) e.code = 'Bin code already exists.';
      }
      if (!(num('volume') > 0)) e.volume = 'Enter a volume above 0.';
      if (!(num('avail') >= 0) || num('avail') > num('volume')) e.avail = 'Must be between 0 and the volume.';
    }
    setErr(e);
    if (Object.keys(e).length) return;
    if (t.kind === 'zone') onZone({id: t.item?.id ?? uid('z'), code, name: f.name.trim(), product: f.product.trim(), storage: f.storage as StorageType});
    else if (t.kind === 'rack') {
      const pct = Math.round((num('avail') / num('volume')) * 100);
      onRack({id: t.item?.id ?? uid('r'), code, zoneId: f.zoneId, maxWeight: num('maxWeight'), volume: num('volume'), avail: num('avail'), pct: t.item && t.item.avail === num('avail') && t.item.volume === num('volume') ? t.item.pct : pct});
    } else {
      const pct = Math.round((num('avail') / num('volume')) * 100);
      onBin({id: t.item?.id ?? uid('b'), code, rackId: f.rackId, volume: num('volume'), avail: num('avail'), pct: t.item && t.item.avail === num('avail') && t.item.volume === num('volume') ? t.item.pct : pct});
    }
    toast.success(`${t.kind[0].toUpperCase()}${t.kind.slice(1)} ${t.item ? 'updated' : 'added'}`, code);
    onClose();
  };

  return (
    <form
      className="p-6"
      onSubmit={x => {
        x.preventDefault();
        save();
      }}>
      <h2 className="text-[1.1rem] font-semibold capitalize">
        {t.item ? 'Edit' : 'Add'} {t.kind}
      </h2>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {t.kind === 'rack' ? (
          <Field label="Zone" req err={err.zoneId} className="col-span-2">
            <SelectBox value={f.zoneId} onChange={v => up('zoneId', v)} placeholder="Select zone" options={zones.map(z => ({v: z.id, l: `${z.code} - ${z.name}`}))} err={err.zoneId} />
          </Field>
        ) : null}
        {t.kind === 'bin' ? (
          <Field label="Rack" req err={err.rackId} className="col-span-2">
            <SelectBox value={f.rackId} onChange={v => up('rackId', v)} placeholder="Select rack" options={racks.map(r => ({v: r.id, l: r.code}))} err={err.rackId} />
          </Field>
        ) : null}
        <Field label={`${t.kind[0].toUpperCase()}${t.kind.slice(1)} code`} req err={err.code}>
          <input autoFocus className={inputCls(err.code)} value={f.code} onChange={x => up('code', x.target.value.toUpperCase())} maxLength={10} />
        </Field>
        {t.kind === 'zone' ? (
          <>
            <Field label="Zone name" req err={err.name}>
              <input className={inputCls(err.name)} value={f.name} onChange={x => up('name', x.target.value)} placeholder="e.g., Feed" />
            </Field>
            <Field label="Product type" req err={err.product} className="col-span-2">
              <input className={inputCls(err.product)} value={f.product} onChange={x => up('product', x.target.value)} placeholder="e.g., Feed, Supplements" />
            </Field>
            <Field label="Storage type" req className="col-span-2">
              <div className="grid grid-cols-3 gap-2">
                {(['Normal', 'Cold', 'Special'] as const).map(s => (
                  <button key={s} type="button" onClick={() => up('storage', s)} className={cn('h-9 rounded-lg border text-[0.82rem] font-semibold', f.storage === s ? 'border-brand bg-[#fff1ec] text-brand' : 'border-line-strong text-ink-2')}>
                    {s}
                  </button>
                ))}
              </div>
            </Field>
          </>
        ) : (
          <>
            {t.kind === 'rack' ? (
              <Field label="Max weight (kg)" req err={err.maxWeight}>
                <input className={inputCls(err.maxWeight)} inputMode="numeric" value={f.maxWeight} onChange={x => up('maxWeight', x.target.value.replace(/[^\d.]/g, ''))} />
              </Field>
            ) : (
              <span />
            )}
            <Field label="Volume (m³)" req err={err.volume}>
              <input className={inputCls(err.volume)} inputMode="decimal" value={f.volume} onChange={x => up('volume', x.target.value.replace(/[^\d.]/g, ''))} />
            </Field>
            <Field label="Available space (m³)" req err={err.avail}>
              <input className={inputCls(err.avail)} inputMode="decimal" value={f.avail} onChange={x => up('avail', x.target.value.replace(/[^\d.]/g, ''))} />
            </Field>
          </>
        )}
      </div>
      {t.kind !== 'zone' ? (
        <p className="mt-2 text-[0.72rem] text-ink-3">
          {t.kind === 'rack' ? `Zone: ${zones.find(z => z.id === f.zoneId)?.code ?? '—'}` : `Rack: ${racks.find(r => r.id === f.rackId)?.code ?? '—'}`}
        </p>
      ) : null}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="h-10 rounded-lg border border-line px-4 text-[0.86rem] font-semibold text-ink-2 hover:bg-muted">
          Cancel
        </button>
        <button type="submit" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-gradient-to-b from-[#ff4a12] to-[#f03000] px-5 text-[0.86rem] font-semibold text-white hover:brightness-105">
          <Check size={16} /> {t.item ? 'Save changes' : `Add ${t.kind}`}
        </button>
      </div>
    </form>
  );
}

// ── Step 4: Team ────────────────────────────────────────────────────────────
const SHIFTS = ['General', 'Morning', 'Evening', 'Night'];

function StepTeam({team, setTeam, e}: {team: Member[]; setTeam: (f: (m: Member[]) => Member[]) => void; e: Errors}) {
  const up = (id: string, k: keyof Member, v: string) => setTeam(l => l.map(m => (m.id === id ? {...m, [k]: v} : m)));
  const roleCount = TEAM_ROLES.map(r => ({r, n: team.filter(m => m.role === r).length})).filter(x => x.n);
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_240px]">
      <SectionCard icon={<Users size={18} />} title="Assign Team" sub="Manager and staff who will operate this warehouse" chip="Mandatory Section">
        {e.team ? <p className="mb-3 rounded-lg bg-red-soft px-3 py-2 text-[0.78rem] font-medium text-red">{e.team}</p> : null}
        <div className="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.8fr)_32px] gap-3 px-1 pb-1.5 text-[0.72rem] font-semibold tracking-wider text-ink-3 uppercase md:grid">
          <span>
            Name <span className="text-red">*</span>
          </span>
          <span>
            Role <span className="text-red">*</span>
          </span>
          <span>
            Phone <span className="text-red">*</span>
          </span>
          <span>Shift</span>
          <span />
        </div>
        <ul className="space-y-2.5">
          {team.map(m => (
            <li key={m.id} className="grid items-start gap-3 rounded-xl bg-surface-2 p-2.5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.8fr)_32px]">
              <div>
                <div className="relative">
                  <User size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
                  <input list="wh-staff" className={cn(inputCls(e[`${m.id}.name`]), 'pl-9')} value={m.name} onChange={x => up(m.id, 'name', x.target.value)} placeholder="Full name" aria-label="Name" />
                </div>
                {e[`${m.id}.name`] ? <span className="mt-1 block text-[0.7rem] text-red">{e[`${m.id}.name`]}</span> : null}
              </div>
              <div>
                <SelectBox value={m.role} onChange={v => up(m.id, 'role', v)} placeholder="Select role" options={TEAM_ROLES} err={e[`${m.id}.role`]} />
                {e[`${m.id}.role`] ? <span className="mt-1 block text-[0.7rem] text-red">{e[`${m.id}.role`]}</span> : null}
              </div>
              <div>
                <input className={inputCls(e[`${m.id}.phone`])} inputMode="numeric" value={m.phone} onChange={x => up(m.id, 'phone', x.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit mobile" aria-label="Phone" />
                {e[`${m.id}.phone`] ? <span className="mt-1 block text-[0.7rem] text-red">{e[`${m.id}.phone`]}</span> : null}
              </div>
              <SelectBox value={m.shift} onChange={v => up(m.id, 'shift', v)} placeholder="Shift" options={SHIFTS} />
              <button type="button" aria-label="Remove member" onClick={() => setTeam(l => l.filter(x => x.id !== m.id))} className="grid size-10 place-items-center rounded-lg text-red hover:bg-red-soft">
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
        <datalist id="wh-staff">
          {WAREHOUSE_MANAGERS.map(n => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <button
          type="button"
          onClick={() => setTeam(l => [...l, {id: uid('m'), name: '', role: l.length ? 'Picker' : 'Warehouse Manager', phone: '', shift: 'General'}])}
          className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-brand px-3 text-[0.82rem] font-semibold text-brand hover:bg-brand-soft">
          <UserPlus size={16} /> Add member
        </button>
      </SectionCard>
      <section className="self-start rounded-2xl border border-line/70 bg-surface p-5 shadow-[0_1px_8px_rgba(16,24,40,0.04)]">
        <h3 className="text-[0.98rem] font-semibold">Team summary</h3>
        <p className="mt-0.5 text-[0.78rem] text-ink-3">{team.length} member(s)</p>
        <ul className="mt-3 space-y-2">
          {roleCount.length ? (
            roleCount.map(x => (
              <li key={x.r} className="flex items-center justify-between rounded-lg bg-surface-2 px-3 py-2 text-[0.8rem]">
                <span className="text-ink-2">{x.r}</span>
                <b>{x.n}</b>
              </li>
            ))
          ) : (
            <li className="text-[0.8rem] text-ink-3">No roles assigned yet.</li>
          )}
        </ul>
      </section>
    </div>
  );
}

// ── Step 5: Activate ────────────────────────────────────────────────────────
function StepActivate({
  basic: b,
  uploads,
  service,
  zones,
  racks,
  bins,
  team,
  confirm,
  setConfirm,
  e,
  onEdit,
}: {
  basic: Basic;
  uploads: Upload[];
  service: Service;
  zones: Zone[];
  racks: Rack[];
  bins: Bin[];
  team: Member[];
  confirm: boolean;
  setConfirm: (v: boolean) => void;
  e: Errors;
  onEdit: (i: number) => void;
}) {
  const days = DAY_OPTS.find(o => o.v === service.days)?.label ?? '—';
  const Row = ({k, v}: {k: string; v: ReactNode}) => (
    <div className="flex justify-between gap-3 py-1.5 text-[0.8rem]">
      <dt className="shrink-0 text-ink-3">{k}</dt>
      <dd className="min-w-0 text-right font-medium break-words">{v || '—'}</dd>
    </div>
  );
  const Card = ({i, icon, title, children}: {i: number; icon: ReactNode; title: string; children: ReactNode}) => (
    <section className="rounded-2xl border border-line/70 bg-surface p-4 shadow-[0_1px_8px_rgba(16,24,40,0.04)]">
      <div className="mb-2 flex items-center gap-2.5">
        <span className="grid size-8 place-items-center rounded-lg bg-[#ffe6dc] text-brand">{icon}</span>
        <h3 className="flex-1 text-[0.95rem] font-semibold">{title}</h3>
        <button type="button" onClick={() => onEdit(i)} className="inline-flex items-center gap-1 text-[0.76rem] font-semibold text-brand hover:underline">
          <Pencil size={13} /> Edit
        </button>
      </div>
      <dl className="divide-y divide-line">{children}</dl>
    </section>
  );
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-2xl border border-[#cfe9db] bg-[#e9f6ef] px-5 py-4 dark:border-green/30 dark:bg-green-soft">
        <span className="grid size-10 place-items-center rounded-full bg-[#13795b] text-white">
          <CircleCheck size={20} />
        </span>
        <div>
          <p className="font-semibold">Review &amp; activate {b.name || 'warehouse'}</p>
          <p className="text-[0.8rem] text-ink-2">Check every section below. Once activated, the warehouse appears in All Warehouses and can receive stock.</p>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card i={0} icon={<Store size={16} />} title="Basic Details">
          <Row k="Warehouse" v={`${b.name} (${b.code})`} />
          <Row k="Type" v={b.type} />
          <Row k="Manager" v={`${b.manager} · ${b.phone}`} />
          <Row k="Capacity" v={b.capacity ? `${b.capacity} ${b.unit}` : ''} />
          <Row k="Temperature" v={b.temp} />
          <Row k="GST / Bank" v={`${b.gst} · ${b.account ? `A/c ••${b.account.slice(-4)}` : ''}${b.ifsc ? ` · ${b.ifsc}` : ''}`} />
          <Row k="Documents" v={uploads.length ? `${uploads.length} file(s): ${[...new Set(uploads.map(u => u.kind))].join(', ')}` : 'None uploaded'} />
          <Row k="Address" v={[b.address, b.city, b.state, b.pin].filter(Boolean).join(', ')} />
        </Card>
        <div className="space-y-4">
          <Card i={1} icon={<MapPin size={16} />} title="Service Area">
            <Row
              k="PIN codes"
              v={
                <span className="flex flex-wrap justify-end gap-1">
                  {service.pins.map(p => (
                    <span key={p} className="rounded-full bg-brand-soft px-2 py-0.5 text-[0.72rem] font-semibold text-brand">
                      {p}
                    </span>
                  ))}
                </span>
              }
            />
            <Row k="Radius" v={`${service.radius} km`} />
            <Row k="Delivery" v={days} />
          </Card>
          <Card i={2} icon={<Layers size={16} />} title="Storage area">
            <Row k="Zones" v={zones.map(z => `${z.code} – ${z.name} (${z.storage})`).join(', ')} />
            <Row k="Racks / Bins" v={`${racks.length} racks · ${bins.length} bins`} />
          </Card>
          <Card i={3} icon={<Users size={16} />} title="Team">
            {team.map(m => (
              <Row key={m.id} k={m.role} v={`${m.name} · ${m.phone}`} />
            ))}
          </Card>
        </div>
      </div>
      <label className={cn('flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-[0.84rem]', e.confirm ? 'border-red bg-red-soft' : 'border-line bg-surface-2')}>
        <input type="checkbox" checked={confirm} onChange={x => setConfirm(x.target.checked)} className="size-4 accent-[var(--brand)]" />
        I confirm the warehouse details, documents and team above are correct.
        <span className="text-red">*</span>
      </label>
    </div>
  );
}
