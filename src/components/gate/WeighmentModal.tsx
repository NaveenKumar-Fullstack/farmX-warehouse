'use client';
/**
 * Weighbridge capture (W5.09). The live scale feed is NOT_AVAILABLE (manual scales), so the reading
 * is typed from the scale display; the slip photo is uploaded as a gate_document receipt.
 */
import {useState, type ReactNode} from 'react';
import {BadgeCheck, Camera, Check, Download, Printer} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {AssetImage} from '@/components/ui/AssetImage';
import {ComingSoon} from '@/components/ui/ApiStates';
import {Button} from '@/components/ui/primitives';
import {Modal} from '@/components/ui/Modal';
import {cn, fmt} from '@/lib/hooks';
import {gateEntriesRepository as repo, type EntryWeighments, type Scale, type WeighKind, type Weighment} from '@/repositories/gate-entries.repository';
import {toast} from '@/store';

export const stampOf = (iso: string | null | undefined) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : `${d.toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'}).toUpperCase()}, ${d.toLocaleDateString('en-IN', {day: '2-digit', month: 'short', year: 'numeric'})}`;
};

const KIND_TITLE: Record<WeighKind, string> = {GROSS: 'Gross weight (loaded)', TARE: 'Tare weight (empty)', EXIT_CHECK: 'Exit weight check'};

/** One weight card (tare = green / gross = orange). */
export function WeightCard({kind, kg, vehicle, driver, stamp, footer, children}: {kind: WeighKind; kg: number | null; vehicle: string; driver: string; stamp: string; footer?: ReactNode; children?: ReactNode}) {
  const loaded = kind !== 'TARE';
  return (
    <div>
      <div className="flex items-center gap-3">
        <span className={cn('grid size-7 place-items-center rounded-full text-[0.78rem] font-bold text-white', loaded ? 'bg-brand' : 'bg-[#0f6b47]')}>{kind === 'GROSS' ? 1 : kind === 'TARE' ? 2 : 3}</span>
        <p className="flex-1 text-[1.2rem] font-semibold tracking-tight">{KIND_TITLE[kind]}</p>
        <span className={cn('rounded-md px-2 py-0.5 text-[0.72rem] font-bold tracking-wider', loaded ? 'bg-red-soft text-red' : 'bg-[#5eeaa8] text-[#064e3b]')}>{loaded ? 'LOADED' : 'EMPTY'}</span>
      </div>
      <div className="mt-6 grid items-center gap-3 rounded-2xl bg-surface-2 p-2 sm:grid-cols-[1fr_1.15fr]">
        <div className="py-4 text-center">
          {children ?? (
            <>
              <p className="text-[0.72rem] leading-relaxed font-semibold tracking-[0.12em] text-ink-2 uppercase">Recorded reading</p>
              <p className="mt-2 flex items-baseline justify-center gap-2">
                <span className={cn('text-[2.5rem] leading-none font-bold tracking-tight tabular-nums', loaded ? 'text-[#c2410c] dark:text-[#ff8a4c]' : 'text-[#0f6b47] dark:text-green')}>{kg === null ? '—' : fmt(kg)}</span>
                <span className="text-[1.1rem] text-ink-2">kg</span>
              </p>
            </>
          )}
        </div>
        <div className="relative overflow-hidden rounded-xl">
          <AssetImage name="truckPhoto" sizes="(min-width: 768px) 240px, 60vw" className="block aspect-[16/10.5] w-full -scale-x-100 object-cover" />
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
          <dt className="text-ink-2">Driver</dt>
          <dd className="font-semibold">{driver}</dd>
        </div>
      </dl>
      {footer}
    </div>
  );
}

export type CaptureForm = {weightKg: number; scaleId: string | null; slipNo: string | null; slip: File | null};

