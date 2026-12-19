'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {AlertTriangle, ArrowRight, Box, Check, PackageOpen} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FloorTabs, Gate, KV, Notice, ShipmentPicker, WithIds, floorHref, refused, type FloorIds} from '@/components/pickpack/FloorKit';
import {PackKpis, PackLines, PackScan, PackState, PackSummary, boxSize, usePacking} from '@/components/pickpack/PackKit';
import {PCard, PickHeader, PP, PTag, pbtn} from '@/components/pickpack/PickKit';
import {cn} from '@/lib/hooks';
import {pickpackPackingRepository as repo, type PackingView} from '@/repositories/pickpack-packing.repository';
import {useCan} from '@/store/shell';

const FLAG: Record<string, string> = {COLD_CHAIN: 'Cold chain', HEAVY: 'Heavy'};
const RULE: Record<string, string> = {CONTAINER_AVAILABLE: 'A suitable box is set up', COLD_CAPABLE: 'Box keeps the temperature', WEIGHT_LIMIT: 'Within the weight limit', MATERIAL_STOCK: 'Packing material in stock'};

function Recommendation({v}: {v: PackingView}) {
  const router = useRouter();
  const can = useCan();
  const w = useWrite();
  const id = v.shipment.id;
  const rec = useLoad(sig => repo.cartonisation(id, sig), [id]);
  const open = v.shipment.status === 'PACKING' && !v.shipment.holdActive && can('fulfilment.manage');
  const apply = async (materialId: string, packageCount: number) => {
    const r = await w.run(k => repo.applyCartonisation(id, {materialId, packageCount}, {idempotencyKey: k}), {success: 'Boxes added', onError: refused('Could not add the boxes')});
    if (r) router.push(floorHref(PP.weight, {shipment: id}));
  };
  return (
    <PCard title="Packaging recommendation" icon={<PackageOpen size={18} />}>
      <Block s={rec} h="h-48">
        {c => {
          const p = c.recommended;
          return (
            <div className="space-y-4">
              {p ? (
                <div className="rounded-2xl border border-[#f6d2b4] bg-[#fff8f1] p-4 dark:bg-orange-soft/40">
                  <div className="flex items-start gap-3">
                    <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-surface text-brand">
                      <Box size={22} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold [overflow-wrap:anywhere]">
                        {nf(p.packageCount)} × {p.material.name}
                      </p>
                      <p className="text-[0.82rem] text-ink-2">{boxSize(p)}</p>
                    </div>
                  </div>
                  <KV
                    className="mt-2"
                    rows={[
                      ['Net per box', p.netKgPerPackage === null ? '—' : `${nf(p.netKgPerPackage, 2)} kg`],
                      ['Expected gross', p.estGrossKgPerPackage === null ? '—' : `${nf(p.estGrossKgPerPackage, 2)} kg`],
                      ['Volumetric', p.dimWeightKgPerPackage === null ? '—' : `${nf(p.dimWeightKgPerPackage, 2)} kg`],
                    ]}
                  />
                  {open ? (
                    <button type="button" disabled={w.busy} onClick={() => void apply(p.material.id, p.packageCount)} className={pbtn('orange', 'mt-3 w-full')}>
                      {v.packages.some(b => b.status === 'OPEN') ? 'Replace open boxes with this' : 'Use this box'}
                    </button>
                  ) : null}
                </div>
              ) : (
                <Notice>{c.warnings[0] ?? 'No suitable box is set up.'}</Notice>
              )}
              {c.handlingFlags.length ? (
                <div className="flex flex-wrap gap-2">
                  {c.handlingFlags.map(f => (
                    <PTag key={f} tone={f === 'COLD_CHAIN' ? 'sky' : 'amber'}>
                      {FLAG[f] ?? label(f)}
                    </PTag>
                  ))}
                </div>
              ) : null}
              <ul className="space-y-2 text-[0.86rem]">
                {c.ruleChecks.map(r => (
                  <li key={r.key} className="flex items-center gap-2.5">
                    <span className={cn('grid size-5 shrink-0 place-items-center rounded-full text-white', r.ok ? 'bg-green' : 'bg-red')}>{r.ok ? <Check size={12} strokeWidth={3} /> : <AlertTriangle size={11} />}</span>
                    <span className="min-w-0">{RULE[r.key] ?? label(r.key)}</span>
                  </li>
                ))}
              </ul>
              {p && c.warnings.length ? <p className="text-[0.82rem] text-[#b4570d] dark:text-amber">{c.warnings.join(' · ')}</p> : null}
              {c.alternatives.length ? (
                <div>
                  <p className="text-[0.82rem] font-semibold text-ink-2">Other options</p>
                  <ul className="mt-1 divide-y divide-line">
                    {c.alternatives.map(a => (
                      <li key={a.material.id} className="flex items-center gap-3 py-2.5 text-[0.84rem]">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium" title={a.material.name}>
                            {nf(a.packageCount)} × {a.material.name}
                          </span>
                          <span className="block text-[0.76rem] text-ink-3">{boxSize(a)}</span>
                        </span>
                        {open ? (
                          <button type="button" disabled={w.busy} onClick={() => void apply(a.material.id, a.packageCount)} className="shrink-0 font-semibold text-brand hover:underline disabled:opacity-50">
                            Use
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          );
        }}
      </Block>
    </PCard>
  );
}

function VerifyScreen({ids}: {ids: FloorIds}) {
  const pack = usePacking(ids);
  return (
    <div className="space-y-5">
      <PickHeader crumb="Scan & Match" title="Verify Picked Items" subtitle="Scan every picked item into the box and match it with the order." noToday />
      <FloorTabs ids={ids} />
      <Gate s={pack} has={!!(ids.task || ids.shipment)} chooser={<ShipmentPicker stage="packing" title="Choose a picked shipment" empty="No shipment is waiting to be packed" />}>
        {v => (
          <div className="space-y-4">
            <PackState v={v} ids={ids} screen="pack" />
            <PackKpis v={v} />
            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
              <PCard title="Scan and match" sub="Product, batch and quantity are checked on every scan.">
                <PackScan v={v} reload={pack.retry} />
                <div className="mt-4">
                  <PackLines v={v} />
                </div>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <Link href={floorHref(PP.station, {shipment: v.shipment.id})} className={pbtn('white', 'flex-1')}>
                    Packing station
                  </Link>
                  <Link href={floorHref(PP.weight, {shipment: v.shipment.id})} className={pbtn(v.readiness.allScanned && v.packages.length > 0 ? 'orange' : 'white', 'flex-1')}>
                    Weigh boxes <ArrowRight size={15} />
                  </Link>
                </div>
              </PCard>
              <div className="min-w-0 space-y-4">
                <Recommendation v={v} />
                <PackSummary v={v} />
              </div>
            </div>
          </div>
        )}
      </Gate>
    </div>
  );
}

export default function VerifyPickedItemsPage() {
  return <WithIds>{ids => <VerifyScreen ids={ids} />}</WithIds>;
}
