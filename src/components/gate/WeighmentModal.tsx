'use client';
import {useEffect, useState, type ReactNode} from 'react';
import {Activity, BadgeCheck, Camera, Check, CheckCircle2, Download, Printer} from 'lucide-react';
import {AssetImage} from '@/components/ui/AssetImage';
import {WeighbridgeCctvArt} from '@/components/illustrations/scenes';
import {Button} from '@/components/ui/primitives';
import {Modal} from '@/components/ui/Modal';
import {cn, fmt} from '@/lib/hooks';
import {downloadBlob, makePdf, printHtml} from '@/lib/pdf';
import {toast} from '@/store';
import type {GateVehicle, WeighPhase, Weighment} from '@/types';

/** Animated scale: climbs, wobbles, then settles on the target reading. */
function useScaleReading(target: number, active: boolean) {
  const [kg, setKg] = useState(0);
  const [stable, setStable] = useState(false);
  useEffect(() => {
    if (!active) return;
    setKg(0);
    setStable(false);
    const t0 = performance.now();
    const RISE = 1300;
    const SETTLE = 2300;
    let raf = 0;
    const tick = (now: number) => {
      const t = now - t0;
      if (t < RISE) setKg(Math.round(target * (1 - Math.pow(1 - t / RISE, 3)) * 1.02));
      else if (t < SETTLE) setKg(Math.round((target + Math.sin(t / 55) * 60 * (1 - (t - RISE) / (SETTLE - RISE))) / 10) * 10);
      else {
        setKg(target);
        setStable(true);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, active]);
  return {kg, stable};
}

export const stampOf = (d = new Date()) => `${d.toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'}).toUpperCase()}, ${d.toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric'})}`;

/** One weight card (tare = green / gross = orange), used live in the modal and static in the summary. */
export function WeightCard({phase, kg, vehicle, driver, licence, stamp, live, footer}: {phase: WeighPhase; kg: number; vehicle: string; driver: string; licence: string; stamp: string; live?: {stable: boolean}; footer?: ReactNode}) {
  const gross = phase === 'gross';
  return (
    <div>
      <div className="flex items-center gap-3">
        <span className={cn('grid size-7 place-items-center rounded-full text-[0.78rem] font-bold text-white', gross ? 'bg-brand' : 'bg-[#0f6b47]')}>{gross ? 2 : 1}</span>
        <p className="flex-1 text-[1.2rem] font-semibold tracking-tight">{gross ? 'Second Weight (Gross)' : 'First Weight (Tare)'}</p>
        <span className={cn('rounded-md px-2 py-0.5 text-[0.72rem] font-bold tracking-wider', gross ? 'bg-red-soft text-red' : 'bg-[#5eeaa8] text-[#064e3b]')}>{gross ? 'LOADED' : 'ACTIVE GATE'}</span>
      </div>
      <div className="mt-6 grid items-center gap-3 rounded-2xl bg-surface-2 p-2 sm:grid-cols-[1fr_1.15fr]">
        <div className="py-4 text-center">
          <p className="text-[0.72rem] leading-relaxed font-semibold tracking-[0.12em] text-ink-2 uppercase">
            {gross ? 'Live Scale Beam' : 'Calibrated Digital'}
            <br />
            Readout
          </p>
          <p className="mt-2 flex items-baseline justify-center gap-2">
            <span
              aria-live="polite"
              className={cn('text-[2.5rem] leading-none font-bold tracking-tight tabular-nums transition-colors', live && !live.stable ? 'text-ink-2' : gross ? 'text-[#c2410c] dark:text-[#ff8a4c]' : 'text-[#0f6b47] dark:text-green')}>
              {fmt(kg)}
            </span>
            <span className="text-[1.1rem] text-ink-2">kg</span>
          </p>
          {live ? (
            <p className={cn('mt-2 inline-flex items-center gap-1 text-[0.76rem] font-semibold', live.stable ? 'text-green' : 'text-amber')}>
              {live.stable ? <CheckCircle2 size={13} /> : <Activity size={13} className="animate-pulse" />}
              {live.stable ? 'Stable reading locked' : 'Stabilizing…'}
            </p>
          ) : null}
        </div>
        <div className="relative overflow-hidden rounded-xl">
          <AssetImage name="truckPhoto" sizes="(min-width: 768px) 240px, 60vw" className="block aspect-[16/10.5] w-full -scale-x-100 object-cover" />
          {live && !live.stable ? <span className="scan-sweep absolute inset-0 bg-gradient-to-r from-transparent via-white/25 to-transparent" /> : null}
        </div>
      </div>
      <dl className="mt-6 space-y-3 text-[0.92rem]">
        <div className="flex items-center justify-between gap-3 border-b border-line pb-2">
          <dt className="text-ink-2">Vehicle No.</dt>
          <dd className="font-bold tracking-wide">{vehicle}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-ink-2">Timestamp</dt>
          <dd className="font-semibold">{stamp}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-ink-2">Driver Verified</dt>
          <dd className="font-semibold text-[#0f6b47] dark:text-green">
            {driver} ({licence})
          </dd>
        </div>
      </dl>
      {footer}
    </div>
  );
}

export function WeighmentModal({vehicle, phase, onCancel, onSave, saving}: {vehicle: GateVehicle | null; phase: WeighPhase; onCancel: () => void; onSave: (kg: number) => void; saving?: boolean}) {
  const target = vehicle ? (phase === 'tare' ? vehicle.tareKg : vehicle.grossKg) : 0;
  const {kg, stable} = useScaleReading(target, !!vehicle);
  const [stamp] = useState(() => stampOf());
  const gross = phase === 'gross';
  return (
    <Modal open={!!vehicle} onClose={onCancel} label={gross ? 'Second weight (gross)' : 'First weight (tare)'} className="max-w-[490px]" dismissable={!saving}>
      {vehicle ? (
        <div className="p-4 sm:p-5">
          <WeightCard
            phase={phase}
            kg={kg}
            vehicle={vehicle.vehicle}
            driver={vehicle.driver}
            licence={vehicle.licence}
            stamp={stamp}
            live={{stable}}
            footer={
              <div className="mt-7 grid grid-cols-2 gap-3">
                <Button size="lg" className="rounded-full" disabled={!stable} loading={saving} onClick={() => onSave(target)}>
                  {gross ? 'Calculate Net' : 'Save & Next'}
                </Button>
                <button onClick={onCancel} disabled={saving} className="h-12 rounded-full bg-blue-soft font-semibold hover:brightness-95 disabled:opacity-50">
                  Cancel
                </button>
              </div>
            }
          />
        </div>
      ) : null}
    </Modal>
  );
}

/** Tare + gross cards and the net "Weighment Details" (modal after Calculate Net, and inline on the page). */
export function WeighmentSummary({tare, gross, licence, camera, site, onOk}: {tare: Weighment; gross: Weighment; licence: string; camera: string; site: string; onOk: () => void}) {
  const net = gross.kg - tare.kg;
  const slipId = gross.id;
  const rows: [string, string][] = [
    ['Slip No.', slipId],
    ['Vehicle No.', gross.vehicle],
    ['Driver', `${gross.driver} (${licence})`],
    ['Tare Weight', `${fmt(tare.kg)} kg  -  ${tare.at}`],
    ['Gross Weight', `${fmt(gross.kg)} kg  -  ${gross.at}`],
  ];
  const print = () => {
    const ok = printHtml(
      `Weighment slip ${slipId}`,
      `<div class="bar"></div><h1>FarmX Weighment Slip</h1><p class="muted">${site} · ${camera}</p>
       <table>${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}
       <tr><td><b>Net Cargo Weight</b></td><td style="font-size:18px;color:#0f6b47">${fmt(net)} kg</td></tr></table>
       <p class="muted" style="margin-top:28px">Operator signature ____________________ &nbsp; Driver signature ____________________</p>`,
    );
    if (!ok) toast.error('Pop-up blocked', 'Allow pop-ups for this site to print the slip.');
  };
  const pdf = () => {
    downloadBlob(
      makePdf([
        {text: 'FarmX Weighment Slip', size: 18, bold: true},
        {text: `${site} - ${camera}`, size: 9, color: [0.42, 0.45, 0.5]},
        {rule: true},
        ...rows.map(([k, v]) => ({text: k, right: v, size: 10})),
        {rule: true},
        {text: 'Net Cargo Weight', right: `${fmt(net)} kg`, size: 14, bold: true, color: [0.06, 0.42, 0.28] as [number, number, number]},
        {text: ' ', size: 20},
        {text: 'Operator signature ________________      Driver signature ________________', size: 8, color: [0.42, 0.45, 0.5]},
      ]),
      `weighment-${slipId}.pdf`,
    );
    toast.success('PDF downloaded', `weighment-${slipId}.pdf`);
  };
  return (
    <div className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
        {[tare, gross].map(w => (
          <div key={w.id} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
            <WeightCard phase={w.phase} kg={w.kg} vehicle={w.vehicle} driver={w.driver} licence={licence} stamp={w.at} />
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
        <div className="mb-4 flex items-center gap-3">
          <span className="grid size-7 place-items-center rounded-full bg-green text-white">
            <Check size={15} strokeWidth={3} />
          </span>
          <p className="flex-1 text-[1.2rem] font-semibold tracking-tight">Weighment Details</p>
          <span className="rounded-md bg-[#5eeaa8] px-2 py-0.5 text-[0.72rem] font-bold tracking-wider text-[#064e3b]">COMPLETED</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl bg-surface-2 p-3 text-[0.9rem]">
            <dl className="space-y-2.5 px-1">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Vehicle No.</dt>
                <dd className="text-[1rem] font-bold">{gross.vehicle}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Tare Weight</dt>
                <dd className="font-medium">{fmt(tare.kg)} kg</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Gross Weight</dt>
                <dd className="font-medium">{fmt(gross.kg)} kg</dd>
              </div>
            </dl>
            <div className="mt-3 flex items-center justify-between rounded-xl border-l-4 border-[#0f6b47] bg-surface px-4 py-3 shadow-card">
              <span>
                <span className="block text-[0.72rem] font-bold tracking-wider text-[#0f6b47] uppercase dark:text-green">Net Cargo Weight</span>
                <span className="text-[1.9rem] leading-tight font-bold text-[#0f6b47] dark:text-green">{fmt(net)}</span> <span className="text-[1.1rem] text-ink-2">kg</span>
              </span>
              <BadgeCheck size={30} className="text-[#0f6b47] dark:text-green" />
            </div>
            <div className="mt-3 flex justify-between px-1 text-[0.8rem] font-semibold">
              <span>Date &amp; Time</span>
              <span>{gross.at}</span>
            </div>
          </div>
          <div className="relative min-h-44 overflow-hidden rounded-2xl">
            <WeighbridgeCctvArt className="absolute inset-0 size-full" stamp={gross.at} />
            <span className="absolute bottom-2.5 left-3 inline-flex items-center gap-1.5 font-mono text-[0.74rem] font-semibold text-white">
              <Camera size={13} className="text-[#5eeaa8]" /> {camera}
            </span>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          <button onClick={print} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-surface-2 text-[0.9rem] font-semibold hover:bg-muted">
            <Printer size={16} /> Print Slip
          </button>
          <button onClick={pdf} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-surface-2 text-[0.9rem] font-semibold hover:bg-muted">
            <Download size={16} /> PDF
          </button>
          <Button size="lg" className="h-11" onClick={onOk}>
            <Check size={16} /> OK
          </Button>
        </div>
      </div>
    </div>
  );
}