/** Manual capture of one reading (POST gate/entries/{id}/weighments is done by the caller). */
export function WeighmentModal({vehicle, driver, kind, scales, onCancel, onSave, saving, error}: {vehicle: string; driver: string; kind: WeighKind; scales: readonly Scale[]; onCancel: () => void; onSave: (f: CaptureForm) => void; saving?: boolean; error?: string}) {
  const active = scales.filter(s => s.status === 'ACTIVE');
  const [kg, setKg] = useState('');
  const [scaleId, setScaleId] = useState(active[0]?.id ?? '');
  const [slipNo, setSlipNo] = useState('');
  const [slip, setSlip] = useState<File | null>(null);
  const scale = active.find(s => s.id === scaleId) ?? null;
  const n = Number(kg);
  const bad = !(n > 0) || n > 200_000 || (scale !== null && n > scale.maxCapacityKg);
  const field = 'h-11 w-full rounded-lg border border-line bg-surface px-3 text-[0.95rem] outline-none focus:border-brand';
  return (
    <Modal open onClose={onCancel} label={KIND_TITLE[kind]} className="max-w-[520px]" dismissable={!saving}>
      <div className="p-4 sm:p-5">
        <WeightCard
          kind={kind}
          kg={null}
          vehicle={vehicle}
          driver={driver}
          stamp={stampOf(new Date().toISOString())}
          footer={
            <div className="mt-5 space-y-3">
              <label className="block text-[0.88rem] font-semibold">
                Scale {active.length ? '*' : ''}
                <select value={scaleId} onChange={e => setScaleId(e.target.value)} className={cn(field, 'mt-1 font-normal')} aria-label="Scale">
                  {active.length === 0 ? <option value="">No active scale</option> : null}
                  {active.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.code} · {s.name} · max {fmt(s.maxCapacityKg)} kg{s.calibration === 'EXPIRED' ? ' · calibration expired' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-[0.88rem] font-semibold">
                Slip No.
                <input value={slipNo} onChange={e => setSlipNo(e.target.value)} maxLength={40} className={cn(field, 'mt-1 font-normal')} aria-label="Slip number" />
              </label>
              <label className="block text-[0.88rem] font-semibold">
                Slip photo / PDF
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => setSlip(e.target.files?.[0] ?? null)} className="mt-1 block w-full text-[0.86rem] font-normal" aria-label="Slip file" />
              </label>
              {error ? (
                <p role="alert" className="rounded-lg bg-red-soft px-3 py-2 text-[0.86rem] text-red">
                  {error}
                </p>
              ) : null}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <Button size="lg" className="rounded-full" disabled={bad} loading={saving} onClick={() => onSave({weightKg: n, scaleId: scaleId || null, slipNo: slipNo.trim() || null, slip})}>
                  Save reading
                </Button>
                <button onClick={onCancel} disabled={saving} className="h-12 rounded-full bg-blue-soft font-semibold hover:brightness-95 disabled:opacity-50">
                  Cancel
                </button>
              </div>
            </div>
          }>
          <p className="flex items-center justify-center gap-2 text-[0.72rem] font-semibold tracking-[0.12em] text-ink-2 uppercase">
            Live scale feed <ComingSoon />
          </p>
          <p className="mt-3 flex items-baseline justify-center gap-2 px-3">
            <input value={kg} onChange={e => setKg(e.target.value.replace(/[^\d.]/g, ''))} inputMode="decimal" autoFocus placeholder="0" aria-label="Weight in kg" className="w-full min-w-0 bg-transparent text-center text-[2.3rem] leading-none font-bold tracking-tight tabular-nums outline-none" />
            <span className="text-[1.1rem] text-ink-2">kg</span>
          </p>
          <p className="mt-2 text-[0.76rem] text-ink-3">Type the reading shown on the scale display.</p>
        </WeightCard>
      </div>
    </Modal>
  );
}

/** Upload the slip (if any) then hand back the capture body. */
export async function captureBody(kind: WeighKind, f: CaptureForm) {
  const slipReceipt = f.slip ? await repo.upload(f.slip) : null;
  return {kind, weightKg: f.weightKg, scaleId: f.scaleId, slipNo: f.slipNo, slipReceipt};
}

