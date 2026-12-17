'use client';
import {useState, type ReactNode} from 'react';
import {Grid3x3, ScanLine} from 'lucide-react';
import type {FlowConfig} from '@/components/flow/GuidedFlowKit';
import {RTable, RTd, Tag} from '@/components/refill/RefillKit';
import {useDashScope} from '@/components/dashboard/useDash';
import {useLoad} from '@/api/useOp';
import {cn} from '@/lib/hooks';
import {transferRepository as repo, type Timeline, type Transfer, type TransferFilter, type TransferRow, type Wh} from '@/repositories/transfer.repository';
import {useWarehouses} from '@/store/shell';
import type {StatusTone} from '@/types';
import {useKeyset} from '@/api/useKeyset';

/** "Warehouse Transfers" guided workflow (Figma W12.01 – W12.10), footer number 08. */
export const TRANSFER_FLOW: FlowConfig = {
  module: 'Warehouse Transfers',
  num: '08',
  base: '/transfer',
  steps: [
    {slug: 'flow', label: 'Transfer Dashboard', code: 'W12.01'},
    {slug: 'create', label: 'Create Transfer', code: 'W12.02'},
    {slug: 'approvals', label: 'Transfer Approvals', code: 'W12.03'},
    {slug: 'pick', label: 'Transfer Pick & Scan-out', code: 'W12.04'},
    {slug: 'in-transit', label: 'In-transit Transfers', code: 'W12.05'},
    {slug: 'receiving', label: 'Destination Receiving', code: 'W12.06'},
    {slug: 'completed', label: 'Completed Transfers', code: 'W12.07'},
    {slug: 'documents', label: 'Transfer Documents', code: 'W12.08'},
    {slug: 'replenishment', label: 'Replenishment Transfers', code: 'W12.09'},
    {slug: 'variances', label: 'Transfer Variances', code: 'W12.10'},
  ],
  prevOut: {label: 'Trips & Fleet Overview', href: '/dispatch/tracking'},
  nextOut: {label: 'Sampling & COA', href: '/quality'},
};

/** Dashboard (/transfer) "Transfer Flow" strip. */
export const TRANSFER_JOURNEY = ['Request', 'Approval', 'Pick & Scan', 'In Transit', 'Receive & Put-away'] as const;

/** Permission keys (granted per warehouse by /me). */
export const KEY = {request: 'inventory.restock_request', transfer: 'inventory.transfer', receive: 'inventory.receive'} as const;

const TONE: Record<string, StatusTone> = {
  DRAFT: 'blue',
  PENDING_APPROVAL: 'orange',
  APPROVED: 'green',
  REJECTED: 'red',
  CANCELLED: 'red',
  CLOSED: 'green',
  PICKING: 'orange',
  READY: 'blue',
  IN_TRANSIT: 'orange',
  PARTIALLY_RECEIVED: 'orange',
  RECEIVED: 'green',
  COMPLETED: 'green',
  SUBMITTED: 'orange',
  OPEN: 'orange',
  FLAGGED: 'red',
  DISMISSED: 'blue',
  ISSUED: 'green',
};
export const humanize = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ');
/** Status pill: server label when given, else the enum made readable. */
export const TrfStatus = ({status, label}: {status: string; label?: string | null}) => <Tag tone={TONE[status] ?? 'blue'}>{label || humanize(status)}</Tag>;

export const whText = (w: Wh | null | undefined) => (w ? (w.name ?? w.code ?? '—') : '—');
export const nf = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toLocaleString('en-IN'));
export const dateText = (iso: string | null | undefined, time = false) =>
  iso ? new Date(iso).toLocaleString('en-IN', {day: '2-digit', month: 'short', year: 'numeric', ...(time ? {hour: '2-digit', minute: '2-digit'} : {})}) : '—';
export const productText = (t: Pick<TransferRow, 'firstProduct'>) =>
  t.firstProduct ? `${t.firstProduct.name ?? t.firstProduct.sku ?? '—'}${t.firstProduct.moreCount ? ` +${t.firstProduct.moreCount}` : ''}` : '—';

