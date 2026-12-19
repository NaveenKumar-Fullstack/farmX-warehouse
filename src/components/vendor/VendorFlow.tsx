'use client';
/**
 * Module 11 Vendor & Settlement (Prompt 11): read-only for the warehouse. Every number comes from a panel route
 * (vendor-flow.repository). Settlement screens make no call: the reads exist only at /v1/admin/settlements/*.
 * Admin-only actions (vendor master, ownership-rule writes / approvals, Process Settlement, Create PO) never render.
 */
import {useState, type ReactNode} from 'react';
import {useRouter} from 'next/navigation';
import {Lock, ShieldCheck, X} from 'lucide-react';
import {type FlowConfig, GFCard, GFHero, GFPage, GFSteps, GFTabs} from '@/components/flow/GuidedFlowKit';
import {orangeBtn, RTable, RTd, SmallBtn, Tag} from '@/components/refill/RefillKit';
import {useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {business409, fe, ListState, ReasonModal, Tabs} from '@/components/returns/ReturnsFlow';
import {PageNav} from '@/components/stock/PageNav';
import {ApiErrorState, ComingSoon, Pager} from '@/components/ui/ApiStates';
import {Modal} from '@/components/ui/Modal';
import {PageSkeleton} from '@/components/ui/primitives';
import {useKeyset} from '@/api/useKeyset';
import {useLoad} from '@/api/useOp';
import {useCanGlobal} from '@/components/fulfilment/FlowScreens';
import {cn} from '@/lib/hooks';
import {stockRepository} from '@/repositories/stock.repository';
import {vendorFlowRepository as repo, type DamageIncident, type ExpiryBucket, type OwnerType, type OwnershipRule, type RuleStatus, type ScorecardRow, type TitleEvent, type TitleKind} from '@/repositories/vendor-flow.repository';
import {useCan} from '@/store/shell';
import type {StatusTone} from '@/types';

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

/** Permission keys (per warehouse from /me). */
export const VK = {
  view: 'inventory.view',
  rules: 'vendors.view',
  manage: 'vendors.manage',
  raise: 'inventory.exception_raise',
  writeOff: 'inventory.write_off',
} as const;

export function useVScope() {
  const s = useDashScope();
  return {...s, can: useCan(), range: {warehouseId: s.warehouseId, from: s.period.from, to: s.period.to}};
}

export const nf = (n: number | null | undefined, digits = 0) => (n === null || n === undefined ? '—' : n.toLocaleString('en-IN', {maximumFractionDigits: digits}));
export const rupees = (v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? '—' : `₹${Number(v).toLocaleString('en-IN', {maximumFractionDigits: 2})}`);
export const pct = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${n.toLocaleString('en-IN', {maximumFractionDigits: 1})}%`);
export const humanize = (s: string | null | undefined) => (s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ') : '—');
export const dateText = (iso: string | null | undefined, time = false) => (iso ? new Date(iso).toLocaleString('en-IN', {day: '2-digit', month: 'short', year: 'numeric', ...(time ? {hour: '2-digit', minute: '2-digit'} : {})}) : '—');

const TONE: Record<string, StatusTone> = {
  ACTIVE: 'green',
  DRAFT: 'grey',
  PENDING_APPROVAL: 'orange',
  SUPERSEDED: 'blue',
  REJECTED: 'red',
  SOR: 'orange',
  FARMX: 'green',
  JIT: 'purple',
  TRANSFER: 'blue',
  REVERSAL: 'amber',
  LOSS: 'red',
  HIGH: 'red',
  MEDIUM: 'amber',
  LOW: 'green',
  NONE: 'grey',
  OVERDUE: 'red',
  DUE_TODAY: 'orange',
  DUE_SOON: 'amber',
  AWAITING_ELECTION: 'orange',
  RETURN_CHOSEN: 'blue',
  DESTROY_CHOSEN: 'purple',
  CLOSED: 'green',
  A: 'green',
  B: 'blue',
  C: 'amber',
  D: 'red',
};
export const VTag = ({s, label}: {s: string | null | undefined; label?: string}) => (s ? <Tag tone={TONE[s] ?? 'grey'}>{label ?? humanize(s)}</Tag> : <span className="text-ink-3">—</span>);
const OWNER_TEXT: Record<OwnerType, string> = {SOR: 'SOR (consignment)', FARMX: 'FarmX-owned (purchase)', JIT: 'Vendor-title (JIT)'};

export function Note({children, tone = 'orange', className}: {children: ReactNode; tone?: 'orange' | 'blue' | 'muted'; className?: string}) {
  return (
    <p
      className={cn(
        'rounded-xl border px-3.5 py-3.5',
        tone === 'blue' ? 'border-blue/20 bg-blue-soft/60 text-[#2f5bd3] dark:text-blue' : tone === 'muted' ? 'border-line bg-muted text-ink-2' : 'border-[#ffe0c7] bg-[#fff8f2] text-[#c2410c] dark:border-line dark:bg-muted',
        className,
      )}>
      {children}
    </p>
  );
}

/* ---------------- name lookups (ids only in several payloads; one request per id, cached) ---------------- */
const nameCache = new Map<string, Promise<string>>();
const cached = (key: string, load: () => Promise<string>) => {
  if (!nameCache.has(key))
    nameCache.set(
      key,
      load().catch(e => (nameCache.delete(key), Promise.reject(e))),
    );
  return nameCache.get(key)!;
};
function Lookup({k, load}: {k: string; load: () => Promise<string>}) {
  const res = useLoad(() => cached(k, load), [k]);
  return res.data ? <span>{res.data}</span> : <span className="text-ink-3">{res.status === 'error' ? '—' : '…'}</span>;
}
export const VendorName = ({id}: {id: string}) => <Lookup k={`v:${id}`} load={() => repo.vendor(id).then(v => v.name)} />;
export const ProductName = ({id}: {id: string}) => <Lookup k={`p:${id}`} load={() => stockRepository.product(id).then(p => `${p.name} · ${p.sku}`)} />;

function Hero({title, subtitle}: {title: string; subtitle: string}) {
  return (
    <>
      <GFHero module="Vendor & Settlement" title={title} subtitle={subtitle} />
      <GFTabs cfg={VENDOR_FLOW} />
    </>
  );
}

function DetailModal({title, onClose, children}: {title: string; onClose: () => void; children: ReactNode}) {
  return (
    <Modal open onClose={onClose} label={title} className="max-w-[880px]">
      <div className="thin-scroll max-h-[94vh] overflow-y-auto p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-[1.35rem] font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-lg bg-surface-2 hover:bg-muted">
            <X size={15} />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </Modal>
  );
}
function Facts({rows}: {rows: [string, ReactNode][]}) {
  return (
    <dl className="grid gap-x-8 text-[0.82rem] sm:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 border-b border-line py-2.5">
          <dt className="text-ink-2">{k}</dt>
          <dd className="text-right font-semibold">{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
const selectCls = 'h-8 rounded-lg border border-line bg-surface px-2 text-[0.76rem]';

/* ---------------- 11 / 1 Vendor Stock ---------------- */
function VendorDetailModal({id, onClose}: {id: string; onClose: () => void}) {
  const res = useLoad(sig => repo.vendor(id, {signal: sig}), [id]);
  const v = res.data;
  return (
    <DetailModal title={v?.name ?? 'Vendor'} onClose={onClose}>
      {res.status === 'error' ? <ApiErrorState error={res.error} onRetry={res.retry} /> : null}
      {!v && res.status !== 'error' ? <PageSkeleton /> : null}
      {v ? (
        <>
          {/* Contact, bank and payee data are never shown here (D2). */}
          <Facts
            rows={[
              ['Code', v.code],
              ['Status', <VTag key="s" s={v.status} />],
              ['Default ownership', humanize(v.defaultOwnership)],
              ['SKUs supplied', nf(v.variants.length)],
            ]}
          />
          <h3 className="mt-5 mb-2 text-[0.9rem] font-semibold">SKUs</h3>
          <RTable head={['Product', 'Ownership', 'Lead time', 'MOQ', 'Preferred']} minW={640}>
            {v.variants.map(x => (
              <tr key={x.variantId}>
                <RTd>
                  <b>{x.productName ?? '—'}</b>
                  <p className="text-[0.66rem] text-ink-3">{x.sku}</p>
                </RTd>
                <RTd>{humanize(x.ownership)}</RTd>
                <RTd>{x.leadTimeDays} days</RTd>
                <RTd>{nf(x.moq)}</RTd>
                <RTd>{x.isPreferred ? 'Yes' : '—'}</RTd>
              </tr>
            ))}
          </RTable>
        </>
      ) : null}
    </DetailModal>
  );
}

export function VendorStockScreen() {
  const router = useRouter();
  const {warehouseId} = useVScope();
  const [model, setModel] = useState<OwnerType | ''>('SOR');
  const [text, setText] = useState('');
  const [qv, setQv] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [vendor, setVendor] = useState<string | null>(null);
  const [owner, setOwner] = useState<OwnerType>('SOR');
  const stock = useLoad(sig => repo.ownership({warehouseId, model: model || undefined, q: qv || undefined}, page, limit, {signal: sig}), [warehouseId, model, qv, page, limit]);
  const vendors = useKeyset((c, sig) => repo.ownershipVendors({warehouseId, owner}, c, {signal: sig}), [warehouseId, owner]);
  const rows = stock.data?.items ?? [];

  return (
    <GFPage cfg={VENDOR_FLOW} slug="stock" hero={<Hero title="Vendor & Settlement" subtitle="View vendor stock and SOR / Purchase ownership with controlled finance access." />}>
      <GFCard
        title="Vendor stock position"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select value={model} onChange={e => (setModel(e.target.value as OwnerType | ''), setPage(1))} aria-label="Ownership" className={selectCls}>
              <option value="">All ownership</option>
              {(Object.keys(OWNER_TEXT) as OwnerType[]).map(m => (
                <option key={m} value={m}>
                  {OWNER_TEXT[m]}
                </option>
              ))}
            </select>
            <form onSubmit={e => (e.preventDefault(), setQv(text.trim()), setPage(1))}>
              <input value={text} onChange={e => setText(e.target.value)} placeholder="Search SKU / product" aria-label="Search" className={cn(selectCls, 'w-48')} />
            </form>
          </div>
        }>
        {stock.status === 'error' ? (
          <ApiErrorState error={stock.error} onRetry={stock.retry} />
        ) : !stock.data ? (
          <PageSkeleton />
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-[0.84rem] text-ink-2">No stock for this filter.</p>
        ) : (
          <>
            <RTable head={['Product & SKU', 'Vendor', 'Warehouse', 'Ownership', 'On hand', 'Available', 'Action']} minW={960}>
              {rows.map((r, i) => (
                <tr key={`${r.product.variantId}:${r.batchId ?? i}:${r.warehouse.id}`}>
                  <RTd>
                    <b>{r.product.name}</b>
                    <p className="text-[0.66rem] text-ink-3">{r.product.sku}</p>
                  </RTd>
                  <RTd>
                    {r.vendor ? (
                      <button type="button" onClick={() => setVendor(r.vendor!.id)} className="text-left font-semibold text-brand hover:underline">
                        {r.vendor.name}
                      </button>
                    ) : (
                      '—'
                    )}
                  </RTd>
                  <RTd>{r.warehouse.name ?? r.warehouse.code ?? '—'}</RTd>
                  <RTd>
                    <VTag s={r.ownerType} label={OWNER_TEXT[r.ownerType]} />
                  </RTd>
                  <RTd>
                    <b>{nf(r.onHand)}</b>
                  </RTd>
                  <RTd>{nf(r.available)}</RTd>
                  <RTd>
                    {r.batchId ? (
                      <SmallBtn arrow onClick={() => router.push(`/in-stock/batch/${encodeURIComponent(r.batchId!)}`)}>
                        View batch
                      </SmallBtn>
                    ) : (
                      '—'
                    )}
                  </RTd>
                </tr>
              ))}
            </RTable>
            <PageNav meta={stock.data.meta ?? {}} page={page} limit={limit} rows={rows.length} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} />
          </>
        )}
      </GFCard>
      <GFCard
        title="Vendors holding stock here"
        action={
          <select value={owner} onChange={e => setOwner(e.target.value as OwnerType)} aria-label="Owner type" className={selectCls}>
            {(Object.keys(OWNER_TEXT) as OwnerType[]).map(m => (
              <option key={m} value={m}>
                {OWNER_TEXT[m]}
              </option>
            ))}
          </select>
        }>
        <ListState list={vendors} empty="No vendor stock for this ownership type.">
          <RTable head={['Vendor', 'Active SKUs', 'Units', 'Value', 'Ageing > 60 d', 'Return due ≤ 30 d', 'Risk', '']} minW={920}>
            {vendors.items.map(v => (
              <tr key={v.vendor.id}>
                <RTd>
                  <b>{v.vendor.name}</b>
                  <p className="text-[0.66rem] text-ink-3">{v.vendor.code}</p>
                </RTd>
                <RTd>{nf(v.activeSkus)}</RTd>
                <RTd>{nf(v.units)}</RTd>
                <RTd className="whitespace-nowrap">{rupees(v.value)}</RTd>
                <RTd>{nf(v.ageingOver60)}</RTd>
                <RTd>{nf(v.dueWithin30 ?? v.returnDue)}</RTd>
                <RTd>
                  <VTag s={v.risk} />
                </RTd>
                <RTd>
                  <SmallBtn onClick={() => setVendor(v.vendor.id)} arrow>
                    Vendor
                  </SmallBtn>
                </RTd>
              </tr>
            ))}
          </RTable>
        </ListState>
      </GFCard>
      {vendor ? <VendorDetailModal id={vendor} onClose={() => setVendor(null)} /> : null}
    </GFPage>
  );
}

/* ---------------- 11 / 2 Ownership Rules - View ---------------- */
function RuleModal({id, onClose}: {id: string; onClose: () => void}) {
  const res = useLoad(sig => repo.rule(id, {signal: sig}), [id]);
  const r = res.data;
  return (
    <DetailModal title={r ? `Ownership rule ${r.ruleNo}` : 'Ownership rule'} onClose={onClose}>
      {res.status === 'error' ? <ApiErrorState error={res.error} onRetry={res.retry} /> : null}
      {!r && res.status !== 'error' ? <PageSkeleton /> : null}
      {r ? (
        <>
          <Facts
            rows={[
              ['Vendor', <VendorName key="v" id={r.vendorId} />],
              ['Product', <ProductName key="p" id={r.variantId} />],
              ['Model', <VTag key="m" s={r.model} label={OWNER_TEXT[r.model]} />],
              ['Title passes at', humanize(r.titleTrigger)],
              ['SOR return window', `${r.returnWindowDays} days`],
              ['Status', <VTag key="s" s={r.status} />],
              ['Effective from', dateText(r.effectiveFrom)],
              ['Superseded', dateText(r.supersededAt)],
              ['Decided', dateText(r.decidedAt)],
              ['Version', r.version],
            ]}
          />
          {r.note ? <p className="mt-3 text-[0.8rem] text-ink-2">Note: {r.note}</p> : null}
          {r.decisionNote ? <p className="mt-1 text-[0.8rem] text-ink-2">Decision: {r.decisionNote}</p> : null}
          <h3 className="mt-5 mb-2 text-[0.9rem] font-semibold">History</h3>
          {r.history?.length ? (
            <ol className="space-y-1.5 text-[0.78rem]">
              {r.history.map(h => (
                <li key={h.id} className="flex gap-3 border-b border-line pb-1.5">
                  <span className="w-36 shrink-0 text-ink-3">{dateText(h.createdAt, true)}</span>
                  <b>{humanize(h.action.split('.').pop())}</b>
                  {h.reason ? <span className="text-ink-2">{h.reason}</span> : null}
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-[0.8rem] text-ink-2">No history.</p>
          )}
          <Note tone="muted" className="mt-4 text-[0.74rem]">
            Rule changes and approvals are made in the admin panel.
          </Note>
        </>
      ) : null}
    </DetailModal>
  );
}

const RULE_TABS = [
  {key: 'ACTIVE', label: 'Active'},
  {key: 'PENDING_APPROVAL', label: 'Pending approval'},
  {key: 'SUPERSEDED', label: 'Superseded'},
  {key: '', label: 'All'},
] as const;
const TITLE_TABS = [
  {key: 'no', label: 'To review'},
  {key: 'yes', label: 'Reviewed'},
  {key: '', label: 'All'},
] as const;

function Timeline() {
  const [mode, setMode] = useState<'batchId' | 'shipmentId'>('batchId');
  const [text, setText] = useState('');
  const [want, setWant] = useState<{batchId: string} | {shipmentId: string} | null>(null);
  const res = useLoad(sig => (want ? repo.timeline(want, {signal: sig}) : Promise.resolve(null)), [JSON.stringify(want)]);
  return (
    <div>
      <form onSubmit={e => (e.preventDefault(), text.trim() && setWant(mode === 'batchId' ? {batchId: text.trim()} : {shipmentId: text.trim()}))} className="flex flex-wrap items-center gap-2">
        <select value={mode} onChange={e => setMode(e.target.value as 'batchId' | 'shipmentId')} aria-label="Look up by" className={selectCls}>
          <option value="batchId">Batch id</option>
          <option value="shipmentId">Shipment id</option>
        </select>
        <input value={text} onChange={e => setText(e.target.value)} placeholder="UUID" aria-label="Id" className={cn(selectCls, 'w-80')} />
        <button type="submit" className={cn(orangeBtn, 'h-8 px-3 text-[0.76rem]')}>
          Show timeline
        </button>
      </form>
      {res.status === 'error' ? <ApiErrorState error={res.error} onRetry={res.retry} /> : null}
      {res.data ? (
        res.data.steps.length ? (
          <ol className="mt-3 space-y-1.5 text-[0.78rem]">
            {res.data.steps.map((s, i) => (
              <li key={`${s.step}:${i}`} className="flex gap-3 border-b border-line pb-1.5">
                <span className="w-36 shrink-0 text-ink-3">{dateText(s.at, true)}</span>
                <b>{humanize(s.step)}</b>
                <span className="text-ink-2">
                  {s.ref ?? ''}
                  {s.qty !== null ? ` · ${s.qty} units` : ''}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-[0.8rem] text-ink-2">No title events for this {mode === 'batchId' ? 'batch' : 'shipment'}.</p>
        )
      ) : null}
    </div>
  );
}

export function OwnershipScreen() {
  const {warehouseId, can} = useVScope();
  const kpis = useLoad(sig => repo.ownershipKpis(warehouseId, {signal: sig}), [warehouseId]);
  const [ruleTab, setRuleTab] = useState<RuleStatus | ''>('ACTIVE');
  // Rules are company-wide: the server needs the key on every warehouse, so a single-warehouse user never asks for them.
  const canRules = useCanGlobal()(VK.rules);
  const rules = useKeyset(async (c, sig) => (canRules ? repo.rules({status: ruleTab || undefined}, c, {signal: sig}) : {items: [], meta: {limit: 20, nextCursor: null}}), [ruleTab, canRules]);
  const [titleTab, setTitleTab] = useState<'no' | 'yes' | ''>('no');
  const [kind, setKind] = useState<TitleKind | ''>('');
  const titles = useKeyset((c, sig) => repo.titleEvents({warehouseId, kind: kind || undefined, reviewed: titleTab === '' ? undefined : titleTab === 'yes'}, c, {signal: sig}), [warehouseId, titleTab, kind]);
  const [rule, setRule] = useState<string | null>(null);
  const [review, setReview] = useState<TitleEvent | null>(null);
  const [attest, setAttest] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const w = useWrite();
  const k = kpis.data;
  const parts = k ? (['SOR', 'FARMX', 'JIT'] as const).map(m => ({m, pct: k[m].pctOfTotal, c: m === 'SOR' ? '#ff5a14' : m === 'FARMX' ? '#ffa66e' : '#ffd2ae'})) : [];
  const r = 52;
  const circ = 2 * Math.PI * r;
  let off = 0;
  const canManage = can(VK.manage);

  return (
    <GFPage cfg={VENDOR_FLOW} slug="ownership" hero={<Hero title="SOR & Purchase Stock" subtitle="Ownership classification, consignment traceability and vendor visibility." />}>
      <div className="grid gap-3 lg:grid-cols-2">
        <GFCard title="Ownership split">
          {kpis.status === 'error' ? (
            <ApiErrorState error={kpis.error} onRetry={kpis.retry} />
          ) : !k ? (
            <PageSkeleton />
          ) : (
            <div className="grid items-center gap-4 sm:grid-cols-[170px_1fr]">
              <svg viewBox="0 0 140 140" className="size-[150px]" role="img" aria-label={parts.map(p => `${p.m} ${p.pct}%`).join(', ')}>
                <circle cx="70" cy="70" r={r} fill="none" stroke="#eef0f3" strokeWidth="18" />
                {parts.map(p => {
                  const len = (p.pct / 100) * circ;
                  const el = <circle key={p.m} cx="70" cy="70" r={r} fill="none" stroke={p.c} strokeWidth="18" strokeDasharray={`${len} ${circ - len}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" />;
                  off += len;
                  return el;
                })}
              </svg>
              <ul className="space-y-2 text-[0.78rem]">
                {(['SOR', 'FARMX', 'JIT'] as const).map(m => (
                  <li key={m} className="flex justify-between gap-3 border-b border-line pb-1.5">
                    <span>{OWNER_TEXT[m]}</span>
                    <b>
                      {pct(k[m].pctOfTotal)} · {nf(k[m].onHand)} {k.unit} · {rupees(k[m].value)}
                    </b>
                  </li>
                ))}
                <li className="flex justify-between gap-3 text-ink-2">
                  <span>Title pending</span>
                  <span>
                    {nf(k.titlePending.units)} · {rupees(k.titlePending.value)}
                  </span>
                </li>
              </ul>
            </div>
          )}
        </GFCard>
        <GFCard title="How inventory is accounted for">
          <div className="space-y-3 text-[0.76rem]">
            <Note>
              <b className="text-ink">SOR:</b> Consignment receipt is not an outright purchase. Title passes at the rule&apos;s trigger (default: confirmed fulfilment), and unsold stock goes back within the SOR return window.
            </Note>
            <Note tone="blue">
              <b className="text-ink">Purchase:</b> Direct purchased inventory is tracked separately and reconciled through PO, GRN and invoice.
            </Note>
          </div>
          {canManage && warehouseId ? (
            <button type="button" disabled={w.busy} onClick={() => setAttest(true)} className={cn(orangeBtn, 'mt-3 px-6')}>
              <ShieldCheck size={14} /> Attest ownership view
            </button>
          ) : null}
        </GFCard>
      </div>

      <GFCard title="Ownership rules (vendor × SKU versions)">
        {canRules ? (
          <>
            <Tabs tabs={RULE_TABS} value={ruleTab} onChange={setRuleTab} />
            <ListState list={rules} empty="No ownership rules here.">
              <RTable head={['Rule', 'Vendor', 'Product', 'Model', 'Title passes at', 'SOR window', 'Status', '']} minW={1000}>
                {rules.items.map((x: OwnershipRule) => (
                  <tr key={x.id}>
                    <RTd className="font-semibold whitespace-nowrap">{x.ruleNo}</RTd>
                    <RTd>
                      <VendorName id={x.vendorId} />
                    </RTd>
                    <RTd>
                      <ProductName id={x.variantId} />
                    </RTd>
                    <RTd>
                      <VTag s={x.model} />
                    </RTd>
                    <RTd>{humanize(x.titleTrigger)}</RTd>
                    <RTd>{x.model === 'SOR' ? `${x.returnWindowDays} days` : '—'}</RTd>
                    <RTd>
                      <VTag s={x.status} />
                    </RTd>
                    <RTd>
                      <SmallBtn onClick={() => setRule(x.id)} arrow>
                        View
                      </SmallBtn>
                    </RTd>
                  </tr>
                ))}
              </RTable>
            </ListState>
          </>
        ) : (
          <Note tone="muted">Ownership rules need the vendors.view permission.</Note>
        )}
      </GFCard>

      <GFCard
        title="Title events"
        action={
          <select value={kind} onChange={e => setKind(e.target.value as TitleKind | '')} aria-label="Kind" className={selectCls}>
            <option value="">All kinds</option>
            <option value="TRANSFER">Title transfer</option>
            <option value="REVERSAL">Reversal</option>
            <option value="LOSS">Loss</option>
          </select>
        }>
        <Tabs tabs={TITLE_TABS} value={titleTab} onChange={setTitleTab} />
        <ListState list={titles} empty="No title events here.">
          <RTable head={['When', 'Kind', 'Reference', 'Vendor', 'Product', 'Qty', 'Unit price', 'Reviewed', '']} minW={1100}>
            {titles.items.map(t => (
              <tr key={t.id}>
                <RTd className="whitespace-nowrap">{dateText(t.occurredAt, true)}</RTd>
                <RTd>
                  <VTag s={t.kind} />
                </RTd>
                <RTd className="whitespace-nowrap">{t.refNo ?? '—'}</RTd>
                <RTd>
                  <VendorName id={t.vendorId} />
                </RTd>
                <RTd>
                  <ProductName id={t.variantId} />
                </RTd>
                <RTd>{nf(t.qty)}</RTd>
                <RTd>{rupees(t.unitPrice)}</RTd>
                <RTd className="max-w-[200px]">{t.reviewedAt ? `${dateText(t.reviewedAt)}${t.reviewRemarks ? ` · ${t.reviewRemarks}` : ''}` : '—'}</RTd>
                <RTd>{canManage && !t.reviewedAt ? <SmallBtn onClick={() => (setMsg(null), setReview(t))}>Mark reviewed</SmallBtn> : null}</RTd>
              </tr>
            ))}
          </RTable>
        </ListState>
      </GFCard>

      <GFCard title="Title timeline (receipt → fulfilment → title)">
        <Timeline />
      </GFCard>

      {rule ? <RuleModal id={rule} onClose={() => setRule(null)} /> : null}
      <ReasonModal
        open={!!review}
        title="Mark title event reviewed"
        sub={review ? `${humanize(review.kind)} · ${review.refNo ?? ''} · ${review.qty} units` : undefined}
        primary="Mark reviewed"
        busy={w.busy}
        error={fe(w.fieldErrors, 'remarks') ?? msg ?? undefined}
        onClose={() => setReview(null)}
        onSubmit={async remarks => {
          if (!review) return;
          const res = await w.run(key => repo.reviewTitle(review.id, remarks, key), {success: 'Title event reviewed', reload: titles.reload, onError: business409(setMsg)});
          if (res) {
            setReview(null);
            titles.reload();
          }
        }}
      />
      <ReasonModal
        open={attest}
        title="Attest the ownership view"
        sub="Confirms you reviewed this warehouse's SOR / purchase / JIT split. Recorded with your name and time."
        primary="Attest"
        busy={w.busy}
        error={fe(w.fieldErrors, 'remarks')}
        onClose={() => setAttest(false)}
        onSubmit={async remarks => {
          if (!warehouseId) return;
          if (await w.run(key => repo.attestOwnership(warehouseId, remarks, key), {success: 'Ownership view attested'})) setAttest(false);
        }}
      />
    </GFPage>
  );
}

