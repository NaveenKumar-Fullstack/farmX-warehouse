'use client';
import Link from 'next/link';
import {useState} from 'react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {RTable, RTd} from '@/components/refill/RefillKit';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {dateText, Empty, KEY, nf, StatusTabs, TRANSFER_FLOW, TrfStatus, useKeyset, useTrScope, whText} from '@/components/transfer/TransferFlow';
import {ApiErrorState, Pager} from '@/components/ui/ApiStates';
import {transferRepository as repo, type Suggestion, type SuggestionStatus} from '@/repositories/transfer.repository';
import {useCan} from '@/store/shell';

const TABS = [
  {key: 'OPEN', label: 'Open'},
  {key: 'APPROVED', label: 'Approved'},
  {key: 'FLAGGED', label: 'Flagged'},
  {key: 'DISMISSED', label: 'Dismissed'},
] as const;
const btn = 'inline-flex h-8 items-center rounded-lg border border-line bg-surface px-2.5 text-[0.74rem] font-semibold shadow-card hover:border-brand disabled:opacity-50';

type Act = {kind: 'approve' | 'flag' | 'dismiss'; s: Suggestion};

function ActModal({act, onClose, onDone}: {act: Act | null; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');
  if (!act) return null;
  const {kind, s} = act;
  const q = qty ? Number(qty) : undefined;
  const go = () =>
    w
      .run(
        k => (kind === 'approve' ? repo.approveSuggestion(s.id, q, k).then(() => true) : kind === 'flag' ? repo.flagSuggestion(s.id, reason.trim(), k).then(() => true) : repo.dismissSuggestion(s.id, reason.trim() || null, k)).then(() => true),
        {success: kind === 'approve' ? 'Suggestion approved: transfer request created and submitted' : kind === 'flag' ? 'Suggestion flagged' : 'Suggestion dismissed', reload: onDone},
      )
      .then(r => r && onDone());
  const title = kind === 'approve' ? 'Approve suggestion' : kind === 'flag' ? 'Flag suggestion' : 'Dismiss suggestion';
  return (
    <FieldModal
      open
      title={title}
      sub={`${s.name ?? s.sku ?? '—'} · ${whText(s.source)} → ${whText(s.destination)}`}
      primary={title}
      tone={kind === 'approve' ? 'brand' : 'red'}
      onPrimary={go}
      onClose={onClose}
      busy={w.busy}
      error={Object.values(w.fieldErrors)[0]}
      disabled={(kind === 'flag' && reason.trim().length < 5) || (kind === 'dismiss' && !!reason.trim() && reason.trim().length < 5) || (q !== undefined && q < 1)}>
      {kind === 'approve' ? (
        <div className="space-y-2">
          <FlowField label={`Quantity (suggested ${nf(s.suggestedQty)}; leave blank to use it)`}>
            <input value={qty} inputMode="numeric" placeholder={String(s.suggestedQty)} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} className={fieldCls} />
          </FlowField>
          <p className="text-[0.76rem] text-ink-2">Creates a transfer request already submitted; it then waits for admin approval like any other.</p>
        </div>
      ) : (
        <FlowField label={kind === 'flag' ? 'Reason' : 'Reason (optional)'} required={kind === 'flag'}>
          <input value={reason} maxLength={500} onChange={e => setReason(e.target.value)} className={fieldCls} placeholder="At least 5 characters" />
        </FlowField>
      )}
    </FieldModal>
  );
}

