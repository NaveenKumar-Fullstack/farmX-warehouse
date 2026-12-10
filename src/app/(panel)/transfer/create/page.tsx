'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useState, type ReactNode} from 'react';
import {ArrowLeft, ArrowRight, ChevronDown} from 'lucide-react';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {orangeBtn, ProductCell, RTable, RTd} from '@/components/refill/RefillKit';
import {TRANSFER_FLOW} from '@/components/transfer/TransferFlow';
import {PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {MOCK_TRF_STOCK, TR_NODES, TRF_ASNS, TRF_DEFAULTS, TRF_PURPOSES, type TrNode} from '@/mocks/transfer.mock';
import {transferRepository} from '@/repositories/transfer.repository';
import {toast} from '@/store';

const fieldCls = 'h-11 w-full appearance-none rounded-lg border bg-surface px-3 text-[0.84rem] outline-none focus:border-brand';
const nodeLabel = (n: string) => (n === 'Mother WH' ? 'Mother WH – Eluru' : n);
const STEPS = ['1. Choose nodes', '2. Items & stock', '3. Review transfer'];

function Field({label, error, children}: {label: string; error?: string; children: ReactNode}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[0.72rem] font-semibold">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-[0.7rem] text-red">{error}</span> : null}
    </label>
  );
}
function Select({value, onChange, options, label, bad}: {value: string; onChange: (v: string) => void; options: readonly string[]; label: string; bad?: boolean}) {
  return (
    <span className="relative block">
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className={cn(fieldCls, 'pr-9', bad ? 'border-red' : 'border-line')}>
        {options.map(o => (
          <option key={o} value={o}>
            {TR_NODES.includes(o as TrNode) ? nodeLabel(o) : o}
          </option>
        ))}
      </select>
      <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-2" />
    </span>
  );
}
const pickNode = (v: string | null, fb: TrNode): TrNode => TR_NODES.find(n => n === v) ?? fb;

function initial(q: URLSearchParams) {
  const qty: Record<string, string> = Object.fromEntries(MOCK_TRF_STOCK.map(s => [s.sku, '']));
  const sku = q.get('sku');
  const line = MOCK_TRF_STOCK.find(s => s.sku === sku);
  let note = '';
  if (line) {
    const want = Number((q.get('qty') ?? '').replace(/\D/g, '')) || 0;
    qty[line.sku] = want ? String(Math.min(want, line.stock)) : '';
    if (want > line.stock) note = `Suggested ${want.toLocaleString('en-IN')} ${line.unit} of ${line.name}; only ${line.stock.toLocaleString('en-IN')} available at source, so the quantity was capped.`;
  }
  const purpose = q.get('purpose');
  return {
    purpose: TRF_PURPOSES.find(p => p === purpose) ?? TRF_DEFAULTS.purpose,
    asn: TRF_DEFAULTS.asn,
    vehicle: TRF_DEFAULTS.vehicle,
    driver: TRF_DEFAULTS.driver,
    weight: TRF_DEFAULTS.weight,
    to: pickNode(q.get('to'), TRF_DEFAULTS.to),
    from: pickNode(q.get('from'), q.get('to') ? 'Mother WH' : 'Tanuku C&F'),
    qty,
    note,
  };
}

