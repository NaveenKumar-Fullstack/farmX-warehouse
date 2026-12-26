'use client';
import {useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useMemo, useState} from 'react';
import {Minus, Plus, Search, Send, ShieldCheck} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FlowField, fieldCls} from '@/components/gate/FieldModal';
import {InvBtn, InvCard, InvHeader, InvTable, Pill, Td} from '@/components/inventory/InvKit';
import {ComingSoon, Pager} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {ADJUSTMENT_REASONS, adjustmentRepository as Adj, countRepository as C, type Adjustment, type AdjustmentReason} from '@/repositories/inventory-count.repository';
import {stockRepository, type ProductRow, type RecordRow} from '@/repositories/stock.repository';
import {ADJUST_REQUEST, useCan} from '@/store/shell';

const signed = (n: number) => (n > 0 ? `+${nf(n)}` : nf(n));
const ADJ_TONE: Record<Adjustment['status'], 'purple' | 'green' | 'red'> = {PENDING_APPROVAL: 'purple', APPLIED: 'green', REJECTED: 'red'};

/** 03.14 Stock Adjustment Request: manual lines (stock positions ± delta) or from a count's variance; tier preview; my requests. */
function AdjustmentPage() {
  const sp = useSearchParams();
  const countId = sp.get('count');
  const lineIds = useMemo(() => (sp.get('lines') ?? '').split(',').filter(Boolean), [sp]);
  const can = useCan();
  const {warehouseId} = useDashScope();
  const [tick, setTick] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [status, setStatus] = useState<Adjustment['status'] | ''>('');
  useEffect(() => setPage(1), [status, warehouseId]);
  const mine = useLoad(sig => Adj.list({warehouseId, status: status || undefined}, page, limit, {signal: sig}), [warehouseId, status, page, limit, tick]);

  return (
    <div className="rise space-y-5">
      <InvHeader
        crumbs={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Reconciliation', href: '/in-stock/reconciliation'}, {label: 'Stock Adjustment'}]}
        title="03.14 Stock Adjustment Request"
        subtitle="Request an inventory adjustment to correct stock quantity. Approval follows the server's tier rules."
      />
      {can(ADJUST_REQUEST) ? <RequestForm countId={countId} lineIds={lineIds} onDone={() => setTick(t => t + 1)} /> : <p className="rounded-xl bg-surface-2 px-4 py-3 text-[0.88rem] text-ink-2">You can view adjustment requests. Requesting one needs the inventory.adjust_request permission.</p>}

      <InvCard
        title="Adjustment Requests"
        action={
          <select value={status} onChange={e => setStatus(e.target.value as Adjustment['status'] | '')} aria-label="Status" className="h-9 rounded-lg border border-line bg-surface px-2 text-[0.84rem]">
            <option value="">All</option>
            <option value="PENDING_APPROVAL">Awaiting approval</option>
            <option value="APPLIED">Applied</option>
            <option value="REJECTED">Rejected</option>
          </select>
        }>
        <Block s={mine} h="h-40">
          {d => (
            <>
              <InvTable minW={820} head={['Adjustment', 'Reason', 'Lines', 'Units', 'Tier', 'Source', 'Requested', 'Status']}>
                {d.items.map(a => (
                  <tr key={a.id}>
                    <Td className="font-mono font-semibold">{a.adjNo}</Td>
                    <Td>
                      {label(a.reasonCode)}
                      {a.note ? <span className="block text-[0.74rem] text-ink-3">{a.note}</span> : null}
                    </Td>
                    <Td>{nf(a.lines.length)}</Td>
                    <Td className="font-semibold">{signed(a.totalUnits)}</Td>
                    <Td>{a.approvalTier ? `Tier ${a.approvalTier}` : '—'}</Td>
                    <Td>{a.cycleCountId ? 'Cycle count' : 'Manual'}</Td>
                    <Td className="text-[0.84rem]">{a.createdAt ? timeText(a.createdAt) : '—'}</Td>
                    <Td>
                      <Pill tone={ADJ_TONE[a.status]}>{label(a.status)}</Pill>
                    </Td>
                  </tr>
                ))}
                {!d.items.length ? (
                  <tr>
                    <Td className="py-8 text-center text-ink-3">No adjustment requests.</Td>
                  </tr>
                ) : null}
              </InvTable>
              <Pager meta={d.meta} page={page} limit={limit} onPage={setPage} onLimit={setLimit} rowsShown={d.items.length} />
            </>
          )}
        </Block>
        <p className="mt-2 text-[0.78rem] text-ink-3">Approve / reject is done by the tier&apos;s approver in the admin panel.</p>
      </InvCard>
    </div>
  );
}

type Draft = Record<string, number>; // positionId → delta

function RequestForm({countId, lineIds, onDone}: {countId: string | null; lineIds: string[]; onDone: () => void}) {
  const {warehouseId} = useDashScope();
  const [text, setText] = useState('');
  const [product, setProduct] = useState<ProductRow | null>(null);
  const [draft, setDraft] = useState<Draft>({});
  const [reason, setReason] = useState<AdjustmentReason>(countId ? 'CYCLE_COUNT' : 'PHYSICAL_VARIANCE');
  const [category, setCategory] = useState('');
  const [note, setNote] = useState('');
  const write = useWrite();
  const variance = useLoad(sig => (countId ? C.variance(countId, {signal: sig}) : Promise.resolve(null)), [countId]);
  const found = useLoad(sig => (!countId && !product && text.trim().length >= 2 ? stockRepository.search(text.trim(), warehouseId, {signal: sig}) : Promise.resolve([] as ProductRow[])), [countId, product, text, warehouseId]);
  const positions = useLoad(sig => (product ? stockRepository.records({q: product.sku, warehouseId}, 1, 50, {signal: sig}) : Promise.resolve(null)), [product, warehouseId]);
  const recs = useMemo<RecordRow[]>(() => (positions.data?.items ?? []).filter(r => r.product.variantId === product?.variantId), [positions.data, product]);
  const countLines = useMemo(() => (variance.data?.lines ?? []).filter(l => l.variance !== 0 && (!lineIds.length || lineIds.includes(l.id))), [variance.data, lineIds]);
  const units = countId ? countLines.reduce((t, l) => t + Math.abs(l.variance), 0) : Object.values(draft).reduce((t, d) => t + Math.abs(d), 0);
  const net = countId ? countLines.reduce((t, l) => t + l.variance, 0) : Object.values(draft).reduce((t, d) => t + d, 0);
  const onHand = countId ? countLines.reduce((t, l) => t + (l.systemQty ?? 0), 0) : recs.reduce((t, r) => t + r.onHand, 0);
  const pct = onHand > 0 ? Math.round((units / onHand) * 1000) / 10 : undefined;
  const value = countId ? countLines.reduce((t, l) => t + l.value, 0) : undefined;
  const preview = useLoad(sig => (units > 0 ? Adj.preview({units, pct, value}, {signal: sig}) : Promise.resolve(null)), [units, pct, value]);
  const setDelta = (pid: string, n: number, max: number) => setDraft(s => ({...s, [pid]: Math.max(-max, n)}));

  const submit = async () => {
    const errs: Record<string, string> = {};
    if (!warehouseId) errs.warehouseId = 'Pick a warehouse in the header.';
    if (!units) errs.lines = countId ? 'No variance lines to adjust.' : 'Set a + or − quantity on at least one position.';
    if (Object.keys(errs).length) return write.setFieldErrors(errs);
    const lines = Object.entries(draft)
      .filter(([, d]) => d !== 0)
      .map(([positionId, delta]) => ({positionId, delta}));
    const r = await write.run(
      key =>
        Adj.create(
          {
            warehouseId: warehouseId!,
            reasonCode: reason,
            note: note.trim() || null,
            ...(category.trim() ? {reasonCategory: category.trim()} : {}),
            ...(countId ? {cycleCountId: countId, ...(lineIds.length ? {countLineIds: lineIds} : {})} : {lines}),
          },
          key,
        ),
      {success: 'Adjustment requested'},
    );
    if (r) {
      setDraft({});
      setNote('');
      onDone();
    }
  };

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <InvCard bodyClass="p-6">
        <h2 className="text-[1.15rem] font-semibold">Stock Adjustment Details</h2>
        {countId ? (
          <Block s={variance} h="h-40" className="mt-4">
            {d => (
              <>
                <p className="mb-3 text-[0.88rem] text-ink-2">
                  From count <span className="font-mono font-semibold">{d?.count.countNo}</span> · {lineIds.length ? `${countLines.length} selected line(s)` : 'every variance line'}
                </p>
                <InvTable minW={640} head={['Bin', 'Product', 'Batch', 'System', 'Counted', 'Adjust by']}>
                  {countLines.map(l => (
                    <tr key={l.id}>
                      <Td className="font-mono">{l.bin.code ?? '—'}</Td>
                      <Td>{l.product.name ?? '—'}</Td>
                      <Td>{l.batch.batchNo ?? '—'}</Td>
                      <Td>{l.systemQty === null ? '—' : nf(l.systemQty)}</Td>
                      <Td>{nf(l.recountQty ?? l.countedQty ?? 0)}</Td>
                      <Td className={cn('font-semibold', l.variance < 0 ? 'text-red' : 'text-green')}>{signed(l.variance)}</Td>
                    </tr>
                  ))}
                </InvTable>
              </>
            )}
          </Block>
        ) : (
          <div className="mt-4 space-y-3">
            <FlowField label="Product" required>
              {product ? (
                <div className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-[0.9rem]">
                  <span className="flex-1">
                    {product.name} <span className="font-mono text-ink-3">{product.sku}</span>
                  </span>
                  <button type="button" onClick={() => (setProduct(null), setDraft({}), setText(''))} className="text-[0.84rem] font-semibold text-brand">
                    Change
                  </button>
                </div>
              ) : (
                <>
                  <label className="flex h-11 items-center gap-2 rounded-lg border border-line px-3">
                    <Search size={15} className="text-ink-3" />
                    <input value={text} onChange={e => setText(e.target.value)} placeholder="Browse SKU: code or name" aria-label="Browse SKU" className="min-w-0 flex-1 bg-transparent outline-none" />
                  </label>
                  {(found.data ?? []).length ? (
                    <ul className="mt-1 max-h-48 overflow-y-auto rounded-lg border border-line">
                      {found.data!.map(p => (
                        <li key={p.variantId}>
                          <button type="button" onClick={() => setProduct(p)} className="w-full px-3 py-2 text-left text-[0.86rem] hover:bg-muted">
                            {p.name} <span className="font-mono text-ink-3">{p.sku}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </>
              )}
            </FlowField>
            {product ? (
              <Block s={positions} h="h-32">
                {() => (
                  <InvTable minW={640} head={['Bin', 'Batch', 'On hand', 'Available', 'Adjust by', 'New qty']}>
                    {recs.map(r => {
                      const d = draft[r.positionId] ?? 0;
                      return (
                        <tr key={r.positionId}>
                          <Td className="font-mono">{r.bin?.code ?? '—'}</Td>
                          <Td>{r.batch.batchNo}</Td>
                          <Td>{nf(r.onHand)}</Td>
                          <Td>{nf(r.available)}</Td>
                          <Td>
                            <span className="inline-flex h-8 items-center rounded-lg border border-line">
                              <button type="button" aria-label="Decrease" onClick={() => setDelta(r.positionId, d - 1, r.available)} className="grid w-7 place-items-center">
                                <Minus size={13} />
                              </button>
                              <input value={d} onChange={e => setDelta(r.positionId, Number(e.target.value.replace(/[^\d-]/g, '')) || 0, r.available)} aria-label={`Adjust ${r.bin?.code ?? ''}`} className="w-14 bg-transparent text-center outline-none" />
                              <button type="button" aria-label="Increase" onClick={() => setDelta(r.positionId, d + 1, r.available)} className="grid w-7 place-items-center">
                                <Plus size={13} />
                              </button>
                            </span>
                          </Td>
                          <Td className={cn('font-semibold', d < 0 && 'text-red', d > 0 && 'text-green')}>{nf(r.onHand + d)}</Td>
                        </tr>
                      );
                    })}
                    {!recs.length ? (
                      <tr>
                        <Td className="py-6 text-center text-ink-3">No stock positions for this product here.</Td>
                      </tr>
                    ) : null}
                  </InvTable>
                )}
              </Block>
            ) : null}
            <p className="text-[0.78rem] text-ink-3">A decrease cannot exceed the available quantity of that position (AVAILABLE stock).</p>
          </div>
        )}

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <FlowField label="Reason" required>
            <select value={reason} onChange={e => setReason(e.target.value as AdjustmentReason)} className={fieldCls} aria-label="Reason">
              {ADJUSTMENT_REASONS.map(r => (
                <option key={r} value={r}>
                  {label(r)}
                </option>
              ))}
            </select>
          </FlowField>
          <FlowField label="Reason category">
            <input value={category} onChange={e => setCategory(e.target.value.slice(0, 40))} placeholder="e.g. Handling" className={fieldCls} aria-label="Reason category" />
          </FlowField>
        </div>
        <FlowField label="Note">
          <textarea value={note} onChange={e => setNote(e.target.value.slice(0, 500))} rows={3} className={fieldCls} aria-label="Note" />
        </FlowField>
        <div className="mt-3 flex items-center gap-2 text-[0.84rem] text-ink-2">
          Evidence photos <ComingSoon />
        </div>
        {Object.keys(write.fieldErrors).length ? <p className="mt-3 text-[0.86rem] text-red">{Object.values(write.fieldErrors).join(' · ')}</p> : null}
        <div className="mt-5 flex justify-end">
          <InvBtn variant="orange" onClick={submit} disabled={write.busy || !units}>
            <Send size={16} /> Submit for approval
          </InvBtn>
        </div>
      </InvCard>

      <div className="space-y-5">
        <InvCard title="Adjustment Summary">
          <ul className="space-y-2 text-[0.88rem]">
            <li className="flex justify-between">
              <span className="text-ink-2">Units moved</span> <b>{nf(units)}</b>
            </li>
            <li className="flex justify-between">
              <span className="text-ink-2">Net change</span> <b className={cn(net < 0 && 'text-red', net > 0 && 'text-green')}>{signed(net)}</b>
            </li>
            <li className="flex justify-between">
              <span className="text-ink-2">Of on-hand</span> <b>{pct === undefined ? '—' : `${pct}%`}</b>
            </li>
            {value !== undefined ? (
              <li className="flex justify-between">
                <span className="text-ink-2">Value</span> <b>₹{value.toLocaleString('en-IN', {maximumFractionDigits: 2})}</b>
              </li>
            ) : null}
          </ul>
        </InvCard>
        <InvCard title="Approval Chain" icon={<ShieldCheck size={16} />}>
          {units ? (
            <Block s={preview} h="h-20">
              {p =>
                p ? (
                  <div className="text-[0.88rem]">
                    <p className="text-[1.15rem] font-bold">Tier {p.tier}</p>
                    <p className="text-ink-2">Approver: {p.approverLabel}</p>
                    <p className="mt-1 font-mono text-[0.76rem] text-ink-3">{p.permission}</p>
                  </div>
                ) : null
              }
            </Block>
          ) : (
            <p className="text-[0.86rem] text-ink-3">Set quantities to see who approves.</p>
          )}
        </InvCard>
      </div>
    </div>
  );
}

export default function StockAdjustmentPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdjustmentPage />
    </Suspense>
  );
}