/* ---------------- 11 / 3, 4, 6 Payables / Settlement / Deductions: no panel route ---------------- */
function SettlementLocked({slug, title, sub, items}: {slug: string; title: string; sub: string; items: string[]}) {
  return (
    <GFPage cfg={VENDOR_FLOW} slug={slug} section={title} sectionSub={sub}>
      <GFCard title={title} action={<ComingSoon />}>
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-muted text-ink-2">
            <Lock size={20} />
          </span>
          <p className="text-[0.95rem] font-semibold">Visible after settlement read access is enabled</p>
          <p className="max-w-[560px] text-[0.8rem] text-ink-2">Settlement data is held by the settlement system and is not yet shared with the warehouse panel. Nothing is shown here until a read-only panel route exists.</p>
          <ul className="mt-1 flex flex-wrap justify-center gap-2 text-[0.72rem]">
            {items.map(i => (
              <li key={i} className="rounded-full border border-line px-2.5 py-1 text-ink-2">
                {i}
              </li>
            ))}
          </ul>
        </div>
      </GFCard>
      <Note className="text-[0.6rem]">SOR does not automatically become a purchase at warehouse receipt. Settlement is triggered by the title event of the approved ownership rule.</Note>
    </GFPage>
  );
}

export function SettlementScreen({slug}: {slug: 'payables' | 'settlement'}) {
  return slug === 'payables' ? (
    <SettlementLocked slug="payables" title="Vendor Payables" sub="Read-only financial information from the authorized settlement system." items={['Payables by vendor', 'Due dates', 'Settlement KPIs']} />
  ) : (
    <SettlementLocked slug="settlement" title="Settlement Status" sub="Read-only financial information from the authorized settlement system." items={['Settlement runs', 'Run detail', 'Status donut']} />
  );
}

