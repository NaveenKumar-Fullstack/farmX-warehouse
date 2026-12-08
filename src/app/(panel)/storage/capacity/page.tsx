'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {StorageHeader, outlineBtn, primaryBtn, storageCard} from '@/components/storage/StorageParts';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {fmt, useResource} from '@/lib/hooks';
import {binFree, binLoad, storageRepository} from '@/repositories/storage.repository';

const DEFAULT_BIN = 'C1-R02-S3-B04';
const num = (n: number, d = 0) => n.toLocaleString('en-IN', {minimumFractionDigits: d, maximumFractionDigits: d});

function Capacity() {
  const router = useRouter();
  const code = useSearchParams().get('bin') || DEFAULT_BIN;
  const res = useResource(() => storageRepository.bin(code), [code]);
  const [edit, setEdit] = useState<{units: string; kg: string; m3: string; busy: boolean; err: string} | null>(null);
  const [saved, setSaved] = useState<{code: string; max: number; free: number} | null>(null);
  const b = res.data?.bin;
  const load = b ? binLoad(b) : null;
  const pct = b ? Math.min(100, Math.round((b.used / b.capacity) * 100)) : 0;

  const save = async () => {
    if (!edit || !b) return;
    setEdit({...edit, busy: true, err: ''});
    try {
      const nb = await storageRepository.updateCapacity(b.code, Number(edit.units), Number(edit.kg), Number(edit.m3));
      setEdit(null);
      setSaved({code: nb.code, max: nb.capacity, free: binFree(nb)});
      res.retry();
    } catch (e) {
      setEdit(x => (x ? {...x, busy: false, err: (e as Error).message} : x));
    }
  };
  const field = (k: 'units' | 'kg' | 'm3', label: string, unit: string) => (
    <FlowField label={label}>
      <div className="relative">
        <input
          value={edit?.[k] ?? ''}
          onChange={e => setEdit(x => (x ? {...x, [k]: e.target.value.replace(k === 'units' ? /\D/g : /[^\d.]/g, ''), err: ''} : x))}
          inputMode={k === 'units' ? 'numeric' : 'decimal'}
          aria-label={label}
          className={`${fieldCls} pr-14`}
        />
        <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[0.9rem] text-ink-2">{unit}</span>
      </div>
    </FlowField>
  );

  return (
    <div className="space-y-5">
      <StorageHeader page="Bin Capacity" title="Bin Capacity" sub="Review physical limits, utilization and storage compatibility." code="W8.08" />
      {res.status === 'error' && !b ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : !b || !load || !res.data ? (
        <PageSkeleton />
      ) : (
        <div className="rise space-y-5">
          <section className={storageCard}>
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="text-[1.15rem] font-semibold">Capacity and storage class</h2>
              <span className="text-[0.9rem] text-ink-2">· {b.code}</span>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <p className="text-[clamp(1.3rem,2.4vw,1.6rem)] font-semibold">{fmt(b.capacity)} maximum</p>
              <p className="text-[clamp(1.3rem,2.4vw,1.6rem)] font-semibold">{fmt(b.used)} occupied</p>
              <p className="text-[clamp(1.3rem,2.4vw,1.6rem)] font-semibold text-green">{fmt(binFree(b))} available</p>
            </div>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Bin utilization">
              <div className="h-full rounded-full bg-brand" style={{width: `${pct}%`}} />
            </div>
            <div className="thin-scroll mt-5 overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[0.9rem]">
                <thead className="bg-surface-2 text-[0.8rem] font-semibold text-ink-2">
                  <tr>
                    <th className="rounded-l-lg px-3 py-3.5">Metric</th>
                    <th className="px-3 py-3.5">Maximum</th>
                    <th className="px-3 py-3.5">Occupied</th>
                    <th className="rounded-r-lg px-3 py-3.5">Available</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {[
                    ['Units', num(b.capacity), num(b.used), num(binFree(b))],
                    ['Weight', `${num(b.weightCap)} kg`, `${num(load.kg, 1)} kg`, `${num(Math.max(0, b.weightCap - load.kg), 1)} kg`],
                    ['Volume', `${num(b.volumeCap, 3)} m³`, `${num(load.m3, 3)} m³`, `${num(Math.max(0, b.volumeCap - load.m3), 3)} m³`],
                  ].map(([k, ...v]) => (
                    <tr key={k}>
                      <td className="px-3 py-4 font-semibold">{k}</td>
                      <td className="px-3 py-4">{v[0]}</td>
                      <td className="px-3 py-4">{v[1]}</td>
                      <td className="px-3 py-4 text-green">{v[2]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={storageCard}>
            <h2 className="text-[1.15rem] font-semibold">Storage compatibility</h2>
            <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-3">
              <p className="text-[0.95rem] text-ink-2">Allowed: {res.data.compat.allowed}</p>
              <p className="text-[0.95rem] text-ink-2">Blocked: {res.data.compat.blocked}</p>
              <span className="flex-1" />
              <button onClick={() => setEdit({units: String(b.capacity), kg: String(b.weightCap), m3: String(b.volumeCap), busy: false, err: ''})} className={`${primaryBtn} min-w-[170px]`}>
                Edit capacity
              </button>
            </div>
          </section>
          <button onClick={() => router.back()} className={`${outlineBtn} min-w-[130px]`}>
            Back
          </button>
        </div>
      )}

      <FieldModal open={!!edit} title="Edit bin capacity" sub="Supervisor must validate capacity changes." primary="Save capacity" onPrimary={save} onClose={() => setEdit(null)} busy={edit?.busy} error={edit?.err} disabled={!edit?.units || !edit?.kg || !edit?.m3}>
        {field('units', 'Maximum units', 'units')}
        {field('kg', 'Maximum weight', 'kg')}
        {field('m3', 'Maximum volume', 'm³')}
      </FieldModal>
      <FieldModal open={!!saved} title="Capacity updated" sub="The bin capacity settings were saved." primary="Back to capacity" onPrimary={() => setSaved(null)} onClose={() => setSaved(null)}>
        <FlowField label="Bin">{saved?.code ?? ''}</FlowField>
        <FlowField label="Maximum">{saved ? `${fmt(saved.max)} units` : ''}</FlowField>
        <FlowField label="Available">{saved ? `${fmt(saved.free)} units` : ''}</FlowField>
      </FieldModal>
    </div>
  );
}

export default function BinCapacityPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Capacity />
    </Suspense>
  );
}
