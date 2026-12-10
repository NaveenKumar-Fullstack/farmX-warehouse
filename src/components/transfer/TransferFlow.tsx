'use client';
import {useState} from 'react';
import {Grid3x3, ScanLine} from 'lucide-react';
import type {FlowConfig} from '@/components/flow/GuidedFlowKit';
import {ProductCell, RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {cn, useResource} from '@/lib/hooks';
import type {FlowStatus, FlowTransfer, TrStockLine} from '@/mocks/transfer.mock';
import {MOCK_TR_PRODUCTS} from '@/mocks/transfer.mock';
import {transferRepository} from '@/repositories/transfer.repository';
import type {StatusTone} from '@/types';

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

export const useTransferDashboard = () => useResource(transferRepository.dashboard);
export const useTransferFlow = () => useResource(transferRepository.flow);

export const productOf = (sku: string) => MOCK_TR_PRODUCTS.find(p => p.sku === sku) ?? MOCK_TR_PRODUCTS[0]!;

const TONE: Record<FlowStatus, StatusTone> = {Pending: 'orange', Approved: 'green', Rejected: 'red', 'In transit': 'orange', Received: 'green', Completed: 'green'};
export const TrfStatus = ({status}: {status: FlowStatus}) => <Tag tone={TONE[status]}>{status}</Tag>;

/** "Mother WH" → "Mother", "Tanuku C&F" → "Tanuku" (approvals route column). */
export const shortNode = (n: string) => n.replace(/ (WH|C&F)$/, '');
export const qtyText = (t: Pick<FlowTransfer, 'qty' | 'unit'>) => `${t.qty.toLocaleString('en-IN')} ${t.unit}`;

/** Figma "Transfer history" table (W12.05 / W12.07). */
export function HistoryTable({rows, empty}: {rows: FlowTransfer[]; empty: string}) {
  return (
    <>
      <RTable head={['Transfer', 'Source', 'Destination', 'Status', 'Event']} minW={640}>
        {rows.map(t => (
          <tr key={`${t.id}-${t.status}`}>
            <RTd>{t.id}</RTd>
            <RTd>{t.from}</RTd>
            <RTd>{t.to}</RTd>
            <RTd>
              <TrfStatus status={t.status} />
            </RTd>
            <RTd>{t.event}</RTd>
          </tr>
        ))}
      </RTable>
      {!rows.length ? <p className="py-6 text-center text-[0.84rem] text-ink-2">{empty}</p> : null}
    </>
  );
}

/** Figma scanner bar: grid icon + "Scan product, ASN or location QR" + input + orange Scan. */
export function TrScanner({onScan, busy}: {onScan: (code: string) => Promise<boolean> | boolean; busy?: boolean}) {
  const [code, setCode] = useState('');
  return (
    <form
      className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-muted/60 p-2 pl-3"
      onSubmit={async e => {
        e.preventDefault();
        if (await onScan(code)) setCode('');
      }}>
      <Grid3x3 size={18} className="shrink-0 text-brand" />
      <span className="w-[220px] text-[0.8rem] font-semibold">Scan product, ASN or location QR</span>
      <label className="flex min-w-[200px] flex-1 items-center gap-2 rounded-lg border border-line bg-surface p-1 pl-3">
        <span className="sr-only">Scan or type QR / barcode</span>
        <input value={code} onChange={e => setCode(e.target.value)} placeholder="Scan or type QR / barcode" className="h-8 min-w-0 flex-1 bg-transparent text-[0.82rem] outline-none" />
        <button type="submit" disabled={busy} className="inline-flex h-7 items-center gap-1 rounded-md bg-[linear-gradient(180deg,#ff8a3d,#ff5a14)] px-2.5 text-[0.72rem] font-semibold text-white disabled:opacity-60">
          <ScanLine size={11} /> Scan
        </button>
      </label>
    </form>
  );
}

/** Figma "Product image & SKU · Brand · Batch · Warehouse location · Stock · Movement · Action" table (W12.04 / W12.06). */
export function StockTable({rows, hit}: {rows: TrStockLine[]; hit?: string}) {
  return (
    <RTable head={['Product image & SKU', 'Brand · Batch', 'Warehouse location', 'Stock', 'Movement', 'Action']} minW={760}>
      {rows.map(l => (
        <tr key={l.sku} className={cn('transition-colors', hit === l.sku && 'bg-green-soft/60')}>
          <RTd>
            <ProductCell name={l.name} sku={l.sku} emoji={l.emoji} />
          </RTd>
          <RTd>
            <p>{l.brand}</p>
            <p className="text-[0.7rem] text-ink-3">
              {l.batch} · {l.expiry}
            </p>
          </RTd>
          <RTd>
            {l.zone} · {l.loc}
          </RTd>
          <RTd>
            <b>{l.stock.toLocaleString('en-IN')}</b> {l.unit}
          </RTd>
          <RTd>
            <Tag tone="blue">{l.movement}</Tag>
          </RTd>
          <RTd>
            <SmallBtn href={`/in-stock/batch/${l.batch}`} arrow>
              View batch
            </SmallBtn>
          </RTd>
        </tr>
      ))}
    </RTable>
  );
}

