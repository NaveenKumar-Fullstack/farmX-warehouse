'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useRef, useState} from 'react';
import {ArrowLeft, CheckCircle2, CircleAlert, Loader2, Play, Plus, Scale, Search, Truck} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {SelectWarehouse, dtText, entryHref, firstError, useWh} from '@/components/gate/entries/EntryKit';
import {captureBody, WeighmentModal, WeighmentSummary} from '@/components/gate/WeighmentModal';
import {ApiErrorState, ComingSoon, EmptyState} from '@/components/ui/ApiStates';
import {Modal} from '@/components/ui/Modal';
import {cn, fmt} from '@/lib/hooks';
import {gateEntriesRepository as repo, type VehicleLookup, type WeighKind} from '@/repositories/gate-entries.repository';
import {useCan} from '@/store/shell';

const PHASES: {id: WeighKind; title: string; sub: string}[] = [
  {id: 'GROSS', title: 'Gross weight (loaded)', sub: 'Loaded truck on arrival, before documents and unloading'},
  {id: 'TARE', title: 'Tare weight (empty)', sub: 'Empty truck after unloading, before the outward pass'},
  {id: 'EXIT_CHECK', title: 'Exit weight check', sub: 'Turned-away truck leaving loaded'},
];
const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
const today = () => new Date().toLocaleDateString('en-CA');