function CreateTransferForm() {
  const router = useRouter();
  const q = useSearchParams();
  const [f, setF] = useState(() => initial(q));
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(s => ({...s, [k]: v}));

  const e1 = {
    vehicle: f.vehicle.trim() ? '' : 'Enter the vehicle number.',
    driver: /^\d{10}$/.test(f.driver) ? '' : 'Enter a 10-digit mobile number.',
    weight: Number(f.weight) > 0 ? '' : 'Enter the loaded weight.',
  };
  const lines = MOCK_TRF_STOCK.map(s => ({s, qty: Number(f.qty[s.sku] || 0)}));
  const e2 = {
    from: f.from === f.to ? 'Source must be different from the receiving warehouse.' : '',
    items: lines.some(l => l.qty > 0) ? '' : 'Enter a transfer quantity for at least one item.',
    over: lines.find(l => l.qty > l.s.stock) ? 'Quantity cannot exceed available stock.' : '',
  };
  const stepErr = step === 0 ? Object.values(e1).some(Boolean) : step === 1 ? Object.values(e2).some(Boolean) : false;

  const next = async () => {
    setTried(true);
    if (stepErr) return;
    if (step < 2) {
      setTried(false);
      setStep(step + 1);
      return;
    }
    setBusy(true);
    try {
      const t = await transferRepository.create({
        purpose: f.purpose,
        asn: f.asn,
        vehicle: f.vehicle,
        driver: f.driver,
        weight: Number(f.weight),
        from: f.from,
        to: f.to,
        lines: lines.filter(l => l.qty > 0).map(l => ({sku: l.s.sku, qty: l.qty})),
      });
      toast.success('Transfer submitted', `${t.id} · sent to Transfer Approvals`);
      router.push('/transfer/approvals');
    } catch (err) {
      toast.error('Could not submit transfer', err instanceof Error ? err.message : undefined);
      setBusy(false);
    }
  };
  const back = () => (step ? (setTried(false), setStep(step - 1)) : router.push('/transfer/flow'));
  const reset = () => {
    setF(initial(new URLSearchParams()));
    setStep(0);
    setTried(false);
  };
  const err = (m: string) => (tried ? m : '');

  return (
    <GFPage cfg={TRANSFER_FLOW} slug="create" section="Create Transfer" sectionSub="Request stock relocation; source/destination transfer reflects inventory, not customer sale." sectionSmall>
      <GFCard
        title={
          <>
            Warehouse Transfer · Step {step + 1} of 3
          </>
        }
        action={<span className="rounded-md bg-orange-soft px-2.5 py-1 text-[0.68rem] font-semibold text-brand">Auto-layout form</span>}>
        <div className="mb-5 grid grid-cols-3 gap-2">
          {STEPS.map((s, i) => (
            <button key={s} type="button" onClick={() => i < step && setStep(i)} className={cn('border-b-[3px] pb-2.5 text-center text-[0.74rem] font-semibold', i === step ? 'border-brand text-brand' : 'border-line text-ink-3', i < step && 'cursor-pointer hover:text-ink')}>
              {s}
            </button>
          ))}
        </div>

        {step === 0 ? (
          <div className="grid gap-x-3 gap-y-4 sm:grid-cols-2">
            <Field label="Purpose">
              <Select label="Purpose" value={f.purpose} onChange={v => set('purpose', v)} options={TRF_PURPOSES} />
            </Field>
            <Field label="Vendor-created ASN">
              <Select label="Vendor-created ASN" value={f.asn} onChange={v => set('asn', v)} options={TRF_ASNS} />
            </Field>
            <Field label="Vehicle number" error={err(e1.vehicle)}>
              <input value={f.vehicle} onChange={e => set('vehicle', e.target.value.toUpperCase())} className={cn(fieldCls, err(e1.vehicle) ? 'border-red' : 'border-line')} />
            </Field>
            <Field label="Driver mobile" error={err(e1.driver)}>
              <input value={f.driver} onChange={e => set('driver', e.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric" className={cn(fieldCls, err(e1.driver) ? 'border-red' : 'border-line')} />
            </Field>
            <Field label="Loaded weight (kg)" error={err(e1.weight)}>
              <input value={f.weight} onChange={e => set('weight', e.target.value.replace(/\D/g, ''))} inputMode="numeric" className={cn(fieldCls, err(e1.weight) ? 'border-red' : 'border-line')} />
            </Field>
            <Field label="Receiving warehouse">
              <Select label="Receiving warehouse" value={f.to} onChange={v => set('to', v as TrNode)} options={TR_NODES} />
            </Field>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-4">
            <div className="grid gap-x-3 gap-y-4 sm:grid-cols-2">
              <Field label="Source warehouse" error={err(e2.from)}>
                <Select label="Source warehouse" value={f.from} onChange={v => set('from', v as TrNode)} options={TR_NODES} bad={!!err(e2.from)} />
              </Field>
              <Field label="Receiving warehouse">
                <Select label="Receiving warehouse" value={f.to} onChange={v => set('to', v as TrNode)} options={TR_NODES} />
              </Field>
            </div>
            <RTable head={['Product image & SKU', 'Brand · Batch', 'Warehouse location', 'Available', 'Transfer qty']} minW={720}>
              {lines.map(({s, qty}) => (
                <tr key={s.sku}>
                  <RTd>
                    <ProductCell name={s.name} sku={s.sku} emoji={s.emoji} />
                  </RTd>
                  <RTd>
                    <p>{s.brand}</p>
                    <p className="text-[0.7rem] text-ink-3">
                      {s.batch} · {s.expiry}
                    </p>
                  </RTd>
                  <RTd>
                    {s.zone} · {s.loc}
                  </RTd>
                  <RTd>
                    <b>{s.stock.toLocaleString('en-IN')}</b> {s.unit}
                  </RTd>
                  <RTd>
                    <span className="inline-flex items-center gap-2">
                      <input
                        aria-label={`Transfer quantity for ${s.name}`}
                        value={f.qty[s.sku]}
                        onChange={e => set('qty', {...f.qty, [s.sku]: e.target.value.replace(/\D/g, '')})}
                        inputMode="numeric"
                        placeholder="0"
                        className={cn('h-9 w-24 rounded-lg border bg-surface px-2.5 text-[0.82rem] outline-none focus:border-brand', qty > s.stock ? 'border-red' : 'border-line')}
                      />
                      <span className="text-[0.74rem] text-ink-3">{s.unit}</span>
                    </span>
                  </RTd>
                </tr>
              ))}
            </RTable>
            {f.note ? <p className="rounded-lg bg-orange-soft px-3 py-2 text-[0.78rem] text-brand">{f.note}</p> : null}
            {tried && (e2.items || e2.over) ? <p className="rounded-lg bg-red-soft px-3 py-2 text-[0.8rem] text-red">{e2.items || e2.over}</p> : null}
          </div>
        ) : null}

        {step === 2 ? (
          <dl className="grid gap-x-8 sm:grid-cols-2">
            {(
              [
                ['Purpose', f.purpose],
                ['Vendor-created ASN', f.asn],
                ['Source warehouse', nodeLabel(f.from)],
                ['Receiving warehouse', nodeLabel(f.to)],
                ['Vehicle number', f.vehicle],
                ['Driver mobile', f.driver],
                ['Loaded weight (kg)', Number(f.weight).toLocaleString('en-IN')],
                ['Items', lines.filter(l => l.qty > 0).map(l => `${l.s.sku} · ${l.qty.toLocaleString('en-IN')} ${l.s.unit}`).join(', ')],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-line py-3 text-[0.82rem]">
                <dt className="text-ink-2">{k}</dt>
                <dd className="text-right font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        <div className="mt-5 flex items-center gap-2">
          <button type="button" onClick={back} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line bg-surface px-4 text-[0.8rem] font-semibold shadow-card hover:border-brand">
            <ArrowLeft size={13} /> Back
          </button>
          <span className="flex-1" />
          <button type="button" onClick={reset} className="inline-flex h-10 items-center rounded-lg border border-line bg-surface px-4 text-[0.8rem] font-semibold shadow-card hover:border-brand">
            Reset
          </button>
          <button type="button" disabled={busy} onClick={next} className={cn(orangeBtn, 'h-10 rounded-lg px-4 text-[0.8rem]')}>
            {step < 2 ? (
              <>
                Next step <ArrowRight size={13} />
              </>
            ) : busy ? (
              'Submitting…'
            ) : (
              'Submit transfer'
            )}
          </button>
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
