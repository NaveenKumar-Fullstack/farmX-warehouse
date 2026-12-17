'use client';
import Link from 'next/link';
import {useEffect, useState} from 'react';
import {Box, Building2, CalendarDays, Clock3, FileUp, MapPin, Plus, ScanLine, Search, ShieldCheck, X} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, pctText, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {InvBtn, InvHeader, InvKpi, InvTable, InvTabs, Pill, Td} from '@/components/inventory/InvKit';
import {productHref, recordHref} from '@/components/stock/StockShell';
import {Pager} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {COA_STATUSES, batchRepository as B, type BatchFilter, type CoaStatus, type ExpiryBucket} from '@/repositories/inventory-batch.repository';
import {vendorRepository} from '@/repositories/ledger.repository';
import {storageRepository} from '@/repositories/storage.repository';
import {stockRepository as S, type ProductRow} from '@/repositories/stock.repository';
import {useCan} from '@/store/shell';
import type {StatusTone} from '@/types';

type View = 'list' | 'location' | 'expiry' | 'manufacturer';
const VIEWS: {id: View; label: string}[] = [
  {id: 'list', label: 'Batch List'},
  {id: 'location', label: 'Location View'},
  {id: 'expiry', label: 'Expiry View'},
  {id: 'manufacturer', label: 'Manufacturer View'},
];
const EXPIRY: {id: ExpiryBucket | ''; label: string}[] = [
  {id: '', label: 'All Expiry'},
  {id: 'EXPIRED', label: 'Expired'},
  {id: '30', label: 'Within 30 days'},
  {id: '60', label: 'Within 60 days'},
  {id: '90', label: 'Within 90 days'},
  {id: '180', label: 'Within 180 days'},
];
const COA_TONE: Record<string, StatusTone> = {VALID: 'green', PENDING: 'amber', EXPIRED: 'red', REJECTED: 'red', NONE: 'grey', SAMPLE_REFERENCE: 'blue'};
const box = 'relative flex h-12 min-w-[150px] flex-1 items-center gap-2.5 rounded-xl border border-line bg-surface px-3 shadow-card';

