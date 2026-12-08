'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {Loader2} from 'lucide-react';
import {GateFlow, type FlowStep} from '@/components/gate/GateFlow';
import {WeightCard} from '@/components/gate/WeighmentModal';
import {Banner, GateHeader, GateSteps, GateTabs, SampleFooter, StatTile, inputCls} from '@/components/inbound/InboundParts';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {inboundRepository, type WeighbridgeState} from '@/repositories/inbound.repository';
import {toast} from '@/store';

const cardCls = 'rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5';
const readCls = 'flex h-11 items-center rounded-lg border border-line bg-surface px-4 text-[0.98rem]';

/** Figma W5.10 "Weighbridge Integration": live readings, scale health and tolerance controls. */
export default function WeighbridgePage() {
  const router = useRouter();
  const res = useResource(inboundRepository.weighbridge);
  const [busy, setBusy] = useState<'' | 'tare' | 'save' | 'breach' | 'manual'>('');
  const [flow, setFlow] = useState<FlowStep | null>(null);
  const [manual, setManual] = useState<{kg: string; reason: string; approval: string; err: string} | null>(null);
  const [breachOpen, setBreachOpen] = useState(false);
  const d = res.data;

  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const w = d.state;
  const net = w.grossKg - w.tareKg;
  const variance = net - d.declaredKg;
  const allowed = inboundRepository.toleranceKg(w.tolerance);
  const breach = Math.abs(variance) > allowed;
  const exited = d.flow === 'exited';
  // 03 Gross weight until the exit tare is saved, then 07 Exit tare / 08 Outward pass.
  const current = exited ? 8 : d.flow === 'outwardIssued' ? 7 : w.tareSaved ? 7 : 2;

  const patch = async (kind: typeof busy, p: Partial<WeighbridgeState>, ok: string, detail?: string) => {
    setBusy(kind);
    try {
      await inboundRepository.saveWeighbridge(p);
      res.retry();
      toast.success(ok, detail);
      return true;
    } catch (e) {
      toast.error('Reading not saved', (e as Error).message);
      return false;
    } finally {
      setBusy('');
    }
  };

  const exitWeighment = () => {
    if (!w.tareSaved) return toast.error('Exit tare missing', 'Save the empty-vehicle tare reading first (Save & Next).');
    if (exited) return toast.info('Weighment already closed', `${d.vehicle} has left the gate.`);
    setFlow(d.flow === 'outwardIssued' ? 'outwardPass' : 'reconcile');
  };

  const saveManual = async () => {
    if (!manual) return;
    const kg = Number(manual.kg.replace(/[^d.]/g, ''));
    if (!Number.isFinite(kg) || kg <= 0) return setManual({...manual, err: 'Enter the manual gross reading in kg.'});
    if (!manual.reason || !manual.approval) return setManual({...manual, err: 'Select a reason and the approving operator.'});
    const note = `${manual.reason} · approved by ${manual.approval}`;
    if (await patch('manual', {grossKg: kg, manual: note, hold: false}, 'Manual reading saved for review', `${fmt(kg)} kg · ${note}`)) setManual(null);
  };
  const breachNet = d.breachGrossKg - w.tareKg;
  const recordHold = async () => {
    if (await patch('breach', {grossKg: d.breachGrossKg, manual: null, hold: true}, 'Hold recorded', `Net ${fmt(breachNet)} kg · ${d.breachAction}`)) setBreachOpen(false);
  };

  return (
    <div className="rise space-y-5">
      <GateHeader code="W5.10" title="Weighbridge Integration" subtitle="Live automatic readings, scale health and tolerance controls." />
      <GateTabs />
      <GateSteps current={current} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatTile label="Live scale" value={d.scale} hint={d.health} tone="green" />
        <StatTile label="Gross" value={`${fmt(w.grossKg)} kg`} hint={w.manual ? 'Manual capture' : 'Arrival reading'} />
        <StatTile label="Tare" value={`${fmt(w.tareKg)} kg`} hint="Exit reading" />
        <StatTile label="Net cargo" value={`${fmt(net)} kg`} hint="Gross minus tare" tone={breach ? 'red' : 'green'} />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 [&>*]:min-w-0">
        <div className={cardCls}>
          <WeightCard
            phase="gross"
            kg={w.grossKg}
            vehicle={d.vehicle}
            driver={d.driver}
            licence={d.licence}
            stamp={d.grossAt}
            footer={
              <div className="mt-7 grid grid-cols-2 gap-3">
                <button onClick={() => setFlow('reconcile')} className="h-11 rounded-full bg-brand font-semibold text-white transition hover:brightness-105">
                  Calculate Net
                </button>
                <button onClick={() => router.push('/gate')} className="h-11 rounded-full bg-blue-soft font-semibold hover:brightness-95">
                  Cancel
                </button>
              </div>
            }
          />
        </div>
        <div className={cardCls}>
          <WeightCard
            phase="tare"
            kg={w.tareKg}
            vehicle={d.vehicle}
            driver={d.driver}
            licence={d.licence}
            stamp={d.tareAt}
            footer={
              <div className="mt-7 grid grid-cols-2 gap-3">
                <button
                  onClick={() => patch('tare', {tareKg: w.tareKg, tareSaved: true}, 'Exit tare saved', `${fmt(w.tareKg)} kg · net ${fmt(net)} kg`)}
                  disabled={busy !== '' || exited}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand font-semibold text-white transition hover:brightness-105 disabled:opacity-60">
                  {busy === 'tare' ? <Loader2 size={16} className="animate-spin" /> : null}
                  {w.tareSaved ? 'Saved' : 'Save & Next'}
                </button>
                <button onClick={() => router.push('/gate')} className="h-11 rounded-full bg-blue-soft font-semibold hover:brightness-95">
                  Cancel
                </button>
              </div>
            }
          />
        </div>
      </div>

      <section className={cardCls}>
        <h2 className="text-[1.3rem] font-semibold tracking-tight">Tolerance and integration controls</h2>
        <p className="mt-1 text-[0.92rem] text-ink-2">Compare measured net weight with invoice quantity; hold material on a breach.</p>
        <div className="mt-4 grid gap-x-4 gap-y-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[0.88rem] font-semibold">Declared net weight</span>
            <span className={readCls}>{fmt(d.declaredKg)} kg</span>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[0.88rem] font-semibold">Measured net weight</span>
            <span className={readCls}>{fmt(net)} kg</span>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[0.88rem] font-semibold">Allowed tolerance</span>
            <select
              value={w.tolerance}
              onChange={e => patch('save', {tolerance: e.target.value}, 'Tolerance updated', d.tolerances.find(t => t.id === e.target.value)?.label)}
              aria-label="Allowed tolerance"
              className={cn(inputCls, 'h-11 bg-surface')}>
              {d.tolerances.map(t => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[0.88rem] font-semibold">Variance</span>
            <span className={cn(readCls, breach && 'border-red/40 text-red')}>
              {variance > 0 ? '+' : ''}
              {fmt(variance)} kg · {breach ? `Outside ±${fmt(allowed)} kg` : 'Within tolerance'}
            </span>
          </label>
        </div>
        <div className="mt-4">
          {breach ? (
            <Banner tone="red" title="Tolerance breach · material on hold">
              Measured net differs from the invoice by {fmt(Math.abs(variance))} kg. Re-weigh or capture an authorized manual reading before issuing the outward pass.
            </Banner>
          ) : (
            <Banner tone="green" title="Scale reading stable">
              {w.manual ? `Manual capture authorized: ${w.manual}.` : 'Automatic capture online. Any manual override must be authorized.'}
              {w.savedAt ? ` Saved at ${w.savedAt}.` : ''}
            </Banner>
          )}
        </div>
        <div className="mt-4 flex flex-wrap justify-end gap-3">
          <button
            onClick={() => setBreachOpen(true)}
            disabled={busy !== '' || exited}
            className="inline-flex h-11 min-w-[166px] items-center justify-center gap-2 rounded-lg bg-red-soft px-5 font-semibold text-red hover:brightness-95 disabled:opacity-60">
            {busy === 'breach' ? <Loader2 size={16} className="animate-spin" /> : null} Tolerance breach
          </button>
          <button
            onClick={() => setManual({kg: `${fmt(w.grossKg)} kg`, reason: d.manualReasons[0]!, approval: d.approvers[0]!, err: ''})}
            disabled={busy !== '' || exited}
            className="h-11 min-w-[166px] rounded-lg bg-surface-2 px-5 font-semibold hover:bg-muted disabled:opacity-60">
            Manual capture
          </button>
          <button
            onClick={() => patch('save', {grossKg: w.grossKg, tareKg: w.tareKg}, breach ? 'Reading saved on hold' : 'Reading saved', `${d.scale} · net ${fmt(net)} kg`)}
            disabled={busy !== ''}
            className="inline-flex h-11 min-w-[170px] items-center justify-center gap-2 rounded-lg bg-brand px-5 font-semibold text-white hover:brightness-105 disabled:opacity-60">
            {busy === 'save' ? <Loader2 size={16} className="animate-spin" /> : null} Save reading
          </button>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <Link href="/gate" className="inline-flex h-11 items-center px-4 font-semibold hover:text-brand">
          Gate dashboard
        </Link>
        <button onClick={exitWeighment} className="h-11 rounded-lg bg-brand px-5 font-semibold text-white shadow-[0_8px_20px_-10px_var(--brand)] hover:brightness-105">
          {exited ? 'Exit recorded' : 'Exit weighment'}
        </button>
      </div>
      <SampleFooter />

      <GateFlow step={flow} onStep={setFlow} onChanged={res.retry} />

      <FieldModal open={breachOpen} title="Weight tolerance breach" sub="Measured variance exceeds the configured tolerance." primary="Record hold" onPrimary={recordHold} onClose={() => setBreachOpen(false)} busy={busy === 'breach'}>
        <FlowField label="Invoice net">{`${fmt(d.declaredKg)} kg`}</FlowField>
        <FlowField label="Measured net">{`${fmt(breachNet)} kg`}</FlowField>
        <FlowField label="Variance">{`${breachNet - d.declaredKg > 0 ? '+' : '−'}${fmt(Math.abs(breachNet - d.declaredKg))} kg`}</FlowField>
        <FlowField label="Action required">{d.breachAction}</FlowField>
      </FieldModal>

      <FieldModal open={!!manual} title="Manual weighment override" sub="Record the reason and authorized operator." primary="Save for review" onPrimary={saveManual} onClose={() => setManual(null)} busy={busy === 'manual'} error={manual?.err}>
        {manual ? (
          <>
            <FlowField label="Scale ID">{d.scale}</FlowField>
            <FlowField label="Manual reading" required>
              <input inputMode="numeric" value={manual.kg} onChange={e => setManual({...manual, kg: e.target.value, err: ''})} aria-label="Manual reading" className={fieldCls} />
            </FlowField>
            <FlowField label="Reason" required>
              <select value={manual.reason} onChange={e => setManual({...manual, reason: e.target.value, err: ''})} aria-label="Reason" className={fieldCls}>
                {d.manualReasons.map(x => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </FlowField>
            <FlowField label="Approval" required>
              <select value={manual.approval} onChange={e => setManual({...manual, approval: e.target.value, err: ''})} aria-label="Approval" className={fieldCls}>
                {d.approvers.map(x => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </FlowField>
          </>
        ) : null}
      </FieldModal>
    </div>
  );
}
