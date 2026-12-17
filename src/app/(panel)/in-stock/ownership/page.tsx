'use client';
import Link from 'next/link';
import {useEffect, useState} from 'react';
import {ChevronDown, Search} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, money, nf, pctText, useDashScope} from '@/components/dashboard/useDash';
import {PageNav} from '@/components/stock/PageNav';
import {OutlineBtn, Panel, StatTile, StockHeader, StockTabs, productHref, recordHref} from '@/components/stock/StockShell';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {Button} from '@/components/ui/primitives';
import {vendorRepository} from '@/repositories/ledger.repository';
import {OWNER_LABEL, OWNER_TYPES, stockRepository as S, type OwnerType, type OwnerVendor} from '@/repositories/stock.repository';

const head = 'bg-surface-2 text-[0.86rem] font-semibold';
const RISK_CLS: Record<string, string> = {HIGH: 'bg-red-soft text-red', MEDIUM: 'bg-amber-soft text-amber', LOW: 'bg-green-soft text-green', NONE: 'bg-muted text-ink-3'};
const amt = (v: string | null | undefined) => (v === null || v === undefined ? '—' : money(Number(v)));

/** W4.10 Stock by Ownership: KPIs per owner model, ownership list, vendor-owned ageing and vendors (read-only). */
export default function OwnershipPage() {
  const {warehouseId} = useDashScope();
  const [model, setModel] = useState<OwnerType | ''>('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const [vendor, setVendor] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => (setPage(1), setCursors([undefined])), [model, query, warehouseId]);
  const kpis = useLoad(sig => S.ownershipKpis(warehouseId, {signal: sig}), [warehouseId]);
  const list = useLoad(sig => S.ownership({model: model || undefined, q: query || undefined, warehouseId}, page, limit, {signal: sig}), [model, query, warehouseId, page, limit]);
  const ageing = useLoad(sig => S.ownershipAgeing(warehouseId, model && model !== 'FARMX' ? model : 'SOR', {signal: sig}), [warehouseId, model]);
  const vendors = useLoad(
    async sig => {
      const all: OwnerVendor[] = [];
      let next: string | undefined;
      for (const c of cursors) {
        const p = await S.ownershipVendors({warehouseId, owner: model && model !== 'FARMX' ? model : undefined, q: query || undefined}, c, {signal: sig});
        all.push(...p.items);
        next = p.meta.nextCursor ?? undefined;
      }
      return {items: all, next};
    },
    [warehouseId, model, query, cursors],
  );
  const k = kpis.data;

  return (
    <div className="rise space-y-5">
      <StockHeader crumb="Stock by Ownership" title="Stock by Ownership" badge="W4.10" subtitle="Review stock by ownership model." action={<OutlineBtn href="/in-stock/overview">Stock overview</OutlineBtn>} />
      <StockTabs />
      <div className="grid gap-3 sm:grid-cols-3">
        {OWNER_TYPES.map(m => (
          <button key={m} type="button" onClick={() => setModel(model === m ? '' : m)} aria-pressed={model === m} className="text-left">
            <StatTile label={OWNER_LABEL[m]} value={kpis.status === 'loading' ? '…' : nf(k?.[m].onHand)} hint={k ? `${pctText(k[m].pctOfTotal)} of stock · ${amt(k[m].value)}${k[m].vendorCount !== undefined ? ` · ${k[m].vendorCount} vendors` : ''}` : 'On-hand packs'} color={model === m ? 'orange' : 'green'} />
          </button>
        ))}
      </div>
      {k ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <StatTile label="Title transfer pending" value={nf(k.titlePending.units)} hint={amt(k.titlePending.value)} color="blue" />
          <StatTile label="Vendor stock ageing risk (> 60 d)" value={nf(k.ageingRisk.units)} hint={amt(k.ageingRisk.value)} color="red" />
        </div>
      ) : null}

      <Panel title="Stock by ownership">
        <div className="px-5 pb-5">
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <label className="block">
              <span className="mb-1.5 block text-[0.88rem] font-semibold">Ownership model</span>
              <span className="relative inline-block">
                <select value={model} onChange={e => setModel(e.target.value as OwnerType | '')} className="h-10 w-56 appearance-none rounded-lg border border-line-strong bg-surface pr-8 pl-3 text-[0.9rem]">
                  <option value="">All</option>
                  {OWNER_TYPES.map(m => (
                    <option key={m} value={m}>
                      {OWNER_LABEL[m]}
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2" />
              </span>
            </label>
            <label className="flex h-10 min-w-[240px] flex-1 items-center gap-2 rounded-lg border border-line-strong px-3 sm:max-w-sm">
              <Search size={15} className="text-ink-3" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search product or vendor" aria-label="Search" className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none" />
            </label>
          </div>
          <Block s={list} h="h-60">
            {d => (
              <>
                <div className="thin-scroll overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left text-[0.9rem]">
                    <thead className={head}>
                      <tr>
                        {['Product', 'Vendor', 'Warehouse', 'Ownership', 'On hand', 'Available', 'Action'].map(x => (
                          <th key={x} className="px-3 py-3">
                            {x}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {d.items.map((r, i) => (
                        <tr key={`${r.product.variantId}${r.warehouse.id}${r.ownerType}${r.vendor?.id ?? ''}${i}`}>
                          <td className="px-3 py-3">
                            <Link href={productHref(r.product.variantId)} className="font-medium hover:text-brand">
                              {r.product.name}
                            </Link>
                            <p className="font-mono text-[0.74rem] text-ink-3">{r.product.sku}</p>
                          </td>
                          <td className="px-3 py-3">
                            {r.vendor ? (
                              <button type="button" onClick={() => setVendor(r.vendor!.id)} className="hover:text-brand hover:underline">
                                {r.vendor.name}
                              </button>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="px-3 py-3">{r.warehouse.code ?? r.warehouse.name}</td>
                          <td className="px-3 py-3">{r.ownership}</td>
                          <td className="px-3 py-3">{nf(r.onHand)}</td>
                          <td className="px-3 py-3">{nf(r.available)}</td>
                          <td className="px-3 py-3">
                            {r.batchId ? (
                              <Link href={recordHref(r.batchId)} className="font-semibold text-[#0f6b47] hover:underline dark:text-green">
                                View batch
                              </Link>
                            ) : (
                              <Link href={productHref(r.product.variantId)} className="font-semibold text-[#0f6b47] hover:underline dark:text-green">
                                View product
                              </Link>
                            )}
                          </td>
                        </tr>
                      ))}
                      {!d.items.length ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-ink-3">
                            No stock for this ownership model.
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
                <PageNav meta={d.meta} page={page} limit={limit} rows={d.items.length} onPage={setPage} onLimit={setLimit} />
              </>
            )}
          </Block>
          {k?.note ? <p className="mt-4 rounded-xl border border-green/30 bg-green-soft px-4 py-3 text-[0.88rem] text-[#166534] dark:text-green">{k.note}</p> : null}
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <Panel title={`${model === 'JIT' ? 'Vendor-title (JIT)' : 'Vendor-owned (SOR)'} stock ageing`}>
          <div className="px-5 pb-5">
            <Block s={ageing} h="h-40">
              {a => (
                <ul className="space-y-3">
                  {a.buckets.map(b => (
                    <li key={b.key}>
                      <div className="mb-1 flex justify-between text-[0.86rem]">
                        <span>
                          {b.fromDays}–{b.toDays ?? '∞'} days
                        </span>
                        <span className="font-semibold">
                          {nf(b.units)} · {amt(b.value)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-brand" style={{width: `${Math.min(100, b.sharePct)}%`}} />
                      </div>
                    </li>
                  ))}
                  {!a.buckets.length ? <li className="text-ink-3">No vendor stock.</li> : null}
                </ul>
              )}
            </Block>
          </div>
        </Panel>
        <Panel title="Vendors holding stock here">
          <div className="px-5 pb-5">
            <Block s={vendors} h="h-40">
              {d => (
                <>
                  <div className="thin-scroll overflow-x-auto">
                    <table className="w-full min-w-[620px] text-left text-[0.88rem]">
                      <thead className={head}>
                        <tr>
                          {['Vendor', 'SKUs', 'Units', 'Value', '> 60 d', 'Risk'].map(x => (
                            <th key={x} className="px-3 py-2.5">
                              {x}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {d.items.map(v => (
                          <tr key={v.vendor.id}>
                            <td className="px-3 py-2.5">
                              <button type="button" onClick={() => setVendor(v.vendor.id)} className="font-medium hover:text-brand hover:underline">
                                {v.vendor.name}
                              </button>
                              <p className="font-mono text-[0.74rem] text-ink-3">{v.vendor.code}</p>
                            </td>
                            <td className="px-3 py-2.5">{nf(v.activeSkus)}</td>
                            <td className="px-3 py-2.5">{nf(v.units)}</td>
                            <td className="px-3 py-2.5">{amt(v.value)}</td>
                            <td className="px-3 py-2.5">{nf(v.ageingOver60)}</td>
                            <td className="px-3 py-2.5">{v.risk ? <span className={`rounded px-1.5 py-0.5 text-[0.74rem] font-semibold ${RISK_CLS[v.risk]}`}>{v.risk}</span> : '—'}</td>
                          </tr>
                        ))}
                        {!d.items.length ? (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-ink-3">
                              No vendor-owned stock.
                            </td>
                          </tr>
                        ) : null}
                      </tbody>
                    </table>
                  </div>
                  {d.next ? (
                    <div className="flex justify-center pt-4">
                      <Button variant="soft" onClick={() => setCursors(c => [...c, d.next])}>
                        Load more
                      </Button>
                    </div>
                  ) : null}
                </>
              )}
            </Block>
          </div>
        </Panel>
      </div>
      <VendorDrawer id={vendor} onClose={() => setVendor(null)} />
    </div>
  );
}

/** Vendor master record (GET vendors/{id}), read-only: vendor create / edit / variants are admin-only routes. */
function VendorDrawer({id, onClose}: {id: string | null; onClose: () => void}) {
  return (
    <Modal open={!!id} onClose={onClose} label="Vendor" className="max-w-xl p-6">
      {id ? <VendorBody id={id} onClose={onClose} /> : null}
    </Modal>
  );
}
function VendorBody({id, onClose}: {id: string; onClose: () => void}) {
  const res = useLoad(sig => vendorRepository.get(id, {signal: sig}), [id]);
  return (
    <Block s={res} h="h-60">
      {v => (
        <>
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[1.2rem] font-semibold">{v.name}</p>
              <p className="font-mono text-[0.84rem] text-ink-2">
                {v.code} · {v.status === 'ACTIVE' ? 'Active' : 'Inactive'}
              </p>
            </div>
            <ModalClose onClick={onClose} />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-[0.86rem]">
            {(
              [
                ['GSTIN', v.gstin ?? '—'],
                ['Default ownership', v.ownership],
                ['Phone', v.phone ?? '—'],
                ['Email', v.email ?? '—'],
              ] as const
            ).map(([kk, val]) => (
              <div key={kk}>
                <dt className="text-ink-3">{kk}</dt>
                <dd className="font-semibold break-all">{val}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-5 mb-2 text-[0.92rem] font-semibold">Products supplied ({v.variants.length})</h3>
          <ul className="thin-scroll max-h-64 divide-y divide-line overflow-y-auto text-[0.84rem]">
            {v.variants.map(x => (
              <li key={x.variantId} className="flex items-center gap-3 py-2">
                <Link href={productHref(x.variantId)} className="min-w-0 flex-1 hover:text-brand">
                  {x.productName ?? '—'} <span className="font-mono text-ink-3">{x.sku ?? ''}</span>
                </Link>
                <span className="text-ink-2">
                  {x.ownership} · {x.leadTimeDays} d · MOQ {nf(x.moq)}
                  {x.isPreferred ? ' · preferred' : ''}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Block>
  );
}
