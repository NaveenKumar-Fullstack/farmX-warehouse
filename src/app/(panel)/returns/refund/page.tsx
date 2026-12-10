'use client';
import {Suspense, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {GFCard, GFModal, GFPage} from '@/components/flow/GuidedFlowKit';
import {MiniSelect, RTable, RTd, SmallBtn} from '@/components/refill/RefillKit';
import {inr, RETURNS_FLOW, StatusTag, WithReturns} from '@/components/returns/ReturnsFlow';
import {cn} from '@/lib/hooks';
import type {ReturnCase} from '@/mocks/returns.mock';
import {returnsRepository, type ReturnsData} from '@/repositories/returns.repository';
import {toast} from '@/store';

function Refund({d, reload}: {d: ReturnsData; reload: () => void}) {
  const want = useSearchParams().get('id');
  const list = d.returns.filter((r): r is ReturnCase & {credit: NonNullable<ReturnCase['credit']>} => !!r.credit);
  const [view, setView] = useState<string | null>(null);
  const cur = list.find(r => r.id === view);
  const [mode, setMode] = useState(d.refundModes[0]!);
  const [busy, setBusy] = useState(false);
  const pending = cur?.credit.status === 'Pending';
  const total = list.filter(r => r.credit.status === 'Pending').reduce((s, r) => s + r.credit.amount, 0);

  const openCn = (r: (typeof list)[number]) => {
    setMode(r.credit.mode);
    setView(r.id);
  };
  const confirm = async () => {
    if (!cur) return;
    if (!pending) {
      setView(null);
      return;
    }
    setBusy(true);
    try {
      await returnsRepository.issueCreditNote(cur.id, mode);
      toast.success('Credit note issued', `${cur.credit.note} · ${inr(cur.credit.amount)} · ${mode}`);
      setView(null);
      reload();
    } catch (e) {
      toast.error('Could not issue credit note', e instanceof Error ? e.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <GFPage cfg={RETURNS_FLOW} slug="refund" section="Refund / Credit Note Status" sectionSub="Credit notes are raised automatically after disposition; Finance settles them as wallet credit, bank refund or credit against the next order." sectionSmall>
      <GFCard title="Credit notes" action={<span className="text-[0.76rem] font-semibold text-ink-2">Pending value {inr(total)}</span>}>
        <RTable head={['Credit note', 'Return / order', 'Customer', 'Amount', 'Mode', 'Status', 'Action']} minW={900}>
          {list.map(r => (
            <tr key={r.id} className={cn(r.id === want && 'bg-orange-soft/40')}>
              <RTd className="font-semibold whitespace-nowrap">{r.credit.note}</RTd>
              <RTd className="whitespace-nowrap">
                {r.id}
                <p className="text-[0.66rem] text-ink-3">{r.order}</p>
              </RTd>
              <RTd>
                {r.customer}
                <p className="text-[0.66rem] text-ink-3">
                  {r.product} · {r.disposition}
                </p>
              </RTd>
              <RTd className="font-semibold whitespace-nowrap">{inr(r.credit.amount)}</RTd>
              <RTd>{r.credit.mode}</RTd>
              <RTd>
                <StatusTag s={r.credit.status} />
              </RTd>
              <RTd>
                <SmallBtn onClick={() => openCn(r)} arrow>
                  Credit note
                </SmallBtn>
              </RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
      <GFModal
        open={!!cur}
        title="Credit Note"
        busy={busy}
        confirmLabel={pending ? 'Issue credit note' : 'Done'}
        note={pending ? undefined : `${cur?.credit.note} is already ${cur?.credit.status.toLowerCase()}; no further action needed.`}
        onClose={() => setView(null)}
        onConfirm={confirm}
        rows={cur ? [['Credit note', cur.credit.note], ['Return / order', `${cur.id} · ${cur.order}`], ['Customer', cur.customer], ['Item', `${cur.product} · ${cur.received} ${cur.unit}`], ['Disposition', cur.disposition ?? '—'], ['Amount', inr(cur.credit.amount)], ['Status', cur.credit.status]] : []}>
        {pending ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[0.88rem]">
            <span>Refund mode</span>
            <MiniSelect label="Refund mode" value={mode} options={d.refundModes} onChange={setMode} className="w-[260px]" />
          </div>
        ) : null}
      </GFModal>
    </GFPage>
  );
}

export default function RefundStatusPage() {
  return (
    <Suspense>
      <WithReturns>{(d, reload) => <Refund d={d} reload={reload} />}</WithReturns>
    </Suspense>
  );
}
