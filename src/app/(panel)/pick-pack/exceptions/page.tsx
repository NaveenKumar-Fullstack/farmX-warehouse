'use client';
import {useRef, useState, type ReactNode} from 'react';
import {useRouter} from 'next/navigation';
import {ArrowRight, Check, CircleCheck, Paperclip, TriangleAlert, X} from 'lucide-react';
import {PickHeader, PickTabs, PP, PTag, pbtn} from '@/components/pickpack/PickKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {toast} from '@/store';
import {pickVerifyRepository as repo, type ExceptionPayload} from '@/repositories/pickpack-verify.repository';
import type {ExceptionRecord, ExceptionType} from '@/mocks/pickpack-verify.mock';

export default function PickingExceptionsPage() {
  const res = useResource(repo.exceptions);
  return (
    <div className="space-y-5">
      <PickHeader crumb="Picking Exceptions" title="Picking Exceptions" subtitle="Report shortages, damaged products and scan mismatches for controlled review." noToday />
      <PickTabs />
      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !res.data ? <PageSkeleton /> : <Exceptions data={res.data} />}
    </div>
  );
}

const num = (s: string) => (s.trim() === '' ? NaN : Number(s));
const inputCls = 'h-11 w-full rounded-xl border border-line-strong bg-surface px-3.5 text-[0.86rem] outline-none transition focus:border-brand';

