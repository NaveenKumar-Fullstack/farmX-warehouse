'use client';
import {useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {Plus, X} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {GFCard, GFPage} from '@/components/flow/GuidedFlowKit';
import {RTable, RTd} from '@/components/refill/RefillKit';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {dateText, Empty, humanize, KEY, nf, StatusTabs, TRANSFER_FLOW, TrfStatus, useKeyset, useTransfers, useTrScope, whText} from '@/components/transfer/TransferFlow';
import {ApiErrorState, Pager} from '@/components/ui/ApiStates';
import {Modal} from '@/components/ui/Modal';
import {PageSkeleton} from '@/components/ui/primitives';
import {LIABLE_PARTIES, transferRepository as repo, type ClaimRow, type ClaimStatus, type LiableParty} from '@/repositories/transfer.repository';
import {useCan} from '@/store/shell';

const TABS = [
  {key: '', label: 'All'},
  {key: 'DRAFT', label: 'Draft'},
  {key: 'SUBMITTED', label: 'Submitted'},
  {key: 'APPROVED', label: 'Approved'},
  {key: 'REJECTED', label: 'Rejected'},
  {key: 'CANCELLED', label: 'Cancelled'},
] as const;
const num = (v: string) => v.replace(/\D/g, '');

/** W12.10 raise a claim: short / damaged units per line (≤ open), liable party, reason. */
function CreateClaim({open, transferId, onClose, onDone}: {open: boolean; transferId: string | null; onClose: () => void; onDone: () => void}) {
  const {warehouseId} = useTrScope();
  const [tid, setTid] = useState(transferId ?? '');
  const arriving = useTransfers({warehouseId, direction: 'in'});
  const choices = arriving.items.filter(t => t.status === 'IN_TRANSIT' || t.status === 'PARTIALLY_RECEIVED' || (t.status === 'READY' && !t.tripId) || t.id === transferId);
  const tr = useLoad(sig => (tid ? repo.get(tid, {signal: sig}) : Promise.resolve(null)), [tid]);
  const w = useWrite();
  const [qty, setQty] = useState<Record<string, string>>({});
  const [party, setParty] = useState<LiableParty>('CARRIER');
  const [reason, setReason] = useState('');
  const t = tr.data;
  const lines = (t?.lines ?? []).filter(l => l.openQty > 0);
  const body = lines.flatMap(l =>
    (['SHORT', 'DAMAGED'] as const).flatMap(type => {
      const n = Number(qty[`${l.lineNo}:${type}`] || 0);
      return n ? [{lineNo: l.lineNo, type, qty: n}] : [];
    }),
  );
  const over = lines.some(l => Number(qty[`${l.lineNo}:SHORT`] || 0) + Number(qty[`${l.lineNo}:DAMAGED`] || 0) > l.openQty);
  const go = () => t && w.run(k => repo.createClaim({transferId: t.id, lines: body, liableParty: party, reason: reason.trim()}, k), {success: 'Claim drafted. Submit it for approval.', reload: tr.retry}).then(r => r && onDone());
  return (
    <FieldModal open={open} title="Raise transfer claim" sub="Short or damaged units of a transfer being received" primary="Create claim" onPrimary={go} onClose={onClose} busy={w.busy} error={over ? 'Short + damaged cannot exceed the open quantity of a line.' : w.fieldErrors.lines || w.fieldErrors.reason || Object.values(w.fieldErrors)[0]} disabled={!t || !body.length || over || reason.trim().length < 5}>
      <div className="space-y-3">
        <FlowField label="Transfer" required>
          <select aria-label="Transfer" value={tid} onChange={e => (setTid(e.target.value), setQty({}))} className={fieldCls}>
            <option value="">Choose an arriving transfer…</option>
            {choices.map(c => (
              <option key={c.id} value={c.id}>
                {c.trNo} · from {whText(c.source)} · {humanize(c.status)}
              </option>
            ))}
          </select>
        </FlowField>
        {t ? (
          <RTable head={['#', 'Product', 'Open', 'Short', 'Damaged']} minW={520}>
            {lines.map(l => (
              <tr key={l.lineNo}>
                <RTd>{l.lineNo}</RTd>
                <RTd>
                  <p className="font-semibold">{l.name ?? '—'}</p>
                  <p className="text-[0.7rem] text-ink-3">
                    {l.sku ?? '—'} · {l.batchNo ?? '—'}
                  </p>
                </RTd>
                <RTd>{nf(l.openQty)}</RTd>
                {(['SHORT', 'DAMAGED'] as const).map(type => (
                  <RTd key={type}>
                    <input aria-label={`${type} quantity line ${l.lineNo}`} inputMode="numeric" value={qty[`${l.lineNo}:${type}`] ?? ''} onChange={e => setQty(s => ({...s, [`${l.lineNo}:${type}`]: num(e.target.value)}))} className="h-9 w-20 rounded-lg border border-line bg-surface px-2 text-[0.82rem]" />
                  </RTd>
                ))}
              </tr>
            ))}
          </RTable>
        ) : null}
        {t && !lines.length ? <p className="text-[0.8rem] text-ink-2">Nothing is open on this transfer.</p> : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <FlowField label="Liable party" required>
            <select aria-label="Liable party" value={party} onChange={e => setParty(e.target.value as LiableParty)} className={fieldCls}>
              {LIABLE_PARTIES.map(p => (
                <option key={p} value={p}>
                  {humanize(p)}
                </option>
              ))}
            </select>
          </FlowField>
          <FlowField label="Reason" required>
            <input value={reason} maxLength={500} onChange={e => setReason(e.target.value)} className={fieldCls} placeholder="At least 5 characters" />
          </FlowField>
        </div>
      </div>
    </FieldModal>
  );
}

function ClaimDetail({row, onChanged}: {row: ClaimRow; onChanged: () => void}) {
  const {warehouseId} = useTrScope();
  const can = useCan();
  const res = useLoad(sig => repo.claim(row.id, {signal: sig}), [row.id]);
  const submitW = useWrite();
  const cancelW = useWrite();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const c = res.data;
  if (res.status === 'error' && !c) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!c) return <p className="text-[0.82rem] text-ink-2">Loading…</p>;
  const mine = c.destWarehouseId === warehouseId && can(KEY.receive) && c.status === 'DRAFT';
  const reload = () => (res.retry(), onChanged());
  return (
    <div className="space-y-4">
      <dl className="grid gap-x-8 text-[0.82rem] sm:grid-cols-2">
        {(
          [
            ['Status', <TrfStatus key="s" status={c.status} label={c.statusLabel} />],
            ['Transfer', c.trNo ?? '—'],
            ['Liable party', humanize(c.liableParty)],
            ['Raised', `${dateText(c.createdAt, true)}${c.auto ? ' · by the receipt' : ''}`],
            ['Submitted', dateText(c.submittedAt, true)],
            ['Decided', dateText(c.decidedAt, true)],
            ['Reason', c.reason],
            ['Decision note', c.decisionNote || '—'],
            ['Approval by', c.approval.label],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 border-b border-line py-2.5">
            <dt className="text-ink-2">{k}</dt>
            <dd className="text-right font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <RTable head={['#', 'Product', 'Batch', 'Type', 'Units']} minW={520}>
        {c.lines.map(l => (
          <tr key={`${l.lineNo}-${l.type}`}>
            <RTd>{l.lineNo}</RTd>
            <RTd>
              <p className="font-semibold">{l.name ?? '—'}</p>
              <p className="text-[0.7rem] text-ink-3">{l.sku ?? '—'}</p>
            </RTd>
            <RTd>{l.batchNo ?? '—'}</RTd>
            <RTd>{humanize(l.type)}</RTd>
            <RTd>
              <b>{nf(l.qty)}</b>
            </RTd>
          </tr>
        ))}
      </RTable>
      {c.status === 'SUBMITTED' ? <p className="rounded-lg bg-muted px-3 py-2 text-[0.78rem] text-ink-2">Approval moves stock, so an admin approves or rejects it. This page shows the status only.</p> : null}
      {mine ? (
        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3">
          <button type="button" onClick={() => setCancelling(true)} className="inline-flex h-9 items-center gap-1 rounded-lg border border-line bg-surface px-3.5 text-[0.8rem] font-semibold text-red shadow-card hover:border-red">
            <X size={13} /> Cancel draft
          </button>
          <button
            type="button"
            disabled={submitW.busy}
            onClick={() => submitW.run(k => repo.submitClaim(c.id, c.version, k), {success: `${c.claimNo} submitted`, reload}).then(r => r && reload())}
            className="inline-flex h-9 items-center rounded-lg bg-brand px-4 text-[0.8rem] font-semibold text-white disabled:opacity-50">
            {submitW.busy ? 'Submitting…' : 'Submit claim'}
          </button>
        </div>
      ) : null}
      <FieldModal
        open={cancelling}
        title="Cancel draft claim"
        sub={`${c.claimNo} · its units are open on the transfer again`}
        primary="Cancel claim"
        tone="red"
        onPrimary={() => cancelW.run(k => repo.cancelClaim(c.id, c.version, reason.trim(), k), {success: `${c.claimNo} cancelled`, reload}).then(r => r && (setCancelling(false), reload()))}
        onClose={() => setCancelling(false)}
        busy={cancelW.busy}
        error={cancelW.fieldErrors.reason}
        disabled={reason.trim().length < 5}>
        <FlowField label="Reason" required>
          <input value={reason} maxLength={500} onChange={e => setReason(e.target.value)} className={fieldCls} placeholder="At least 5 characters" />
        </FlowField>
      </FieldModal>
    </div>
  );
}

function Variances() {
  const q = useSearchParams();
  const fromTransfer = q.get('transfer');
  const {warehouseId, single} = useTrScope();
  const can = useCan();
  const [status, setStatus] = useState<ClaimStatus | ''>('');
  const [open, setOpen] = useState<ClaimRow | null>(null);
  const [creating, setCreating] = useState(!!fromTransfer);
  const list = useKeyset((c, sig) => repo.claims({warehouseId, status: status || undefined}, c, {signal: sig}), [warehouseId, status]);
  const mayRaise = single && can(KEY.receive);

  return (
    <GFPage cfg={TRANSFER_FLOW} slug="variances" section="Transfer Variances" sectionSub="Claims (TCL-) for short or damaged units found at the destination.">
      <GFCard
        title="Transfer claims"
        action={
          mayRaise ? (
            <button type="button" onClick={() => setCreating(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-4 text-[0.8rem] font-semibold text-white">
              <Plus size={13} /> Raise claim
            </button>
          ) : null
        }>
        <StatusTabs tabs={TABS} value={status} onChange={setStatus} />
        {list.status === 'error' && !list.items.length ? (
          <ApiErrorState error={list.error} onRetry={list.reload} />
        ) : (
          <RTable head={['Claim', 'Transfer', 'Short', 'Damaged', 'Liable', 'Reason', 'Raised', 'Status']} minW={860}>
            {list.items.map(c => (
              <tr key={c.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setOpen(c)}>
                <RTd>
                  <b>{c.claimNo}</b>
                  {c.auto ? <p className="text-[0.68rem] text-ink-3">Drafted by receipt</p> : null}
                </RTd>
                <RTd>{c.trNo ?? '—'}</RTd>
                <RTd>{nf(c.shortUnits)}</RTd>
                <RTd>{nf(c.damagedUnits)}</RTd>
                <RTd>{humanize(c.liableParty)}</RTd>
                <RTd className="max-w-[220px] truncate">{c.reason}</RTd>
                <RTd>{dateText(c.createdAt)}</RTd>
                <RTd>
                  <TrfStatus status={c.status} label={c.statusLabel} />
                </RTd>
              </tr>
            ))}
          </RTable>
        )}
        {list.data && !list.items.length ? <Empty>No claims for this filter.</Empty> : null}
        <Pager meta={list.data?.meta} page={1} limit={20} onLoadMore={list.loadMore} loading={list.status === 'loading'} />
      </GFCard>
      <Modal open={!!open} onClose={() => setOpen(null)} label="Transfer claim" className="max-w-[780px]">
        <div className="thin-scroll max-h-[92vh] overflow-y-auto p-6">
          <h2 className="mb-4 text-[1.25rem] font-semibold">{open?.claimNo}</h2>
          {open ? <ClaimDetail row={open} onChanged={list.reload} /> : null}
        </div>
      </Modal>
      {mayRaise && creating ? (
        <CreateClaim
          open
          transferId={fromTransfer}
          onClose={() => setCreating(false)}
          onDone={() => {
            setCreating(false);
            setStatus('DRAFT');
            list.reload();
          }}
        />
      ) : null}
    </GFPage>
  );
}

export default function TransferVariancesPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Variances />
    </Suspense>
  );
}
