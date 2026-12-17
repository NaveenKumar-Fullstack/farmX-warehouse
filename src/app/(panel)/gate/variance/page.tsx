'use client';
import Link from 'next/link';
import {Suspense, useState} from 'react';
import {AlertCircle, AlertTriangle, Info} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {ChangeVehicle, EntryPicker, EntryStepBar, entryHref, firstError, human, kgText, signedKg, useEntryParam} from '@/components/gate/entries/EntryKit';
import {FlowHead, gateCrumbs, Line} from '@/components/inbound/GateKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {ApiErrorState, PageSkeleton} from '@/components/ui/ApiStates';
import {cn, fmt} from '@/lib/hooks';
import {gateEntriesRepository as repo, HOLD_RESOLUTIONS, VARIANCE_REASONS, VARIANCE_TYPES, type EntryView, type HoldResolution, type Reconciliation, type VarianceReason, type VarianceType} from '@/repositories/gate-entries.repository';
import {useCan} from '@/store/shell';

const PATH = '/gate/variance';
const sel = 'h-11 w-full rounded-md border border-line bg-surface px-3 text-[0.92rem] outline-none focus:border-brand';
const head = <FlowHead crumbs={gateCrumbs('Gate Variance')} tone="soft" icon={<AlertTriangle size={24} />} title="Gate Variance" subtitle="Review and take action for weight variances before the vehicle leaves." />;

/** Figma "Gate Variance" (W5.10). */
export default function GateVariancePage() {
  return (
    <Suspense fallback={<div className="space-y-5">{head}<PageSkeleton /></div>}>
      <VarianceRoute />
    </Suspense>
  );
}

function VarianceRoute() {
  const id = useEntryParam();
  return <div className="space-y-5">{head}{id ? <Variance id={id} /> : <EntryPicker path={PATH} tabs={['ON_HOLD', 'WEIGHBRIDGE', 'BLOCKED']} title="Pick a vehicle" hint="Held trucks wait for a supervisor; unloaded trucks can be put on a weight hold." />}</div>;
}