function Exceptions({data}: {data: ExceptionPayload}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [type, setType] = useState<ExceptionType>('short');
  const [reference, setReference] = useState(data.reference);
  const [product, setProduct] = useState(data.product);
  const [expected, setExpected] = useState(String(data.expected));
  const [available, setAvailable] = useState(String(data.available));
  const [scannedCode, setScannedCode] = useState('');
  const [affected, setAffected] = useState('');
  const [reason, setReason] = useState(data.reason);
  const [files, setFiles] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<ExceptionRecord | undefined>(data.submitted[0]);
  const [dirty, setDirty] = useState(true);

  const touch =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setDirty(true);
    };

  const exp = num(expected);
  const avail = num(available);
  const aff = num(affected);
  const shortage = Number.isFinite(exp) && Number.isFinite(avail) ? Math.max(0, exp - avail) : NaN;
  const usable = Number.isFinite(exp) && Number.isFinite(aff) ? Math.max(0, exp - aff) : NaN;
  const evidenceRequired = type === 'damaged';

  const validate = (): string | null => {
    if (!reference.trim()) return 'Enter the order / task reference.';
    if (!product.trim()) return 'Enter the product / batch.';
    if (!Number.isInteger(exp) || exp < 1) return 'Expected quantity must be a whole number above 0.';
    if (type === 'short') {
      if (!Number.isInteger(avail) || avail < 0) return 'Available to pick must be a whole number (0 or more).';
      if (avail >= exp) return 'Available to pick must be lower than expected for a short-quantity exception.';
    } else {
      if (type === 'sku' && !scannedCode.trim()) return 'Enter the SKU / batch that was actually scanned.';
      if (!Number.isInteger(aff) || aff < 1 || aff > exp) return `${type === 'sku' ? 'Affected' : 'Damaged'} quantity must be between 1 and ${exp}.`;
    }
    if (reason.trim().length < 10) return 'Describe the reason / observation (at least 10 characters).';
    if (evidenceRequired && !files.length) return 'Attach a photo of the damaged item.';
    return null;
  };

  const submit = async () => {
    const err = validate();
    if (err) {
      toast.error('Check the exception form', err);
      return;
    }
    setBusy(true);
    try {
      const isShort = type === 'short';
      const rec = await repo.submitException({
        type,
        reference,
        product,
        expected: exp,
        available: isShort ? avail : exp - aff,
        shortage: isShort ? shortage : aff,
        unit: data.unit,
        reason: type === 'sku' ? `Scanned ${scannedCode.trim()} instead of ${product.trim()}. ${reason.trim()}` : reason.trim(),
        evidence: files,
      });
      setLast(rec);
      setDirty(false);
      toast.success('Exception submitted', `${rec.id} sent to warehouse review. Packing is on hold.`);
    } catch (e) {
      toast.error('Could not submit exception', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submitted = !!last;

  return (
    <>
      <section className="flex flex-wrap items-center gap-4 rounded-[20px] border border-line bg-surface p-5 shadow-card">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-red-soft text-red">
          <TriangleAlert size={19} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[1.02rem] font-bold tracking-tight">Picking Exception · Task {data.task}</h2>
          <p className="mt-0.5 text-[0.84rem] text-ink-2">Report incorrect SKU, shortages, damaged stock or batch mismatches. Stock cannot be silently substituted.</p>
        </div>
        {submitted ? <PTag tone="amber">Under Review</PTag> : <PTag tone="red">Action Required</PTag>}
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* ---------- Form ---------- */}
        <section className="min-w-0 rounded-[20px] border border-line bg-surface p-6 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[1.1rem] font-bold tracking-tight">Create Picking Exception</h2>
            <PTag tone="grey" className="text-ink">
              Report
            </PTag>
          </div>

          <Label className="mt-6">Exception Type</Label>
          <div role="radiogroup" aria-label="Exception type" className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {data.types.map(t => {
              const on = type === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => touch(setType)(t.id)}
                  className={cn('flex h-11 items-center justify-center gap-2 rounded-xl border text-[0.86rem] font-semibold transition', on ? 'border-transparent bg-[linear-gradient(180deg,#ff8a3d,#ff5a14)] text-white shadow-[0_10px_22px_-10px_#ff5a14]' : 'border-line bg-surface text-ink hover:border-brand/50')}>
                  {on ? <CircleCheck size={15} /> : null}
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)]">
            <Field label="Order / Task Reference">
              <input value={reference} onChange={e => touch(setReference)(e.target.value)} className={inputCls} />
            </Field>
            <Field label={type === 'sku' ? 'Expected Product / Batch' : 'Product / Batch'}>
              <input value={product} onChange={e => touch(setProduct)(e.target.value)} className={inputCls} />
            </Field>
          </div>

          {type === 'short' ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <Field label="Expected">
                <QtyInput value={expected} onChange={touch(setExpected)} unit={data.unit} />
              </Field>
              <Field label="Available to Pick" accent>
                <QtyInput value={available} onChange={touch(setAvailable)} unit={data.unit} accent />
              </Field>
              <Field label="Shortage">
                <span className="flex h-11 items-center rounded-xl border border-brand/30 bg-orange-soft px-3.5 text-[0.86rem] font-semibold text-brand">{Number.isFinite(shortage) ? `${shortage} ${data.unit}` : '—'}</span>
              </Field>
            </div>
          ) : type === 'sku' ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <Field label="Scanned SKU / Batch" accent>
                <input value={scannedCode} onChange={e => touch(setScannedCode)(e.target.value)} placeholder="e.g. PV-100 · BCH-47198" className={cn(inputCls, 'border-brand/60 font-semibold text-brand placeholder:font-normal placeholder:text-ink-3')} />
              </Field>
              <Field label="Expected">
                <QtyInput value={expected} onChange={touch(setExpected)} unit={data.unit} />
              </Field>
              <Field label="Affected Qty">
                <QtyInput value={affected} onChange={touch(setAffected)} unit={data.unit} accent placeholder="0" />
              </Field>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <Field label="Expected">
                <QtyInput value={expected} onChange={touch(setExpected)} unit={data.unit} />
              </Field>
              <Field label="Damaged Qty" accent>
                <QtyInput value={affected} onChange={touch(setAffected)} unit={data.unit} accent placeholder="0" />
              </Field>
              <Field label="Usable Qty">
                <span className="flex h-11 items-center rounded-xl border border-brand/30 bg-orange-soft px-3.5 text-[0.86rem] font-semibold text-brand">{Number.isFinite(usable) ? `${usable} ${data.unit}` : '—'}</span>
              </Field>
            </div>
          )}

          <Field label="Reason / Observation" className="mt-4">
            <textarea value={reason} onChange={e => touch(setReason)(e.target.value)} rows={3} className="w-full resize-none rounded-xl border border-line-strong bg-surface px-3.5 py-3 text-[0.86rem] leading-relaxed outline-none focus:border-brand" />
          </Field>

          <input
            ref={fileRef}
            type="file"
            accept="image/*,.pdf"
            multiple
            hidden
            onChange={e => {
              const names = Array.from(e.target.files ?? []).map(f => f.name);
              if (names.length) {
                setFiles(list => Array.from(new Set([...list, ...names])));
                setDirty(true);
              }
              e.target.value = '';
            }}
          />
          <button type="button" onClick={() => fileRef.current?.click()} className="mt-5 flex h-11 w-full items-center justify-center rounded-xl border border-dashed border-line-strong text-[0.86rem] font-semibold text-brand transition hover:border-brand hover:bg-orange-soft/50">
            + Attach photo / scan evidence ({evidenceRequired ? 'required' : 'optional'})
          </button>
          {files.length ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {files.map(f => (
                <span key={f} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-muted px-3 py-1.5 text-[0.78rem]">
                  <Paperclip size={12} className="shrink-0 text-brand" />
                  <span className="truncate">{f}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${f}`}
                    onClick={() => {
                      setFiles(list => list.filter(x => x !== f));
                      setDirty(true);
                    }}
                    className="text-ink-3 hover:text-red">
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          ) : null}

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => router.push(PP.queue)} className={pbtn('white')}>
              Cancel &amp; Return to Picking
            </button>
            <button type="button" onClick={submit} disabled={busy || (submitted && !dirty)} className={pbtn('orange')}>
              {busy ? (
                'Submitting…'
              ) : submitted && !dirty ? (
                <>
                  Submitted <Check size={15} />
                </>
              ) : (
                <>
                  Submit Exception <ArrowRight size={15} />
                </>
              )}
            </button>
          </div>
        </section>

        {/* ---------- Review & escalation ---------- */}
        <section className="min-w-0 rounded-[20px] border border-line bg-surface p-6 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[1.1rem] font-bold tracking-tight">Review &amp; Escalation</h2>
            {submitted ? <PTag tone="green">Submitted</PTag> : <PTag tone="amber">Pending</PTag>}
          </div>
          <p className="mt-4 text-[0.88rem] font-semibold">What happens next?</p>
          <ol className="mt-3 space-y-4">
            {data.steps.map((s, i) => {
              const done = submitted && i === 0;
              const current = submitted ? i === 1 : i === 0;
              return (
                <li key={s.title} className="flex items-start gap-3">
                  <span className={cn('grid size-6 shrink-0 place-items-center rounded-full text-[0.74rem] font-bold', done ? 'bg-[#16a36a] text-white' : current ? 'bg-orange-soft text-brand ring-1 ring-brand/40' : 'bg-orange-soft text-brand')}>{done ? <Check size={12} strokeWidth={3} /> : i + 1}</span>
                  <div className="min-w-0">
                    <p className="text-[0.86rem] font-semibold">{s.title}</p>
                    <p className="text-[0.76rem] text-ink-2">{done && last ? `${last.id} submitted · ${new Date(last.at).toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'})}` : s.note}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="mt-5 rounded-2xl border border-red/30 bg-red-soft px-4 py-4 text-[0.78rem] leading-relaxed text-red">{data.rule}</p>
        </section>
      </div>
    </>
  );
}

const Label = ({children, className, accent}: {children: ReactNode; className?: string; accent?: boolean}) => <span className={cn('block text-[0.74rem] font-semibold tracking-[0.06em] uppercase', accent ? 'text-brand' : 'text-ink-2', className)}>{children}</span>;

function Field({label, children, className, accent}: {label: string; children: ReactNode; className?: string; accent?: boolean}) {
  return (
    <label className={cn('block min-w-0', className)}>
      <Label accent={accent}>{label}</Label>
      <span className="mt-2 block">{children}</span>
    </label>
  );
}

function QtyInput({value, onChange, unit, accent, placeholder}: {value: string; onChange: (v: string) => void; unit: string; accent?: boolean; placeholder?: string}) {
  return (
    <span className={cn('flex h-11 items-center rounded-xl border bg-surface px-3.5 focus-within:border-brand', accent ? 'border-brand/60' : 'border-line-strong')}>
      <input type="number" min={0} inputMode="numeric" value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} className={cn('w-full min-w-0 bg-transparent text-[0.86rem] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none', accent && 'font-semibold text-brand')} />
      <span className={cn('pl-1 text-[0.86rem]', accent ? 'font-semibold text-brand' : 'text-ink-2')}>{unit}</span>
    </span>
  );
}
