'use client';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {type FlowConfig, GFCard, GFHero, GFModal, GFPage, GFSteps, GFTabs} from '@/components/flow/GuidedFlowKit';
import {orangeBtn, ProductCell, RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {Movement, Settlement, VendorStockLine} from '@/mocks/vendor-flow.mock';
import {vendorFlowRepository} from '@/repositories/vendor-flow.repository';
import {toast} from '@/store';

/** Figma "Vendor & Settlement" guided flow (11 / 1 – 7). */
export const VENDOR_FLOW: FlowConfig = {
  module: 'Vendor & Settlement',
  num: '11',
  base: '/vendors',
  steps: [
    {slug: 'stock', label: 'Vendor Stock', code: 'W19.01'},
    {slug: 'ownership', label: 'Ownership Rules - View', code: 'W19.02-W19.03'},
    {slug: 'payables', label: 'Vendor Payables - View', code: 'W19.04'},
    {slug: 'settlement', label: 'Settlement Status - View', code: 'W19.05'},
    {slug: 'ageing', label: 'Consignment Ageing', code: 'W19.06'},
    {slug: 'deductions', label: 'Deductions & Statements', code: 'W19.07-W19.08'},
    {slug: 'portal', label: 'Vendor Portal Overview', code: 'W19.09'},
  ],
  prevOut: {label: 'Return to Vendor', href: '/returns/vendor'},
  nextOut: {label: 'Inventory Planning', href: '/reports'},
};

const useVendorFlow = () => useResource(vendorFlowRepository.data);
type Res = ReturnType<typeof useVendorFlow>;
const Loading = ({res}: {res: Res}) => (res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : <PageSkeleton />);
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const wrapCns = (s: string) => s.replace(/^(CNS-2026-)/, '$1\n');
const MOVE_TONE: Record<Movement, 'blue'> = {'Low Stock': 'blue', 'Fast Moving': 'blue', Moderate: 'blue', 'Slow Moving': 'blue', 'Dead Stock': 'blue'};

/** "Product image & SKU · Brand · Batch · Warehouse location · Stock · Movement · Action" table. */
function StockTable({rows, onBatch, actionLabel}: {rows: VendorStockLine[]; onBatch: (r: VendorStockLine) => void; actionLabel?: (r: VendorStockLine) => string | undefined}) {
  return (
    <RTable head={['Product image & SKU', 'Brand · Batch', 'Warehouse location', 'Stock', 'Movement', 'Action']}>
      {rows.map(r => (
        <tr key={r.batch}>
          <RTd>
            <ProductCell name={r.product} sku={r.sku} emoji={r.emoji} />
          </RTd>
          <RTd>
            <p>{r.brand}</p>
            <p className="text-[0.72rem] text-ink-3">
              {r.batch} · {r.expiry}
            </p>
          </RTd>
          <RTd>{r.location}</RTd>
          <RTd>
            <b>{r.stock.toLocaleString('en-IN')}</b> {r.unit}
          </RTd>
          <RTd>
            <span className="inline-flex flex-wrap gap-1">
              <Tag tone={MOVE_TONE[r.movement]}>{r.movement}</Tag>
              {actionLabel?.(r) ? <Tag tone="orange">{actionLabel(r)}</Tag> : null}
            </span>
          </RTd>
          <RTd>
            <SmallBtn arrow onClick={() => onBatch(r)}>
              View batch
            </SmallBtn>
          </RTd>
        </tr>
      ))}
    </RTable>
  );
}

const Note = ({children, tone = 'orange', className}: {children: React.ReactNode; tone?: 'orange' | 'blue'; className?: string}) => (
  <p className={cn('rounded-xl border px-3.5 py-3.5', tone === 'blue' ? 'border-blue/20 bg-blue-soft/60 text-[#2f5bd3] dark:text-blue' : 'border-[#ffe0c7] bg-[#fff8f2] text-[#c2410c] dark:border-line dark:bg-muted', className)}>{children}</p>
);

/* ---------------- 11 / 1 Vendor Stock ---------------- */
export function VendorStockScreen() {
  const router = useRouter();
  const res = useVendorFlow();
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const hero = (
    <>
      <GFHero module="Vendor & Settlement" title="Vendor & Settlement" subtitle="View vendor stock and SOR / Purchase ownership with controlled finance access." />
      <GFTabs cfg={VENDOR_FLOW} />
    </>
  );
  return (
    <GFPage cfg={VENDOR_FLOW} slug="stock" hero={hero}>
      <GFCard title="Vendor stock position">
        <StockTable rows={d.stock} onBatch={r => router.push(`/in-stock/batch/${encodeURIComponent(r.batch)}`)} />
      </GFCard>
    </GFPage>
  );
}

/* ---------------- 11 / 2 Ownership Rules - View ---------------- */
export function OwnershipScreen() {
  const router = useRouter();
  const res = useVendorFlow();
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const r = 52;
  const circ = 2 * Math.PI * r;
  const sor = (d.ownership.sor / 100) * circ;
  const hero = (
    <>
      <GFHero module="Vendor & Settlement" title="SOR & Purchase Stock" subtitle="Ownership classification, consignment traceability and vendor visibility." />
      <GFTabs cfg={VENDOR_FLOW} />
    </>
  );
  return (
    <GFPage cfg={VENDOR_FLOW} slug="ownership" hero={hero}>
      <div className="grid gap-3 lg:grid-cols-2">
        <GFCard title="Ownership split">
          <div className="relative grid place-items-center pb-8">
            <svg viewBox="0 0 140 140" className="size-[150px]" role="img" aria-label={`SOR ${d.ownership.sor}%, Purchase ${d.ownership.purchase}%`}>
              <circle cx="70" cy="70" r={r} fill="none" stroke="#eef0f3" strokeWidth="18" />
              <circle cx="70" cy="70" r={r} fill="none" stroke="#ff5a14" strokeWidth="18" strokeDasharray={`${sor} ${circ - sor}`} />
              <circle cx="70" cy="70" r={r} fill="none" stroke="#ffa66e" strokeWidth="18" strokeDasharray={`${circ * 0.28} ${circ}`} strokeDashoffset={-sor} />
              <circle cx="70" cy="70" r={r} fill="none" stroke="#ffd2ae" strokeWidth="18" strokeDasharray={`${circ * 0.08} ${circ}`} strokeDashoffset={-(sor + circ * 0.28)} />
            </svg>
            <span className="absolute bottom-0 left-0 text-[0.84rem] font-bold">SOR: {d.ownership.sor}%</span>
            <span className="absolute right-0 bottom-0 text-[0.84rem] font-bold">Purchase: {d.ownership.purchase}%</span>
          </div>
        </GFCard>
        <GFCard title="How inventory is accounted for">
          <div className="space-y-3 text-[0.76rem]">
            <Note>
              <b className="text-ink">SOR:</b> Consignment receipt is not an outright purchase. Vendor&apos;s tax invoice/title arises at sale according to the signed agreement.
            </Note>
            <Note tone="blue">
              <b className="text-ink">Purchase:</b> Direct purchased inventory is tracked separately and reconciled through PO, GRN and invoice.
            </Note>
          </div>
          <button type="button" onClick={() => router.push('/vendors')} className={cn(orangeBtn, 'mt-3 px-6')}>
            Vendor &amp; Settlement
          </button>
        </GFCard>
      </div>
      <GFCard title="SOR / Purchase by SKU">
        <StockTable rows={d.stock} onBatch={x => router.push(`/in-stock/batch/${encodeURIComponent(x.batch)}`)} />
      </GFCard>
    </GFPage>
  );
}

/* ---------------- 11 / 3 & 4 Vendor Payables / Settlement Status ---------------- */
export function SettlementScreen({slug}: {slug: 'payables' | 'settlement'}) {
  const res = useVendorFlow();
  const [sel, setSel] = useState<Settlement | null>(null);
  const [busy, setBusy] = useState(false);
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const title = slug === 'payables' ? 'Vendor Payables - View' : 'Settlement Status - View';
  const queried = sel ? d.queries.includes(sel.consignment) : false;
  return (
    <GFPage cfg={VENDOR_FLOW} slug={slug} section={title} sectionSub="Read-only financial information from the authorized settlement system.">
      <GFCard title="Vendor settlement register">
        <RTable head={['Vendor', 'Consignment', 'Value', 'Trigger', 'Status']}>
          {d.settlements.map(s => (
            <tr key={s.consignment} className="cursor-pointer hover:bg-muted/40" onClick={() => setSel(s)}>
              <RTd>{s.vendor}</RTd>
              <RTd className="whitespace-pre-line">{wrapCns(s.consignment)}</RTd>
              <RTd>{inr(s.value)}</RTd>
              <RTd>{s.trigger}</RTd>
              <RTd>
                <span className="inline-flex flex-wrap gap-1">
                  <Tag tone={s.status === 'Pending' ? 'orange' : 'green'}>{s.status}</Tag>
                  {d.queries.includes(s.consignment) ? <Tag tone="blue">Query raised</Tag> : null}
                </span>
              </RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
      <Note className="text-[0.6rem]">SOR does not automatically become a purchase at warehouse receipt. Settlement is triggered by confirmed fulfilment, per approved business rules.</Note>
      <GFModal
        open={!!sel}
        title="Settlement Query"
        busy={busy}
        confirmLabel={queried ? 'Query already raised' : 'Raise query to finance'}
        note="Settlement values are read-only for the Warehouse Manager. A query is routed to the authorized finance team; no amount is changed here."
        onClose={() => setSel(null)}
        onConfirm={async () => {
          if (!sel || queried) return setSel(null);
          setBusy(true);
          try {
            await vendorFlowRepository.raiseQuery(sel.consignment);
            toast.success('Query raised to finance', `${sel.consignment} · ${sel.vendor}`);
            setSel(null);
            res.retry();
          } finally {
            setBusy(false);
          }
        }}
        rows={sel ? [['Vendor', sel.vendor], ['Consignment', sel.consignment], ['Value', inr(sel.value)], ['Trigger', sel.trigger], ['Status', sel.status]] : []}
      />
    </GFPage>
  );
}

/* ---------------- 11 / 5 Consignment Ageing ---------------- */
const HOLD_ACTIONS = ['Hold for vendor decision', 'Move to quarantine', 'Mark for return to vendor'];
export function AgeingScreen() {
  const res = useVendorFlow();
  const [sel, setSel] = useState<VendorStockLine | null>(null);
  const [action, setAction] = useState(HOLD_ACTIONS[0]!);
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const rows = d.ageingSkus.map(s => d.stock.find(x => x.sku === s)!).filter(Boolean);
  return (
    <GFPage cfg={VENDOR_FLOW} slug="ageing" section="Consignment Ageing" sectionSub="Identify nearing-expiry batches and vendor liquidation / return decisions.">
      <GFCard title="Ageing & expiry ladder">
        <GFSteps steps={d.ladder} />
        <div className="mt-3">
          <StockTable rows={rows} onBatch={r => (setSel(r), setAction(d.ageingActions[r.batch] ?? HOLD_ACTIONS[0]!))} actionLabel={r => (d.ageingActions[r.batch] ? 'Held' : undefined)} />
        </div>
        <Note className="mt-3 text-[0.6rem]">Near-expiry liquidation toolkit is a Vendor Portal flow; Warehouse Manager sees status and physically holds affected stock.</Note>
      </GFCard>
      <GFModal
        open={!!sel}
        title="Consignment Hold"
        confirmLabel="Hold stock"
        onClose={() => setSel(null)}
        onConfirm={async () => {
          if (!sel) return;
          await vendorFlowRepository.holdLot(sel.batch, action);
          toast.success('Stock held', `${sel.batch} · ${action}`);
          setSel(null);
          res.retry();
        }}
        rows={sel ? [['Batch', `${sel.batch} · ${sel.expiry}`], ['Product', `${sel.product} · ${sel.sku}`], ['Vendor', sel.brand], ['Location', sel.location], ['Stock', `${sel.stock} ${sel.unit}`]] : []}>
        <label className="mt-3 block text-[0.8rem] font-semibold">
          Physical action
          <select value={action} onChange={e => setAction(e.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-line bg-surface px-2.5 text-[0.84rem] font-normal outline-none focus:border-brand">
            {HOLD_ACTIONS.map(o => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
      </GFModal>
    </GFPage>
  );
}

/* ---------------- 11 / 6 Deductions & Statements ---------------- */
export function DeductionsScreen() {
  const res = useVendorFlow();
  const [ref, setRef] = useState<string | null>(null);
  const d = res.data;
  if (!d) return <Loading res={res} />;
  const x = d.deductions.find(y => y.reference === ref);
  return (
    <GFPage cfg={VENDOR_FLOW} slug="deductions" section="Deductions & Statements" sectionSub="Review vendor shortages and return deductions with finance-owned statements." sectionSmall>
      <GFCard title="Deductions">
        <RTable head={['Vendor', 'Reason', 'Reference', 'Amount', 'Status']}>
          {d.deductions.map(y => (
            <tr key={y.reference} className="cursor-pointer hover:bg-muted/40" onClick={() => setRef(y.reference)}>
              <RTd>{y.vendor}</RTd>
              <RTd>{y.reason}</RTd>
              <RTd>{y.reference}</RTd>
              <RTd>{inr(y.amount)}</RTd>
              <RTd>
                <Tag tone={y.status === 'Accepted' ? 'green' : y.status === 'Disputed' ? 'red' : 'blue'}>{y.status}</Tag>
              </RTd>
            </tr>
          ))}
        </RTable>
      </GFCard>
      <GFModal
        open={!!x}
        title="Deduction Evidence"
        confirmLabel={x?.status === 'Accepted' ? 'Close' : 'Attach GRN evidence'}
        note="Statements are finance-owned. The warehouse attaches receiving evidence; the deduction amount is confirmed by finance."
        onClose={() => setRef(null)}
        onConfirm={async () => {
          if (!x || x.status === 'Accepted') return setRef(null);
          await vendorFlowRepository.attachEvidence(x.reference);
          toast.success('Evidence attached', `${x.reference} · short receipt proof sent to finance`);
          setRef(null);
          res.retry();
        }}
        rows={x ? [['Vendor', x.vendor], ['Reason', x.reason], ['Reference', x.reference], ['Amount', inr(x.amount)], ['Status', x.status]] : []}
      />
    </GFPage>
  );
}

/* ---------------- 11 / 7 Vendor Portal Overview ---------------- */
export function PortalScreen() {
  const res = useVendorFlow();
  const d = res.data;
  if (!d) return <Loading res={res} />;
  return (
    <GFPage cfg={VENDOR_FLOW} slug="portal" section="Vendor Portal Overview" sectionSub="Read-only view of vendor consignment stock, liquidation and settlements.">
      <GFCard title="Vendor activity">
        <ul className="space-y-3">
          {d.activity.map(a => (
            <li key={a.label} className="grid grid-cols-[100px_1fr_40px] items-center gap-3 text-[0.74rem]">
              <span className="leading-snug text-ink-2">{a.label}</span>
              <span className="h-2 overflow-hidden rounded-full bg-muted">
                <span className="block h-full rounded-full bg-[linear-gradient(90deg,#ff5a14,#ffa66e)]" style={{width: `${a.pct}%`}} />
              </span>
              <b className="text-right">{a.pct}%</b>
            </li>
          ))}
        </ul>
        <Note className="mt-4 text-[0.76rem]">Vendor edits are outside Warehouse Manager authorization.</Note>
      </GFCard>
    </GFPage>
  );
}
