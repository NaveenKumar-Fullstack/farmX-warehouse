'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useRef, useState} from 'react';
import {ArrowLeft, CheckCircle2, CircleAlert, Loader2, Play, Plus, Scale, Search, Truck} from 'lucide-react';
import {WeighmentModal, WeighmentSummary} from '@/components/gate/WeighmentModal';
import {Modal} from '@/components/ui/Modal';
import {EmptyState} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {normalizePlate, warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';
import type {GateVehicle, WeighPhase} from '@/types';

const PHASES: {id: WeighPhase; title: string; sub: string}[] = [
  {id: 'tare', title: 'First Weight (Tare)', sub: 'Empty truck prior to loading/post-unloading'},
  {id: 'gross', title: 'Second Weight (Gross)', sub: 'Fully loaded vehicle cargo weight capture'},
];

function WeighmentView() {
  const params = useSearchParams();
  const [reg, setReg] = useState(params.get('vehicle') ?? 'MH-12-AB-1234');
  const [phase, setPhase] = useState<WeighPhase>('tare');
  const [lookup, setLookup] = useState<{state: 'idle' | 'loading' | 'found' | 'missing'; v?: GateVehicle}>({state: 'idle'});
  const [open, setOpen] = useState(0);
  const [saving, setSaving] = useState(false);
  const [summary, setSummary] = useState(false);
  const wb = useResource(warehouseRepository.gate.weighbridge);
  const newWeighment = () => {
    setSummary(false);
    setReg('');
    setPhase('tare');
    toast.success('Weighment closed', 'Ready for the next vehicle.');
    setTimeout(() => inputRef.current?.focus(), 50);
  };
  const inputRef = useRef<HTMLInputElement>(null);
  const log = useResource(warehouseRepository.gate.weighments);
  const tare = log.data?.find(w => w.vehicle === lookup.v?.vehicle && w.phase === 'tare');
  const done = log.data?.find(w => w.vehicle === lookup.v?.vehicle && w.phase === 'gross');

  // Look the plate up as the operator types (debounced).
  useEffect(() => {
    const plate = normalizePlate(reg);
    if (plate.replace(/-/g, '').length < 8) return setLookup({state: 'idle'});
    setLookup(l => ({state: 'loading', v: l.v}));
    let alive = true;
    const id = setTimeout(async () => {
      const v = await warehouseRepository.gate.vehicle(plate);
      if (alive) setLookup(v ? {state: 'found', v} : {state: 'missing'});
    }, 300);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [reg]);
  // A vehicle with a tare on file moves straight to the gross phase.
  useEffect(() => setPhase(tare && !done ? 'gross' : 'tare'), [tare, done]);

  const start = () => {
    if (lookup.state !== 'found') {
      toast.error('Vehicle not found', 'Gate-in the vehicle before weighing it.');
      inputRef.current?.focus();
      return;
    }
    if (phase === 'gross' && !tare) return toast.error('Tare weight missing', 'Capture the first weight (tare) for this vehicle first.');
    if (done) return toast.info('Weighment already complete', `${lookup.v!.vehicle} · net ${fmt(done.netKg ?? 0)} kg`);
    setOpen(n => n + 1);
  };

  const save = async (kg: number) => {
    if (!lookup.v) return;
    setSaving(true);
    try {
      const w = await warehouseRepository.gate.saveWeighment(lookup.v, phase, kg);
      setOpen(0);
      log.retry();
      if (phase === 'tare') toast.success('Tare saved', `${fmt(kg)} kg · load / unload the vehicle, then capture the gross weight.`);
      else {
        toast.success('Net weight calculated', `Slip ${w.id} · net ${fmt(w.netKg ?? 0)} kg`);
        setSummary(true);
      }
    } catch (e) {
      toast.error('Could not save', (e as Error).message);
    } finally {
      setSaving(false);
    }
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
          <button
            onClick={() => {
              setReg('');
              setPhase('tare');
              inputRef.current?.focus();
            }}
            className="brand-gradient inline-flex h-11 items-center gap-2 rounded-full px-5 text-[0.88rem] font-semibold text-white shadow-[0_10px_24px_-10px_var(--brand)] transition hover:-translate-y-0.5">
            <Plus size={17} /> Create weighment
          </button>
        </div>
      </div>

      <section className="rise rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
        <h2 className="text-[1.4rem] font-semibold tracking-tight">Create Weighment</h2>
        <p className="text-[0.9rem] text-ink-2">Assign arriving vehicle plate to scale calibration session.</p>

        <label className="mt-5 block">
          <span className="mb-1.5 block text-[0.88rem] font-semibold">
            Vehicle Registration <span className="text-brand">*</span>
          </span>
          <span className={cn('flex h-12 items-center gap-3 rounded-xl border bg-surface-2 px-4 transition focus-within:border-brand', lookup.state === 'missing' ? 'border-red' : 'border-transparent')}>
            <input
              ref={inputRef}
              value={reg}
              onChange={e => setReg(e.target.value.toUpperCase())}
              onKeyDown={e => e.key === 'Enter' && start()}
              placeholder="e.g. MH-12-AB-1234"
              aria-label="Vehicle registration"
              className="min-w-0 flex-1 bg-transparent font-mono text-[1.25rem] font-semibold tracking-wide outline-none placeholder:font-sans placeholder:text-[1rem] placeholder:font-normal placeholder:text-ink-3"
            />
            {lookup.state === 'loading' ? <Loader2 size={19} className="animate-spin text-ink-3" /> : <Search size={19} className="text-ink-2" />}
          </span>
        </label>
        <div className="mt-2 min-h-5 text-[0.84rem]">
          {lookup.state === 'found' && lookup.v ? (
            <p className="flex flex-wrap items-center gap-x-2 text-green">
              <CheckCircle2 size={15} /> <b>{lookup.v.vehicle}</b>
              <span className="text-ink-2">
                · {lookup.v.driver} · {lookup.v.type}
                {lookup.v.shipmentId ? ` · ${lookup.v.shipmentId}` : ''} · {lookup.v.bay}
              </span>
            </p>
          ) : lookup.state === 'missing' ? (
            <p className="flex items-center gap-1.5 text-red">
              <CircleAlert size={15} /> Not in today’s gate queue. <Link href="/gate" className="font-semibold underline">Create a shipment / gate-in first</Link>
            </p>
          ) : null}
        </div>

        {done && tare && lookup.v ? null : (
        <>
        <p className="mt-4 mb-2 text-[0.88rem] font-semibold">Weighment Phase</p>
        <div role="radiogroup" aria-label="Weighment phase" className="grid gap-3 sm:grid-cols-2">
          {PHASES.map(p => {
            const on = phase === p.id;
            return (
              <button key={p.id} role="radio" aria-checked={on} onClick={() => setPhase(p.id)} className={cn('flex items-start gap-3 rounded-xl border px-4 py-3 text-left transition', on ? 'border-brand/40 bg-brand-soft/50' : 'border-transparent bg-surface-2 hover:border-line-strong')}>
                <span className={cn('mt-1 grid size-4 shrink-0 place-items-center rounded-full border-2', on ? 'border-brand' : 'border-ink-3')}>{on ? <span className="size-2 rounded-full bg-brand" /> : null}</span>
                <span>
                  <span className="block font-semibold">{p.title}</span>
                  <span className="text-[0.86rem] text-ink-2">{p.sub}</span>
                  {p.id === 'tare' && tare ? <span className="mt-1 block text-[0.78rem] font-semibold text-green">Recorded {fmt(tare.kg)} kg · {tare.at}</span> : null}
                </span>
              </button>
            );
          })}
        </div>

        <button onClick={start} className="brand-gradient mt-8 inline-flex h-14 w-full items-center justify-center gap-3 rounded-full text-[1.2rem] font-semibold text-white shadow-[0_14px_30px_-14px_var(--brand)] transition hover:brightness-105 active:scale-[0.99]">
          <Play size={18} /> Start Weighment
        </button>
        </>
        )}
      </section>

      {done && tare && lookup.v && wb.data && !summary ? (
        <div className="rise">
          <WeighmentSummary tare={tare} gross={done} licence={lookup.v.licence} camera={wb.data.camera} site={wb.data.site} onOk={newWeighment} />
        </div>
      ) : null}

      <section className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="mb-3 flex items-center gap-2">
          <Scale size={18} className="text-brand" />
          <h3 className="flex-1 text-[1.1rem] font-semibold">Today’s weighments</h3>
          <span className="text-[0.8rem] text-ink-3">Scale WB-01 · calibrated 06:00 AM</span>
        </div>
        {log.data?.length ? (
          <ul className="divide-y divide-line">
            {log.data.map(w => (
              <li key={w.id} className="rise flex flex-wrap items-center gap-3 py-3 text-[0.9rem]">
                <span className={cn('grid size-9 place-items-center rounded-xl', w.phase === 'gross' ? 'bg-green-soft text-green' : 'bg-blue-soft text-blue')}>
                  <Truck size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-mono font-semibold">{w.vehicle}</span>
                  <span className="text-[0.8rem] text-ink-3">
                    {w.id} · {w.at} · {w.driver}
                  </span>
                </span>
                <span className="rounded-md bg-muted px-2 py-0.5 text-[0.76rem] font-semibold">{w.phase === 'tare' ? 'Tare' : 'Gross'}</span>
                <span className="w-28 text-right font-semibold">{fmt(w.kg)} kg</span>
                <span className="w-32 text-right text-[0.84rem] font-semibold text-green">{w.netKg ? `Net ${fmt(w.netKg)} kg` : ''}</span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No weighments yet today" body="Saved tare and gross readings appear here with their slip number." />
        )}
      </section>

      {open ? <WeighmentModal key={open} vehicle={lookup.v ?? null} phase={phase} saving={saving} onCancel={() => setOpen(0)} onSave={save} /> : null}
      <Modal open={summary && !!tare && !!done && !!wb.data} onClose={() => setSummary(false)} label="Weighment details" className="max-w-[900px] bg-surface-2">
        <div className="thin-scroll max-h-[94vh] overflow-y-auto p-4 sm:p-5">
        {tare && done && lookup.v && wb.data ? <WeighmentSummary tare={tare} gross={done} licence={lookup.v.licence} camera={wb.data.camera} site={wb.data.site} onOk={newWeighment} /> : null}
        </div>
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