/** The selected warehouse (writes need one; "All warehouses" shows lists only). */
export function useTrScope() {
  const s = useDashScope();
  const warehouses = useWarehouses();
  return {...s, warehouses, single: !!s.warehouseId};
}

export function PickWarehouseNote({what}: {what: string}) {
  return <p className="rounded-lg bg-orange-soft px-3 py-2 text-[0.8rem] text-brand">Pick one warehouse in the top bar to {what}.</p>;
}

export function Empty({children}: {children: ReactNode}) {
  return <p className="py-6 text-center text-[0.84rem] text-ink-2">{children}</p>;
}

/** Status tabs that go to the server. */
export function StatusTabs<S extends string>({tabs, value, onChange}: {tabs: readonly {key: S | ''; label: string}[]; value: S | ''; onChange: (s: S | '') => void}) {
  return (
    <div className="mb-3 flex flex-wrap gap-1.5" role="tablist">
      {tabs.map(t => (
        <button
          key={t.key || 'all'}
          type="button"
          role="tab"
          aria-selected={value === t.key}
          onClick={() => onChange(t.key)}
          className={cn('rounded-lg border px-3 py-1.5 text-[0.76rem] font-semibold', value === t.key ? 'border-brand bg-orange-soft text-brand' : 'border-line bg-surface text-ink-2 hover:border-brand')}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export {useKeyset};

/** Transfers list for a filter (keyset). */
export const useTransfers = (f: TransferFilter) => useKeyset((c, sig) => repo.list(f, c, 20, {signal: sig}), [f]);

/** Figma "Transfer history" table (W12.05 / W12.07) on live rows. */
export function HistoryTable({rows, empty, onOpen, selected, action}: {rows: TransferRow[]; empty: string; onOpen?: (t: TransferRow) => void; selected?: string; action?: (t: TransferRow) => ReactNode}) {
  return (
    <>
      <RTable head={['Transfer', 'Source', 'Destination', 'Product', 'Units', 'Status', action ? 'Action' : 'Updated']} minW={760}>
        {rows.map(t => (
          <tr key={t.id} className={cn(onOpen && 'cursor-pointer hover:bg-muted/50', selected === t.id && 'bg-orange-soft/50')} onClick={() => onOpen?.(t)}>
            <RTd>
              <b>{t.trNo}</b>
              <p className="text-[0.68rem] text-ink-3">{humanize(t.type)}</p>
            </RTd>
            <RTd>{whText(t.source)}</RTd>
            <RTd>{whText(t.destination)}</RTd>
            <RTd>{productText(t)}</RTd>
            <RTd>{nf(t.units)}</RTd>
            <RTd>
              <TrfStatus status={t.status} label={t.statusLabel} />
            </RTd>
            <RTd>{action ? <span onClick={e => e.stopPropagation()}>{action(t)}</span> : dateText(t.completedAt ?? t.receivedAt ?? t.departedAt ?? t.dispatchedAt ?? t.createdAt)}</RTd>
          </tr>
        ))}
      </RTable>
      {!rows.length ? <Empty>{empty}</Empty> : null}
    </>
  );
}

/** Lines of one transfer: qty, scanned out / in, received, claimed, open. */
export function LinesTable({t, stage}: {t: Transfer; stage: 'OUT' | 'IN' | 'ALL'}) {
  return (
    <RTable head={['#', 'Product & SKU', 'Batch', 'Qty', stage === 'IN' ? 'Scanned in' : 'Scanned out', 'Received', 'Claimed', 'Open']} minW={760}>
      {t.lines.map(l => (
        <tr key={l.lineNo}>
          <RTd>{l.lineNo}</RTd>
          <RTd>
            <p className="font-semibold">{l.name ?? '—'}</p>
            <p className="text-[0.7rem] text-ink-3">
              {l.sku ?? '—'}
              {l.ownerType !== 'FARMX' ? ' · vendor-owned' : ''}
            </p>
          </RTd>
          <RTd>{l.batchNo ?? '—'}</RTd>
          <RTd>
            <b>{nf(l.qty)}</b>
          </RTd>
          <RTd>
            {stage === 'IN' ? nf(l.scannedInQty) : nf(l.scannedOutQty)} / {nf(l.qty)}
          </RTd>
          <RTd>{nf(l.receivedQty)}</RTd>
          <RTd>{nf(l.claimedQty)}</RTd>
          <RTd>{nf(l.openQty)}</RTd>
        </tr>
      ))}
    </RTable>
  );
}

/** Figma scanner bar: grid icon + label + input + orange Scan. */
export function TrScanner({onScan, busy, label = 'Scan unit / carton QR or barcode', disabled}: {onScan: (code: string) => Promise<boolean> | boolean; busy?: boolean; label?: string; disabled?: boolean}) {
  const [code, setCode] = useState('');
  return (
    <form
      className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-muted/60 p-2 pl-3"
      onSubmit={async e => {
        e.preventDefault();
        if (code.trim().length < 3) return;
        if (await onScan(code.trim())) setCode('');
      }}>
      <Grid3x3 size={18} className="shrink-0 text-brand" />
      <span className="w-[220px] text-[0.8rem] font-semibold">{label}</span>
      <label className="flex min-w-[200px] flex-1 items-center gap-2 rounded-lg border border-line bg-surface p-1 pl-3">
        <span className="sr-only">Scan or type QR / barcode</span>
        <input value={code} disabled={disabled} onChange={e => setCode(e.target.value)} placeholder="Scan or type QR / barcode" className="h-8 min-w-0 flex-1 bg-transparent text-[0.82rem] outline-none" />
        <button type="submit" disabled={busy || disabled || code.trim().length < 3} className="inline-flex h-7 items-center gap-1 rounded-md bg-[linear-gradient(180deg,#ff8a3d,#ff5a14)] px-2.5 text-[0.72rem] font-semibold text-white disabled:opacity-60">
          <ScanLine size={11} /> Scan
        </button>
      </label>
    </form>
  );
}

/** W12.05 timeline: milestones, documents, claims, audit trail. */
export function TimelineView({data}: {data: Timeline}) {
  return (
    <div className="space-y-4">
      <ol className="grid gap-2 sm:grid-cols-2">
        {data.milestones.map(m => (
          <li key={m.key} className={cn('flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-[0.8rem]', m.at ? 'border-green/40 bg-green-soft/40' : 'border-line')}>
            <span>{m.label}</span>
            <b className={m.at ? '' : 'text-ink-3'}>{dateText(m.at, true)}</b>
          </li>
        ))}
      </ol>
      {data.documents.length ? (
        <div>
          <h4 className="mb-1 text-[0.8rem] font-semibold">Documents</h4>
          <ul className="space-y-1 text-[0.78rem]">
            {data.documents.map(d => (
              <li key={d.id}>
                {d.docNo} · <TrfStatus status={d.status} /> · e-way {d.ewayRequired ? (d.ewayNo ?? 'required, not set') : 'not required'}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {data.claims.length ? (
        <div>
          <h4 className="mb-1 text-[0.8rem] font-semibold">Claims</h4>
          <ul className="space-y-1 text-[0.78rem]">
            {data.claims.map(c => (
              <li key={c.id}>
                {c.claimNo} · <TrfStatus status={c.status} /> · {nf(c.units)} units
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div>
        <h4 className="mb-1 text-[0.8rem] font-semibold">Audit trail</h4>
        {data.events.length ? (
          <ul className="thin-scroll max-h-56 space-y-1 overflow-y-auto text-[0.76rem] text-ink-2">
            {data.events.map(e => (
              <li key={e.id}>
                {dateText(e.at, true)} · <b className="text-ink">{humanize(e.action)}</b>
                {e.reason ? ` · ${e.reason}` : ''}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[0.76rem] text-ink-3">No events yet.</p>
        )}
      </div>
    </div>
  );
}

/** Loads and shows one transfer's timeline. */
export function TimelineLoader({id}: {id: string}) {
  const res = useLoad(sig => repo.timeline(id, {signal: sig}), [id]);
  if (res.status === 'error' && !res.data) return <p className="text-[0.8rem] text-red">Could not load the timeline.</p>;
  if (!res.data) return <p className="text-[0.8rem] text-ink-2">Loading…</p>;
  return <TimelineView data={res.data} />;
}
