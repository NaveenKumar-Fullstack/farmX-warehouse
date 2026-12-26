'use client';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useMemo, useState} from 'react';
import {AlertTriangle, ClipboardCheck, FileSearch, RotateCcw, Search} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {InvBtn, InvCard, InvCrumbs, InvTable, Pill, Td} from '@/components/inventory/InvKit';
import {CounterPicker} from '@/components/stock/CountParts';
import {ComingSoon} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {movementRepository} from '@/repositories/inventory-batch.repository';
import {countRepository as C} from '@/repositories/inventory-count.repository';
import {exceptionRepository, type StockException} from '@/repositories/ledger.repository';
import {stockRepository, type ProductRow} from '@/repositories/stock.repository';
import {ADJUST_REQUEST, useCan} from '@/store/shell';

const CRUMBS = [{label: 'Inventory Management', href: '/in-stock'}, {label: 'Reconciliation', href: '/in-stock/reconciliation'}, {label: '03.13 Variance Investigation'}];
const signed = (n: number) => (n > 0 ? `+${nf(n)}` : nf(n));

/** 03.13 Variance Investigation, composed: count variance + stock records + movements + STOCK_DRIFT exceptions + /investigation. */
function VariancePage() {
  const sp = useSearchParams();
  const variant = sp.get('variant');
  const count = sp.get('count');
  return variant ? <Investigation variantId={variant} countId={count} /> : <PickProduct />;
}

function PickProduct() {
  const router = useRouter();
  const {warehouseId} = useDashScope();
  const [text, setText] = useState('');
  const found = useLoad(sig => (text.trim().length >= 2 ? stockRepository.search(text.trim(), warehouseId, {signal: sig}) : Promise.resolve([] as ProductRow[])), [text, warehouseId]);
  return (
    <div className="rise space-y-5">
      <InvCrumbs items={CRUMBS} />
      <h1 className="text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">Variance Investigation</h1>
      <InvCard title="Pick a product to investigate" note="(or open one from the Mismatch SKUs list)">
        <label className="flex h-11 items-center gap-2 rounded-xl border border-line px-3">
          <Search size={16} className="text-ink-3" />
          <input value={text} onChange={e => setText(e.target.value)} placeholder="SKU or product name" aria-label="Product" className="min-w-0 flex-1 bg-transparent outline-none" />
        </label>
        <ul className="mt-2 divide-y divide-line">
          {(found.data ?? []).map(p => (
            <li key={p.variantId}>
              <button type="button" onClick={() => router.push(`/in-stock/reconciliation/variance?variant=${p.variantId}`)} className="w-full px-2 py-2.5 text-left text-[0.88rem] hover:bg-surface-2">
                {p.name} <span className="font-mono text-ink-3">{p.sku}</span>
              </button>
            </li>
          ))}
        </ul>
      </InvCard>
    </div>
  );
}