/** 03.05 Batch & Location (N09 / N10): batch list with server filters (manufacturer, expiry, COA, zone), KPIs, create batch. */
export default function BatchLocationPage() {
  const {warehouseId, warehouse} = useDashScope();
  const can = useCan();
  const [view, setView] = useState<View>('list');
  const [q, setQ] = useState('');
  const [manu, setManu] = useState('');
  const [f, setF] = useState<BatchFilter>({});
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [tick, setTick] = useState(0);
  const [create, setCreate] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setF(x => ({...x, q: q.trim() || undefined, manufacturer: manu.trim() || undefined})), 300);
    return () => clearTimeout(t);
  }, [q, manu]);
  useEffect(() => setF(x => ({...x, zoneId: undefined})), [warehouse]);
  useEffect(() => setPage(1), [f, warehouseId]);
  const pickView = (v: View) => {
    setView(v);
    if (v === 'expiry') setF(x => ({...x, expiry: x.expiry ?? '90'}));
  };
  const filter: BatchFilter = {...f, warehouseId};
  const kpis = useLoad(sig => B.kpis(warehouseId, {signal: sig}), [warehouseId, tick]);
  const grid = useLoad(sig => (warehouseId ? storageRepository.grid({warehouseId}, {signal: sig}) : Promise.resolve(null)), [warehouseId]);
  const res = useLoad(sig => B.list(filter, page, limit, {signal: sig}), [JSON.stringify(filter), page, limit, tick]);
  const k = kpis.data;
  const active = [f.q, f.manufacturer, f.expiry, f.coaStatus, f.zoneId].filter(Boolean).length;

  return (
    <div className="rise space-y-5">
      <InvHeader
        crumbs={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Batch & Location'}]}
        title="Batch & Location"
        subtitle="Track item batches, quantities, expiry and storage locations with full traceability."
        icon={<ScanLine size={22} />}
        actions={
          <>
            <InvBtn href="/quality">
              <FileUp size={16} /> COA (Quality)
            </InvBtn>
            {can('inventory.receive') ? (
              <InvBtn variant="orange" onClick={() => setCreate(true)}>
                <Plus size={16} /> Create Batch
              </InvBtn>
            ) : null}
          </>
        }
      />
      <InvTabs />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
        <InvKpi label="Total Batches" value={kpis.status === 'loading' ? '…' : nf(k?.batches)} icon={<Box size={20} />} />
        <InvKpi label="Total Quantity" value={kpis.status === 'loading' ? '…' : nf(k?.units)} unit="Units" icon={<Box size={20} />} />
        <InvKpi label="Near Expiry (≤ 30 Days)" value={<span className="text-red">{kpis.status === 'loading' ? '…' : nf(k?.nearExpiry30d)}</span>} unit="Batches" icon={<Clock3 size={20} />} tone="red" />
        <InvKpi label="COA Compliant" value={kpis.status === 'loading' ? '…' : pctText(k?.coaCompliantPct)} icon={<ShieldCheck size={20} />} tone="green" />
        <InvKpi label="Traceable units" value={kpis.status === 'loading' ? '…' : pctText(k?.traceablePct)} icon={<ScanLine size={20} />} tone="blue" hint={k?.asOf ? `As of ${timeText(k.asOf)}` : undefined} />
      </div>

      <div className="no-scrollbar inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5 shadow-card">
        {VIEWS.map(v => (
          <button key={v.id} type="button" onClick={() => pickView(v.id)} aria-pressed={view === v.id} className={cn('shrink-0 rounded-xl px-4 py-2 text-[0.86rem] font-semibold', view === v.id ? 'bg-[linear-gradient(180deg,#ff7a2f,#ff5a14)] text-white' : 'text-ink hover:bg-muted')}>
            {v.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className={box}>
          <Building2 size={16} className="text-ink-3" />
          <span className="min-w-0 flex-1">
            <span className="block text-[0.68rem] text-ink-3">Manufacturer</span>
            <input value={manu} onChange={e => setManu(e.target.value)} placeholder="Any manufacturer" aria-label="Manufacturer" className="w-full bg-transparent text-[0.86rem] font-semibold outline-none" />
          </span>
        </label>
        <label className={box}>
          <CalendarDays size={16} className="text-ink-3" />
          <span className="min-w-0 flex-1">
            <span className="block text-[0.68rem] text-ink-3">Expiry</span>
            <select aria-label="Expiry" value={f.expiry ?? ''} onChange={e => setF({...f, expiry: (e.target.value || undefined) as ExpiryBucket | undefined})} className="w-full bg-transparent text-[0.86rem] font-semibold outline-none">
              {EXPIRY.map(x => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </select>
          </span>
        </label>
        <label className={box}>
          <ShieldCheck size={16} className="text-ink-3" />
          <span className="min-w-0 flex-1">
            <span className="block text-[0.68rem] text-ink-3">COA Status</span>
            <select aria-label="COA Status" value={f.coaStatus ?? ''} onChange={e => setF({...f, coaStatus: (e.target.value || undefined) as CoaStatus | undefined})} className="w-full bg-transparent text-[0.86rem] font-semibold outline-none">
              <option value="">All Status</option>
              {COA_STATUSES.map(c => (
                <option key={c} value={c}>
                  {label(c)}
                </option>
              ))}
            </select>
          </span>
        </label>
        <label className={box}>
          <MapPin size={16} className="text-ink-3" />
          <span className="min-w-0 flex-1">
            <span className="block text-[0.68rem] text-ink-3">Location (zone)</span>
            <select aria-label="Location" value={f.zoneId ?? ''} onChange={e => setF({...f, zoneId: e.target.value || undefined})} className="w-full bg-transparent text-[0.86rem] font-semibold outline-none" disabled={!warehouseId}>
              <option value="">{warehouseId ? 'All zones' : 'Pick a warehouse'}</option>
              {(grid.data?.zones ?? []).map(z => (
                <option key={z.id} value={z.id}>
                  {z.code} · {z.name}
                </option>
              ))}
            </select>
          </span>
        </label>
        {active ? (
          <button type="button" aria-label="Clear filters" title="Clear filters" onClick={() => (setF({}), setQ(''), setManu(''))} className="grid size-12 place-items-center rounded-xl border border-line bg-surface text-ink-2 shadow-card hover:text-brand">
            <X size={17} />
          </button>
        ) : null}
      </div>

      <section className="rounded-[18px] border border-line bg-surface p-5 shadow-card">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2 className="flex-1 text-[1.02rem] font-semibold">Batch &amp; Location Details</h2>
          <label className="flex h-10 min-w-[240px] items-center gap-2 rounded-xl border border-line px-3">
            <Search size={15} className="text-ink-3" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search batch, SKU or product..." aria-label="Search batches" className="min-w-0 flex-1 bg-transparent text-[0.86rem] outline-none" />
          </label>
        </div>
        <Block s={res} h="h-64">
          {d => (
            <>
              <InvTable minW={1040} head={['Item', 'Batch No.', 'Manufacturer', 'Qty', 'Location', 'Mfg. / Expiry', 'Days left', 'COA', 'Owner', '']}>
                {d.items.map(b => (
                  <tr key={b.batchId} className="hover:bg-surface-2">
                    <Td>
                      <Link href={productHref(b.product.variantId)} className="font-semibold hover:text-brand">
                        {b.product.name ?? '—'}
                      </Link>
                      <p className="font-mono text-[0.74rem] text-ink-3">{b.product.sku ?? ''}</p>
                    </Td>
                    <Td className="font-mono text-[0.84rem]">{b.batchNo}</Td>
                    <Td className={view === 'manufacturer' ? 'font-semibold' : undefined}>{b.manufacturer ?? '—'}</Td>
                    <Td className="font-semibold">
                      {nf(b.onHand)} <span className="font-normal text-ink-3">{b.uom ?? ''}</span>
                    </Td>
                    <Td className={view === 'location' ? 'font-semibold' : undefined}>
                      {b.primaryBin ? (
                        <Link href={`/storage/bin/${b.primaryBin.id}`} className="font-mono hover:text-brand">
                          {b.primaryBin.code}
                        </Link>
                      ) : (
                        'Not in a bin'
                      )}
                      {b.binCount > 1 ? <span className="text-ink-3"> +{b.binCount - 1} bins</span> : null}
                    </Td>
                    <Td className="text-[0.84rem]">
                      {b.mfgDate ?? '—'} / {b.expiryDate ?? '—'}
                    </Td>
                    <Td className={b.daysToExpiry !== null && b.daysToExpiry <= 30 ? 'font-semibold text-red' : undefined}>{b.daysToExpiry === null ? '—' : b.daysToExpiry < 0 ? 'Expired' : `${b.daysToExpiry} d`}</Td>
                    <Td>
                      <Pill tone={COA_TONE[b.coa.status] ?? 'grey'}>{label(b.coa.status)}</Pill>
                    </Td>
                    <Td>{label(b.ownerType)}</Td>
                    <Td>
                      <Link href={recordHref(b.batchId)} className="font-semibold whitespace-nowrap text-brand hover:underline">
                        Traceability →
                      </Link>
                    </Td>
                  </tr>
                ))}
                {!d.items.length ? (
                  <tr>
                    <Td className="py-12 text-center text-ink-3">No batches match these filters.</Td>
                  </tr>
                ) : null}
              </InvTable>
              <Pager meta={d.meta} page={page} limit={limit} onPage={setPage} onLimit={setLimit} rowsShown={d.items.length} />
            </>
          )}
        </Block>
      </section>

      {create ? <CreateBatch onClose={() => setCreate(false)} onDone={() => (setCreate(false), setTick(t => t + 1))} /> : null}
    </div>
  );
}

function CreateBatch({onClose, onDone}: {onClose: () => void; onDone: () => void}) {
  const [text, setText] = useState('');
  const [product, setProduct] = useState<ProductRow | null>(null);
  const [batchNo, setBatchNo] = useState('');
  const [mfgDate, setMfg] = useState('');
  const [expiryDate, setExp] = useState('');
  const [vendorId, setVendor] = useState('');
  const write = useWrite();
  const found = useLoad(sig => (text.trim().length >= 2 && !product ? S.search(text.trim(), undefined, {signal: sig}) : Promise.resolve([] as ProductRow[])), [text, product]);
  const vendors = useLoad(sig => vendorRepository.list({status: 'ACTIVE'}, undefined, {signal: sig}), []);
  const save = async () => {
    const errs: Record<string, string> = {};
    if (!product) errs.variantId = 'Pick the product.';
    if (!/^[A-Za-z0-9][A-Za-z0-9/_.-]{0,39}$/.test(batchNo.trim())) errs.batchNo = 'Batch no.: letters, digits and / _ . - (max 40).';
    if (mfgDate && expiryDate && expiryDate <= mfgDate) errs.expiryDate = 'Expiry must be after the mfg. date.';
    if (Object.keys(errs).length) return write.setFieldErrors(errs);
    const r = await write.run(key => B.create({variantId: product!.variantId, batchNo: batchNo.trim(), mfgDate: mfgDate || null, expiryDate: expiryDate || null, vendorId: vendorId || null}, key), {
      success: 'Batch saved',
    });
    if (r) onDone();
  };
  return (
    <FieldModal open title="Create Batch" sub="Register a batch by hand. Stock arrives through receiving (CN / GRN), not here." primary="Create Batch" onPrimary={save} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      <FlowField label="Product" required>
        {product ? (
          <div className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-[0.9rem]">
            <span className="flex-1">
              {product.name} <span className="font-mono text-ink-3">{product.sku}</span>
            </span>
            <button type="button" onClick={() => (setProduct(null), setText(''))} className="text-[0.84rem] font-semibold text-brand">
              Change
            </button>
          </div>
        ) : (
          <>
            <input value={text} onChange={e => setText(e.target.value)} placeholder="Type SKU or product name" className={fieldCls} aria-label="Product" />
            {(found.data ?? []).length ? (
              <ul className="mt-1 max-h-48 overflow-y-auto rounded-lg border border-line">
                {found.data!.map(p => (
                  <li key={p.variantId}>
                    <button type="button" onClick={() => setProduct(p)} className="w-full px-3 py-2 text-left text-[0.88rem] hover:bg-muted">
                      {p.name} <span className="font-mono text-ink-3">{p.sku}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        )}
      </FlowField>
      <FlowField label="Batch No." required>
        <input value={batchNo} onChange={e => setBatchNo(e.target.value)} className={fieldCls} aria-label="Batch No." />
      </FlowField>
      <FlowField label="Mfg. date">
        <input type="date" value={mfgDate} onChange={e => setMfg(e.target.value)} className={fieldCls} aria-label="Mfg. date" />
      </FlowField>
      <FlowField label="Expiry date">
        <input type="date" value={expiryDate} onChange={e => setExp(e.target.value)} className={fieldCls} aria-label="Expiry date" />
      </FlowField>
      <FlowField label="Vendor">
        <select value={vendorId} onChange={e => setVendor(e.target.value)} className={fieldCls} aria-label="Vendor">
          <option value="">—</option>
          {(vendors.data?.items ?? []).map(v => (
            <option key={v.id} value={v.id}>
              {v.name} ({v.code})
            </option>
          ))}
        </select>
      </FlowField>
    </FieldModal>
  );
}