function Variance({id}: {id: string}) {
  const res = useLoad(sig => repo.entry(id, {signal: sig}), [id]);
  const rec = useLoad(sig => repo.reconciliation(id, {signal: sig}), [id]);
  const e = res.data;
  const r = rec.data;
  const lookups = useLoad(sig => (e ? repo.lookups(e.warehouseId, {signal: sig}) : Promise.resolve(null)), [e?.warehouseId]);
  if ((res.status === 'error' && !e) || (rec.status === 'error' && !r)) return <ApiErrorState error={res.error ?? rec.error} onRetry={() => (res.retry(), rec.retry())} />;
  if (!e || !r) return <PageSkeleton />;
  const reload = () => (res.retry(), rec.retry());
  const label = <T extends string>(list: {value: T; label: string}[] | undefined, v: T) => list?.find(x => x.value === v)?.label ?? human(v);
  const exceeded = r.result === 'BREACH';
  const pct = r.varianceKg !== null && r.expectedLoadKg ? (r.varianceKg / r.expectedLoadKg) * 100 : null;

  return (
    <>
      <EntryStepBar bar={e.stepBar} entryId={id} />
      <p className="flex items-start gap-2 rounded-xl border border-[#f6dccb] bg-orange-soft/40 px-4 py-2.5 text-[0.86rem] text-[#7a2e0e] dark:text-orange">
        <Info size={16} className="mt-0.5 shrink-0" /> The tare is taken after unloading, so a weight-variance hold is only possible once the truck is unloaded (not before the dock).
      </p>
      <div className="grid items-start gap-5 lg:grid-cols-3">
        <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center gap-2">
            <h2 className="flex-1 text-[1.15rem] font-semibold">Vehicle &amp; Weight Details</h2>
            <ChangeVehicle path={PATH} />
          </div>
          <AssetImage name="truckPhoto" sizes="320px" className="-scale-x-100 mt-3 aspect-[16/9] w-full rounded-xl object-cover" />
          <div className="mt-2">
            <Line k="Shipment No." v={e.shipmentNo || '—'} />
            <Line k="Vehicle No." v={e.vehicleDisplay} />
            <Line k="Vendor" v={e.origin?.vendorName ?? '—'} />
            <Line k="Status" v={e.statusLabel} />
            <Line k="Gross Weight" v={kgText(r.grossKg)} />
            <Line k="Tare Weight" v={kgText(r.tareKg)} />
            <Line k="Actual Net Weight" v={kgText(r.measuredNetKg)} />
          </div>
        </section>

        <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center gap-2">
            <h2 className="flex-1 text-[1.15rem] font-semibold">Variance Details</h2>
            <span className={cn('rounded-md px-2 py-1 text-[0.76rem] font-semibold', exceeded || r.result === 'NO_DECLARED_WEIGHT' ? 'bg-red-soft text-[#d33a2c]' : r.result === 'WITHIN' ? 'bg-green-soft text-green' : 'bg-muted text-ink-2')}>{r.resultLabel}</span>
          </div>
          <div className="mt-4 rounded-xl border border-[#f3b8ad] bg-red-soft/50 p-4">
            <p className="flex items-center gap-2 font-semibold text-[#b42318]">
              <AlertCircle size={16} /> Weight reconciliation
            </p>
            <Line k={r.basis === 'INVOICE_GROSS' ? 'Expected (invoice gross)' : 'Expected (net + packaging)'} v={kgText(r.expectedLoadKg)} className="!border-[#f3cfc8]" />
            <Line k="Declared net" v={kgText(r.declaredNetKg)} className="!border-[#f3cfc8]" />
            <Line k="Packaging allowance" v={kgText(r.packagingAllowanceKg)} className="!border-[#f3cfc8]" />
            <Line k="Invoice net" v={`${kgText(r.invoiceNetKg)}${r.varianceVsInvoiceKg !== null ? ` · ${signedKg(r.varianceVsInvoiceKg)}` : ''}`} className="!border-[#f3cfc8]" />
            <div className="flex items-center justify-between pt-3">
              <span className="font-semibold">Variance</span>
              <span className="text-[1.15rem] font-bold text-[#b42318]">
                {signedKg(r.varianceKg)}
                {pct !== null ? ` (${pct >= 0 ? '+' : '−'}${Math.abs(pct).toFixed(2)}%)` : ''}
              </span>
            </div>
          </div>
          <div className="mt-4 rounded-xl border border-line bg-surface-2/60 p-4">
            <p className="font-semibold">Tolerance Policy Check</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-line bg-surface p-3">
                <p className="text-[0.84rem] text-ink-2">Allowed Tolerance</p>
                <p className="mt-0.5 font-semibold">
                  ±{r.tolerance.pct}% (min {fmt(r.tolerance.minKg)} kg){r.toleranceKg !== null ? ` · ±${kgText(r.toleranceKg)}` : ''}
                </p>
              </div>
              <div className="rounded-xl border border-line bg-surface p-3">
                <p className="text-[0.84rem] text-ink-2">Supervisor Review</p>
                <p className="mt-0.5 font-semibold text-[#9a3412] dark:text-orange">{e.status === 'HELD' ? 'Required (on hold)' : exceeded ? 'Required' : 'Not required'}</p>
              </div>
            </div>
          </div>
          {e.hold ? (
            <div className="mt-4 rounded-xl border border-line p-3 text-[0.86rem]">
              <p className="font-semibold">Current hold</p>
              <p className="text-ink-2">
                {e.hold.varianceType ? label(lookups.data?.varianceTypes, e.hold.varianceType) : human(e.hold.reason)} · {e.hold.varianceReason ? label(lookups.data?.varianceReasons, e.hold.varianceReason) : '—'} · {e.hold.note ?? ''}
              </p>
              {e.hold.resolution ? <p className="mt-1 text-green">Resolved: {label(lookups.data?.holdResolutions, e.hold.resolution)}</p> : null}
            </div>
          ) : null}
        </section>

        <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
          <h2 className="text-[1.15rem] font-semibold">Variance Resolution</h2>
          {e.status === 'HELD' ? <Resolve e={e} r={r} onDone={reload} labels={lookups.data?.holdResolutions} /> : ['UNLOADED', 'WEIGHED_OUT'].includes(e.status) ? <Hold e={e} r={r} onDone={reload} types={lookups.data?.varianceTypes} reasons={lookups.data?.varianceReasons} /> : <p className="mt-3 text-[0.9rem] text-ink-2">A weight hold can be placed only after unloading and the tare (status now: {e.statusLabel}).</p>}
          <div className="mt-4 flex justify-start border-t border-line pt-4">
            <Link href={entryHref('/gate/weighbridge', id)} className="inline-flex h-11 items-center rounded-md border border-line px-6 font-semibold hover:border-brand">
              Back to weighbridge
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}

function Hold({e, r, onDone, types, reasons}: {e: EntryView; r: Reconciliation; onDone: () => void; types?: {value: VarianceType; label: string}[]; reasons?: {value: VarianceReason; label: string}[]}) {
  const can = useCan();
  const w = useWrite();
  const [type, setType] = useState<VarianceType>(r.varianceKg !== null && r.varianceKg < 0 ? 'UNDERWEIGHT' : 'OVERWEIGHT');
  const [reason, setReason] = useState<VarianceReason>('PACKAGING_WEIGHT');
  const [remarks, setRemarks] = useState('');
  const [tried, setTried] = useState(false);
  const weight = r.result === 'BREACH';
  const bad = !weight && remarks.trim().length < 5;
  if (!can('gate.operate')) return <p className="mt-3 text-[0.9rem] text-ink-2">Your role cannot place holds.</p>;
  return (
    <>
      <label className="mt-4 block text-[0.9rem] font-semibold">
        Variance Type <span className="text-red">*</span>
        <select value={type} onChange={x => setType(x.target.value as VarianceType)} className={cn(sel, 'mt-1.5 font-normal')}>
          {VARIANCE_TYPES.map(t => (
            <option key={t} value={t}>
              {types?.find(x => x.value === t)?.label ?? human(t)}
            </option>
          ))}
        </select>
      </label>
      <label className="mt-4 block text-[0.9rem] font-semibold">
        Reason <span className="text-red">*</span>
        <select value={reason} onChange={x => setReason(x.target.value as VarianceReason)} className={cn(sel, 'mt-1.5 font-normal')}>
          {VARIANCE_REASONS.map(t => (
            <option key={t} value={t}>
              {reasons?.find(x => x.value === t)?.label ?? human(t)}
            </option>
          ))}
        </select>
      </label>
      <label className="mt-4 block text-[0.9rem] font-semibold">
        Remarks {weight ? '' : <span className="text-red">*</span>}
        <textarea value={remarks} onChange={x => setRemarks(x.target.value)} rows={5} maxLength={500} aria-invalid={(tried && bad) || undefined} className={cn('mt-1.5 w-full rounded-md border border-line bg-surface px-3 py-2 text-[0.92rem] font-normal outline-none focus:border-brand', tried && bad && 'border-red')} />
      </label>
      {tried && bad ? <p className="text-[0.8rem] text-red">Add remarks (5+ characters) for the supervisor.</p> : null}
      {firstError(w.fieldErrors) ? <p className="text-[0.8rem] text-red">{firstError(w.fieldErrors)}</p> : null}
      <button
        disabled={w.busy}
        onClick={() => {
          setTried(true);
          if (bad) return;
          void w.run(k => repo.hold(e.id, {reasonCode: weight ? 'WEIGHT_VARIANCE' : 'MANUAL', note: remarks.trim() || null, varianceType: type, varianceReason: reason}, k), {success: 'Variance recorded · vehicle on hold for supervisor review', reload: onDone}).then(x => x && onDone());
        }}
        className="mt-4 h-11 w-full rounded-md bg-[linear-gradient(180deg,#ff5a14,#e2451a)] px-5 font-semibold text-white hover:brightness-105 disabled:opacity-60">
        Submit Variance →
      </button>
    </>
  );
}

function Resolve({e, r, onDone, labels}: {e: EntryView; r: Reconciliation; onDone: () => void; labels?: {value: HoldResolution; label: string}[]}) {
  const can = useCan();
  const w = useWrite();
  const scales = useLoad(sig => repo.scales(e.warehouseId, {signal: sig}), [e.warehouseId]);
  const [resolution, setResolution] = useState<HoldResolution>('ACCEPT_VARIANCE');
  const [note, setNote] = useState('');
  const [kind, setKind] = useState<'GROSS' | 'TARE'>('TARE');
  const [kg, setKg] = useState('');
  const [scaleId, setScaleId] = useState('');
  const [slipNo, setSlipNo] = useState('');
  if (!can('gate.approve')) return <p className="mt-3 text-[0.9rem] text-ink-2">Waiting for a gate supervisor to resolve the hold.</p>;
  const reweigh = resolution === 'REWEIGH';
  const bad = note.trim().length < 5 || (reweigh && !(Number(kg) > 0));
  return (
    <>
      <p className="mt-2 text-[0.84rem] text-ink-2">Variance {signedKg(r.varianceKg)} · the supervisor resolving it cannot be the person who captured the tare.</p>
      <label className="mt-4 block text-[0.9rem] font-semibold">
        Resolution <span className="text-red">*</span>
        <select value={resolution} onChange={x => setResolution(x.target.value as HoldResolution)} className={cn(sel, 'mt-1.5 font-normal')}>
          {HOLD_RESOLUTIONS.map(t => (
            <option key={t} value={t}>
              {labels?.find(x => x.value === t)?.label ?? human(t)}
            </option>
          ))}
        </select>
      </label>
      {reweigh ? (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <select value={kind} onChange={x => setKind(x.target.value as 'GROSS' | 'TARE')} className={sel} aria-label="Reading to redo">
            <option value="TARE">Tare</option>
            <option value="GROSS">Gross</option>
          </select>
          <input value={kg} onChange={x => setKg(x.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" placeholder="Weight kg" aria-label="New weight" className={sel} />
          <select value={scaleId} onChange={x => setScaleId(x.target.value)} className={sel} aria-label="Scale">
            <option value="">Scale…</option>
            {(scales.data ?? []).filter(s => s.status === 'ACTIVE').map(s => (
              <option key={s.id} value={s.id}>
                {s.code}
              </option>
            ))}
          </select>
          <input value={slipNo} onChange={x => setSlipNo(x.target.value)} maxLength={40} placeholder="Slip no." aria-label="Slip number" className={sel} />
        </div>
      ) : null}
      {resolution === 'ACCEPT_WITH_DEBIT_NOTE' ? <p className="mt-2 text-[0.82rem] text-ink-2">A weight debit note is raised against the vendor.</p> : null}
      <label className="mt-4 block text-[0.9rem] font-semibold">
        Note <span className="text-red">*</span>
        <textarea value={note} onChange={x => setNote(x.target.value)} rows={4} maxLength={500} className="mt-1.5 w-full rounded-md border border-line bg-surface px-3 py-2 text-[0.92rem] font-normal outline-none focus:border-brand" />
      </label>
      {firstError(w.fieldErrors) ? <p className="text-[0.8rem] text-red">{firstError(w.fieldErrors)}</p> : null}
      <button
        disabled={w.busy || bad}
        onClick={() => void w.run(k => repo.resolveHold(e.id, {resolution, note: note.trim(), reweigh: reweigh ? {kind, weightKg: Number(kg), scaleId: scaleId || null, slipNo: slipNo.trim() || null} : null}, k), {success: 'Hold resolved', reload: onDone}).then(x => x && onDone())}
        className="mt-4 h-11 w-full rounded-md bg-[linear-gradient(180deg,#ff5a14,#e2451a)] px-5 font-semibold text-white hover:brightness-105 disabled:opacity-60">
        Resolve Hold →
      </button>
    </>
  );
}
