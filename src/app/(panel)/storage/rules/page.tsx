'use client';
import {useEffect, useState} from 'react';
import {Lock} from 'lucide-react';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {StorageHeader, outlineBtn, primaryBtn, storageCard} from '@/components/storage/StorageParts';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {StrategyRule} from '@/mocks/storage.mock';
import {storageRepository} from '@/repositories/storage.repository';
import {useAuth} from '@/store';

type Draft = {id: string | null; name: string; priority: string; condition: string; enabled: boolean; err: string};
const p2 = (n: number) => String(n).padStart(2, '0');

export default function StrategyRulesPage() {
  const user = useAuth(s => s.user);
  const res = useResource(() => storageRepository.rules(), []);
  const [rules, setRules] = useState<StrategyRule[] | null>(null);
  const [dirty, setDirty] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirm, setConfirm] = useState<{busy: boolean; err: string} | null>(null);
  const [saved, setSaved] = useState<{audit: string; by: string} | null>(null);

  useEffect(() => {
    if (res.data && !dirty) setRules(res.data);
  }, [res.data, dirty]);

  const sorted = rules ? [...rules].sort((a, b) => a.priority - b.priority) : [];
  const sel = sorted.find(r => r.id === selected);
  const update = (next: StrategyRule[]) => {
    setRules(next);
    setDirty(true);
  };
  const toggle = (r: StrategyRule) => {
    if (r.mandatory) return;
    update(sorted.map(x => (x.id === r.id ? {...x, enabled: !x.enabled} : x)));
  };
  const saveDraft = () => {
    if (!draft) return;
    const prio = Number(draft.priority);
    const err = !draft.name.trim()
      ? 'Enter a rule name.'
      : !Number.isInteger(prio) || prio < 1 || prio > 99
        ? 'Priority must be a number from 01 to 99.'
        : sorted.some(r => r.priority === prio && r.id !== draft.id)
          ? `Priority ${p2(prio)} is already used by ${sorted.find(r => r.priority === prio)!.name}.`
          : !draft.condition.trim()
            ? 'Enter the condition this rule checks.'
            : '';
    if (err) return setDraft({...draft, err});
    const base = {name: draft.name.trim(), priority: prio, condition: draft.condition.trim()};
    update(draft.id ? sorted.map(r => (r.id === draft.id ? {...r, ...base} : r)) : [...sorted, {id: `rule-${Date.now()}`, ...base, enabled: draft.enabled}]);
    setDraft(null);
  };
  const commit = async () => {
    setConfirm({busy: true, err: ''});
    try {
      const r = await storageRepository.saveRules(sorted, user?.name ?? 'Warehouse Manager');
      setRules(r.rules);
      setDirty(false);
      setConfirm(null);
      setSaved({audit: r.audit, by: r.updatedBy});
      res.retry();
    } catch (e) {
      setConfirm({busy: false, err: (e as Error).message});
    }
  };
  const nextPriority = sorted.length ? Math.max(...sorted.map(r => r.priority)) + 1 : 1;

  return (
    <div className="space-y-5">
      <StorageHeader page="Put-away Strategy Rules" title="Put-away Strategy Rules" sub="Configure allocation priority and mandatory compatibility rules." code="W8.09" />
      {res.status === 'error' && !rules ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : !rules ? (
        <PageSkeleton />
      ) : (
        <div className="rise space-y-5">
          <section className={storageCard}>
            <h2 className="text-[1.2rem] font-semibold">Allocation strategy · priority order</h2>
            <div className="thin-scroll mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-[0.9rem]">
                <thead className="bg-surface-2 text-[0.8rem] font-semibold text-ink-2">
                  <tr>
                    <th className="rounded-l-lg px-3 py-3.5">Priority</th>
                    <th className="px-3 py-3.5">Rule</th>
                    <th className="px-3 py-3.5">Condition</th>
                    <th className="rounded-r-lg px-3 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {sorted.map(r => (
                    <tr key={r.id} onClick={() => setSelected(r.id)} aria-selected={selected === r.id} className={cn('cursor-pointer transition hover:bg-surface-2', selected === r.id && 'bg-brand-soft/60')}>
                      <td className="px-3 py-4 font-semibold">{p2(r.priority)}</td>
                      <td className="px-3 py-4">{r.name}</td>
                      <td className="px-3 py-4">{r.condition}</td>
                      <td className="px-3 py-4">
                        <button
                          onClick={e => {
                            e.stopPropagation();
                            toggle(r);
                          }}
                          disabled={r.mandatory}
                          title={r.mandatory ? 'Mandatory rule' : 'Click to enable or disable'}
                          className={cn('inline-flex items-center gap-1.5 font-medium', r.enabled ? 'text-green' : 'text-ink-3', !r.mandatory && 'hover:underline')}>
                          {r.enabled ? 'Enabled' : 'Disabled'}
                          {r.mandatory ? <Lock size={13} aria-label="Mandatory" /> : null}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <button onClick={() => setDraft({id: null, name: '', priority: p2(nextPriority), condition: '', enabled: true, err: ''})} className={`${outlineBtn} min-w-[140px]`}>
                Add rule
              </button>
              <button
                onClick={() => sel && setDraft({id: sel.id, name: sel.name, priority: p2(sel.priority), condition: sel.condition, enabled: sel.enabled, err: ''})}
                disabled={!sel}
                title={sel ? undefined : 'Select a rule first'}
                className={`${outlineBtn} min-w-[140px]`}>
                Edit rule
              </button>
              <span className="flex-1" />
              <button onClick={() => setConfirm({busy: false, err: ''})} disabled={!dirty} className={`${primaryBtn} min-w-[170px]`}>
                Save rules
              </button>
            </div>
            {!sel ? <p className="mt-3 text-[0.84rem] text-ink-3">Select a row to edit it. Click a status to switch a rule on or off.</p> : null}
          </section>
          <section className={storageCard}>
            <h2 className="text-[1.15rem] font-semibold">Storage compatibility cannot be bypassed</h2>
            <p className="mt-3 text-[0.95rem] text-ink-2">Incompatible temperature, class, weight or volume blocks assignment.</p>
          </section>
        </div>
      )}

      <FieldModal
        open={!!draft}
        title={draft?.id ? 'Edit allocation rule' : 'Add allocation rule'}
        sub={draft?.id ? `Update the ${sorted.find(r => r.id === draft.id)?.name ?? ''} rule.` : 'Set rule name, priority and compatibility conditions.'}
        primary="Save rule"
        onPrimary={saveDraft}
        onClose={() => setDraft(null)}
        error={draft?.err}>
        <FlowField label="Rule">
          <input value={draft?.name ?? ''} onChange={e => setDraft(d => (d ? {...d, name: e.target.value, err: ''} : d))} placeholder="Nearest compatible empty bin" aria-label="Rule" className={fieldCls} />
        </FlowField>
        <FlowField label="Priority">
          <input value={draft?.priority ?? ''} onChange={e => setDraft(d => (d ? {...d, priority: e.target.value.replace(/\D/g, '').slice(0, 2), err: ''} : d))} inputMode="numeric" aria-label="Priority" className={fieldCls} />
        </FlowField>
        <FlowField label="Condition">
          <input value={draft?.condition ?? ''} onChange={e => setDraft(d => (d ? {...d, condition: e.target.value, err: ''} : d))} placeholder="Same class and temperature" aria-label="Condition" className={fieldCls} />
        </FlowField>
        {draft && !draft.id ? (
          <FlowField label="Status">
            <select value={draft.enabled ? 'Enabled' : 'Disabled'} onChange={e => setDraft(d => (d ? {...d, enabled: e.target.value === 'Enabled'} : d))} aria-label="Status" className={fieldCls}>
              <option>Enabled</option>
              <option>Disabled</option>
            </select>
          </FlowField>
        ) : null}
      </FieldModal>

      <FieldModal open={!!confirm} title="Confirm strategy changes" sub="New rules apply to future allocation recommendations." primary="Confirm changes" onPrimary={commit} onClose={() => setConfirm(null)} busy={confirm?.busy} error={confirm?.err}>
        <FlowField label="Rules">{`${sorted.filter(r => r.enabled).length} active allocation rules`}</FlowField>
        <FlowField label="Safeguards">{sorted.some(r => r.mandatory && r.enabled) ? 'Mandatory compatibility retained' : 'Mandatory compatibility missing'}</FlowField>
        <FlowField label="Audit">{storageRepository.nextRuleAudit()}</FlowField>
      </FieldModal>

      <FieldModal open={!!saved} title="Rules saved" sub={`Allocation strategy updated successfully${saved ? ` · ${saved.audit}` : ''}.`} primary="Back to rules" onPrimary={() => setSaved(null)} onClose={() => setSaved(null)}>
        <FlowField label="Status">Active</FlowField>
        <FlowField label="Updated by">{saved?.by ?? ''}</FlowField>
      </FieldModal>
    </div>
  );
}
