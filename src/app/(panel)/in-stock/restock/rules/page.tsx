'use client';
import {useEffect, useState} from 'react';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {nf, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {Chips, ListState, orangeBtn, plainBtn, ProductCell, ProductPicker, RefillCard, RefillDialog, RefillHeader, RefillTabs, REQUEST_KEY, requestHref, RTable, RTd, SearchBox, SmallBtn, Tag, useDebounced} from '@/components/refill/RefillKit';
import {productHref} from '@/components/stock/StockShell';
import {Pager} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {refillRepository as repo, type ReorderRule, type RuleState} from '@/repositories/refill.repository';
import {stockRepository, type ProductRow} from '@/repositories/stock.repository';
import {toast} from '@/store';
import {useCan, useWarehouses} from '@/store/shell';

const STATES: {key: RuleState | ''; label: string}[] = [
  {key: '', label: 'All rules'},
  {key: 'REFILL_NEEDED', label: 'Refill needed'},
  {key: 'WITHIN_LIMITS', label: 'Within limits'},
];
const CONFIGURE = 'warehouse.configure';
const inputCls = 'mt-2 h-11 w-full rounded-xl border bg-surface px-3 text-[0.9rem] font-normal tabular-nums outline-none focus:border-brand';

type Target = {warehouseId: string; variantId: string; name: string; sku: string; safetyStock: number; reorderLevel: number; targetStock: number};

/** Edit one SKU's levels (PUT stock/thresholds; `warehouse.configure`). */
function RuleForm({rule, onSaved, onCancel}: {rule: Target; onSaved: () => void; onCancel: () => void}) {
  const w = useWrite();
  const [v, setV] = useState({safetyStock: String(rule.safetyStock), reorderLevel: String(rule.reorderLevel), targetStock: String(rule.targetStock)});
  const [tried, setTried] = useState(false);
  const n = {safetyStock: Number(v.safetyStock), reorderLevel: Number(v.reorderLevel), targetStock: Number(v.targetStock)};
  const bad = (k: keyof typeof v) => (v[k] === '' || n[k] > 1_000_000 ? 'Enter a whole number up to 10,00,000.' : k === 'targetStock' && n.targetStock > 0 && n.targetStock < n.reorderLevel ? 'Must be at least the minimum level.' : '');
  const FIELDS = [
    ['reorderLevel', 'Minimum level (reorder point)', 'An alert is raised at or below this quantity.'],
    ['safetyStock', 'Safety stock', 'Kept aside for demand and supply swings.'],
    ['targetStock', 'Target stock', 'Refill suggestions fill up to this quantity. 0 = use the minimum.'],
  ] as const;
  const server = (k: string) => Object.entries(w.fieldErrors).find(([p]) => p.endsWith(k))?.[1];
  const save = async () => {
    setTried(true);
    if (FIELDS.some(([k]) => bad(k))) return;
    if (await w.run(key => stockRepository.setThreshold(rule.warehouseId, rule.variantId, n, key), {success: 'Reorder rule saved', reload: onSaved})) onSaved();
  };
  return (
    <div className="space-y-4">
      <ProductCell name={rule.name} sku={rule.sku} />
      {FIELDS.map(([k, label, hint]) => {
        const error = (tried && bad(k)) || server(k);
        return (
          <label key={k} className="block text-[0.8rem] font-semibold">
            {label}
            <input value={v[k]} inputMode="numeric" onChange={e => setV(s => ({...s, [k]: e.target.value.replace(/\D/g, '').slice(0, 7)}))} className={cn(inputCls, error ? 'border-red' : 'border-line')} />
            <span className={cn('mt-1 block text-[0.74rem] font-normal', error ? 'text-red' : 'text-ink-3')}>{error || hint}</span>
          </label>
        );
      })}
      <div className="flex flex-wrap justify-end gap-2 pt-1">
        <button type="button" onClick={onCancel} className={plainBtn}>
          Cancel
        </button>
        <button type="button" disabled={w.busy} onClick={() => void save()} className={orangeBtn}>
          {w.busy ? 'Saving…' : 'Save rule'}
        </button>
      </div>
    </div>
  );
}

/** W4.10 Reorder Rules: minimum, safety and target per warehouse and SKU (stock/thresholds), refill-needed first. */
export default function ReorderRulesPage() {
  const {warehouseId} = useDashScope();
  const warehouses = useWarehouses();
  const can = useCan();
  const configure = can(CONFIGURE);
  const request = can(REQUEST_KEY);
  const [state, setState] = useState<RuleState | ''>('');
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [edit, setEdit] = useState<Target | 'new' | null>(null);
  useEffect(() => setPage(1), [state, q, warehouseId]);

  const list = useLoad(signal => repo.rules({warehouseId, q, state: state || undefined}, page, limit, {signal}), [warehouseId, q, state, page, limit]);
  const rows = list.data?.items ?? [];
  const whName = (r: ReorderRule) => warehouses.find(w => w.id === r.warehouseId)?.name ?? '—';
  /** A picked product may already have a rule: start from its current levels, never from zero. */
  const pick = async (wid: string, p: ProductRow) => {
    try {
      const t = await stockRepository.threshold(wid, p.variantId);
      setEdit({warehouseId: wid, variantId: p.variantId, name: p.name, sku: p.sku, safetyStock: t.safetyStock, reorderLevel: t.reorderLevel, targetStock: t.targetStock});
    } catch (e) {
      toast.error('Could not load the current levels', errorMessage(e));
    }
  };
  const saved = () => {
    setEdit(null);
    list.retry();
  };

  return (
    <div className="rise space-y-5">
      <RefillHeader
        title="Reorder Rules"
        subtitle="Minimum, safety and target levels that drive alerts and refill suggestions."
        actions={
          configure && warehouseId ? (
            <button type="button" onClick={() => setEdit('new')} className={orangeBtn}>
              Add rule
            </button>
          ) : null
        }
      />
      <RefillTabs />
      <RefillCard title="Warehouse reorder policy">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Chips tabs={STATES} value={state} onChange={setState} label="Rule state" />
          <SearchBox value={text} onChange={setText} placeholder="Search product or SKU" />
        </div>
        <ListState res={list} rows={rows.length} empty={q || state ? {title: 'No matching rule', body: 'Change the search or the filter.'} : {title: 'No reorder rule yet', body: 'Rules appear here once a minimum or target level is set for a product.'}}>
          <RTable head={['Product & SKU', 'Warehouse', 'Min level', 'Safety stock', 'Target', 'Available', 'Inbound', 'Supplier lead time', 'Recommended qty', 'Status', ...(configure || request ? ['Action'] : [])]} minW={1160}>
            {rows.map(r => (
              <tr key={`${r.warehouseId}:${r.variantId}`} className="transition hover:bg-muted/40">
                <RTd>
                  <ProductCell name={r.name} sku={r.uom ? `${r.sku} · ${r.uom}` : r.sku} href={productHref(r.variantId)} />
                </RTd>
                <RTd>
                  <p className="max-w-[150px] truncate" title={whName(r)}>
                    {whName(r)}
                  </p>
                </RTd>
                <RTd className="tabular-nums">{nf(r.reorderLevel)}</RTd>
                <RTd className="tabular-nums">{nf(r.safetyStock)}</RTd>
                <RTd className="tabular-nums">{nf(r.targetStock)}</RTd>
                <RTd className="font-semibold tabular-nums">{nf(r.available)}</RTd>
                <RTd className="tabular-nums">{nf(r.inbound)}</RTd>
                <RTd>
                  <p>{r.leadTimeDays === null ? '—' : `${r.leadTimeDays} days`}</p>
                  <p className="max-w-[150px] truncate text-[0.72rem] text-ink-3" title={r.preferredVendor?.name ?? undefined}>
                    {r.preferredVendor?.name ?? 'No vendor mapped'}
                  </p>
                </RTd>
                <RTd className="font-semibold tabular-nums">{nf(r.recommendedQty)}</RTd>
                <RTd>
                  <Tag tone={r.state === 'REFILL_NEEDED' ? 'orange' : 'green'}>{r.state === 'REFILL_NEEDED' ? 'Refill needed' : 'Within limits'}</Tag>
                </RTd>
                {configure || request ? (
                  <RTd>
                    <span className="flex gap-1.5">
                      {configure ? <SmallBtn onClick={() => setEdit(r)}>Edit</SmallBtn> : null}
                      {request && r.state === 'REFILL_NEEDED' ? <SmallBtn href={requestHref({variantIds: [r.variantId], vendorId: r.preferredVendor?.id, warehouseId: r.warehouseId})}>Request</SmallBtn> : null}
                    </span>
                  </RTd>
                ) : null}
              </tr>
            ))}
          </RTable>
        </ListState>
        {list.data && list.status !== 'error' && rows.length ? <Pager meta={list.data.meta} page={page} limit={limit} rowsShown={rows.length} loading={list.status === 'loading'} onPage={setPage} onLimit={n => (setLimit(n), setPage(1))} /> : null}
      </RefillCard>
      <RefillDialog open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'Add reorder rule' : 'Edit reorder rule'} sub="Alerts and suggestions use the new levels at once.">
        {edit === 'new' && warehouseId ? (
          <div className="min-h-72">
            <ProductPicker
              warehouseId={warehouseId}
              placeholder="Search the product for this rule"
              onPick={p => void pick(warehouseId, p)}
            />
          </div>
        ) : edit && edit !== 'new' ? (
          <RuleForm key={`${edit.warehouseId}:${edit.variantId}`} rule={edit} onSaved={saved} onCancel={() => setEdit(null)} />
        ) : null}
      </RefillDialog>
    </div>
  );
}
