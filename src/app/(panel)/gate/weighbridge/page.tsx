'use client';
import Link from 'next/link';
import {Suspense, useState} from 'react';
import {Scale} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {ChangeVehicle, dtText, EntryPicker, EntryStepBar, entryHref, firstError, human, kgText, signedKg, useEntryParam, useWh} from '@/components/gate/entries/EntryKit';
import {captureBody, WeighmentModal} from '@/components/gate/WeighmentModal';
import {FlowHead, gateCrumbs, KV, Line} from '@/components/inbound/GateKit';
import {AssetImage} from '@/components/ui/AssetImage';
import {ApiErrorState, ComingSoon, EmptyState, PageSkeleton, Pager} from '@/components/ui/ApiStates';
import {cn, fmt} from '@/lib/hooks';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {gateEntriesRepository as repo, OVERRIDE_REASONS, type OverrideReason, type Weighment} from '@/repositories/gate-entries.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const PATH = '/gate/weighbridge';
const head = <FlowHead crumbs={gateCrumbs('Weighbridge Measurement')} icon={<Scale size={24} />} title="Weighbridge Measurement" subtitle="Capture vehicle weight, calculate net load and proceed for gate approval." />;

/** Figma "Weighbridge Measurement" (W5.09). */
export default function WeighbridgeMeasurementPage() {
  return (
    <Suspense fallback={<div className="space-y-5">{head}<PageSkeleton /></div>}>
      <WeighbridgeRoute />
    </Suspense>
  );
}

function WeighbridgeRoute() {
  const id = useEntryParam();
  // Bumped after every reading / correction so the history table below shows it at once.
  const [rev, setRev] = useState(0);
  return (
    <div className="space-y-5">
      {head}
      {id ? <Capture id={id} onChanged={() => setRev(n => n + 1)} /> : <EntryPicker path={PATH} tabs={['WEIGHBRIDGE']} title="Vehicles waiting at the weighbridge" hint="Arrived trucks need a gross weight; unloaded trucks need a tare." />}
      <History rev={rev} />
    </div>
  );
}

