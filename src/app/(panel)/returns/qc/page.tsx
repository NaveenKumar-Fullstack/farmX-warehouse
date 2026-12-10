'use client';
import {Suspense, useState} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import {Check} from 'lucide-react';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {orangeBtn} from '@/components/refill/RefillKit';
import {CaseSummary, RETURNS_FLOW, returnsHref, ReturnPicker, WithReturns} from '@/components/returns/ReturnsFlow';
import {cn} from '@/lib/hooks';
import {returnsRepository, type ReturnsData} from '@/repositories/returns.repository';
import {toast} from '@/store';

function Qc({d}: {d: ReturnsData}) {
  const router = useRouter();
  const want = useSearchParams().get('id');
  const list = d.returns.filter(r => r.stage === 'Received');
  const [sel, setSel] = useState(want && list.some(r => r.id === want) ? want : (list[0]?.id ?? ''));
  const cur = list.find(r => r.id === sel);
  const [checks, setChecks] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const all = checks.length === d.qcChecklist.length;

  const submit = async () => {
    if (!cur) return;
    if (!all) {
      toast.error('QC incomplete', `Tick all ${d.qcChecklist.length} checks before submitting.`);
      return;
    }
    setBusy(true);
    try {
      await returnsRepository.submitQc(cur.id, checks);
      toast.success('QC submitted', `${cur.id} · ${cur.product} ready for disposition`);
      router.push(returnsHref('disposition', cur.id));
    } catch (e) {
      toast.error('Could not submit QC', e instanceof Error ? e.message : undefined);
      setBusy(false);
    }
  };

  return (
    <GFPage cfg={RETURNS_FLOW} slug="qc" section="Return QC" sectionSub="Inspect each received return before it can be restocked, refurbished, sent back to the vendor or scrapped." sectionSmall>
      {cur ? (
        <>
          <GFCard
            title="Return under inspection"
            action={
              <ReturnPicker
                list={list}
                value={cur.id}
                onChange={id => {
                  setSel(id);
                  setChecks([]);
                }}
              />
            }>
            <CaseSummary r={cur} />
          </GFCard>
          <GFCard title="Return QC checklist" action={<span className="text-[0.76rem] font-semibold text-ink-2">{checks.length} / {d.qcChecklist.length} checked</span>}>
            <ul className="space-y-2">
              {d.qcChecklist.map(c => {
                const on = checks.includes(c);
                return (
                  <li key={c}>
                    <label className={cn('flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-[0.84rem] transition', on ? 'border-green/40 bg-green-soft' : 'border-line bg-surface hover:border-brand')}>
                      <input type="checkbox" className="sr-only" checked={on} onChange={() => setChecks(p => (on ? p.filter(x => x !== c) : [...p, c]))} />
                      <span className={cn('grid size-5 shrink-0 place-items-center rounded-md border', on ? 'border-green bg-green text-white' : 'border-line bg-surface')}>{on ? <Check size={13} /> : null}</span>
                      {c}
                    </label>
                  </li>
                );
              })}
            </ul>
            <button type="button" disabled={busy} onClick={submit} className={cn(orangeBtn, 'mt-4', !all && 'opacity-60')}>
              {busy ? 'Submitting…' : 'Submit QC'}
            </button>
          </GFCard>
        </>
      ) : (
        <GFCard title="Return QC checklist">
          <p className="text-[0.84rem] text-ink-2">No received returns are waiting for QC. Scan a return at the dock first.</p>
          <button type="button" onClick={() => router.push(returnsHref('receiving'))} className={cn(orangeBtn, 'mt-4')}>
            Go to Return Receiving
          </button>
        </GFCard>
      )}
    </GFPage>
  );
}

export default function ReturnQcPage() {
  return (
    <Suspense>
      <WithReturns>{d => <Qc d={d} />}</WithReturns>
    </Suspense>
  );
}