export default function ReplenishmentTransfersPage() {
  const {warehouseId} = useTrScope();
  const can = useCan();
  const [status, setStatus] = useState<SuggestionStatus | ''>('OPEN');
  const [runDate, setRunDate] = useState('');
  const [act, setAct] = useState<Act | null>(null);
  const list = useKeyset((c, sig) => repo.suggestions({warehouseId, status: status || undefined, runDate: runDate || undefined}, c, {signal: sig}), [warehouseId, status, runDate]);
  const lanes = useLoad(sig => repo.lanes({destWarehouseId: warehouseId}, undefined, {signal: sig}), [warehouseId]);
  const mayAct = (s: Suggestion) => s.status === 'OPEN' && s.destination?.id === warehouseId && can(KEY.request);

  return (
    <GFPage cfg={TRANSFER_FLOW} slug="replenishment" section="Replenishment Transfers" sectionSub="The engine suggests transfers daily (02:45 IST) for lanes at or below their reorder point. Approve, flag or dismiss them.">
      <GFCard
        title="Replenishment suggestions"
        action={
          <label className="inline-flex items-center gap-2 text-[0.76rem]">
            Run date
            <input type="date" value={runDate} onChange={e => setRunDate(e.target.value)} className="h-8 rounded-lg border border-line bg-surface px-2 text-[0.76rem]" />
          </label>
        }>
        <StatusTabs tabs={TABS} value={status} onChange={setStatus} />
        {list.status === 'error' && !list.items.length ? (
          <ApiErrorState error={list.error} onRetry={list.reload} />
        ) : (
          <RTable head={['Product & SKU', 'Source → Destination', 'Dest. available', 'Inbound', 'Source available', 'Target', 'Suggested', 'Status', '']} minW={980}>
            {list.items.map(s => (
              <tr key={s.id}>
                <RTd>
                  <p className="font-semibold">{s.name ?? '—'}</p>
                  <p className="text-[0.7rem] text-ink-3">
                    {s.sku ?? '—'} · run {s.runDate}
                  </p>
                </RTd>
                <RTd>
                  {whText(s.source)} → {whText(s.destination)}
                </RTd>
                <RTd>{nf(s.destAvailable)}</RTd>
                <RTd>{nf(s.inboundQty)}</RTd>
                <RTd>{nf(s.sourceAvailable)}</RTd>
                <RTd>{nf(s.targetQty)}</RTd>
                <RTd>
                  <b>{nf(s.suggestedQty)}</b>
                </RTd>
                <RTd>
                  <TrfStatus status={s.status} />
                  {s.flagReason ? <p className="text-[0.68rem] text-ink-3">{s.flagReason}</p> : null}
                  {s.decidedAt ? <p className="text-[0.68rem] text-ink-3">{dateText(s.decidedAt)}</p> : null}
                </RTd>
                <RTd>
                  {mayAct(s) ? (
                    <span className="flex flex-wrap gap-1.5">
                      <button type="button" className="inline-flex h-8 items-center rounded-lg bg-brand px-3 text-[0.74rem] font-semibold text-white" onClick={() => setAct({kind: 'approve', s})}>
                        Approve
                      </button>
                      <button type="button" className={btn} onClick={() => setAct({kind: 'flag', s})}>
                        Flag
                      </button>
                      <button type="button" className={btn} onClick={() => setAct({kind: 'dismiss', s})}>
                        Dismiss
                      </button>
                    </span>
                  ) : s.restockRequestId ? (
                    <Link href="/transfer/approvals" className="text-[0.74rem] font-semibold text-brand hover:underline">
                      View request
                    </Link>
                  ) : null}
                </RTd>
              </tr>
            ))}
          </RTable>
        )}
        {list.data && !list.items.length ? <Empty>No suggestions for this filter.</Empty> : null}
        <Pager meta={list.data?.meta} page={1} limit={20} onLoadMore={list.loadMore} loading={list.status === 'loading'} />
      </GFCard>
      <GFCard title="Lane rules" action={<span className="text-[0.72rem] text-ink-3">Read only · changed by configuration admins</span>}>
        {lanes.status === 'error' && !lanes.data ? (
          <ApiErrorState error={lanes.error} onRetry={lanes.retry} />
        ) : (
          <RTable head={['Product & SKU', 'Source → Destination', 'Rule', 'Source min', 'Reorder point', 'Target', 'Cover days', 'Active']} minW={860}>
            {(lanes.data?.items ?? []).map(l => (
              <tr key={l.id}>
                <RTd>
                  <p className="font-semibold">{l.name ?? '—'}</p>
                  <p className="text-[0.7rem] text-ink-3">{l.sku ?? '—'}</p>
                </RTd>
                <RTd>
                  {whText(l.source)} → {whText(l.destination)}
                </RTd>
                <RTd>{l.ruleLabel}</RTd>
                <RTd>{nf(l.sourceMinQty)}</RTd>
                <RTd>{nf(l.destReorderPoint)}</RTd>
                <RTd>{nf(l.destTargetQty)}</RTd>
                <RTd>{l.ruleType === 'DEMAND' ? nf(l.coverDays) : '—'}</RTd>
                <RTd>{l.active ? 'Yes' : 'No'}</RTd>
              </tr>
            ))}
          </RTable>
        )}
        {lanes.data && !lanes.data.items.length ? <Empty>No lane rules into this warehouse.</Empty> : null}
      </GFCard>
      <ActModal key={act ? `${act.kind}-${act.s.id}` : 'none'} act={act} onClose={() => setAct(null)} onDone={() => (setAct(null), list.reload())} />
    </GFPage>
  );
}