function Capture({id, onChanged}: {id: string; onChanged: () => void}) {
  const can = useCan();
  const res = useLoad(sig => repo.entry(id, {signal: sig}), [id]);
  const wv = useLoad(sig => repo.weighments(id, {signal: sig}), [id]);
  const rec = useLoad(sig => repo.reconciliation(id, {signal: sig}), [id]);
  const e = res.data;
  const scales = useLoad(sig => (e ? repo.scales(e.warehouseId, {signal: sig}) : Promise.resolve([])), [e?.warehouseId]);
  const w = useWrite();
  const [open, setOpen] = useState(false);
  const [override, setOverride] = useState<Weighment | null>(null);
  const [slipBusy, setSlipBusy] = useState(false);
  const v = wv.data;
  const r = rec.data;
  if ((res.status === 'error' && !e) || (wv.status === 'error' && !v)) return <ApiErrorState error={res.error ?? wv.error} onRetry={() => (res.retry(), wv.retry())} />;
  if (!e || !v) return <PageSkeleton />;
  const reload = () => (res.retry(), wv.retry(), rec.retry(), onChanged());
  const live = v.kpis.liveScale;
  const next = v.nextReading;
  const last = v.tare ?? v.gross;
  const variance = r?.varianceKg ?? null;
  const breach = r?.result === 'BREACH' || r?.result === 'NO_DECLARED_WEIGHT';
  const slip = async () => {
    setSlipBusy(true);
    try {
      saveFile(await repo.slipPdf(id), `weighment-${e.entryNo}.pdf`);
    } catch (x) {
      toast.error('Slip not available', errorMessage(x));
    } finally {
      setSlipBusy(false);
    }
  };

  return (
    <>
      <EntryStepBar bar={e.stepBar} entryId={id} />
      <div className="grid items-start gap-5 xl:grid-cols-[360px_1fr]">
        <div className="space-y-5">
          <section className="rise rounded-[22px] border border-line bg-surface p-4 shadow-card">
            <div className="flex items-center gap-2">
              <h2 className="flex-1 text-[1.1rem] font-semibold">Vehicle Summary</h2>
              <span className="rounded-md bg-orange-soft px-2 py-1 text-[0.76rem] font-semibold text-[#a24a12] dark:text-orange">{e.statusLabel}</span>
            </div>
            <AssetImage name="truckPhoto" sizes="340px" className="-scale-x-100 mt-3 aspect-[16/7] w-full rounded-xl object-cover" />
            <div className="mt-2">
              <Line k="Vehicle No." v={e.vehicleDisplay} className="!border-0 !py-1.5" />
              <Line k="Driver Name" v={`${e.driver.name}${e.driver.verified ? ' ✓' : ''}`} className="!border-0 !py-1.5" />
              <Line k="Contact No." v={e.driver.mobile ?? '—'} className="!border-0 !py-1.5" />
              <Line k="License No." v={e.driver.licenceNo ?? '—'} className="!border-0 !py-1.5" />
            </div>
            <div className="mt-1 text-right">
              <ChangeVehicle path={PATH} />
            </div>
          </section>
          <section className="rise rounded-[22px] border border-line bg-surface p-4 shadow-card">
            <div className="flex items-center gap-2">
              <h2 className="flex-1 text-[1.1rem] font-semibold">Shipment Details</h2>
              <span className="rounded-md bg-blue-soft px-2 py-1 text-[0.76rem] font-semibold tracking-wide text-blue">{e.shipmentNo || '—'}</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 [&_p:first-child]:font-normal [&_p:first-child]:tracking-normal [&_p:first-child]:normal-case">
              <KV k="Entry No." v={e.entryNo} />
              <KV k="Vendor" v={e.origin?.vendorName ?? '—'} />
              <KV k="Units" v={e.load ? fmt(e.load.units) : '—'} />
              <KV k="Declared net" v={kgText(e.load?.declaredKg)} />
              <KV k="Expected load" v={kgText(r?.expectedLoadKg)} />
              <KV k="Tare on record" v={e.weights.tareOnRecord ? `${kgText(e.weights.tareOnRecord.tareKg)} (${e.weights.tareOnRecord.entryNo})` : '—'} />
            </div>
          </section>
        </div>

        <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="flex-1 text-[1.2rem] font-semibold">Weight Capture</h2>
            <span className="text-[0.78rem] font-semibold tracking-wide text-ink-2">
              {live ? `${live.code} · ${live.captureMethodLabel} · calibration ${live.calibration.toLowerCase()}` : 'No scale configured'}
            </span>
            {live?.connection === 'NOT_AVAILABLE' || !live ? <ComingSoon label="Live scale feed · soon" /> : null}
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-[1.25fr_1fr]">
            <div className="relative">
              <AssetImage name="truckPhoto" sizes="420px" className="-scale-x-100 h-full min-h-[240px] w-full rounded-xl object-cover" />
              <span className="absolute top-3 right-3 rounded-lg bg-[#1c1c1c] px-3 py-1.5 font-semibold text-white">{kgText(last?.weightKg)}</span>
            </div>
            <div className="grid gap-3">
              {(
                [
                  ['Gross Weight', v.kpis.grossKg, 'bg-orange-soft/50 border-[#f6dccb]'],
                  ['Tare Weight', v.kpis.tareKg, 'bg-orange-soft/50 border-[#f6dccb]'],
                  ['Net Weight', v.kpis.netCargoKg, 'bg-green-soft/60 border-green/15 text-[#0f6b4f] dark:text-green'],
                ] as const
              ).map(([k, val, cls]) => (
                <div key={k} className={cn('rounded-xl border px-4 py-3', cls)}>
                  <p className="text-[0.84rem] font-medium">{k}</p>
                  <p className="mt-1 text-[1.7rem] leading-none font-semibold">{kgText(val)}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-3">
            <div>
              <p className="text-[0.84rem] text-ink-2">Weighing Time</p>
              <p className="font-semibold">{dtText(last?.capturedAt)}</p>
            </div>
            <div>
              <p className="text-[0.84rem] text-ink-2">Next reading</p>
              <p className="font-semibold">{next === 'GROSS' ? 'Gross (loaded)' : next === 'TARE' ? 'Tare (after unloading)' : 'None now'}</p>
            </div>
            <div>
              <p className="text-[0.84rem] text-ink-2">Weighing Status</p>
              <span className="mt-0.5 inline-block rounded-full bg-green-soft px-2.5 py-0.5 text-[0.78rem] font-semibold tracking-wide text-[#0f6b4f] dark:text-green">{v.details.status === 'COMPLETED' ? '✓ Both readings captured' : v.gross ? '✓ Gross captured' : 'Awaiting gross'}</span>
            </div>
          </div>
          {v.pending.length ? (
            <div className="mt-4 rounded-xl bg-amber-soft px-4 py-3 text-[0.86rem] text-amber">
              <b>Manual correction waiting for supervisor review:</b>{' '}
              {v.pending.map(p => `${p.kindLabel} ${kgText(p.weightKg)} (${p.reason ?? '—'})`).join(' · ')}. New readings and approval wait until it is decided.
            </div>
          ) : null}
          <div className="mt-4 flex flex-wrap gap-3">
            {can('gate.operate') && next ? (
              <button onClick={() => setOpen(true)} disabled={v.pending.length > 0} className="h-11 rounded-md bg-[#b5470f] px-5 font-semibold text-white hover:brightness-110 disabled:opacity-50">
                Record {next === 'GROSS' ? 'Gross' : 'Tare'} Weight
              </button>
            ) : null}
            {can('gate.operate') && last && !v.pending.length && e.status !== 'EXITED' && e.status !== 'CANCELLED' ? (
              <button onClick={() => setOverride(last)} className="h-11 rounded-md border border-line px-5 font-semibold hover:border-brand">
                Request correction
              </button>
            ) : null}
            {v.gross ? (
              <button onClick={slip} disabled={slipBusy} className="h-11 rounded-md border border-line px-5 font-semibold hover:border-brand disabled:opacity-60">
                Weighment slip (PDF)
              </button>
            ) : null}
            <Link href={entryHref('/gate/variance', id)} className="inline-flex h-11 items-center rounded-md border border-[#e2451a] px-5 font-semibold text-[#b5470f] hover:bg-orange-soft/40 dark:text-orange">
              Report Weight Variance
            </Link>
            <Link href={entryHref(v.tare ? '/gate/pass' : '/gate/documents', id)} className="inline-flex h-11 items-center rounded-md bg-orange-soft px-5 font-semibold text-[#b5470f] hover:brightness-95 dark:text-orange">
              {v.tare ? 'Next: Outward Pass →' : 'Next: Documents →'}
            </Link>
          </div>
          {r ? (
            <div className={cn('mt-4 rounded-xl border px-4 py-3', breach ? 'border-[#f3b8ad] bg-red-soft/50' : 'border-[#f6dccb] bg-orange-soft/40')}>
              <p className="text-[0.92rem] text-[#7a2e0e] dark:text-orange">
                <b>Weight reconciliation:</b> {r.resultLabel}
                {variance !== null ? ` (measured net ${kgText(r.measuredNetKg)} vs expected ${kgText(r.expectedLoadKg)} · variance ${signedKg(variance)} · tolerance ±${kgText(r.toleranceKg)})` : ` · tolerance ${r.tolerance.pct}% (min ${fmt(r.tolerance.minKg)} kg)`}
              </p>
              <Link href={entryHref('/gate/variance', id)} className="mt-2 inline-flex h-8 items-center rounded-md border border-line bg-surface px-3 text-[0.84rem] font-semibold hover:border-brand">
                View Details
              </Link>
            </div>
          ) : null}
        </section>
      </div>
      {open && next ? (
        <WeighmentModal
          vehicle={e.vehicleDisplay}
          driver={e.driver.name}
          kind={next}
          scales={scales.data ?? []}
          saving={w.busy}
          error={firstError(w.fieldErrors)}
          onCancel={() => setOpen(false)}
          onSave={f => w.run(async k => repo.capture(id, await captureBody(next, f), k), {success: next === 'GROSS' ? 'Gross weight saved' : 'Tare saved · net weight calculated', reload}).then(x => x && (setOpen(false), reload()))}
        />
      ) : null}
      {override ? <OverrideDialog target={override} scaleOptions={(scales.data ?? []).filter(s => s.status === 'ACTIVE').map(s => ({id: s.id, label: `${s.code} · ${s.name}`}))} onClose={() => setOverride(null)} onDone={reload} /> : null}
    </>
  );
}

/** POST gate/weighments/{id}/override: maker request only; a supervisor reviews it outside the panel. */
function OverrideDialog({target, scaleOptions, onClose, onDone}: {target: Weighment; scaleOptions: {id: string; label: string}[]; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [kg, setKg] = useState('');
  const [code, setCode] = useState<OverrideReason>('SCALE_ERROR');
  const [reason, setReason] = useState('');
  const [scaleId, setScaleId] = useState(target.scale.id ?? '');
  const n = Number(kg);
  const go = () => w.run(k => repo.requestOverride(target.id, {weightKg: n, reasonCode: code, reason: reason.trim(), scaleId: scaleId || null}, k), {success: 'Correction sent for supervisor review', reload: onDone}).then(r => r && (onDone(), onClose()));
  return (
    <FieldModal open title={`Correct ${target.kindLabel}`} sub={`Recorded ${kgText(target.weightKg)} on ${dtText(target.capturedAt)}. A gate supervisor (not you) must approve the new reading.`} primary="Request correction" onPrimary={go} onClose={onClose} busy={w.busy} error={firstError(w.fieldErrors)} disabled={!(n > 0) || reason.trim().length < 5}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FlowField label="Correct weight (kg)" required>
          <input value={kg} onChange={e => setKg(e.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" className={fieldCls} aria-label="Correct weight" />
        </FlowField>
        <FlowField label="Scale">
          <select value={scaleId} onChange={e => setScaleId(e.target.value)} className={fieldCls} aria-label="Scale">
            <option value="">—</option>
            {scaleOptions.map(s => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </FlowField>
      </div>
      <FlowField label="Reason code" required>
        <select value={code} onChange={e => setCode(e.target.value as OverrideReason)} className={fieldCls} aria-label="Reason code">
          {OVERRIDE_REASONS.map(r => (
            <option key={r} value={r}>
              {human(r)}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Reason" required>
        <input value={reason} onChange={e => setReason(e.target.value)} maxLength={500} placeholder="At least 5 characters" className={fieldCls} aria-label="Reason" />
      </FlowField>
    </FieldModal>
  );
}

/** N05 Measurement History (GET gate/weighments, page + total). */
function History({rev}: {rev: number}) {
  const wh = useWh();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [veh, setVeh] = useState('');
  const [applied, setApplied] = useState({from: '', to: '', veh: ''});
  const res = useLoad(sig => (wh ? repo.weighHistory({warehouseId: wh, from: applied.from || undefined, to: applied.to || undefined, vehicleRegNo: applied.veh || undefined, page, limit}, {signal: sig}) : Promise.resolve(null)), [wh, applied, page, limit, rev]);
  if (!wh) return null;
  const d = res.data;
  return (
    <section className="rise rounded-[22px] border border-line bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-end gap-3">
        <h2 className="flex-1 text-[1.2rem] font-semibold">Measurement History</h2>
        <form
          className="flex flex-wrap items-end gap-2 text-[0.82rem]"
          onSubmit={e => {
            e.preventDefault();
            setPage(1);
            setApplied({from, to, veh: veh.trim()});
          }}>
          <label>
            From
            <input type="date" value={from} onChange={e => setFrom(e.target.value)} className="ml-1 h-9 rounded-lg border border-line bg-surface px-2" />
          </label>
          <label>
            To
            <input type="date" value={to} onChange={e => setTo(e.target.value)} className="ml-1 h-9 rounded-lg border border-line bg-surface px-2" />
          </label>
          <input value={veh} onChange={e => setVeh(e.target.value.toUpperCase())} maxLength={16} placeholder="Vehicle no." aria-label="Vehicle number" className="h-9 w-32 rounded-lg border border-line bg-surface px-2" />
          <button className="h-9 rounded-lg bg-brand px-3 font-semibold text-white">Apply</button>
        </form>
      </div>
      <p className="mt-1 text-[0.8rem] text-ink-3">Last 7 days unless a range is picked (max 92 days).</p>
      {res.status === 'error' && !d ? (
        <ApiErrorState error={res.error} onRetry={res.retry} />
      ) : d && d.items.length === 0 ? (
        <EmptyState title="No weighments in this range" />
      ) : (
        <div className="thin-scroll mt-3 overflow-x-auto rounded-xl border border-line">
          <table className="w-full min-w-[1000px] text-left">
            <thead>
              <tr className="bg-surface-2 text-[0.84rem] font-semibold text-ink-2">
                {['Slip / Entry', 'Date & Time', 'Vehicle No.', 'Gross Weight', 'Tare Weight', 'Net Weight', 'Variance', 'Status', 'Operator'].map(h => (
                  <th key={h} className="px-3 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(d?.items ?? []).map(h => (
                <tr key={h.id} className="border-t border-line text-[0.88rem]">
                  <td className="px-3 py-3.5 font-bold">
                    <Link href={entryHref(PATH, h.entryId)} className="hover:text-brand">
                      {h.slipNo ?? h.entryNo}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5">{dtText(h.capturedAt)}</td>
                  <td className="px-3 py-3.5">{h.vehicleDisplay}</td>
                  <td className="px-3 py-3.5">{kgText(h.grossKg)}</td>
                  <td className="px-3 py-3.5">{kgText(h.tareKg)}</td>
                  <td className="px-3 py-3.5 font-bold">{kgText(h.netKg)}</td>
                  <td className={cn('px-3 py-3.5', h.status === 'BREACH' ? 'text-[#d33a2c]' : 'text-ink-2')}>
                    {h.varianceKg === null ? '—' : `${signedKg(h.varianceKg)}${h.variancePct !== null ? ` (${h.variancePct > 0 ? '+' : ''}${h.variancePct}%)` : ''}`}
                  </td>
                  <td className="px-3 py-3.5">
                    <span className={cn('rounded-full px-2.5 py-1 text-[0.76rem] font-semibold', h.status === 'BREACH' ? 'bg-red-soft text-red' : h.status === 'WITHIN' ? 'bg-green-soft text-[#0f6b4f] dark:text-green' : 'bg-muted text-ink-2')}>{human(h.status)}</span>
                  </td>
                  <td className="px-3 py-3.5 whitespace-nowrap">{h.capturedBy?.name ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {d ? <Pager meta={d.meta} page={page} limit={limit} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} loading={res.status === 'loading'} rowsShown={d.items.length} /> : null}
    </section>
  );
}
