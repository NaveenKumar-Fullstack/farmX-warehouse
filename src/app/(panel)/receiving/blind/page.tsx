'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useRef, useState} from 'react';
import {Loader2} from 'lucide-react';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {Panel, RecvHeader, outlineBtn} from '@/components/inbound/InboundParts';
import {Badge, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {fmt, useResource} from '@/lib/hooks';
import {inboundRepository} from '@/repositories/inbound.repository';
import {toast} from '@/store';

/** Figma W6.11 "Blind Receiving & Staging": count without seeing expected PO quantities. */
export default function BlindReceivingPage() {
  const router = useRouter();
  const res = useResource(inboundRepository.blind);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState<'' | 'scan' | 'manual' | 'submit'>('');
  const [manual, setManual] = useState<{batch: string; qty: string; err: string} | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const d = res.data;

  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const st = d.state;
  const total = Object.values(st.counted).reduce((a, b) => a + b, 0);

  const scan = async () => {
    setErr('');
    if (!code.trim()) return (setErr('Scan or type a batch / unit code first.'), input.current?.focus());
    setBusy('scan');
    try {
      await inboundRepository.scanUnit(code);
      setCode('');
      res.retry();
      input.current?.focus();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy('');
    }
  };
  const saveManual = async () => {
    if (!manual) return;
    const qty = Number(manual.qty);
    if (!manual.qty.trim() || !Number.isInteger(qty) || qty < 0) return setManual({...manual, err: 'Enter a whole-number count.'});
    setBusy('manual');
    try {
      await inboundRepository.manualCount(manual.batch, qty);
      res.retry();
      setManual(null);
      toast.success('Count updated', `${manual.batch} · ${qty} units`);
    } catch (e) {
      setManual({...manual, err: (e as Error).message});
    } finally {
      setBusy('');
    }
  };
  const submit = async () => {
    setBusy('submit');
    try {
      await inboundRepository.submitBlind();
      toast.success('Blind count submitted', `${fmt(total)} units · sent to quality inspection`);
      router.push('/receiving/inspection');
    } catch (e) {
      toast.error('Not submitted', (e as Error).message);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="rise space-y-5">
      <RecvHeader code="W6.11" title="Blind Receiving & Staging" subtitle="Count physical stock without displaying expected PO quantities." />

      <div className="px-4">
        <p className="font-semibold text-ink-2">{st.submitted ? 'Blind count submitted' : 'Blind count active'}</p>
        <p className="mt-0.5 text-[0.92rem] text-ink-2">{st.submitted ? 'Expected quantities are now compared in quality inspection.' : 'Expected quantities remain hidden until the count is submitted.'}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.45fr_1fr] [&>*]:min-w-0">
        <Panel>
          <h2 className="text-[1.3rem] font-semibold tracking-tight">Scan product or batch QR</h2>
          <p className="mt-2 text-[0.95rem] text-ink-2">Scan each physical unit or enter its code manually.</p>
          <label className="mt-3 block rounded-lg border border-line px-4 py-2.5 focus-within:border-brand">
            <span className="block text-[0.84rem] text-ink-2">QR input</span>
            <input
              ref={input}
              value={code}
              onChange={e => (setCode(e.target.value), setErr(''))}
              onKeyDown={e => e.key === 'Enter' && scan()}
              disabled={st.submitted}
              placeholder="Scan or enter code..."
              aria-label="QR input"
              aria-invalid={!!err}
              className="w-full bg-transparent text-[1rem] outline-none placeholder:text-ink"
            />
          </label>
          {err ? (
            <p role="alert" className="mt-2 text-[0.86rem] font-medium text-red">
              {err}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-3">
            <button onClick={() => setManual({batch: d.batches[0]!.batch, qty: String(st.counted[d.batches[0]!.batch] ?? 0), err: ''})} disabled={st.submitted} className={outlineBtn}>
              Manual count
            </button>
            <button onClick={scan} disabled={st.submitted || busy !== ''} className="brand-gradient inline-flex h-11 items-center gap-2 rounded-lg px-4 text-[0.92rem] font-semibold text-white disabled:opacity-60">
              {busy === 'scan' ? <Loader2 size={15} className="animate-spin" /> : null} Scan unit
            </button>
          </div>
          <p className="mt-3 text-[0.92rem] text-green">Last scan: {st.lastScan}</p>
          <p className="mt-2 text-[clamp(1.5rem,2.6vw,1.9rem)] font-semibold tracking-tight">{fmt(total)} units counted</p>
        </Panel>

        <Panel>
          <h2 className="text-[1.3rem] font-semibold tracking-tight">Staging assignment</h2>
          <Badge tone={st.submitted ? 'amber' : 'orange'} className="mt-2">
            Awaiting QC
          </Badge>
          <div className="mt-3 space-y-3">
            {[
              ['Dock', d.dock],
              ['Staging bay', d.staging],
              ['Operator', d.operator],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg border border-line px-4 py-2.5">
                <p className="text-[0.84rem] text-ink-2">{k}</p>
                <p className="mt-0.5 text-[1rem]">{v}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <section className="thin-scroll overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full min-w-[560px] text-left text-[0.9rem]">
          <thead className="bg-surface-2 text-[0.86rem] font-semibold text-ink-2">
            <tr>
              <th className="px-3 py-3">Product</th>
              <th className="px-3 py-3">Batch</th>
              <th className="px-3 py-3">Counted</th>
              <th className="px-3 py-3">Staging</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {d.batches.map(b => (
              <tr key={b.batch}>
                <td className="px-3 py-3">{b.product}</td>
                <td className="px-3 py-3">{b.batch}</td>
                <td className="px-3 py-3">{fmt(st.counted[b.batch] ?? 0)}</td>
                <td className="px-3 py-3">{d.staging}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="flex flex-wrap justify-end gap-3">
        <Link href="/receiving" className={outlineBtn}>
          Back to queue
        </Link>
        <button
          onClick={() => (st.submitted ? router.push('/receiving/inspection') : submit())}
          disabled={busy !== ''}
          className="brand-gradient inline-flex h-11 items-center gap-2 rounded-lg px-4 text-[0.92rem] font-semibold text-white shadow-[0_8px_20px_-10px_var(--brand)] disabled:opacity-60">
          {busy === 'submit' ? <Loader2 size={15} className="animate-spin" /> : null}
          {st.submitted ? 'Open QC' : 'Submit count & QC'}
        </button>
      </div>

      <FieldModal open={!!manual} title="Manual count" sub="Enter the physical count for a batch when a label cannot be scanned." primary="Save count" onPrimary={saveManual} onClose={() => setManual(null)} busy={busy === 'manual'} error={manual?.err}>
        {manual ? (
          <>
            <FlowField label="Batch" required>
              <select value={manual.batch} onChange={e => setManual({batch: e.target.value, qty: String(st.counted[e.target.value] ?? 0), err: ''})} aria-label="Batch" className={fieldCls}>
                {d.batches.map(b => (
                  <option key={b.batch} value={b.batch}>
                    {b.batch} · {b.product}
                  </option>
                ))}
              </select>
            </FlowField>
            <FlowField label="Counted units" required>
              <input inputMode="numeric" value={manual.qty} onChange={e => setManual({...manual, qty: e.target.value, err: ''})} aria-label="Counted units" className={fieldCls} />
            </FlowField>
          </>
        ) : null}
      </FieldModal>
    </div>
  );
}
