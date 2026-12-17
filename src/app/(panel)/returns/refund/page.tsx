'use client';
import {Suspense, useState} from 'react';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {RTable, RTd} from '@/components/refill/RefillKit';
import {ComingSoon} from '@/components/ui/ApiStates';
import {useLoad} from '@/api/useOp';
import {dateText, humanize, ListState, nf, Note, paise, RETURNS_FLOW, StatusTag, Tabs, useReturns, useRtScope} from '@/components/returns/ReturnsFlow';
import {returnsRepository as repo, type ReturnSummary} from '@/repositories/returns.repository';

/** C51 `refund` block: order-service data, not mirrored yet (null → chip). Read-only. */
function RefundCell({r}: {r: ReturnSummary}) {
  const f = r.refund;
  if (!f) return <ComingSoon />;
  const status = typeof f.status === 'string' ? f.status : null;
  const no = typeof f.creditNoteNo === 'string' ? f.creditNoteNo : typeof f.refundNo === 'string' ? f.refundNo : null;
  return (
    <span>
      <StatusTag s={status} />
      {no ? <span className="ml-1 text-[0.7rem] text-ink-3">{no}</span> : null}
    </span>
  );
}

const TABS = [
  {key: 'CLOSED', label: 'Closed'},
  {key: 'INSPECTED', label: 'Graded'},
  {key: '', label: 'All'},
] as const;

function Refund() {
  const {warehouseId, period} = useRtScope();
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('CLOSED');
  const list = useReturns({warehouseId, status: tab || undefined});
  const kpis = useLoad(sig => repo.kpis({warehouseId, from: period.from, to: period.to}, {signal: sig}), [warehouseId, period.from, period.to]);
  const credit = kpis.data?.refundCreditPaise;

  return (
    <GFPage cfg={RETURNS_FLOW} slug="refund" section="Refund / Credit Note Status" sectionSub="Credit notes and refunds are raised by order-service from the accepted (credit-eligible) quantity the warehouse reports." sectionSmall>
      <GFCard title="Credit notes" action={<span className="flex items-center gap-2 text-[0.76rem] font-semibold text-ink-2">Refund / credit value {credit === null || credit === undefined ? <ComingSoon /> : paise(credit)}</span>}>
        <Note>Read-only. Refund and credit-note details live in order-service and are not mirrored to the warehouse yet; each return shows the Coming-soon chip until they are.</Note>
        <div className="mt-3">
          <Tabs tabs={TABS} value={tab} onChange={setTab} />
        </div>
        <ListState list={list} empty="No returns here yet.">
          <RTable head={['Return', 'Order return', 'Product', 'Return value', 'Units', 'Closed', 'Status', 'Refund / credit note']} minW={1000}>
            {list.items.map(r => (
              <tr key={r.id}>
                <RTd className="font-semibold whitespace-nowrap">
                  {r.returnNo}
                  <p className="text-[0.66rem] font-normal text-ink-3">{r.type === 'RTO' ? 'RTO' : 'Customer return'}</p>
                </RTd>
                <RTd className="whitespace-nowrap">{r.orderReturnNo ?? '—'}</RTd>
                <RTd>{r.productSummary ?? '—'}</RTd>
                <RTd className="whitespace-nowrap">{paise(r.valuePaise)}</RTd>
                <RTd>{nf(r.receivedUnits)}</RTd>
                <RTd className="whitespace-nowrap">{dateText(r.closedAt)}</RTd>
                <RTd>
                  <StatusTag s={r.status} label={r.statusLabel ?? humanize(r.status)} />
                </RTd>
                <RTd>
                  <RefundCell r={r} />
                </RTd>
              </tr>
            ))}
          </RTable>
        </ListState>
      </GFCard>
    </GFPage>
  );
}

export default function RefundStatusPage() {
  return (
    <Suspense>
      <Refund />
    </Suspense>
  );
}