export function DeductionsScreen() {
  return <SettlementLocked slug="deductions" title="Deductions & Statements" sub="Vendor shortages, return deductions and finance-owned statements." items={['Deductions', 'Deduction detail', 'Statements', 'Vendor history']} />;
}

/* ---------------- 11 / 5 Consignment Ageing ---------------- */
const LADDER = ['90 days', '60 days', '30 days', 'Expiry block', 'Vendor disposition'];
const EXPIRY_TABS = [
  {key: '61-90', label: '61–90 days'},
  {key: '31-60', label: '31–60 days'},
  {key: '0-30', label: '0–30 days'},
  {key: 'expired', label: 'Expired'},
] as const;
const DUE = [7, 30, 60, 90, 180];

export function AgeingScreen() {
  const {warehouseId} = useVScope();
  const ageing = useLoad(sig => repo.ownershipAgeing(warehouseId, 'SOR', {signal: sig}), [warehouseId]);
  const [bucket, setBucket] = useState<ExpiryBucket>('0-30');
  const [owner, setOwner] = useState<OwnerType | ''>('SOR');
  const expiry = useKeyset((c, sig) => repo.expiry({warehouseId, bucket, ownerType: owner || undefined}, c, {signal: sig}), [warehouseId, bucket, owner]);
  const [dueWithin, setDueWithin] = useState(30);
  const due = useKeyset((c, sig) => repo.sorDue({warehouseId, dueWithin}, c, 20, {signal: sig}), [warehouseId, dueWithin]);
  const a = ageing.data;

  return (
    <GFPage cfg={VENDOR_FLOW} slug="ageing" section="Consignment Ageing" sectionSub="Identify nearing-expiry batches and vendor liquidation / return decisions.">
      <GFCard title="Ageing & expiry ladder">
        <GFSteps steps={LADDER} />
        {ageing.status === 'error' ? (
          <ApiErrorState error={ageing.error} onRetry={ageing.retry} />
        ) : a ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {a.buckets.map(b => (
              <div key={b.key} className="rounded-xl border border-line bg-surface px-3 py-2.5 shadow-card">
                <p className="text-[0.7rem] text-ink-2">
                  SOR stock {b.fromDays}–{b.toDays ?? '+'} days old
                </p>
                <p className="mt-0.5 text-[1rem] font-bold">{nf(b.units)} units</p>
                <p className="text-[0.7rem] text-ink-3">
                  {nf(b.skus)} SKUs · {rupees(b.value)} · {pct(b.sharePct)}
                </p>
              </div>
            ))}
            <div className="rounded-xl border border-line bg-surface px-3 py-2.5 shadow-card">
              <p className="text-[0.7rem] text-ink-2">Return due{a.returnDue ? ` (after ${a.returnDue.afterDays} days)` : ''}</p>
              <p className="mt-0.5 text-[1rem] font-bold">{a.returnDue ? `${nf(a.returnDue.units)} units` : '—'}</p>
              <p className="text-[0.7rem] text-ink-3">{a.returnDue ? rupees(a.returnDue.value) : ''}</p>
            </div>
          </div>
        ) : (
          <PageSkeleton />
        )}
        <Note className="mt-3 text-[0.6rem]">Near-expiry liquidation is a Vendor Portal flow; the warehouse sees the status and physically holds affected stock through Quality → Quarantine.</Note>
      </GFCard>

      <GFCard
        title="Expiry ladder by batch"
        action={
          <select value={owner} onChange={e => setOwner(e.target.value as OwnerType | '')} aria-label="Owner type" className={selectCls}>
            <option value="">All ownership</option>
            {(Object.keys(OWNER_TEXT) as OwnerType[]).map(m => (
              <option key={m} value={m}>
                {OWNER_TEXT[m]}
              </option>
            ))}
          </select>
        }>
        <Tabs tabs={EXPIRY_TABS} value={bucket} onChange={setBucket} />
        <ListState list={expiry} empty="No batches in this expiry band.">
          <RTable head={['Product', 'Batch', 'Expiry', 'Days left', 'Ladder', 'Available', 'Owner', 'RTV eligible']} minW={1000}>
            {expiry.items.map(x => (
              <tr key={x.positionId}>
                <RTd>
                  <b>{x.product.name}</b>
                  <p className="text-[0.66rem] text-ink-3">
                    {x.product.sku} · {x.product.packLabel}
                  </p>
                </RTd>
                <RTd>{x.batch.batchNo}</RTd>
                <RTd className="whitespace-nowrap">{x.expiryDate.slice(0, 10)}</RTd>
                <RTd>{x.daysToExpiry}</RTd>
                <RTd>
                  <Tag tone={x.daysToExpiry < 0 ? 'red' : x.daysToExpiry <= 30 ? 'orange' : 'amber'}>{x.ladder.label}</Tag>
                </RTd>
                <RTd>{nf(x.available)}</RTd>
                <RTd>
                  <VTag s={x.ownerType} />
                </RTd>
                <RTd>{x.rtvEligible ? 'Yes' : '—'}</RTd>
              </tr>
            ))}
          </RTable>
        </ListState>
      </GFCard>

      <GFCard
        title="SOR returns due"
        action={
          <select value={dueWithin} onChange={e => setDueWithin(Number(e.target.value))} aria-label="Due within" className={selectCls}>
            {DUE.map(d => (
              <option key={d} value={d}>
                Due within {d} days
              </option>
            ))}
          </select>
        }>
        <ListState list={due} empty="No sale-or-return stock is due back in this window.">
          <RTable head={['Vendor', 'Product', 'Batch', 'Units / available', 'Value', 'Due', 'State', 'RTV']} minW={980}>
            {due.items.map(r => (
              <tr key={`${r.warehouseId}:${r.vendorId}:${r.batchId}`}>
                <RTd>{r.vendorName ?? '—'}</RTd>
                <RTd>
                  <b>{r.productName ?? '—'}</b>
                  <p className="text-[0.66rem] text-ink-3">{r.sku}</p>
                </RTd>
                <RTd>{r.batchNo ?? '—'}</RTd>
                <RTd>
                  {nf(r.units)} / {nf(r.available)}
                </RTd>
                <RTd className="whitespace-nowrap">{rupees(r.value)}</RTd>
                <RTd className="whitespace-nowrap">
                  {r.dueOn.slice(0, 10)}
                  <p className="text-[0.66rem] text-ink-3">{r.daysLeft < 0 ? `${-r.daysLeft} days overdue` : `${r.daysLeft} days left`}</p>
                </RTd>
                <RTd>
                  <VTag s={r.state} />
                </RTd>
                <RTd>{r.rtvId ? <SmallBtn href={`/returns/vendor?id=${encodeURIComponent(r.rtvId)}`}>Open RTV</SmallBtn> : '—'}</RTd>
              </tr>
            ))}
          </RTable>
        </ListState>
      </GFCard>
    </GFPage>
  );
}

