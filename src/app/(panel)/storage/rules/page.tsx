'use client';
import {Lock} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, PickWarehouse, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {StorageHeader, storageCard} from '@/components/storage/StorageParts';
import {Badge} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {putawayRepository} from '@/repositories/putaway.repository';
import {storageRepository} from '@/repositories/storage.repository';
import {useCan} from '@/store/shell';

const p2 = (n: number) => String(n).padStart(2, '0');

/**
 * W8.09 "Put-away Strategy Rules" — read-only on the panel: GET putaway/strategy (inventory.view) and the
 * storage compatibility rules (staff read, warehouse.view). Editing both is admin setup (warehouse.configure).
 */
export default function StrategyRulesPage() {
  const {warehouseId} = useDashScope();
  const can = useCan();
  const strategy = useLoad(sig => (warehouseId ? putawayRepository.strategy(warehouseId, {signal: sig}) : Promise.resolve(null)), [warehouseId]);
  const showRules = !!warehouseId && can('warehouse.view');
  const rules = useLoad(sig => (showRules ? storageRepository.rules(warehouseId!, {signal: sig}) : Promise.resolve(null)), [warehouseId, showRules]);
  const summary = useLoad(sig => (showRules ? storageRepository.rulesSummary(warehouseId!, {signal: sig}) : Promise.resolve(null)), [warehouseId, showRules]);

  return (
    <div className="space-y-5">
      <StorageHeader page="Strategy Rules" title="Put-away Strategy Rules" sub="How compatible bins are ordered for put-away, and the storage rules that keep stock apart." code="W8.09" />
      {!warehouseId ? (
        <PickWarehouse what="Strategy rules" />
      ) : (
        <>
          <Block s={strategy} h="h-60">
            {s =>
              s ? (
                <section className={storageCard}>
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="min-w-0 flex-1 text-[1.15rem] font-semibold">Bin ordering (priority 1 first)</h2>
                    {s.isDefault ? <Badge tone="grey">Default strategy</Badge> : <Badge tone="green">{s.auditNo ?? `v${s.version}`}</Badge>}
                    <span className="inline-flex items-center gap-1.5 text-[0.82rem] text-ink-3">
                      <Lock size={13} /> Edited in admin setup
                    </span>
                  </div>
                  <ol className="mt-4 space-y-2">
                    {[...s.rules]
                      .sort((a, b) => a.priority - b.priority)
                      .map(r => (
                        <li key={r.type} className={cn('flex items-center gap-4 rounded-xl border border-line px-4 py-3', !r.enabled && 'opacity-55')}>
                          <span className="grid size-9 place-items-center rounded-lg bg-orange-soft font-mono text-[0.86rem] font-semibold text-[#c2410c] dark:text-orange">{p2(r.priority)}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold">{r.name || label(r.type)}</span>
                            <span className="text-[0.84rem] text-ink-2">{r.condition}</span>
                          </span>
                          <span className={cn('text-[0.82rem] font-semibold', r.enabled ? 'text-green' : 'text-ink-3')}>{r.enabled ? 'On' : 'Off'}</span>
                        </li>
                      ))}
                  </ol>
                  <p className="mt-3 text-[0.82rem] text-ink-3">
                    Compatibility (temperature, hazard, capacity, segregation) is always checked first and cannot be bypassed.{s.updatedAt ? ` Last saved ${timeText(s.updatedAt)}.` : ''}
                  </p>
                </section>
              ) : null
            }
          </Block>
          {showRules ? (
            <section className={storageCard}>
              <h2 className="text-[1.15rem] font-semibold">Storage compatibility rules</h2>
              <Block s={summary} h="h-16" className="mt-3">
                {k =>
                  k ? (
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {(
                        [
                          ['Active rules', k.activeRules],
                          ['Food-grade zones', k.foodGradeZones],
                          ['Restricted items', k.restrictedItems],
                          ['Need review', k.itemsNeedingReview],
                        ] as const
                      ).map(([t, v]) => (
                        <div key={t} className="rounded-xl border border-line p-3">
                          <p className="text-[1.3rem] font-semibold">{nf(v)}</p>
                          <p className="text-[0.8rem] text-ink-2">{t}</p>
                        </div>
                      ))}
                    </div>
                  ) : null
                }
              </Block>
              <Block s={rules} h="h-40" className="mt-4">
                {list => (
                  <div className="thin-scroll mt-4 overflow-x-auto rounded-xl border border-line">
                    <table className="w-full min-w-[720px] text-left text-[0.88rem]">
                      <thead className="bg-surface-2 font-semibold">
                        <tr>
                          {['Rule', 'Type', 'Keeps', 'Away from / zone', 'Status'].map(h => (
                            <th key={h} className="px-3 py-3">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {(list ?? []).map(r => (
                          <tr key={r.id}>
                            <td className="px-3 py-3 font-semibold">
                              {r.name}
                              {r.warnings.length ? <span className="block text-[0.76rem] font-normal text-amber">{r.warnings[0]!.message}</span> : null}
                            </td>
                            <td className="px-3 py-3">{label(r.type)}</td>
                            <td className="px-3 py-3">{r.subjectCategories.map(c => c.name ?? c.id).join(', ') || '—'}</td>
                            <td className="px-3 py-3">{r.allowedZone ? `Zone ${r.allowedZone.name}` : r.keepAwayCategories.map(c => c.name ?? c.id).join(', ') || '—'}</td>
                            <td className="px-3 py-3">{label(r.status)}</td>
                          </tr>
                        ))}
                        {!list?.length ? (
                          <tr>
                            <td colSpan={5} className="px-3 py-8 text-center text-ink-3">
                              No storage rules for this warehouse.
                            </td>
                          </tr>
                        ) : null}
                      </tbody>
                    </table>
                  </div>
                )}
              </Block>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