/** Gross + tare cards and the net "Weighment Details" with the backend slip PDF. */
export function WeighmentSummary({w, onOk}: {w: EntryWeighments; onOk: () => void}) {
  const [busy, setBusy] = useState<'print' | 'pdf' | null>(null);
  const cards = [w.gross, w.tare].filter((x): x is Weighment => x !== null);
  const slip = async (mode: 'print' | 'pdf') => {
    setBusy(mode);
    try {
      const file = await repo.slipPdf(w.entryId);
      if (mode === 'pdf' || file.kind === 'url') saveFile(file, `weighment-${w.entryNo}.pdf`);
      else {
        const url = URL.createObjectURL(file.blob);
        const win = window.open(url, '_blank', 'noopener');
        if (!win) toast.error('Pop-up blocked', 'Allow pop-ups for this site to print the slip.');
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
    } catch (e) {
      toast.error('Slip not available', errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
        {cards.map(x => (
          <div key={x.id} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
            <WeightCard kind={x.kind} kg={x.weightKg} vehicle={w.vehicleDisplay} driver={w.driver.name} stamp={stampOf(x.capturedAt)} />
            <p className="mt-2 text-[0.8rem] text-ink-2">
              Scale {x.scale.code ?? '—'} · slip {x.slipNo ?? '—'} · {x.method.toLowerCase()}
            </p>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
        <div className="mb-4 flex items-center gap-3">
          <span className="grid size-7 place-items-center rounded-full bg-green text-white">
            <Check size={15} strokeWidth={3} />
          </span>
          <p className="flex-1 text-[1.2rem] font-semibold tracking-tight">Weighment Details</p>
          <span className="rounded-md bg-[#5eeaa8] px-2 py-0.5 text-[0.72rem] font-bold tracking-wider text-[#064e3b]">{w.details.status}</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl bg-surface-2 p-3 text-[0.9rem]">
            <dl className="space-y-2.5 px-1">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Vehicle No.</dt>
                <dd className="text-[1rem] font-bold">{w.vehicleDisplay}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Gross Weight</dt>
                <dd className="font-medium">{w.kpis.grossKg === null ? '—' : `${fmt(w.kpis.grossKg)} kg`}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-2">Tare Weight</dt>
                <dd className="font-medium">{w.kpis.tareKg === null ? '—' : `${fmt(w.kpis.tareKg)} kg`}</dd>
              </div>
            </dl>
            <div className="mt-3 flex items-center justify-between rounded-xl border-l-4 border-[#0f6b47] bg-surface px-4 py-3 shadow-card">
              <span>
                <span className="block text-[0.72rem] font-bold tracking-wider text-[#0f6b47] uppercase dark:text-green">Net Cargo Weight</span>
                <span className="text-[1.9rem] leading-tight font-bold text-[#0f6b47] dark:text-green">{w.details.netCargoKg === null ? '—' : fmt(w.details.netCargoKg)}</span> <span className="text-[1.1rem] text-ink-2">kg</span>
              </span>
              <BadgeCheck size={30} className="text-[#0f6b47] dark:text-green" />
            </div>
            <div className="mt-3 flex justify-between px-1 text-[0.8rem] font-semibold">
              <span>Date &amp; Time</span>
              <span>{stampOf(w.details.at)}</span>
            </div>
          </div>
          <div className="grid min-h-44 place-items-center rounded-2xl bg-surface-2 text-center">
            <div>
              <Camera size={22} className="mx-auto text-ink-3" />
              <p className="mt-2 text-[0.86rem] font-semibold">Plate camera</p>
              <ComingSoon className="mt-1" />
            </div>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          <button onClick={() => slip('print')} disabled={busy !== null} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-surface-2 text-[0.9rem] font-semibold hover:bg-muted disabled:opacity-60">
            <Printer size={16} /> Print Slip
          </button>
          <button onClick={() => slip('pdf')} disabled={busy !== null} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-surface-2 text-[0.9rem] font-semibold hover:bg-muted disabled:opacity-60">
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
