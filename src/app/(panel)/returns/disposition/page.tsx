'use client';
import {Suspense, useState} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import {TriangleAlert} from 'lucide-react';
import {GFCard, GFModal, GFPage} from '@/components/flow/GuidedFlowKit';
import {MiniSelect, orangeBtn} from '@/components/refill/RefillKit';
import {CaseSummary, inr, RETURNS_FLOW, returnsHref, ReturnPicker, WithReturns} from '@/components/returns/ReturnsFlow';
import {cn} from '@/lib/hooks';
import type {Disposition} from '@/mocks/returns.mock';
import {returnsRepository, type ReturnsData} from '@/repositories/returns.repository';
import {toast} from '@/store';

const WARN: Record<Disposition, string> = {
  Restock: 'Restock only if the batch has more than 90 days of shelf life left; FEFO will place it ahead of newer stock.',
  Refurbish: 'Refurbished stock is re-labelled in the rework zone and needs a second QC before it is sellable.',
  'Return to vendor': 'An RTV candidate is raised against the supplier batch; the vendor debit note is created from the Return to Vendor screen.',
  Scrap: 'Scrap is a stock write-off. Super Admin approval is required before the quantity leaves the books.',
};

function DispositionScreen({d}: {d: ReturnsData}) {
  const router = useRouter();
  const want = useSearchParams().get('id');
  const list = d.returns.filter(r => r.stage === 'QC Passed');
  const [sel, setSel] = useState(want && list.some(r => r.id === want) ? want : (list[0]?.id ?? ''));
  const cur = list.find(r => r.id === sel);
  const suggest: Disposition = cur && cur.condition !== 'Intact' ? 'Return to vendor' : 'Restock';
  const [choice, setChoice] = useState<Disposition | null>(null);
  const value = choice ?? suggest;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!cur) return;
    setBusy(true);
    try {
      await returnsRepository.setDisposition(cur.id, value);
      toast.success('Disposition confirmed', `${cur.id} · ${value}`);
      router.push(returnsHref(value === 'Return to vendor' ? 'vendor' : 'refund', cur.id));
    } catch (e) {
      toast.error('Could not save disposition', e instanceof Error ? e.message : undefined);
      setBusy(false);
    }
  };

  return (
    <GFPage cfg={RETURNS_FLOW} slug="disposition" section="Return Disposition" sectionSub="Decide what happens to QC-passed returns: back to stock, rework, back to the vendor or write-off." sectionSmall>
      {cur ? (
        <>
          <GFCard
            title="Return after QC"
            action={
              <ReturnPicker
                list={list}
                value={cur.id}
                onChange={id => {
                  setSel(id);
                  setChoice(null);
                }}
              />
            }>
            <CaseSummary r={cur} />
          </GFCard>
          <GFCard title="Choose disposition">
            <p className="mb-2 text-[0.76rem] font-semibold">Disposition</p>
            <MiniSelect label="Disposition" value={value} options={d.dispositions.map(o => o.value)} onChange={v => setChoice(v as Disposition)} className="w-full" />
            <p className="mt-2 text-[0.72rem] text-ink-2">
              {d.dispositions.find(o => o.value === value)?.hint}
              {cur.condition !== 'Intact' ? ` · Suggested for "${cur.condition}": ${suggest}` : ''}
            </p>
            <p className="mt-3 flex items-start gap-2 rounded-r-lg border-l-[3px] border-brand bg-[#fff6ee] px-4 py-2.5 text-[0.76rem] text-[#9a4a12] dark:bg-muted dark:text-orange">
              <TriangleAlert size={14} className="mt-0.5 shrink-0" /> {WARN[value]}
            </p>
            <button type="button" onClick={() => setOpen(true)} className={cn(orangeBtn, 'mt-4')}>
              Review disposition
            </button>
          </GFCard>
        </>
      ) : (
        <GFCard title="Choose disposition">
          <p className="text-[0.84rem] text-ink-2">No QC-passed returns are waiting for a disposition decision.</p>
          <button type="button" onClick={() => router.push(returnsHref('qc'))} className={cn(orangeBtn, 'mt-4')}>
            Go to Return QC
          </button>
        </GFCard>
      )}
      <GFModal
        open={open && !!cur}
        title="Return Disposition"
        busy={busy}
        onClose={() => setOpen(false)}
        onConfirm={confirm}
        rows={cur ? [['Return', `${cur.id} · ${cur.order}`], ['Item', `${cur.product} · ${cur.received} ${cur.unit}`], ['Condition', cur.condition], ['Disposition', value], ['Credit note value', inr(cur.value)], ['Next step', value === 'Return to vendor' ? `RTV to ${cur.vendor}` : 'Refund / credit note']] : []}
      />
    </GFPage>
  );
}

export default function ReturnDispositionPage() {
  return (
    <Suspense>
      <WithReturns>{d => <DispositionScreen d={d} />}</WithReturns>
    </Suspense>
  );
}
