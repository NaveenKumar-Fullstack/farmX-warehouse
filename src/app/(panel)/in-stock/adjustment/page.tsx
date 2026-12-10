'use client';
import {Suspense, useRef, useState, type ChangeEvent, type ReactNode} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import {ArrowDown, ArrowLeftRight, ArrowRight, ArrowUp, Box, CheckCircle2, ChevronDown, Circle, FileText, Info, Loader2, MapPin, Minus, Paperclip, Plus, ScanLine, Search, SlidersHorizontal, Tag, Upload, X} from 'lucide-react';
import {InvBtn, InvCard, InvHeader, Pill} from '@/components/inventory/InvKit';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {getAdjustmentForm, submitAdjustment, type AdjSku} from '@/repositories/inventory-count.repository';
import {toast} from '@/store';

type Att = {id: string; name: string; kind: 'img' | 'pdf'; emoji: string; size: string; url?: string};
const STEPS = [
  {n: 1, title: 'Select SKU', sub: 'Choose item to adjust', icon: Box},
  {n: 2, title: 'Enter Difference', sub: 'Specify adjustment quantity', icon: SlidersHorizontal},
  {n: 3, title: 'Reason & Evidence', sub: 'Provide reason and attachments', icon: FileText},
  {n: 4, title: 'Approval Review', sub: 'Review and submit for approval', icon: CheckCircle2},
];
const signed = (n: number) => (n > 0 ? `+${fmt(n)}` : n < 0 ? `-${fmt(-n)}` : '0');

function Select({value, options, onChange, label}: {value: string; options: string[]; onChange: (v: string) => void; label: string}) {
  return (
    <label className="relative flex h-12 items-center rounded-xl border border-line bg-surface px-3.5 text-[0.9rem]">
      <span className="flex-1">{value || <span className="text-ink-3">Select…</span>}</span>
      <ChevronDown size={16} className="text-ink-3" />
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        <option value="">Select…</option>
        {options.map(o => <option key={o}>{o}</option>)}
      </select>
    </label>
  );
}
const Label = ({children, req}: {children: ReactNode; req?: boolean}) => (
  <p className="mb-2 text-[0.88rem] font-semibold">
    {children} {req ? <span className="text-red">*</span> : null}
  </p>
);