function Investigation({variantId, countId}: {variantId: string; countId: string | null}) {
  const can = useCan();
  const {warehouseId} = useDashScope();
  const [tick, setTick] = useState(0);
  const [dialog, setDialog] = useState<'recount' | 'raise' | StockException | null>(null);
  const product = useLoad(sig => stockRepository.product(variantId, {signal: sig}), [variantId]);
  const sku = product.data?.sku;
  const variance = useLoad(sig => (countId ? C.variance(countId, {signal: sig}) : Promise.resolve(null)), [countId]);
  const records = useLoad(sig => (sku ? stockRepository.records({q: sku, warehouseId}, 1, 50, {signal: sig}) : Promise.resolve(null)), [sku, warehouseId]);
  const moves = useLoad(sig => movementRepository.list({variantId, warehouseId}, 1, 15, {signal: sig}), [variantId, warehouseId]);
  const drift = useLoad(sig => (sku ? exceptionRepository.list({type: 'STOCK_DRIFT', q: sku, warehouseId}, 1, 20, {signal: sig}) : Promise.resolve(null)), [sku, warehouseId, tick]);
  const vLines = useMemo(() => (variance.data?.lines ?? []).filter(l => l.product.variantId === variantId), [variance.data, variantId]);
  const recs = useMemo(() => (records.data?.items ?? []).filter(r => r.product.variantId === variantId), [records.data, variantId]);
  const byBatch = useMemo(() => {
    const m = new Map<string, {batchNo: string; system: number; counted: number; variance: number}>();
    for (const l of vLines) {
      const k = l.batch.id;
      const a = m.get(k) ?? {batchNo: l.batch.batchNo ?? '—', system: 0, counted: 0, variance: 0};
      a.system += l.systemQty ?? 0;
      a.counted += l.recountQty ?? l.countedQty ?? 0;
      a.variance += l.variance;
      m.set(k, a);
    }
    return [...m.values()];
  }, [vLines]);
  const p = product.data;
  const net = vLines.reduce((t, l) => t + l.variance, 0);

  return (
    <div className="rise space-y-5">
      <InvCrumbs items={CRUMBS} />
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.45rem,2.4vw,1.8rem)] leading-tight font-bold tracking-tight">Variance Investigation</h1>
          <p className="text-[0.9rem] text-ink-2">
            {p ? (
              <>
                {p.name} <span className="font-mono">{p.sku}</span> · {p.packLabel} · {p.category.name ?? '—'}
              </>
            ) : (
              '…'
            )}
          </p>
        </div>
        {countId ? (
          <InvBtn href={`/in-stock/cycle-count/review?count=${countId}`}>
            <ClipboardCheck size={16} /> Count result
          </InvBtn>
        ) : null}
        {can('counts.manage') ? (
          <InvBtn onClick={() => setDialog('recount')} disabled={!warehouseId}>
            <RotateCcw size={16} /> Recount
          </InvBtn>
        ) : null}
        {can('fulfilment.manage') ? (
          <InvBtn onClick={() => setDialog('raise')} disabled={!warehouseId}>
            <AlertTriangle size={16} /> Raise Issue
          </InvBtn>
        ) : null}
        {can(ADJUST_REQUEST) && countId && variance.data?.count.status === 'VARIANCE' ? (
          <InvBtn variant="orange" href={`/in-stock/adjustment?count=${countId}&lines=${vLines.filter(l => l.variance !== 0).map(l => l.id).join(',')}`}>
            Raise adjustment
          </InvBtn>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        {(
          [
            ['On hand (records)', nf(recs.reduce((t, r) => t + r.onHand, 0))],
            ['Available', nf(recs.reduce((t, r) => t + r.available, 0))],
            ['Count variance', countId ? signed(net) : '—'],
            ['Open drift issues', drift.data ? nf(drift.data.items.filter(e => !['RESOLVED', 'CLOSED', 'CANCELLED'].includes(e.status)).length) : '—'],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
            <p className="text-[0.84rem] text-ink-2">{k}</p>
            <p className="mt-1 text-[1.45rem] font-bold">{v}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <InvCard title="Batch-level Breakdown" note={countId ? '(from the count)' : ''}>
          {countId ? (
            <Block s={variance} h="h-32">
              {() => (
                <InvTable minW={420} head={['Batch', 'System', 'Counted', 'Variance']}>
                  {byBatch.map(b => (
                    <tr key={b.batchNo}>
                      <Td>{b.batchNo}</Td>
                      <Td>{nf(b.system)}</Td>
                      <Td>{nf(b.counted)}</Td>
                      <Td className={cn('font-semibold', b.variance < 0 && 'text-red', b.variance > 0 && 'text-green')}>{signed(b.variance)}</Td>
                    </tr>
                  ))}
                  {!byBatch.length ? (
                    <tr>
                      <Td className="py-6 text-center text-ink-3">This product is not in the count.</Td>
                    </tr>
                  ) : null}
                </InvTable>
              )}
            </Block>
          ) : (
            <p className="text-[0.86rem] text-ink-2">No count is linked. Request a recount to compare counted and system quantity per batch.</p>
          )}
        </InvCard>
        <InvCard title="Location-level Breakdown" note="(stock records)">
          <Block s={records} h="h-32">
            {() => (
              <InvTable minW={460} head={['Bin', 'Batch', 'On hand', 'Available', 'Hold / damaged']}>
                {recs.map(r => (
                  <tr key={r.positionId}>
                    <Td className="font-mono">{r.bin?.code ?? '—'}</Td>
                    <Td>{r.batch.batchNo}</Td>
                    <Td>{nf(r.onHand)}</Td>
                    <Td>{nf(r.available)}</Td>
                    <Td>{nf(r.qcHold + r.quarantined + r.damaged)}</Td>
                  </tr>
                ))}
                {!recs.length ? (
                  <tr>
                    <Td className="py-6 text-center text-ink-3">No stock positions.</Td>
                  </tr>
                ) : null}
              </InvTable>
            )}
          </Block>
        </InvCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <InvCard title="Movement Timeline" note="(latest 15)">
          <Block s={moves} h="h-40">
            {d => (
              <ol className="space-y-2.5 border-l border-line pl-4">
                {d.items.map(m => (
                  <li key={m.id} className="relative text-[0.86rem]">
                    <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full bg-brand" />
                    <span className="font-semibold">{m.movement}</span> · {m.signed && m.quantity > 0 ? '+' : ''}
                    {nf(m.quantity)} · {m.batchNo ?? '—'}
                    <span className="block text-[0.76rem] text-ink-3">
                      {timeText(m.at)} · {m.source.label ?? '—'} → {m.destination.label ?? '—'}
                      {m.refNo ? ` · ${m.refNo}` : ''}
                      {m.actorName ? ` · ${m.actorName}` : ''}
                    </span>
                  </li>
                ))}
                {!d.items.length ? <li className="text-ink-3">No movements.</li> : null}
              </ol>
            )}
          </Block>
        </InvCard>
        <InvCard title="Investigation Actions" note="(STOCK_DRIFT issues)">
          <Block s={drift} h="h-32">
            {d => (
              <ul className="space-y-2">
                {(d?.items ?? []).map(e => (
                  <li key={e.id} className="rounded-lg bg-surface-2 px-3 py-2 text-[0.84rem]">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold">{e.exNo}</span>
                      <Pill tone={e.status === 'PENDING_APPROVAL' ? 'purple' : ['RESOLVED', 'CLOSED'].includes(e.status) ? 'green' : 'orange'}>{label(e.status)}</Pill>
                      <span className="flex-1" />
                      {can('fulfilment.manage') && ['OPEN', 'IN_REVIEW'].includes(e.status) ? (
                        <button type="button" onClick={() => setDialog(e)} className="inline-flex items-center gap-1 font-semibold text-brand">
                          <FileSearch size={14} /> Investigate
                        </button>
                      ) : null}
                    </div>
                    <p className="mt-1 text-ink-2">
                      {e.title} · impacted {nf(e.impactedQty)}
                    </p>
                  </li>
                ))}
                {!d?.items.length ? <li className="text-[0.86rem] text-ink-3">No stock-drift issues for this product.</li> : null}
              </ul>
            )}
          </Block>
          <div className="mt-4 border-t border-line pt-3 text-[0.82rem] text-ink-2">
            Photo evidence and related documents <ComingSoon className="ml-1" />
          </div>
        </InvCard>
      </div>

      {dialog === 'recount' ? <RecountModal variantId={variantId} onClose={() => setDialog(null)} onDone={() => setDialog(null)} /> : null}
      {dialog === 'raise' ? <RaiseModal variantId={variantId} net={net} onClose={() => setDialog(null)} onDone={() => (setDialog(null), setTick(t => t + 1))} /> : null}
      {dialog && typeof dialog === 'object' ? <InvestigateModal ex={dialog} onClose={() => setDialog(null)} onDone={() => (setDialog(null), setTick(t => t + 1))} /> : null}
    </div>
  );
}

function RecountModal({variantId, onClose, onDone}: {variantId: string; onClose: () => void; onDone: () => void}) {
  const {warehouseId} = useDashScope();
  const [counter, setCounter] = useState<string[]>([]);
  const write = useWrite();
  const go = async () => {
    const r = await write.run(key => C.create({warehouseId: warehouseId!, countType: 'SKU', scope: {variantId}, blind: true, ...(counter[0] ? {counterId: counter[0], counterIds: counter} : {}), remarks: 'Variance investigation recount'}, key), {success: 'Recount count created'});
    if (r) onDone();
  };
  return (
    <FieldModal open title="Recount this product" sub="Creates a blind SKU count over every bin that holds it." primary="Create recount" onPrimary={go} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Counter">
        <CounterPicker single value={counter} onChange={setCounter} />
      </FlowField>
    </FieldModal>
  );
}

function RaiseModal({variantId, net, onClose, onDone}: {variantId: string; net: number; onClose: () => void; onDone: () => void}) {
  const {warehouseId} = useDashScope();
  const [title, setTitle] = useState('');
  const [qty, setQty] = useState(net ? String(Math.abs(net)) : '');
  const [loc, setLoc] = useState('');
  const write = useWrite();
  const go = async () => {
    if (title.trim().length < 3) return write.setFieldErrors({title: 'Describe the issue.'});
    const r = await write.run(
      key => exceptionRepository.raise({type: 'STOCK_DRIFT', warehouseId: warehouseId!, variantId, title: title.trim(), ...(qty ? {impactedQty: Number(qty)} : {}), ...(loc.trim() ? {reportedLocation: loc.trim()} : {})}, key),
      {success: 'Stock-drift issue raised'},
    );
    if (r) onDone();
  };
  return (
    <FieldModal open title="Raise stock-drift issue" sub="Opens a STOCK_DRIFT exception for this product." primary="Raise issue" onPrimary={go} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Title" required>
        <input value={title} onChange={e => setTitle(e.target.value.slice(0, 200))} className={fieldCls} aria-label="Title" />
      </FlowField>
      <FlowField label="Impacted quantity">
        <input inputMode="numeric" value={qty} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} className={fieldCls} aria-label="Impacted quantity" />
      </FlowField>
      <FlowField label="Location">
        <input value={loc} onChange={e => setLoc(e.target.value.slice(0, 120))} placeholder="Bin code" className={fieldCls} aria-label="Location" />
      </FlowField>
    </FieldModal>
  );
}

function InvestigateModal({ex, onClose, onDone}: {ex: StockException; onClose: () => void; onDone: () => void}) {
  const detail = useLoad(sig => exceptionRepository.get(ex.id, {signal: sig}), [ex.id]);
  const [root, setRoot] = useState('');
  const [action, setAction] = useState('');
  const [qty, setQty] = useState('');
  const [cost, setCost] = useState('');
  const write = useWrite();
  const go = async () => {
    const errs: Record<string, string> = {};
    if (!/^[A-Z][A-Z0-9_]{1,39}$/.test(root)) errs.rootCauseCode = 'Root cause: an UPPER_CASE code, e.g. MISPICK.';
    if (action.trim().length < 5) errs.correctiveAction = 'Corrective action: 5+ characters.';
    if (detail.data?.version === undefined) errs.version = 'Still loading the issue.';
    if (Object.keys(errs).length) return write.setFieldErrors(errs);
    const r = await write.run(
      key =>
        exceptionRepository.investigate(
          ex.id,
          {rootCauseCode: root, correctiveAction: action.trim(), inventoryImpactQty: qty ? Number(qty) : null, costImpactPaise: cost ? Math.round(Number(cost) * 100) : null, expectedVersion: detail.data!.version!},
          key,
        ),
      {success: 'Investigation submitted for approval', reload: detail.retry},
    );
    if (r) onDone();
  };
  return (
    <FieldModal open title={`Investigate ${ex.exNo}`} sub="Sends the issue for approval. Impact is recorded only; it moves no stock." primary="Submit investigation" onPrimary={go} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Root cause code" required>
        <input value={root} onChange={e => setRoot(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 40))} placeholder="MISPICK" className={fieldCls} aria-label="Root cause code" />
      </FlowField>
      <FlowField label="Corrective action" required>
        <textarea value={action} onChange={e => setAction(e.target.value.slice(0, 1000))} rows={3} className={fieldCls} aria-label="Corrective action" />
      </FlowField>
      <FlowField label="Inventory impact (units, signed)">
        <input value={qty} onChange={e => setQty(e.target.value.replace(/[^\d-]/g, ''))} className={fieldCls} aria-label="Inventory impact" />
      </FlowField>
      <FlowField label="Cost impact (₹)">
        <input inputMode="decimal" value={cost} onChange={e => setCost(e.target.value.replace(/[^\d.-]/g, ''))} className={fieldCls} aria-label="Cost impact" />
      </FlowField>
    </FieldModal>
  );
}

export default function VarianceInvestigationPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <VariancePage />
    </Suspense>
  );
}