/* ---------------- 11 / 7 Vendor Portal Overview ---------------- */
function ShipmentsModal({row, from, to, onClose}: {row: ScorecardRow; from: string; to: string; onClose: () => void}) {
  const list = useKeyset((c, sig) => repo.scorecardShipments({vendorId: row.vendor.id, from, to}, c, {signal: sig}), [row.vendor.id, from, to]);
  return (
    <DetailModal title={`${row.vendor.name} · receipts`} onClose={onClose}>
      <ListState list={list} empty="No posted receipts in this period.">
        <RTable head={['Receipt', 'PO', 'Received', 'Due', 'On time', 'In full', 'Expected / counted / damaged']} minW={820}>
          {list.items.map(s => (
            <tr key={s.id}>
              <RTd className="font-semibold">{s.rcvNo}</RTd>
              <RTd>{s.poNo ?? '—'}</RTd>
              <RTd className="whitespace-nowrap">{dateText(s.receivedAt, true)}</RTd>
              <RTd className="whitespace-nowrap">{dateText(s.dueAt)}</RTd>
              <RTd>{s.onTime ? <Tag tone="green">Yes</Tag> : <Tag tone="red">Late</Tag>}</RTd>
              <RTd>{s.inFull ? <Tag tone="green">Yes</Tag> : <Tag tone="red">Short</Tag>}</RTd>
              <RTd>
                {nf(s.expected)} / {nf(s.counted)} / {nf(s.damaged)}
              </RTd>
            </tr>
          ))}
        </RTable>
      </ListState>
    </DetailModal>
  );
}

