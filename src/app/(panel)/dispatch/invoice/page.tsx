'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useMemo, useRef, useState, type ReactNode} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Check,
  CircleCheck,
  CircleDollarSign,
  ChevronDown,
  Download,
  Eye,
  FileText,
  GripVertical,
  Package,
  Paperclip,
  Plus,
  Receipt,
  Save,
  Trash2,
  Truck,
  Upload,
  UserRound,
  Zap,
} from 'lucide-react';
import {DR} from '@/components/dispatch/DispatchKit';
import {PCard, PKV, pbtn} from '@/components/pickpack/PickKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {dispatchDocsRepository as repo, type InvoiceData} from '@/repositories/dispatch-docs.repository';
import {INVOICE_STEPS, type GeneratedDoc, type InvoiceDraft, type LineItem} from '@/mocks/dispatch-docs.mock';

export default function InvoiceChallanPage() {
  const {status, data, error, retry} = useResource(repo.invoice);
  if (status === 'error') return <ErrorState error={error} onRetry={retry} />;
  if (!data) return <PageSkeleton />;
  return <Wizard data={data} />;
}

const money = (n: number) => n.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const size = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(b / 1024))}KB`);
const prettyDate = (iso: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'}) : '—');
const MAX_FILE = 10 * 1024 * 1024;

type Kind = GeneratedDoc['kind'];
type Totals = {subtotal: number; tax: number; total: number; byRate: {rate: number; taxable: number; tax: number}[]};
function totalsOf(items: LineItem[]): Totals {
  const map = new Map<number, number>();
  for (const i of items) map.set(i.gst, (map.get(i.gst) ?? 0) + (i.qty || 0) * (i.price || 0));
  const byRate = [...map.entries()].sort((a, b) => a[0] - b[0]).map(([rate, taxable]) => ({rate, taxable, tax: Math.round(taxable * rate) / 100}));
  const subtotal = byRate.reduce((s, r) => s + r.taxable, 0);
  const tax = byRate.reduce((s, r) => s + r.tax, 0);
  return {subtotal, tax, total: subtotal + tax, byRate};
}

const field = 'h-11 w-full min-w-0 rounded-xl border border-line bg-surface px-3.5 text-[0.88rem] outline-none focus:border-brand';
function F({label, req, children, err}: {label: string; req?: boolean; children: ReactNode; err?: string}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-[0.8rem] text-ink-2">
        {label} {req ? <span className="text-red">*</span> : null}
      </span>
      {children}
      {err ? <span className="mt-1 block text-[0.74rem] text-red">{err}</span> : null}
    </label>
  );
}
function Sel({value, options, onChange, label}: {value: string; options: readonly string[]; onChange: (v: string) => void; label: string}) {
  return (
    <span className="relative block">
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className={cn(field, 'appearance-none pr-9')}>
        {options.map(o => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
    </span>
  );
}

function Wizard({data}: {data: InvoiceData}) {
  const router = useRouter();
  const [d, setD] = useState<InvoiceDraft>(data.draft);
  const [tab, setTab] = useState<Kind>('Invoice');
  const [busy, setBusy] = useState<string | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [adding, setAdding] = useState(false);
  const [viewDoc, setViewDoc] = useState<GeneratedDoc | null>(null);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof InvoiceDraft>(k: K, v: InvoiceDraft[K]) => setD(s => ({...s, [k]: v}));
  const t = useMemo(() => totalsOf(d.items), [d.items]);
  const consignee = data.consignees.find(c => c.id === d.consignee) ?? data.consignees[0];
  const step = d.step;

  const setItem = (id: string, patch: Partial<LineItem>) => set('items', d.items.map(i => (i.id === id ? {...i, ...patch} : i)));
  const removeItem = (id: string) => {
    const it = d.items.find(i => i.id === id);
    set(
      'items',
      d.items.filter(i => i.id !== id),
    );
    toast.info('Line item removed', it?.product);
  };

  /** Validates the fields of the given steps (4 = Review checks everything). */
  const validate = (...steps: number[]) => {
    const has = (n: number) => steps.includes(n) || steps.includes(4);
    const e: Record<string, string> = {};
    if (has(0)) {
      if (!/^INV-\d{2}-\d{2}-\d{3,}$/.test(d.invoiceNo.trim())) e.invoiceNo = 'Format INV-YY-MM-NNNN';
      if (!d.invoiceDate) e.invoiceDate = 'Required';
      if (!d.dispatchDate) e.dispatchDate = 'Required';
      else if (d.invoiceDate && d.dispatchDate < d.invoiceDate) e.dispatchDate = 'Cannot be before invoice date';
      if (!/^[A-Z]{2}\s?\d{1,2}\s?[A-Z]{1,3}\s?\d{4}$/i.test(d.vehicle.trim())) e.vehicle = 'e.g. AP 39 UB 4402';
    }
    if (has(1) || has(2)) {
      if (!d.items.length) e.items = 'Add at least one line item.';
      else if (d.items.some(i => !(i.qty > 0) || !(i.price > 0))) e.items = 'Every line item needs a quantity and unit price above 0.';
    }
    if (has(3)) {
      if (!d.transporter) e.transporter = 'Required';
      if (!(d.distanceKm > 0)) e.distanceKm = 'Enter distance in km';
    }
    setErrs(e);
    return Object.keys(e).length === 0;
  };

  const goto = (s: number) => {
    if (s > step && !validate(step)) return toast.error('Check the highlighted fields', `Complete “${INVOICE_STEPS[step]}” first.`);
    setErrs({});
    set('step', s);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const saveDraft = async (quiet = false) => {
    setBusy('save');
    try {
      const saved = await repo.saveDraft(d);
      setD(saved);
      if (!quiet) toast.success('Draft saved', `${d.invoiceNo} · ${INVOICE_STEPS[d.step]} · ${saved.savedAt}`);
    } catch (e) {
      toast.error('Could not save draft', (e as Error).message);
    }
    setBusy(null);
  };

  const next = async () => {
    if (step < INVOICE_STEPS.length - 1) return goto(step + 1);
    if (!validate(4)) return toast.error('Review incomplete', 'Fix the highlighted fields before continuing.');
    setBusy('next');
    await repo.saveDraft(d);
    toast.success('Documents ready', `${data.shipment} moved to Logistics Assignment.`);
    router.push(DR.logistics);
  };

  const generate = async (kind: Kind) => {
    if (!validate(0, 1, ...(kind === 'E-way Bill' ? [3] : []))) return toast.error(`Cannot generate ${kind}`, 'Complete the required fields first.');
    setBusy(kind);
    try {
      const doc = await repo.generate(kind, d);
      setD(s => ({...s, generated: [...s.generated, doc], ewbNo: kind === 'E-way Bill' ? doc.name.replace(/^EwayBill_|\.pdf$/g, '') : s.ewbNo}));
      setTab(kind);
      toast.success(`${kind} generated`, doc.name);
    } catch (e) {
      toast.error(`Could not generate ${kind}`, (e as Error).message);
    }
    setBusy(null);
  };

  const addFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const ok: InvoiceDraft['supporting'] = [];
    for (const f of Array.from(files)) {
      if (!/\.(pdf|jpe?g|png)$/i.test(f.name)) toast.error('Unsupported file', `${f.name} — only PDF, JPG or PNG.`);
      else if (f.size > MAX_FILE) toast.error('File too large', `${f.name} is over 10 MB.`);
      else if (d.supporting.some(s => s.name === f.name)) toast.info('Already attached', f.name);
      else ok.push({id: `sd${Date.now()}${Math.random().toString(36).slice(2, 6)}`, name: f.name, size: f.size});
    }
    if (ok.length) {
      set('supporting', [...d.supporting, ...ok]);
      toast.success(`${ok.length} file${ok.length > 1 ? 's' : ''} attached`, ok.map(o => o.name).join(', '));
    }
  };

  const importCsv = async (f?: File) => {
    if (!f) return;
    const text = await f.text();
    const added: LineItem[] = [];
    for (const line of text.split(/\r?\n/)) {
      const [sku, qty] = line.split(',').map(x => x.trim());
      const c = data.catalog.find(x => x.sku.toLowerCase() === sku?.toLowerCase());
      const q = Number(qty);
      if (c && q > 0 && !d.items.some(i => i.sku === c.sku) && !added.some(i => i.sku === c.sku)) added.push({id: `li${Date.now()}${added.length}`, ...c, qty: q});
    }
    if (!added.length) return toast.error('Nothing imported', 'Use a CSV with “SKU,Qty” rows for SKUs not already listed.');
    set('items', [...d.items, ...added]);
    toast.success(`${added.length} item${added.length > 1 ? 's' : ''} imported`, added.map(a => a.product).join(', '));
  };

  const show = {
    billing: step === 0 || step === 2,
    parties: step === 0 || step === 2,
    items: step === 1 || step === 2,
    tax: step === 2,
    support: step === 1 || step === 2,
    eway: step === 3,
    review: step === 4,
  };

  return (
    <div className="space-y-5 pb-2">
      <div className="space-y-1.5">
        <Link href={DR.dashboard} className="inline-flex items-center gap-2 text-[0.76rem] font-semibold tracking-wider text-ink-2 uppercase hover:text-brand">
          <ArrowLeft size={14} /> Back to Dispatch &amp; Delivery
        </Link>
        <h1 className="text-[clamp(1.5rem,2.4vw,1.85rem)] leading-tight font-bold tracking-tight">07.06 Invoice, Challan &amp; E-way Bill</h1>
        <p className="flex flex-wrap items-center gap-2 text-[0.88rem] text-ink-2">
          Prepare billing and statutory documents for dispatch <span>•</span> Shipment: <span className="rounded-md border border-line bg-surface px-2 py-0.5 text-[0.8rem] font-semibold text-ink">{data.shipment}</span>
          {d.savedAt ? <span className="text-[0.76rem] text-ink-3">· Draft saved {d.savedAt}</span> : null}
        </p>
      </div>

      {/* Stepper */}
      <nav aria-label="Invoice steps" className="flex items-center gap-2 overflow-x-auto rounded-[18px] border border-line bg-surface px-5 py-3.5 shadow-card">
        {INVOICE_STEPS.map((s, i) => (
          <span key={s} className={cn('flex items-center gap-2', i < INVOICE_STEPS.length - 1 && 'min-w-0 flex-1')}>
            <button type="button" onClick={() => goto(i)} aria-current={i === step ? 'step' : undefined} className="flex shrink-0 items-center gap-2 rounded-lg py-1 pr-1">
              <span className={cn('grid size-6 place-items-center rounded-full text-[0.74rem] font-bold', i < step ? 'bg-brand text-white' : i === step ? 'bg-brand text-white ring-4 ring-orange-soft' : 'border border-line-strong text-ink-2')}>
                {i < step ? <Check size={13} strokeWidth={3} /> : i + 1}
              </span>
              <span className={cn('text-[0.84rem] whitespace-nowrap', i <= step ? 'font-semibold text-ink' : 'text-ink-2')}>{s}</span>
            </button>
            {i < INVOICE_STEPS.length - 1 ? <span className={cn('h-0.5 min-w-4 flex-1 rounded', i < step ? 'bg-brand' : 'bg-line')} /> : null}
          </span>
        ))}
      </nav>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <div className="min-w-0 space-y-5">
          {show.billing ? (
            <PCard
              title={
                <span className="flex items-center gap-2">
                  <FileText size={17} className="text-brand" /> Invoice &amp; Billing Details
                </span>
              }>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <F label="Document Type" req>
                  <Sel label="Document Type" value={d.docType} options={data.options.docTypes} onChange={v => set('docType', v)} />
                </F>
                <F label="Invoice No." req err={errs.invoiceNo}>
                  <input value={d.invoiceNo} onChange={e => set('invoiceNo', e.target.value.toUpperCase())} className={cn(field, errs.invoiceNo && 'border-red')} />
                </F>
                <F label="Invoice Date" req err={errs.invoiceDate}>
                  <input type="date" value={d.invoiceDate} onChange={e => set('invoiceDate', e.target.value)} className={cn(field, errs.invoiceDate && 'border-red')} />
                </F>
                <F label="Payment Terms">
                  <Sel label="Payment Terms" value={d.terms} options={data.options.terms} onChange={v => set('terms', v)} />
                </F>
              </div>
            </PCard>
          ) : null}

          {show.parties ? (
            <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <PCard
                title={
                  <span className="flex items-center gap-2">
                    <UserRound size={17} className="text-brand" /> Consignee <span className="text-[0.84rem] font-normal text-ink-2">(Bill To / Ship To)</span>
                  </span>
                }>
                <div className="relative rounded-xl border border-line p-3.5 hover:border-brand">
                  <p className="pr-6 text-[0.88rem] font-semibold">{consignee.name}</p>
                  {consignee.lines.map(l => (
                    <p key={l} className="pr-6 text-[0.78rem] leading-relaxed text-ink-2">
                      {l}
                    </p>
                  ))}
                  <ChevronDown size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
                  <select aria-label="Consignee" value={d.consignee} onChange={e => set('consignee', e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
                    {data.consignees.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </PCard>
              <PCard
                title={
                  <span className="flex items-center gap-2">
                    <Truck size={17} className="text-brand" /> Vehicle &amp; Dispatch Details
                  </span>
                }>
                <div className="grid grid-cols-3 gap-2.5">
                  <F label="Vehicle No." req err={errs.vehicle}>
                    <input value={d.vehicle} onChange={e => set('vehicle', e.target.value.toUpperCase())} className={cn(field, 'px-2.5', errs.vehicle && 'border-red')} />
                  </F>
                  <F label="Driver">
                    <Sel label="Driver" value={d.driver} options={data.options.drivers} onChange={v => set('driver', v)} />
                  </F>
                  <F label="Dispatch Date" req err={errs.dispatchDate}>
                    <input type="date" value={d.dispatchDate} onChange={e => set('dispatchDate', e.target.value)} className={cn(field, 'px-2.5', errs.dispatchDate && 'border-red')} />
                  </F>
                </div>
              </PCard>
            </div>
          ) : null}

          {show.items ? (
            <PCard
              className="px-0 pb-1"
              title={
                <span className="flex items-center gap-2 pl-5">
                  <Package size={17} className="text-brand" /> Line Items
                </span>
              }
              action={
                <span className="flex gap-2 pr-5">
                  <button type="button" onClick={() => setAdding(true)} className={pbtn('outline-orange', 'h-9 bg-orange-soft px-3.5 text-[0.84rem]')}>
                    <Plus size={15} /> Add Item
                  </button>
                  <button type="button" onClick={() => importRef.current?.click()} className={pbtn('white', 'h-9 px-3.5 text-[0.84rem]')}>
                    <Upload size={15} /> Import
                  </button>
                  <input
                    ref={importRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={e => {
                      void importCsv(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </span>
              }>
              {errs.items ? <p className="px-5 pb-2 text-[0.8rem] text-red">{errs.items}</p> : null}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-[0.84rem]">
                  <thead className="bg-table-head text-left text-[0.68rem] font-semibold tracking-wide text-ink-2 uppercase">
                    <tr>
                      <th className="py-3 pl-5">#</th>
                      <th className="py-3 pl-2">Product</th>
                      <th className="py-3">SKU Code</th>
                      <th className="py-3 text-center">Qty</th>
                      <th className="py-3 pl-2">UOM</th>
                      <th className="py-3 text-right">Unit Price (₹)</th>
                      <th className="py-3 pl-3">Tax</th>
                      <th className="py-3 text-right">Amount (₹)</th>
                      <th className="py-3 pr-4" aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {d.items.map((it, n) => (
                      <tr key={it.id} className="group border-t border-line">
                        <td className="py-3.5 pl-3">
                          <span className="flex items-center gap-1 text-ink-2">
                            <GripVertical size={13} className="text-ink-3" /> {n + 1}
                          </span>
                        </td>
                        <td className="max-w-[170px] py-3.5 pl-2">
                          <p className="font-semibold">{it.product}</p>
                          <p className="text-[0.76rem] text-ink-2">{it.desc}</p>
                        </td>
                        <td className="py-3.5">
                          <span className="inline-block max-w-[52px] rounded-md bg-blue-soft px-1.5 py-0.5 text-[0.74rem] font-semibold break-all text-[#2f5bd3]">{it.sku}</span>
                        </td>
                        <td className="py-3.5 text-center">
                          <input
                            aria-label={`${it.product} quantity`}
                            type="number"
                            min={1}
                            value={it.qty || ''}
                            onChange={e => setItem(it.id, {qty: Math.max(0, Math.floor(Number(e.target.value)))})}
                            className={cn('h-9 w-16 rounded-lg border border-transparent bg-transparent text-center font-semibold outline-none hover:border-line focus:border-brand', !(it.qty > 0) && 'border-red')}
                          />
                        </td>
                        <td className="py-3.5 pl-2 text-ink-2">{it.uom}</td>
                        <td className="py-3.5 text-right">
                          <input
                            aria-label={`${it.product} unit price`}
                            type="number"
                            min={0}
                            step="0.01"
                            value={it.price || ''}
                            onChange={e => setItem(it.id, {price: Math.max(0, Number(e.target.value))})}
                            className={cn('h-9 w-24 rounded-lg border border-transparent bg-transparent px-1.5 text-right outline-none hover:border-line focus:border-brand', !(it.price > 0) && 'border-red')}
                          />
                        </td>
                        <td className="py-3.5 pl-3 leading-tight text-ink-2">
                          GST
                          <br />
                          {it.gst}%
                        </td>
                        <td className="py-3.5 text-right font-bold">{money(it.qty * it.price)}</td>
                        <td className="py-3.5 pr-3 pl-1">
                          <button type="button" aria-label={`Remove ${it.product}`} onClick={() => removeItem(it.id)} className="grid size-7 place-items-center rounded-lg text-ink-3 hover:bg-red-soft hover:text-red">
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {!d.items.length ? (
                      <tr>
                        <td colSpan={9} className="border-t border-line py-8 text-center text-ink-2">
                          No line items — use Add Item or Import.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </PCard>
          ) : null}

          {show.tax ? (
            <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <PCard
                title={
                  <span className="flex items-center gap-2">
                    <CircleDollarSign size={17} className="text-brand" /> Tax Summary
                  </span>
                }>
                <TaxTable t={t} />
              </PCard>
              <PCard
                className="flex flex-col"
                title={
                  <span className="flex items-center gap-2">
                    <Calculator size={17} className="text-brand" /> Totals
                  </span>
                }>
                <div className="flex flex-1 flex-col">
                  <PKV k="Subtotal (₹)" v={money(t.subtotal)} className="py-1" />
                  <PKV k="Total Tax (₹)" v={money(t.tax)} className="py-1" />
                  <div className="mt-auto flex items-center justify-between rounded-xl bg-orange-soft px-3.5 py-3.5">
                    <span className="text-[0.84rem] font-semibold text-brand">Invoice Total (₹)</span>
                    <span className="text-[1.2rem] font-bold">{money(t.total)}</span>
                  </div>
                </div>
              </PCard>
            </div>
          ) : null}

          {show.eway ? (
            <PCard
              title={
                <span className="flex items-center gap-2">
                  <Zap size={17} className="text-brand" /> E-way Bill Details
                </span>
              }
              sub="Part A & Part B details required to generate the E-way Bill on the GST portal.">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                <F label="Transporter" req err={errs.transporter}>
                  <Sel label="Transporter" value={d.transporter} options={data.options.transporters} onChange={v => set('transporter', v)} />
                </F>
                <F label="Mode of Transport">
                  <Sel label="Mode of Transport" value={d.transportMode} options={data.options.modes} onChange={v => set('transportMode', v)} />
                </F>
                <F label="Approx. Distance (km)" req err={errs.distanceKm}>
                  <input type="number" min={1} value={d.distanceKm || ''} onChange={e => set('distanceKm', Math.max(0, Number(e.target.value)))} className={cn(field, errs.distanceKm && 'border-red')} />
                </F>
                <F label="Vehicle No." req err={errs.vehicle}>
                  <input value={d.vehicle} onChange={e => set('vehicle', e.target.value.toUpperCase())} className={cn(field, errs.vehicle && 'border-red')} />
                </F>
                <F label="Document Value (₹)">
                  <input readOnly value={money(t.total)} className={cn(field, 'bg-muted')} />
                </F>
                <F label="E-way Bill No.">
                  <input readOnly value={d.ewbNo || 'Not generated yet'} className={cn(field, 'bg-muted', !d.ewbNo && 'text-ink-3')} />
                </F>
              </div>
              <p className="mt-3 text-[0.78rem] text-ink-2">Validity: 1 day per 200 km for regular cargo. Use “Generate E-way Bill” below once details are complete.</p>
            </PCard>
          ) : null}

          {show.review ? (
            <PCard
              title={
                <span className="flex items-center gap-2">
                  <CircleCheck size={17} className="text-brand" /> Review &amp; Confirm
                </span>
              }
              sub="Check every detail before handing the shipment over to logistics.">
              <div className="grid gap-x-8 md:grid-cols-2">
                <div className="divide-y divide-line">
                  <PKV k="Document Type" v={d.docType} />
                  <PKV k="Invoice No." v={d.invoiceNo} />
                  <PKV k="Invoice Date" v={prettyDate(d.invoiceDate)} />
                  <PKV k="Payment Terms" v={d.terms} />
                  <PKV k="Consignee" v={consignee.name} />
                </div>
                <div className="divide-y divide-line">
                  <PKV k="Vehicle / Driver" v={`${d.vehicle} · ${d.driver}`} />
                  <PKV k="Dispatch Date" v={prettyDate(d.dispatchDate)} />
                  <PKV k="Transporter" v={`${d.transporter} (${d.transportMode}, ${d.distanceKm} km)`} />
                  <PKV k="E-way Bill" v={d.ewbNo || <span className="text-amber">Not generated</span>} />
                  <PKV k="Line Items" v={`${d.items.length} items · ${d.supporting.length} attachments`} />
                </div>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <TaxTable t={t} />
                <div className="flex flex-col justify-end rounded-xl bg-orange-soft p-4">
                  <PKV k="Subtotal (₹)" v={money(t.subtotal)} className="py-1" />
                  <PKV k="Total Tax (₹)" v={money(t.tax)} className="py-1" />
                  <p className="mt-2 flex items-center justify-between border-t border-brand/20 pt-3">
                    <span className="text-[0.86rem] font-semibold text-brand">Invoice Total (₹)</span>
                    <span className="text-[1.2rem] font-bold">{money(t.total)}</span>
                  </p>
                </div>
              </div>
            </PCard>
          ) : null}

          {show.support ? (
            <PCard
              title={
                <span className="flex items-center gap-2">
                  <Paperclip size={17} className="text-brand" /> Supporting Documents
                </span>
              }
              sub="Upload PO, delivery instruction, or other relevant documents">
              <div className="grid gap-4 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileRef.current?.click()}
                  onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
                  onDragOver={e => {
                    e.preventDefault();
                    setDrag(true);
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={e => {
                    e.preventDefault();
                    setDrag(false);
                    addFiles(e.dataTransfer.files);
                  }}
                  className={cn('flex min-h-[116px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-5 text-center text-[0.84rem] text-ink-2 transition', drag ? 'border-brand bg-orange-soft' : 'border-line')}>
                  <Upload size={22} className="text-ink-3" />
                  <p className="mt-2">
                    Drag &amp; drop files here, or <span className="font-semibold text-brand">Browse Files</span>
                  </p>
                  <p className="mt-1.5 text-[0.72rem] text-ink-3">PDF, JPG, PNG (Max 10 MB each)</p>
                  <input
                    ref={fileRef}
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png"
                    className="hidden"
                    onChange={e => {
                      addFiles(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </div>
                <ul className="space-y-2.5">
                  {d.supporting.map(s => (
                    <li key={s.id} className="flex items-center gap-2.5 rounded-xl border border-line px-3 py-3">
                      <CircleCheck size={18} className="shrink-0 fill-green text-white" />
                      <span className="min-w-0 flex-1 truncate text-[0.84rem] font-semibold" title={s.name}>
                        {s.name} <span className="ml-1 text-[0.74rem] font-normal text-ink-3">({size(s.size)})</span>
                      </span>
                      <button
                        type="button"
                        aria-label={`Delete ${s.name}`}
                        onClick={() => {
                          set(
                            'supporting',
                            d.supporting.filter(x => x.id !== s.id),
                          );
                          toast.info('Attachment removed', s.name);
                        }}
                        className="grid size-7 place-items-center rounded-lg text-ink-3 hover:bg-red-soft hover:text-red">
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                  {!d.supporting.length ? <li className="rounded-xl border border-line px-3 py-6 text-center text-[0.82rem] text-ink-3">No supporting documents attached.</li> : null}
                </ul>
              </div>
            </PCard>
          ) : null}
        </div>

        {/* Right rail */}
        <div className="min-w-0 space-y-5">
          <PCard
            title={
              <span className="flex items-center gap-2">
                <Eye size={17} className="text-brand" /> Document Preview
              </span>
            }>
            <div className="-mt-1 mb-3 grid grid-cols-3 border-b border-line text-[0.84rem]" role="tablist">
              {(['Invoice', 'Challan', 'E-way Bill'] as Kind[]).map(k => (
                <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn('-mb-px border-b-2 py-2', tab === k ? 'border-brand font-semibold text-brand' : 'border-transparent text-ink-2 hover:text-ink')}>
                  {k}
                </button>
              ))}
            </div>
            <DocPreview kind={tab} d={d} t={t} data={data} />
          </PCard>

          <PCard
            title={
              <span className="flex items-center gap-2">
                <Receipt size={17} className="text-brand" /> Generated / Uploaded Documents
              </span>
            }>
            <ul className="space-y-2.5">
              {d.generated.map(g => (
                <li key={g.id} className="flex items-center gap-2 rounded-xl border border-line px-2.5 py-2.5">
                  <CircleCheck size={18} className="shrink-0 fill-green text-white" />
                  <span className="shrink-0 rounded border border-red/30 bg-red-soft px-1 py-0.5 text-[0.6rem] font-bold text-red">PDF</span>
                  <span className="min-w-0 flex-1 truncate text-[0.8rem] font-semibold" title={`${g.name} · ${g.at}`}>
                    {g.name}
                  </span>
                  <span className="shrink-0 text-[0.7rem] text-ink-3">({size(g.size)})</span>
                  <button type="button" aria-label={`Preview ${g.name}`} onClick={() => setViewDoc(g)} className="grid size-6 shrink-0 place-items-center rounded text-ink-2 hover:text-brand">
                    <Eye size={14} />
                  </button>
                  <button type="button" aria-label={`Download ${g.name}`} onClick={() => toast.success('Download started', g.name)} className="grid size-6 shrink-0 place-items-center rounded text-ink-2 hover:text-brand">
                    <Download size={14} />
                  </button>
                </li>
              ))}
              {!d.generated.length ? <li className="py-4 text-center text-[0.82rem] text-ink-3">No documents generated yet.</li> : null}
            </ul>
          </PCard>
        </div>
      </div>

      {/* Footer actions */}
      <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-surface/95 px-4 py-3 shadow-card backdrop-blur">
        <button type="button" onClick={() => goto(Math.max(0, step - 1))} disabled={step === 0} className={pbtn('white', 'h-10 px-4')}>
          <ArrowLeft size={16} /> Back
        </button>
        <span className="flex-1" />
        <button type="button" onClick={() => saveDraft()} disabled={!!busy} className={pbtn('white', 'h-10 px-4')}>
          <Save size={15} /> {busy === 'save' ? 'Saving…' : 'Save Draft'}
        </button>
        <button type="button" onClick={() => generate('Invoice')} disabled={!!busy} className={pbtn('outline-orange', 'h-10 px-3.5')}>
          <FileText size={15} /> {busy === 'Invoice' ? 'Generating…' : 'Generate Invoice'}
        </button>
        <button type="button" onClick={() => generate('Challan')} disabled={!!busy} className={pbtn('outline-orange', 'h-10 px-3.5')}>
          <Receipt size={15} /> {busy === 'Challan' ? 'Generating…' : 'Generate Challan'}
        </button>
        <button type="button" onClick={() => generate('E-way Bill')} disabled={!!busy} className={pbtn('outline-orange', 'h-10 px-3.5')}>
          <Zap size={15} /> {busy === 'E-way Bill' ? 'Generating…' : 'Generate E-way Bill'}
        </button>
        <button type="button" onClick={next} disabled={busy === 'next'} className={pbtn('orange', 'h-10 px-4')}>
          {step === INVOICE_STEPS.length - 1 ? 'Finish' : 'Next'} <ArrowRight size={16} />
        </button>
      </div>

      <AddItemModal
        open={adding}
        onClose={() => setAdding(false)}
        catalog={data.catalog.filter(c => !d.items.some(i => i.sku === c.sku))}
        onAdd={it => {
          set('items', [...d.items, it]);
          setErrs(e => ({...e, items: ''}));
          toast.success('Line item added', `${it.product} × ${it.qty} ${it.uom}`);
        }}
      />
      <Modal open={!!viewDoc} onClose={() => setViewDoc(null)} label="Generated document preview" className="max-w-md">
        {viewDoc ? (
          <>
            <div className="flex items-center gap-3 border-b border-line px-5 py-4">
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-[1rem] font-bold">{viewDoc.name}</h2>
                <p className="text-[0.76rem] text-ink-2">
                  {size(viewDoc.size)} · Generated {viewDoc.at}
                </p>
              </div>
              <ModalClose onClick={() => setViewDoc(null)} />
            </div>
            <div className="max-h-[70vh] overflow-y-auto bg-muted/50 p-4">
              <DocPreview kind={viewDoc.kind} d={d} t={t} data={data} />
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}

function TaxTable({t}: {t: Totals}) {
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <table className="w-full text-[0.84rem]">
        <thead className="bg-table-head text-[0.68rem] font-semibold tracking-wide text-ink-2 uppercase">
          <tr>
            <th className="px-3 py-2.5 text-left">Taxable Value (₹)</th>
            <th className="px-2 py-2.5 text-center">Tax Rate</th>
            <th className="px-3 py-2.5 text-right">Tax Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          {t.byRate.map(r => (
            <tr key={r.rate} className="border-t border-line">
              <td className="px-3 py-2.5">{money(r.taxable)}</td>
              <td className="px-2 py-2.5 text-center">{r.rate}%</td>
              <td className="px-3 py-2.5 text-right">{money(r.tax)}</td>
            </tr>
          ))}
          <tr className="border-t border-line bg-orange-soft font-bold">
            <td className="px-3 py-2.5" colSpan={2}>
              Total Tax
            </td>
            <td className="px-3 py-2.5 text-right">{money(t.tax)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function DocPreview({kind, d, t, data}: {kind: Kind; d: InvoiceDraft; t: Totals; data: InvoiceData}) {
  const c = data.consignees.find(x => x.id === d.consignee) ?? data.consignees[0];
  const suffix = d.invoiceNo.replace(/^INV-/, '');
  const meta: [string, string][] =
    kind === 'Invoice'
      ? [
          ['Invoice No.', d.invoiceNo],
          ['Invoice Date', prettyDate(d.invoiceDate)],
          ['Dispatch Ref.', data.shipment],
        ]
      : kind === 'Challan'
        ? [
            ['Challan No.', `CHL-${suffix}`],
            ['Date', prettyDate(d.dispatchDate)],
            ['Vehicle', d.vehicle],
          ]
        : [
            ['EWB No.', d.ewbNo || 'Pending'],
            ['Doc No.', d.invoiceNo],
            ['Vehicle', d.vehicle],
          ];
  return (
    <div className="rounded-xl border border-line bg-surface p-3.5 text-[0.7rem] leading-relaxed">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[1rem] font-extrabold text-brand italic">FarmX</span>
        <span className="text-[0.8rem] font-bold">{kind === 'Invoice' ? d.docType : kind === 'Challan' ? 'Delivery Challan' : 'E-way Bill'}</span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className="min-w-0 text-ink-2">
          <p className="text-ink-3">From</p>
          <p className="font-semibold text-ink">{data.seller.name}</p>
          <p>{data.seller.address}</p>
          <p>GSTIN: {data.seller.gstin}</p>
        </div>
        <div className="min-w-0 text-right text-ink-2">
          {meta.map(([k, v]) => (
            <p key={k}>
              {k}: <b className="break-all text-ink">{v}</b>
            </p>
          ))}
        </div>
      </div>
      <div className="mt-2 border-t border-line pt-2 text-ink-2">
        <p className="text-ink-3">Bill To / Ship To</p>
        <p className="font-semibold text-ink">{c.name}</p>
        {c.lines.map(l => (
          <p key={l}>{l}</p>
        ))}
        <p>GSTIN: {c.gstin}</p>
      </div>
      {kind === 'E-way Bill' ? (
        <div className="mt-2 space-y-0.5 border-t border-line pt-2">
          {(
            [
              ['Transporter', d.transporter],
              ['Mode', d.transportMode],
              ['Distance', `${d.distanceKm} km`],
              ['Vehicle No.', d.vehicle],
              ['HSN', d.items.map(i => (i.gst === 5 ? '2309' : '2936')).join(', ') || '—'],
              ['Valid Until', d.dispatchDate ? prettyDate(new Date(new Date(`${d.dispatchDate}T00:00:00`).getTime() + 86400000).toISOString().slice(0, 10)) : '—'],
            ] as [string, string][]
          ).map(([k, v]) => (
            <p key={k} className="flex justify-between gap-2">
              <span className="text-ink-2">{k}</span>
              <b>{v}</b>
            </p>
          ))}
        </div>
      ) : (
        <table className="mt-2 w-full">
          <thead className="bg-table-head text-ink-2">
            <tr>
              <th className="px-1 py-1 text-left">#</th>
              <th className="px-1 py-1 text-left">Item Description</th>
              <th className="px-1 py-1 text-right">Qty</th>
              {kind === 'Invoice' ? (
                <>
                  <th className="px-1 py-1 text-right">Unit Price (₹)</th>
                  <th className="px-1 py-1 text-right">Amount (₹)</th>
                </>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {d.items.map((i, n) => (
              <tr key={i.id} className="border-b border-line align-top">
                <td className="px-1 py-1.5">{n + 1}</td>
                <td className="px-1 py-1.5 font-semibold">{i.product}</td>
                <td className="px-1 py-1.5 text-right">
                  {i.qty} {i.uom}
                </td>
                {kind === 'Invoice' ? (
                  <>
                    <td className="px-1 py-1.5 text-right">{money(i.price)}</td>
                    <td className="px-1 py-1.5 text-right">{money(i.qty * i.price)}</td>
                  </>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {kind === 'Invoice' ? (
        <div className="mt-2 space-y-0.5 text-right">
          <p>
            <span className="text-ink-2">Subtotal</span> <b className="ml-4 inline-block min-w-[72px]">{money(t.subtotal)}</b>
          </p>
          <p>
            <span className="text-ink-2">Total Tax</span> <b className="ml-4 inline-block min-w-[72px]">{money(t.tax)}</b>
          </p>
        </div>
      ) : null}
      <p className="mt-2.5 flex items-center justify-between rounded-lg bg-orange-soft px-3 py-2 text-[0.8rem] font-bold">
        <span className="text-brand">{kind === 'Challan' ? 'Total Packages' : kind === 'E-way Bill' ? 'Document Value (₹)' : 'Invoice Total (₹)'}</span>
        {kind === 'Challan' ? d.items.reduce((s, i) => s + (i.qty || 0), 0) : money(t.total)}
      </p>
    </div>
  );
}

function AddItemModal({open, onClose, catalog, onAdd}: {open: boolean; onClose: () => void; catalog: InvoiceData['catalog']; onAdd: (i: LineItem) => void}) {
  const [sku, setSku] = useState('');
  const [qty, setQty] = useState('1');
  const [err, setErr] = useState('');
  const c = catalog.find(x => x.sku === sku) ?? catalog[0];
  const submit = () => {
    const q = Number(qty);
    if (!c) return setErr('Every catalog product is already on this invoice.');
    if (!Number.isInteger(q) || q < 1) return setErr('Quantity must be a whole number above 0.');
    onAdd({id: `li${Date.now()}`, ...c, qty: q});
    setSku('');
    setQty('1');
    setErr('');
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} label="Add line item" className="max-w-md">
      <div className="flex items-center gap-3 border-b border-line px-5 py-4">
        <h2 className="flex-1 text-[1.05rem] font-bold">Add Line Item</h2>
        <ModalClose onClick={onClose} />
      </div>
      <div className="space-y-3.5 p-5">
        {catalog.length ? (
          <>
            <F label="Product" req>
              <span className="relative block">
                <select aria-label="Product" value={c?.sku} onChange={e => setSku(e.target.value)} className={cn(field, 'appearance-none pr-9')}>
                  {catalog.map(x => (
                    <option key={x.sku} value={x.sku}>
                      {x.product} ({x.sku})
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
              </span>
            </F>
            {c ? (
              <p className="rounded-xl bg-muted/60 px-3.5 py-2.5 text-[0.8rem] text-ink-2">
                {c.desc} · ₹ {money(c.price)} / {c.uom.replace(/s$/, '')} · GST {c.gst}%
              </p>
            ) : null}
            <F label={`Quantity${c ? ` (${c.uom})` : ''}`} req>
              <input type="number" min={1} value={qty} onChange={e => setQty(e.target.value)} className={field} />
            </F>
          </>
        ) : (
          <p className="text-[0.86rem] text-ink-2">All catalog products are already on this invoice. Edit quantities in the table instead.</p>
        )}
        {err ? <p className="text-[0.8rem] text-red">{err}</p> : null}
      </div>
      <div className="flex justify-end gap-2.5 border-t border-line px-5 py-4">
        <button type="button" onClick={onClose} className={pbtn('white', 'h-10')}>
          Cancel
        </button>
        <button type="button" onClick={submit} disabled={!catalog.length} className={pbtn('orange', 'h-10')}>
          <Plus size={16} /> Add Item
        </button>
      </div>
    </Modal>
  );
}