function WeighmentView() {
  const params = useSearchParams();
  const wh = useWh();
  const can = useCan();
  const entryParam = params.get('entry');
  const [reg, setReg] = useState(params.get('vehicle') ?? '');
  const [lookup, setLookup] = useState<{state: 'idle' | 'loading' | 'done' | 'error'; r?: VehicleLookup; error?: unknown}>({state: 'idle'});
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState(false);
  const [summary, setSummary] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const w = useWrite();
  const scales = useLoad(sig => (wh ? repo.scales(wh, {signal: sig}) : Promise.resolve([])), [wh]);
  const log = useLoad(sig => (wh ? repo.weighHistory({warehouseId: wh, from: today(), to: today(), page: 1, limit: 20}, {signal: sig}) : Promise.resolve(null)), [wh, tick]);
  const seed = useLoad(sig => (entryParam ? repo.entry(entryParam, {signal: sig}) : Promise.resolve(null)), [entryParam]);
  const found = lookup.r?.found ? lookup.r : null;
  const entryId = found?.entry.id ?? null;
  const wv = useLoad(sig => (entryId ? repo.weighments(entryId, {signal: sig}) : Promise.resolve(null)), [entryId, tick]);

  // ?entry=<id>: start from that vehicle.
  useEffect(() => {
    if (seed.data && !reg) setReg(seed.data.vehicleDisplay);
  }, [seed.data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Look the plate up as the operator types (debounced).
  useEffect(() => {
    const plate = norm(reg);
    if (!wh || plate.length < 4) return setLookup({state: 'idle'});
    const ctrl = new AbortController();
    setLookup(l => ({state: 'loading', r: l.r}));
    const t = setTimeout(() => {
      repo
        .lookupVehicle(wh, reg.trim(), {signal: ctrl.signal})
        .then(r => !ctrl.signal.aborted && setLookup({state: 'done', r}))
        .catch(error => !ctrl.signal.aborted && setLookup({state: 'error', error}));
    }, 350);
    return () => {
      ctrl.abort();
      clearTimeout(t);
    };
  }, [reg, wh, tick]);

  if (!wh) return <SelectWarehouse />;
  const phase = found?.nextPhase ?? null;
  const v = wv.data;
  const complete = !!v && v.gross !== null && v.tare !== null;

  const start = () => {
    if (!found) return inputRef.current?.focus();
    if (!phase) return;
    setOpen(true);
  };
  const newWeighment = () => {
    setSummary(false);
    setReg('');
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  return (
    <div className="space-y-5">
      <div>
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold tracking-[0.14em] text-ink-3 uppercase hover:text-brand">
          <ArrowLeft size={13} /> Back to dashboard
        </Link>
        <div className="mt-3 flex flex-wrap items-end gap-4">
          <div className="min-w-0 flex-1 basis-full sm:basis-auto">
            <h1 className="text-[clamp(1.6rem,2.6vw,2.05rem)] font-semibold tracking-tight">Gate &amp; weighbridge</h1>
            <p className="mt-1 text-[0.86rem] text-ink-3">Every vehicle is identified, checked and timestamped before it enters.</p>
          </div>
          <button onClick={newWeighment} className="brand-gradient inline-flex h-11 items-center gap-2 rounded-full px-5 text-[0.88rem] font-semibold text-white shadow-[0_10px_24px_-10px_var(--brand)] transition hover:-translate-y-0.5">
            <Plus size={17} /> Create weighment
          </button>
        </div>
      </div>

      <section className="rise rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="flex-1 text-[1.4rem] font-semibold tracking-tight">Create Weighment</h2>
          <span className="inline-flex items-center gap-1.5 text-[0.8rem] text-ink-2">
            Live scale feed <ComingSoon />
          </span>
        </div>
        <p className="text-[0.9rem] text-ink-2">Find the checked-in vehicle by its plate; the reading it needs next is picked for you.</p>

        <label className="mt-5 block">
          <span className="mb-1.5 block text-[0.88rem] font-semibold">
            Vehicle Registration <span className="text-brand">*</span>
          </span>
          <span className={cn('flex h-12 items-center gap-3 rounded-xl border bg-surface-2 px-4 transition focus-within:border-brand', lookup.r && !lookup.r.found ? 'border-red' : 'border-transparent')}>
            <input
              ref={inputRef}
              value={reg}
              onChange={e => setReg(e.target.value.toUpperCase())}
              onKeyDown={e => e.key === 'Enter' && start()}
              placeholder="e.g. MH-12-AB-1234"
              maxLength={16}
              aria-label="Vehicle registration"
              className="min-w-0 flex-1 bg-transparent font-mono text-[1.25rem] font-semibold tracking-wide outline-none placeholder:font-sans placeholder:text-[1rem] placeholder:font-normal placeholder:text-ink-3"
            />
            {lookup.state === 'loading' ? <Loader2 size={19} className="animate-spin text-ink-3" /> : <Search size={19} className="text-ink-2" />}
          </span>
        </label>
        <div className="mt-2 min-h-5 text-[0.84rem]">
          {found ? (
            <p className="flex flex-wrap items-center gap-x-2 text-green">
              <CheckCircle2 size={15} /> <b>{found.vehicleDisplay}</b>
              <span className="text-ink-2">
                · {found.entry.driver.name} · {found.entry.vehicleTypeLabel} · {found.entry.shipmentNo} · Bay {found.entry.bay.code ?? '—'} · {found.entry.statusLabel}
              </span>
              <Link href={entryHref('/gate/weighbridge', found.entry.id)} className="font-semibold text-ink underline">
                Open weighbridge
              </Link>
            </p>
          ) : lookup.r && !lookup.r.found ? (
            <p className="flex items-center gap-1.5 text-red">
              <CircleAlert size={15} /> {lookup.r.vehicleDisplay} is not inside the gate.{' '}
              <Link href="/gate/entry" className="font-semibold underline">
                Check the vehicle in first
              </Link>
            </p>
          ) : lookup.state === 'error' ? (
            <p className="text-red">Could not look the vehicle up. Check the number and try again.</p>
          ) : null}
          {found && !phase && found.reason ? <p className="mt-1 text-amber">{found.reason}</p> : null}
        </div>

        {complete && !phase ? null : (
          <>
            <p className="mt-4 mb-2 text-[0.88rem] font-semibold">Weighment Phase</p>
            <div role="radiogroup" aria-label="Weighment phase" className="grid gap-3 sm:grid-cols-3">
              {PHASES.map(p => {
                const on = phase === p.id;
                const rec = p.id === 'GROSS' ? v?.gross : p.id === 'TARE' ? v?.tare : v?.exitCheck;
                return (
                  <div key={p.id} role="radio" aria-checked={on} aria-disabled={!on} className={cn('flex items-start gap-3 rounded-xl border px-4 py-3 text-left', on ? 'border-brand/40 bg-brand-soft/50' : 'border-transparent bg-surface-2 opacity-70')}>
                    <span className={cn('mt-1 grid size-4 shrink-0 place-items-center rounded-full border-2', on ? 'border-brand' : 'border-ink-3')}>{on ? <span className="size-2 rounded-full bg-brand" /> : null}</span>
                    <span>
                      <span className="block font-semibold">{p.title}</span>
                      <span className="text-[0.86rem] text-ink-2">{p.sub}</span>
                      {rec ? (
                        <span className="mt-1 block text-[0.78rem] font-semibold text-green">
                          Recorded {rec.weightKg === null ? '—' : fmt(rec.weightKg)} kg · {dtText(rec.capturedAt)}
                        </span>
                      ) : null}
                    </span>
                  </div>
                );
              })}
            </div>
            {v?.pending.length ? <p className="mt-3 rounded-lg bg-amber-soft px-3 py-2 text-[0.84rem] text-amber">A manual weighment is waiting for supervisor review; new readings are blocked until it is decided.</p> : null}
            {can('gate.operate') ? (
              <button onClick={start} disabled={!found || !phase} className="brand-gradient mt-8 inline-flex h-14 w-full items-center justify-center gap-3 rounded-full text-[1.2rem] font-semibold text-white shadow-[0_14px_30px_-14px_var(--brand)] transition hover:brightness-105 active:scale-[0.99] disabled:opacity-50">
                <Play size={18} /> Start Weighment
              </button>
            ) : null}
          </>
        )}
      </section>

      {complete && v && !summary ? (
        <div className="rise">
          <WeighmentSummary w={v} onOk={newWeighment} />
        </div>
      ) : null}

      <section className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="mb-3 flex items-center gap-2">
          <Scale size={18} className="text-brand" />
          <h3 className="flex-1 text-[1.1rem] font-semibold">Today’s weighments</h3>
          <span className="text-[0.8rem] text-ink-3">{(scales.data ?? []).map(s => `${s.code} · calibration ${s.calibration.toLowerCase()}`).join(' · ') || '—'}</span>
        </div>
        {log.status === 'error' && !log.data ? (
          <ApiErrorState error={log.error} onRetry={log.retry} />
        ) : log.data?.items.length ? (
          <ul className="divide-y divide-line">
            {log.data.items.map(r => (
              <li key={r.id} className="rise flex flex-wrap items-center gap-3 py-3 text-[0.9rem]">
                <span className={cn('grid size-9 place-items-center rounded-xl', r.tareKg !== null ? 'bg-green-soft text-green' : 'bg-blue-soft text-blue')}>
                  <Truck size={17} />
                </span>
                <Link href={entryHref('/gate/weighbridge', r.entryId)} className="min-w-0 flex-1">
                  <span className="block font-mono font-semibold">{r.vehicleDisplay}</span>
                  <span className="text-[0.8rem] text-ink-3">
                    {r.entryNo} · {r.slipNo ?? 'no slip'} · {dtText(r.capturedAt)} · {r.capturedBy?.name ?? '—'}
                  </span>
                </Link>
                <span className="rounded-md bg-muted px-2 py-0.5 text-[0.76rem] font-semibold">{r.tareKg !== null ? 'Gross + tare' : 'Gross'}</span>
                <span className="w-28 text-right font-semibold">{r.grossKg === null ? '—' : `${fmt(r.grossKg)} kg`}</span>
                <span className="w-32 text-right text-[0.84rem] font-semibold text-green">{r.netKg !== null ? `Net ${fmt(r.netKg)} kg` : ''}</span>
              </li>
            ))}
          </ul>
        ) : log.data ? (
          <EmptyState title="No weighments yet today" body="Saved gross and tare readings appear here with their slip number." />
        ) : null}
      </section>

      {open && found && phase ? (
        <WeighmentModal
          vehicle={found.vehicleDisplay}
          driver={found.entry.driver.name}
          kind={phase}
          scales={scales.data ?? []}
          saving={w.busy}
          error={firstError(w.fieldErrors)}
          onCancel={() => setOpen(false)}
          onSave={async f => {
            const r = await w.run(async k => repo.capture(found.entry.id, await captureBody(phase, f), k), {success: phase === 'GROSS' ? 'Gross weight saved' : phase === 'TARE' ? 'Tare saved · net weight calculated' : 'Exit check saved', reload: () => setTick(t => t + 1)});
            if (!r) return;
            setOpen(false);
            setTick(t => t + 1);
            if (r.gross && r.tare && phase === 'TARE') setSummary(true);
          }}
        />
      ) : null}
      <Modal open={summary && complete} onClose={() => setSummary(false)} label="Weighment details" className="max-w-[900px] bg-surface-2">
        <div className="thin-scroll max-h-[94vh] overflow-y-auto p-4 sm:p-5">{v && complete ? <WeighmentSummary w={v} onOk={newWeighment} /> : null}</div>
      </Modal>
    </div>
  );
}

export default function WeighmentPage() {
  return (
    <Suspense fallback={null}>
      <WeighmentView />
    </Suspense>
  );
}