function AdjustmentInner() {
  const router = useRouter();
  const params = useSearchParams();
  const res = useResource(getAdjustmentForm);
  const d = res.data;
  const [step, setStep] = useState(0);
  const [skuCode, setSkuCode] = useState<string | null>(null);
  const [diff, setDiff] = useState<number | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [comments, setComments] = useState<string | null>(null);
  const [atts, setAtts] = useState<Att[] | null>(null);
  const [scan, setScan] = useState('');
  const [browse, setBrowse] = useState(false);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const scanRef = useRef<HTMLInputElement>(null);
  const paramSku = params.get('sku');

  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const sku: AdjSku = d.skus.find(s => s.sku === (skuCode ?? paramSku ?? d.form.sku)) ?? d.skus[0]!;
  const delta = diff ?? d.form.diff;
  const r = reason ?? d.form.reason;
  const cat = category ?? d.form.category;
  const text = comments ?? d.form.comments;
  const files: Att[] = atts ?? d.form.attachments;
  const after = sku.qty + delta;
  const pct = sku.qty ? ((delta / sku.qty) * 100).toFixed(2) : '0';
  const dir = delta < 0 ? 'down' : delta > 0 ? 'up' : 'none';

  const pickSku = (s: AdjSku) => {
    setSkuCode(s.sku);
    setDiff(0);
    setStep(1);
    setSubmitted(null);
    toast.info('SKU selected', `${s.name} · ${s.sku}`);
  };
  const doScan = () => {
    const code = scan.trim().toUpperCase();
    if (!code) return scanRef.current?.focus();
    const hit = d.skus.find(s => s.sku === code || s.batch === code || s.name.toUpperCase().includes(code));
    if (!hit) return toast.error('SKU not found', `No item matches “${scan.trim()}”.`);
    pickSku(hit);
    setScan('');
  };
  const changeDiff = (v: number) => {
    setDiff(Math.max(-sku.qty, Math.round(v)));
    setStep(s => Math.max(s, 1));
  };
  const addFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const list = [...(e.target.files ?? [])];
    const big = list.filter(f => f.size > 10 * 1024 * 1024);
    if (big.length) toast.error('File too large', `${big.map(f => f.name).join(', ')} exceeds 10 MB.`);
    const ok = list.filter(f => f.size <= 10 * 1024 * 1024);
    if (ok.length) {
      setAtts([...files, ...ok.map((f, i) => ({id: `f${Date.now()}${i}`, name: f.name, kind: f.type.startsWith('image/') ? ('img' as const) : ('pdf' as const), emoji: '🖼️', size: `${(f.size / 1024 / 1024).toFixed(1)} MB`, url: f.type.startsWith('image/') ? URL.createObjectURL(f) : undefined}))]);
      setStep(s => Math.max(s, 2));
      toast.success('Attachment added', `${ok.length} file(s) uploaded.`);
    }
    e.target.value = '';
  };
  const submit = async () => {
    const errs: string[] = [];
    if (delta === 0) errs.push('Enter an adjustment difference.');
    if (after < 0) errs.push('New quantity cannot be negative.');
    if (!r) errs.push('Select a reason.');
    if (text.trim().length < 10) errs.push('Add comments (min 10 characters).');
    setErrors(errs);
    if (errs.length) return toast.error('Please fix the form', errs[0]);
    setBusy(true);
    try {
      const out = await submitAdjustment({sku: sku.sku, diff: delta, reason: r, category: cat, comments: text, files: files.map(f => f.name)});
      setSubmitted(out.id);
      setStep(3);
      toast.success('Adjustment submitted', `${out.id} sent to the Warehouse Manager for approval.`);
    } catch (e) {
      toast.error('Submit failed', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const list = d.skus.filter(s => `${s.name} ${s.sku} ${s.location}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="rise space-y-5">
      <InvHeader
        crumbs={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Stock Adjustment Request'}]}
        icon={<Box size={22} />}
        title="03.14 Stock Adjustment Request"
        subtitle="Create and approve an inventory adjustment to correct stock quantity for a specific SKU."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((s, i) => {
          const on = step === i;
          const done = step > i;
          return (
            <button key={s.n} type="button" onClick={() => setStep(i)} aria-current={on ? 'step' : undefined} className={cn('flex items-center gap-3 rounded-2xl border bg-surface p-4 text-left shadow-card transition', on ? 'border-brand bg-[#fffaf6] dark:bg-orange-soft' : 'border-line hover:border-brand/50')}>
              <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', on ? 'bg-orange-soft text-brand' : done ? 'bg-green-soft text-green' : 'bg-surface-2 text-ink-2')}>{done ? <CheckCircle2 size={18} /> : <s.icon size={18} />}</span>
              <span className="min-w-0">
                <span className={cn('block text-[0.88rem] font-semibold', on && 'text-brand')}>{s.n} {s.title}</span>
                <span className="block truncate text-[0.78rem] text-ink-2">{s.sub}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_316px]">
        <InvCard bodyClass="p-6">
          <h2 className="text-[1.15rem] font-semibold">Stock Adjustment Details</h2>
          <p className="text-[0.86rem] text-ink-2">Adjust the stock quantity for the selected SKU and provide justification.</p>

          <div className="mt-6">
            <Label>Barcode / Scanner Input</Label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex h-12 min-w-[240px] flex-1 items-center gap-3 rounded-xl border border-line px-3.5 focus-within:border-brand">
                <ScanLine size={16} className="text-ink-3" />
                <input ref={scanRef} value={scan} onChange={e => setScan(e.target.value)} onKeyDown={e => e.key === 'Enter' && doScan()} placeholder="Scan item barcode…" className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none" />
                <button type="button" aria-label="Scan" onClick={doScan} className="text-brand"><ScanLine size={17} /></button>
              </label>
              <span className="text-[0.84rem] text-ink-3">or</span>
              <InvBtn className="h-12" onClick={() => setBrowse(true)}>
                <Search size={16} /> Browse SKU
              </InvBtn>
            </div>
          </div>

          <div className="mt-6">
            <Label>Selected SKU</Label>
            <div className="relative flex items-center gap-4 overflow-hidden rounded-2xl border border-line bg-[linear-gradient(90deg,var(--surface)_40%,#fdeee2)] p-4 dark:bg-none dark:bg-surface-2">
              <span className="grid size-16 shrink-0 place-items-center rounded-xl bg-[linear-gradient(160deg,#fde6d6,#f2c9ad)] text-4xl dark:bg-none dark:bg-orange-soft">{sku.emoji}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{sku.name}</p>
                <p className="text-[0.84rem] text-ink-2">SKU: {sku.sku}</p>
                <div className="mt-2 flex flex-wrap gap-2 text-[0.78rem]">
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-1"><MapPin size={12} className="text-brand" />{sku.location}</span>
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-1"><Box size={12} />Batch: {sku.batch}</span>
                </div>
              </div>
              <div className="hidden gap-1.5 sm:flex" aria-hidden>
                <span className="mt-4 h-7 w-7 rounded-md bg-[#f9d3b6]" />
                <span className="h-11 w-9 rounded-md bg-[#f6c6a2]" />
              </div>
            </div>
          </div>

          <div className="mt-6">
            <Label req>Quantity Adjustment</Label>
            <div className="grid gap-3 md:grid-cols-[1fr_1.4fr_1fr]">
              <div className="rounded-2xl border border-line p-3.5">
                <p className="flex items-start gap-2 text-[0.8rem]"><Box size={14} className="mt-0.5 text-ink-3" /><span>Current Quantity<br /><span className="text-ink-3">(Before)</span></span></p>
                <p className="mt-5 text-[1.3rem] font-bold">{fmt(sku.qty)} <span className="text-[0.84rem] font-normal text-ink-2">{sku.uom}</span></p>
              </div>
              <div className="rounded-2xl border border-line p-3.5">
                <p className="flex items-center gap-2 text-[0.84rem] font-medium"><ArrowLeftRight size={14} className="text-brand" />Adjustment Difference</p>
                <div className="mt-3 flex h-10 w-full max-w-[160px] items-center rounded-lg border border-line">
                  <button type="button" aria-label="Decrease" onClick={() => changeDiff(delta - 100)} className="grid h-full w-9 place-items-center hover:text-brand"><Minus size={14} /></button>
                  <input aria-label="Adjustment difference" inputMode="numeric" value={signed(delta)} onChange={e => changeDiff(Number(e.target.value.replace(/[^\d-]/g, '')) || 0)} className="w-0 min-w-0 flex-1 bg-transparent text-center font-semibold outline-none" />
                  <button type="button" aria-label="Increase" onClick={() => changeDiff(delta + 100)} className="grid h-full w-9 place-items-center hover:text-brand"><Plus size={14} /></button>
                </div>
                <span className={cn('mt-3 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[0.76rem] font-semibold', dir === 'down' ? 'border-[#f6c8a5] bg-orange-soft text-brand' : dir === 'up' ? 'border-green/30 bg-green-soft text-green' : 'border-line bg-surface-2 text-ink-2')}>
                  {dir === 'down' ? <><ArrowDown size={12} /> Decrease (Stock Out)</> : dir === 'up' ? <><ArrowUp size={12} /> Increase (Stock In)</> : 'No change'}
                </span>
              </div>
              <div className="rounded-2xl border border-[#f6d9bf] bg-[#fff8f1] p-3.5 dark:border-line dark:bg-orange-soft">
                <p className="flex items-start gap-2 text-[0.8rem]"><Box size={14} className="mt-0.5 text-brand" /><span>New Quantity<br /><span className="text-ink-3">(After)</span></span></p>
                <p className={cn('mt-5 text-[1.3rem] font-bold', after < 0 && 'text-red')}>{fmt(after)} <span className="text-[0.84rem] font-normal text-ink-2">{sku.uom}</span></p>
              </div>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div>
              <Label req>Reason</Label>
              <Select label="Reason" value={r} options={d.form.reasons} onChange={v => (setReason(v), setStep(s => Math.max(s, 2)))} />
            </div>
            <div>
              <Label>Reason Category</Label>
              <Select label="Reason Category" value={cat} options={d.form.categories} onChange={setCategory} />
            </div>
          </div>

          <div className="mt-6">
            <Label>Comments</Label>
            <div className="rounded-xl border border-line p-3.5 focus-within:border-brand">
              <textarea rows={3} value={text} onChange={e => (setComments(e.target.value.slice(0, 500)), setStep(s => Math.max(s, 2)))} placeholder="Explain why this adjustment is needed…" className="w-full resize-none bg-transparent text-[0.9rem] leading-relaxed outline-none" />
              <p className="text-right text-[0.74rem] text-ink-3">{text.length} / 500</p>
            </div>
          </div>

          <div className="mt-6">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-[0.88rem] font-semibold"><Paperclip size={14} /> Evidence / Attachments</p>
              <p className="text-[0.78rem] text-ink-2">Upload photos, inspection reports, or related documents.</p>
            </div>
            <input ref={fileRef} type="file" multiple accept="image/*,.pdf,.doc,.docx,.xlsx" hidden onChange={addFiles} />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {files.map(a => (
                <div key={a.id} className="relative h-24 overflow-hidden rounded-xl border border-line">
                  {a.kind === 'img' ? (
                    a.url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={a.url} alt={a.name} className="size-full object-cover" />
                    ) : (
                      <span className="grid size-full place-items-center bg-[linear-gradient(160deg,#e9e4dc,#cfc6b8)] text-4xl dark:bg-none dark:bg-surface-2">{a.emoji}</span>
                    )
                  ) : (
                    <span className="flex size-full items-center gap-3 p-3">
                      <span className="grid size-9 place-items-center rounded-lg bg-red-soft text-[0.68rem] font-bold text-red">PDF</span>
                      <span className="min-w-0"><span className="block truncate text-[0.82rem] font-semibold">{a.name}</span><span className="text-[0.74rem] text-ink-3">{a.size}</span></span>
                    </span>
                  )}
                  <button type="button" aria-label={`Remove ${a.name}`} onClick={() => setAtts(files.filter(x => x.id !== a.id))} className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-white text-ink shadow"><X size={11} strokeWidth={3} /></button>
                </div>
              ))}
              <button type="button" onClick={() => fileRef.current?.click()} className="flex h-24 flex-col items-center justify-center rounded-xl border border-dashed border-line text-center hover:border-brand">
                <Upload size={15} className="text-brand" />
                <span className="text-[0.84rem] font-semibold text-brand">Upload Files</span>
                <span className="text-[0.68rem] text-ink-3">or drag &amp; drop<br />(Max 10 MB each)</span>
              </button>
            </div>
          </div>

          {errors.length ? (
            <ul role="alert" className="mt-5 list-inside list-disc rounded-xl bg-red-soft px-4 py-2.5 text-[0.84rem] text-red">
              {errors.map(e => <li key={e}>{e}</li>)}
            </ul>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <InvBtn onClick={() => router.back()}>Cancel</InvBtn>
            {submitted ? <Pill tone="green" dot>{submitted} submitted for approval</Pill> : null}
            <InvBtn variant="orange" className="min-w-[144px]" onClick={submit} disabled={busy}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : null} {submitted ? 'Resubmit' : 'Submit'} <ArrowRight size={16} />
            </InvBtn>
          </div>
        </InvCard>

        <div className="space-y-5 xl:sticky xl:top-4">
          <InvCard title="Adjustment Summary">
            <div className="text-[0.86rem]">
              {[
                [Box, 'SKU', sku.sku],
                [Tag, 'Item', sku.name],
                [MapPin, 'Location', sku.location],
                [Box, 'Batch No.', sku.batch],
              ].map(([Icon, k, v]) => {
                const I = Icon as typeof Box;
                return (
                  <div key={k as string} className="flex items-center justify-between gap-3 py-2">
                    <span className="flex items-center gap-2 text-ink-2"><I size={14} />{k as string}</span>
                    <span className="text-right font-semibold">{v as string}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex items-center gap-2 border-t border-line pt-4">
              <div className="flex-1 rounded-xl border border-line p-3">
                <p className="text-[0.78rem] font-semibold">Before</p>
                <p className="text-[0.7rem] text-ink-3">(Current Qty)</p>
                <p className="mt-2 text-[1.05rem] font-bold">{fmt(sku.qty)} <span className="text-[0.76rem] font-normal">{sku.uom}</span></p>
              </div>
              <ArrowRight size={14} className="shrink-0 text-ink-3" />
              <div className="flex-1 rounded-xl border border-[#f6d9bf] bg-[#fff8f1] p-3 dark:border-line dark:bg-orange-soft">
                <p className="text-[0.78rem] font-semibold text-brand">After</p>
                <p className="text-[0.7rem] text-ink-3">(New Qty)</p>
                <p className="mt-2 text-[1.05rem] font-bold">{fmt(after)} <span className="text-[0.76rem] font-normal">{sku.uom}</span></p>
              </div>
            </div>
            <div className={cn('mt-3 flex items-center justify-between rounded-xl border px-3.5 py-3', delta < 0 ? 'border-red/30 bg-red-soft text-red' : delta > 0 ? 'border-green/30 bg-green-soft text-green' : 'border-line bg-surface-2 text-ink-2')}>
              <span className="flex items-center gap-1.5 text-[0.86rem] font-semibold">{delta < 0 ? <ArrowDown size={14} /> : <ArrowUp size={14} />} Difference</span>
              <span className="text-[1.05rem] font-bold">{signed(delta)} {sku.uom} <span className="text-[0.74rem] font-normal">({delta > 0 ? '+' : ''}{pct}%)</span></span>
            </div>
          </InvCard>

          <InvCard title="Approval Chain">
            <ol className="space-y-4">
              {d.form.approvers.map((a, i) => {
                const st = submitted && i === 0 ? 'In Review' : a.status;
                return (
                  <li key={a.role} className="flex items-center gap-2.5">
                    {i === 0 ? <span className="grid size-4 place-items-center rounded-full border-2 border-brand"><span className="size-1.5 rounded-full bg-brand" /></span> : <Circle size={16} className="text-line-strong" />}
                    <span className={cn('grid size-8 shrink-0 place-items-center rounded-full text-[0.74rem] font-bold', i === 0 ? 'bg-orange-soft text-brand' : 'bg-surface-2 text-ink-2')}>{a.initial}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.86rem] font-semibold">{a.role}</span>
                      <span className="block truncate text-[0.74rem] text-ink-2">{a.note}</span>
                    </span>
                    <Pill tone={st === 'Optional' ? 'grey' : st === 'In Review' ? 'blue' : 'amber'}>{st}</Pill>
                  </li>
                );
              })}
            </ol>
            <div className="mt-5 rounded-xl border border-[#f6dcc0] bg-[#fff8f0] p-3.5 text-[0.8rem] text-ink-2 dark:border-line dark:bg-orange-soft">
              <p className="flex items-center gap-2 font-semibold text-brand"><Info size={15} /> What happens next?</p>
              <p className="mt-1 pl-6 leading-relaxed">After submission, this request will be sent for approval as per the approval chain. Stock will be updated only after final approval.</p>
            </div>
          </InvCard>
        </div>
      </div>

      <Modal open={browse} onClose={() => setBrowse(false)} label="Browse SKU" className="max-w-[560px]">
        <div className="p-5">
          <div className="flex items-center gap-3">
            <h2 className="flex-1 text-[1.15rem] font-semibold">Browse SKU</h2>
            <ModalClose onClick={() => setBrowse(false)} />
          </div>
          <label className="mt-3 flex h-11 items-center gap-2 rounded-xl border border-line px-3 focus-within:border-brand">
            <Search size={15} className="text-ink-3" />
            <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search item, SKU or location" className="flex-1 bg-transparent text-[0.9rem] outline-none" />
          </label>
          <ul className="thin-scroll mt-3 max-h-[50vh] space-y-2 overflow-y-auto">
            {list.map(s => (
              <li key={s.sku}>
                <button type="button" onClick={() => (pickSku(s), setBrowse(false))} className={cn('flex w-full items-center gap-3 rounded-xl border p-3 text-left hover:border-brand', s.sku === sku.sku ? 'border-brand bg-orange-soft/40' : 'border-line')}>
                  <span className="text-2xl">{s.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{s.name}</span>
                    <span className="block text-[0.76rem] text-ink-2">{s.sku} · {s.location}</span>
                  </span>
                  <span className="text-[0.84rem] font-semibold">{fmt(s.qty)} {s.uom}</span>
                </button>
              </li>
            ))}
            {!list.length ? <li className="py-6 text-center text-[0.86rem] text-ink-3">No SKUs match “{q}”.</li> : null}
          </ul>
        </div>
      </Modal>
    </div>
  );
}

export default function StockAdjustmentPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdjustmentInner />
    </Suspense>
  );
}