function IncidentModal({id, onClose, onChanged}: {id: string; onClose: () => void; onChanged: () => void}) {
  const {can} = useVScope();
  const res = useLoad(sig => repo.incident(id, {signal: sig}), [id]);
  const w = useWrite();
  const [cancel, setCancel] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const i = res.data;
  const open = i && !i.cancelled && i.status !== 'CLOSED';
  return (
    <DetailModal title={i ? `Damage incident ${i.incidentNo}` : 'Damage incident'} onClose={onClose}>
      {res.status === 'error' ? <ApiErrorState error={res.error} onRetry={res.retry} /> : null}
      {!i && res.status !== 'error' ? <PageSkeleton /> : null}
      {i ? (
        <>
          <Facts
            rows={[
              ['Item', i.item],
              ['Batch', i.batch ?? '—'],
              ['Vendor', <VendorName key="v" id={i.vendorId} />],
              ['Units', nf(i.units)],
              ['Value', rupees(i.value)],
              ['Responsibility', humanize(i.responsibility)],
              ['Return freight quote', rupees(i.returnFreight)],
              ['Destruction fee quote', rupees(i.destructionFee)],
              ['Status', i.cancelled ? <VTag key="s" s="CANCELLED" label="Cancelled" /> : <VTag key="s" s={i.status} />],
              ['Vendor election', i.election ? `${humanize(i.election)} · ${dateText(i.electedAt)}` : 'Waiting for the vendor'],
              ['Disposition document', i.dispositionNo ?? '—'],
              ['Source', `${humanize(i.sourceType)}`],
            ]}
          />
          <p className="mt-3 text-[0.78rem] text-ink-2">{i.settlementEffect}</p>
          {i.electionNote ? <p className="mt-1 text-[0.78rem] text-ink-2">Vendor note: {i.electionNote}</p> : null}
          {i.cancelReason ? <p className="mt-1 text-[0.78rem] text-red">Cancelled: {i.cancelReason}</p> : null}
          {open && can(VK.raise) ? (
            <div className="mt-4">
              <SmallBtn onClick={() => (setMsg(null), setCancel(true))}>Cancel incident</SmallBtn>
            </div>
          ) : null}
          <ReasonModal
            open={cancel}
            title="Cancel damage incident"
            sub="Not possible once closed. The vendor is notified."
            primary="Cancel incident"
            tone="red"
            busy={w.busy}
            error={fe(w.fieldErrors, 'reason') ?? msg ?? undefined}
            onClose={() => setCancel(false)}
            onSubmit={async reason => {
              const r = await w.run(key => repo.cancelIncident(i.incidentId, i.version, reason, key), {success: 'Incident cancelled', reload: () => (res.retry(), onChanged()), onError: business409(setMsg)});
              if (r) {
                setCancel(false);
                res.retry();
                onChanged();
              }
            }}
          />
        </>
      ) : null}
    </DetailModal>
  );
}

