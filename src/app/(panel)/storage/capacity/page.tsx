'use client';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {useLoad} from '@/api/useOp';
import {Block, PickWarehouse, label, nf, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {StorageHeader, outlineBtn, primaryBtn, storageCard} from '@/components/storage/StorageParts';
import {PageSkeleton} from '@/components/ui/primitives';
import {gridBins, storageRepository as S, type Capacity} from '@/repositories/storage.repository';
import {useCan} from '@/store/shell';

/** W8.08 "Bin Capacity" on storage/bins/:binId/capacity (02.93) + PATCH (02.96 / 02.97, warehouse.configure). */
function CapacityView() {
  const binId = useSearchParams().get('bin');
  const {warehouseId} = useDashScope();
  const can = useCan();
  const [tick, setTick] = useState(0);
  const [edit, setEdit] = useState(false);
  const res = useLoad(sig => (binId ? S.capacity(binId, {signal: sig}) : Promise.resolve(null)), [binId, tick]);
  return (
    <div className="space-y-5">
      <StorageHeader page="Bin Capacity" title="Bin Capacity" sub="Physical limits, utilisation and what the bin may hold." code="W8.08" />
      {!binId ? (
        <BinPicker warehouseId={warehouseId} />
      ) : (
        <Block s={res} h="h-80">
          {c =>
            c ? (
              <div className="rise space-y-5">
                <section className={storageCard}>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h2 className="flex-1 text-[1.5rem] font-semibold tracking-tight">{c.code}</h2>
                    <span className="text-[0.9rem] text-ink-2">{c.fillPct === null ? '—' : `${Math.round(c.fillPct)}% full`}</span>
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {(
                      [
                        ['Units', c.units.used, c.units.max, c.units.free, ''],
                        ['Weight', c.weightKg.used, c.weightKg.max, c.weightKg.free, 'kg'],
                        ['Volume', c.volumeM3.used, c.volumeM3.max, c.volumeM3.free, 'm³'],
                      ] as const
                    ).map(([k, used, max, free, u]) => (
                      <div key={k} className="rounded-xl border border-line p-4">
                        <p className="text-[0.82rem] text-ink-2">{k}</p>
                        <p className="mt-1 text-[1.3rem] font-semibold">
                          {nf(used)} / {max === null ? 'no limit' : nf(max)} {u}
                        </p>
                        <p className="text-[0.82rem] text-ink-2">
                          Free {free === null ? '—' : nf(free)} {u}
                          {k === 'Units' && c.units.incoming ? ` · ${nf(c.units.incoming)} incoming` : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-[0.82rem] text-ink-3">Weight and size are known for {nf(c.capacityKnownPct)}% of the units in this bin.</p>
                </section>
                <section className={storageCard}>
                  <h2 className="text-[1.1rem] font-semibold">Storage compatibility</h2>
                  <dl className="mt-3 grid grid-cols-1 gap-x-8 gap-y-2 text-[0.9rem] sm:grid-cols-2">
                    {(
                      [
                        ['Temperature classes', c.allowed.temperatureClasses.map(label).join(', ') || '—'],
                        ['Zone purpose', label(c.allowed.purpose)],
                        ['Bin type', label(c.allowed.binType)],
                        ['Secure zone', c.allowed.secure ? 'Yes' : 'No'],
                        ['Food grade', c.allowed.foodGrade ? 'Yes' : 'No'],
                        ['Fixed SKU', c.allowed.fixedVariantId ? 'Yes' : 'No'],
                        ['Category limits', c.allowed.categoryIds.length ? `${c.allowed.categoryIds.length} categories` : 'Any category'],
                        ['Kept out by rules', c.blockedBy.length ? c.blockedBy.map(r => label(r.type)).join(', ') : 'None'],
                      ] as const
                    ).map(([k, v]) => (
                      <div key={k} className="flex gap-2">
                        <dt className="text-ink-2">{k}</dt>
                        <dd className="min-w-0">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
                <div className="flex flex-wrap justify-between gap-3">
                  <Link href={`/storage/bin/${c.binId}`} className={outlineBtn}>
                    Back to bin
                  </Link>
                  {can('warehouse.configure') ? (
                    <button onClick={() => setEdit(true)} className={primaryBtn}>
                      Edit capacity
                    </button>
                  ) : null}
                </div>
                {edit ? <EditCapacity c={c} onClose={() => setEdit(false)} onSaved={() => (setEdit(false), setTick(t => t + 1))} reload={() => setTick(t => t + 1)} /> : null}
              </div>
            ) : null
          }
        </Block>
      )}
    </div>
  );
}

function EditCapacity({c, onClose, onSaved, reload}: {c: Capacity; onClose: () => void; onSaved: () => void; reload: () => void}) {
  const [units, setUnits] = useState(c.units.max === null ? '' : String(c.units.max));
  const [kg, setKg] = useState(String(c.weightKg.max));
  const [m3, setM3] = useState(String(c.volumeM3.max));
  const write = useWrite();
  const save = async () => {
    const r = await write.run(key => S.setCapacity(c.binId, {maxUnits: units === '' ? null : Number(units), maxWeightKg: Number(kg), volumeM3: Number(m3), expectedVersion: c.version}, key), {success: 'Capacity updated', reload});
    if (r) onSaved();
  };
  const fe = write.fieldErrors;
  const field = (value: string, set: (v: string) => void, lbl: string, unit: string, key: string, decimal: boolean) => (
    <FlowField label={lbl}>
      <div className="relative w-full">
        <input value={value} onChange={e => set(e.target.value.replace(decimal ? /[^\d.]/g : /\D/g, ''))} inputMode={decimal ? 'decimal' : 'numeric'} aria-label={lbl} className={`${fieldCls} pr-14`} />
        <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[0.9rem] text-ink-2">{unit}</span>
        {fe[key] ? <span className="text-[0.82rem] text-red">{fe[key]}</span> : null}
      </div>
    </FlowField>
  );
  return (
    <FieldModal open title={`Edit capacity · ${c.code}`} sub="Cannot go below what the bin already holds; bins must fit the rack." primary="Save capacity" onPrimary={save} onClose={onClose} busy={write.busy} disabled={!kg || !m3}>
      {field(units, setUnits, 'Max units (blank = no limit)', 'units', 'maxUnits', false)}
      {field(kg, setKg, 'Max weight', 'kg', 'maxWeightKg', true)}
      {field(m3, setM3, 'Volume', 'm³', 'volumeM3', true)}
    </FieldModal>
  );
}

function BinPicker({warehouseId}: {warehouseId?: string}) {
  const [q, setQ] = useState('');
  const res = useLoad(sig => (warehouseId && q.trim().length >= 1 ? S.grid({warehouseId, q: q.trim()}, {signal: sig}) : Promise.resolve(null)), [warehouseId, q]);
  if (!warehouseId) return <PickWarehouse what="Bin capacity" />;
  const bins = res.data ? gridBins(res.data).slice(0, 20) : [];
  return (
    <section className={storageCard}>
      <h2 className="font-semibold">Pick a bin</h2>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Bin code" aria-label="Bin code" className={`${fieldCls} mt-3`} />
      <ul className="mt-3 divide-y divide-line">
        {bins.map(b => (
          <li key={b.id}>
            <Link href={`/storage/capacity?bin=${b.id}`} className="flex gap-3 py-2.5 text-[0.9rem] hover:text-brand">
              <span className="font-mono font-semibold">{b.code}</span>
              <span className="text-ink-2">{b.zone.name}</span>
              <span className="ml-auto">
                {nf(b.usedUnits)} / {nf(b.maxUnits)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function CapacityPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CapacityView />
    </Suspense>
  );
}