/** Execute a vendor's choice: link the finished return to vendor (RETURN) or posted write-off (DESTROY). */
function ExecuteModal({i, onClose, onDone}: {i: DamageIncident; onClose: () => void; onDone: () => void}) {
  const w = useWrite();
  const [doc, setDoc] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const ret = i.status === 'RETURN_CHOSEN';
  const docs = useLoad(
    async sig => {
      if (ret) {
        const [a, b] = await Promise.all((['DISPATCHED', 'CLOSED'] as const).map(status => repo.doneReturns({warehouseId: i.nodeId, vendorId: i.vendorId, status}, {signal: sig})));
        return [...(a?.items ?? []), ...(b?.items ?? [])].filter(r => r.lines.some(l => l.batchId === i.batchId)).map(r => ({id: r.id, label: `${r.rtvNo} · ${humanize(r.status)} · ${r.qty} units`}));
      }
      const p = await repo.postedWriteOffs({warehouseId: i.nodeId, batchId: i.batchId}, {signal: sig});
      return p.items.filter(x => x.certificateKey).map(x => ({id: x.id, label: `${x.woNo} · ${x.qty} units · posted ${dateText(x.postedAt)}`}));
    },
    [i.incidentId],
  );
  return (
    <DetailModal title={`Execute ${ret ? 'return' : 'destruction'} · ${i.incidentNo}`} onClose={() => !w.busy && onClose()}>
      <p className="text-[0.82rem] text-ink-2">
        {ret
          ? 'The vendor chose a return. Link the return to vendor of this vendor and batch at this warehouse once it is dispatched or closed.'
          : 'The vendor chose destruction. Link the write-off of this batch once it is posted with its destruction certificate.'}{' '}
        Money moves only through that document.
      </p>
      <div className="mt-4">
        {docs.status === 'error' ? <ApiErrorState error={docs.error} onRetry={docs.retry} /> : null}
        {docs.data ? (
          docs.data.length ? (
            <select value={doc} onChange={e => setDoc(e.target.value)} aria-label="Finished document" className={cn(selectCls, 'h-10 w-full')}>
              <option value="">Pick the finished {ret ? 'return to vendor' : 'write-off'}</option>
              {docs.data.map(d => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          ) : (
            <Note tone="muted">
              No finished {ret ? 'return to vendor (dispatched / closed)' : 'write-off (posted with a certificate)'} for this batch yet. Complete it first in {ret ? 'Returns → Return to Vendor' : 'Quality → Quarantine'}.
            </Note>
          )
        ) : docs.status !== 'error' ? (
          <PageSkeleton />
        ) : null}
      </div>
      {msg ? (
        <p role="alert" className="mt-3 rounded-lg bg-red-soft px-3 py-2 text-[0.8rem] text-red">
          {msg}
        </p>
      ) : null}
      <button
        type="button"
        disabled={!doc || w.busy}
        onClick={async () => {
          setMsg(null);
          if (await w.run(key => repo.executeDisposition(i.incidentId, doc, i.version, key), {success: 'Disposition executed: incident closed', reload: onDone, onError: business409(setMsg)})) onDone();
        }}
        className={cn(orangeBtn, 'mt-4')}>
        {w.busy ? 'Executing…' : 'Execute and close'}
      </button>
    </DetailModal>
  );
}

const INCIDENT_TABS = [
  {key: 'AWAITING_ELECTION,RETURN_CHOSEN,DESTROY_CHOSEN', label: 'Open'},
  {key: 'CLOSED', label: 'Closed'},
  {key: '', label: 'All'},
] as const;

export function PortalScreen() {
  const {warehouseId, range, can} = useVScope();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const cards = useLoad(sig => repo.scorecards(range, page, limit, {signal: sig}), [range.warehouseId, range.from, range.to, page, limit]);
  const ageing = useLoad(sig => repo.ownershipAgeing(warehouseId, 'SOR', {signal: sig}), [warehouseId]);
  const [shipments, setShipments] = useState<ScorecardRow | null>(null);
  const [itab, setItab] = useState<(typeof INCIDENT_TABS)[number]['key']>('AWAITING_ELECTION,RETURN_CHOSEN,DESTROY_CHOSEN');
  const incidents = useKeyset((c, sig) => repo.incidents({warehouseId, status: itab || undefined}, c, {signal: sig}), [warehouseId, itab]);
  const queue = useKeyset((c, sig) => repo.dispositionQueue({warehouseId}, c, {signal: sig}), [warehouseId]);
  const charges = useLoad(sig => (warehouseId ? repo.storageCharges(warehouseId, {signal: sig}) : Promise.resolve(null)), [warehouseId]);
  const [incident, setIncident] = useState<string | null>(null);
  const [execute, setExecute] = useState<DamageIncident | null>(null);
  const items = cards.data?.items ?? [];
  const a = ageing.data;

  return (
    <GFPage cfg={VENDOR_FLOW} slug="portal" section="Vendor Portal Overview" sectionSub="Read-only view of vendor performance, consignment ageing and vendor damage.">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[20px] border border-line bg-surface p-5 shadow-card">
          <p className="text-[0.76rem] text-ink-2">Vendors received from</p>
          <p className="mt-1 text-[1.4rem] font-bold">{nf(cards.data?.meta?.total)}</p>
          <p className="text-[0.7rem] text-ink-3">
            {range.from} – {range.to}
          </p>
        </div>
        <div className="rounded-[20px] border border-line bg-surface p-5 shadow-card">
          <p className="text-[0.76rem] text-ink-2">SOR units older than 60 days</p>
          <p className="mt-1 text-[1.4rem] font-bold">{a ? nf(a.buckets.filter(b => b.fromDays >= 60).reduce((n, b) => n + b.units, 0)) : '—'}</p>
          <p className="text-[0.7rem] text-ink-3">of {a ? nf(a.totalUnits) : '—'} SOR units</p>
        </div>
        <div className="rounded-[20px] border border-line bg-surface p-5 shadow-card">
          <p className="text-[0.76rem] text-ink-2">Return due (SOR window)</p>
          <p className="mt-1 text-[1.4rem] font-bold">{a?.returnDue ? nf(a.returnDue.units) : '—'}</p>
          <p className="text-[0.7rem] text-ink-3">{a?.returnDue ? rupees(a.returnDue.value) : ''}</p>
        </div>
        <div className="rounded-[20px] border border-line bg-surface p-5 shadow-card">
          <p className="text-[0.76rem] text-ink-2">COA approval rate</p>
          <div className="mt-2">
            <ComingSoon />
          </div>
          <p className="mt-1 text-[0.7rem] text-ink-3">COA statistics are admin-only today</p>
        </div>
      </div>

      <GFCard title="Vendor scorecards">
        {cards.status === 'error' ? (
          <ApiErrorState error={cards.error} onRetry={cards.retry} />
        ) : !cards.data ? (
          <PageSkeleton />
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-[0.84rem] text-ink-2">No receipts from vendors in this period.</p>
        ) : (
          <>
            <RTable head={['Vendor', 'Receipts', 'OTIF', 'Receipt variance', 'Rejection', 'Shelf-life quality', 'Open claims', 'Rating', '']} minW={1080}>
              {items.map(r => (
                <tr key={r.vendor.id}>
                  <RTd>
                    <b>{r.vendor.name}</b>
                    <p className="text-[0.66rem] text-ink-3">{r.vendor.code}</p>
                  </RTd>
                  <RTd>{nf(r.receivings)}</RTd>
                  <RTd>{pct(r.otifPct)}</RTd>
                  <RTd>{pct(r.receiptVariancePct)}</RTd>
                  <RTd>{pct(r.rejectionPct)}</RTd>
                  <RTd>{pct(r.expiryQualityPct)}</RTd>
                  <RTd>{nf(r.openClaims)}</RTd>
                  <RTd>{r.rating.band ? <VTag s={r.rating.band} label={`${r.rating.band} · ${r.rating.score}`} /> : '—'}</RTd>
                  <RTd>
                    <SmallBtn onClick={() => setShipments(r)} arrow>
                      Receipts
                    </SmallBtn>
                  </RTd>
                </tr>
              ))}
            </RTable>
            <Pager meta={cards.data.meta} page={page} limit={limit} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} rowsShown={items.length} />
          </>
        )}
      </GFCard>

      <GFCard title="Vendor damage incidents">
        <Tabs tabs={INCIDENT_TABS} value={itab} onChange={setItab} />
        <ListState list={incidents} empty="No damage incidents here.">
          <RTable head={['Incident', 'Item / batch', 'Vendor', 'Units', 'Value', 'Responsibility', 'Status', '']} minW={1000}>
            {incidents.items.map(i => (
              <tr key={i.incidentId}>
                <RTd className="font-semibold whitespace-nowrap">
                  {i.incidentNo}
                  <p className="text-[0.66rem] font-normal text-ink-3">{dateText(i.reportedAt)}</p>
                </RTd>
                <RTd>
                  <b>{i.item}</b>
                  <p className="text-[0.66rem] text-ink-3">{i.batch ?? '—'}</p>
                </RTd>
                <RTd>
                  <VendorName id={i.vendorId} />
                </RTd>
                <RTd>{nf(i.units)}</RTd>
                <RTd className="whitespace-nowrap">{rupees(i.value)}</RTd>
                <RTd>{humanize(i.responsibility)}</RTd>
                <RTd>{i.cancelled ? <VTag s="CANCELLED" label="Cancelled" /> : <VTag s={i.status} />}</RTd>
                <RTd>
                  <SmallBtn onClick={() => setIncident(i.incidentId)} arrow>
                    Open
                  </SmallBtn>
                </RTd>
              </tr>
            ))}
          </RTable>
        </ListState>
      </GFCard>

      <GFCard title="Disposition queue (vendor has chosen)">
        <ListState list={queue} empty="Nothing waiting: no vendor choice to carry out.">
          <RTable head={['Incident', 'Item / batch', 'Vendor', 'Units', 'Vendor chose', 'Chosen on', '']} minW={900}>
            {queue.items.map(i => (
              <tr key={i.incidentId}>
                <RTd className="font-semibold whitespace-nowrap">{i.incidentNo}</RTd>
                <RTd>
                  <b>{i.item}</b>
                  <p className="text-[0.66rem] text-ink-3">{i.batch ?? '—'}</p>
                </RTd>
                <RTd>
                  <VendorName id={i.vendorId} />
                </RTd>
                <RTd>{nf(i.units)}</RTd>
                <RTd>
                  <VTag s={i.status} label={i.status === 'RETURN_CHOSEN' ? 'Return' : 'Destroy'} />
                </RTd>
                <RTd className="whitespace-nowrap">{dateText(i.electedAt)}</RTd>
                <RTd>{can(VK.writeOff) ? <SmallBtn onClick={() => setExecute(i)}>Execute</SmallBtn> : null}</RTd>
              </tr>
            ))}
          </RTable>
        </ListState>
      </GFCard>

      <GFCard title="SOR storage charges (this warehouse)">
        {!warehouseId ? (
          <Note tone="muted">Pick one warehouse to see its SOR storage charges.</Note>
        ) : charges.status === 'error' ? (
          <ApiErrorState error={charges.error} onRetry={charges.retry} />
        ) : !charges.data ? (
          <PageSkeleton />
        ) : (
          <>
            <p className="mb-3 text-[0.78rem] text-ink-2">
              Charged after the SOR return window plus {charges.data.graceDays} days grace · rate {charges.data.rateSet ? `${rupees(charges.data.ratePerUnitDay)} per unit-day` : 'not set'}
              {charges.data.capped ? ' · first 5,000 lots only' : ''}. Recovered by finance through settlement deductions.
            </p>
            {charges.data.items.length === 0 ? (
              <p className="py-4 text-center text-[0.84rem] text-ink-2">No SOR lot is past its return window here.</p>
            ) : (
              <RTable head={['Vendor', 'Product', 'Batch', 'Units', 'Return due', 'Charging since', 'Days', 'Accrued']} minW={980}>
                {charges.data.items.map(x => (
                  <tr key={`${x.vendorId}:${x.batchId}`}>
                    <RTd>{x.vendorName ?? '—'}</RTd>
                    <RTd>
                      <b>{x.item ?? '—'}</b>
                      <p className="text-[0.66rem] text-ink-3">{x.sku}</p>
                    </RTd>
                    <RTd>{x.batch ?? '—'}</RTd>
                    <RTd>{nf(x.units)}</RTd>
                    <RTd className="whitespace-nowrap">{x.returnDueOn}</RTd>
                    <RTd className="whitespace-nowrap">{x.chargingSince}</RTd>
                    <RTd>{nf(x.daysCharged)}</RTd>
                    <RTd className="whitespace-nowrap">{rupees(x.accrued)}</RTd>
                  </tr>
                ))}
              </RTable>
            )}
          </>
        )}
      </GFCard>
      <Note className="text-[0.76rem]">Vendor edits, ownership-rule approvals and settlement actions are outside Warehouse Manager authorization.</Note>

      {shipments ? <ShipmentsModal row={shipments} from={range.from} to={range.to} onClose={() => setShipments(null)} /> : null}
      {incident ? <IncidentModal id={incident} onClose={() => setIncident(null)} onChanged={incidents.reload} /> : null}
      {execute ? (
        <ExecuteModal
          i={execute}
          onClose={() => setExecute(null)}
          onDone={() => {
            setExecute(null);
            queue.reload();
            incidents.reload();
          }}
        />
      ) : null}
    </GFPage>
  );
}
