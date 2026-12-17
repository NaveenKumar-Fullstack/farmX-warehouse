'use client';
import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useState} from 'react';
import {Download, MapPin, Pencil, ScanLine} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {InvCard, InvHeader, InvKpi, InvTable, InvTabs, KV, Pill, Td} from '@/components/inventory/InvKit';
import {productHref, recordHref} from '@/components/stock/StockShell';
import {resolveVariant, stockRepository as S, type Quality, type Threshold} from '@/repositories/stock.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';
import type {StatusTone} from '@/types';

const QC_TONE: Record<Quality, StatusTone> = {RELEASED: 'green', PARTIALLY_HOLD: 'amber', ON_HOLD: 'red', EMPTY: 'grey'};
const iconBtn = 'grid size-10 place-items-center rounded-xl border border-line bg-surface text-ink-2 shadow-card hover:border-brand hover:text-brand';

/** 03.03 Physical Stock Detail for one SKU (the route segment is a variantId; a SKU also resolves). */
export default function PhysicalStockDetailPage() {
  const {sku} = useParams<{sku: string}>();
  const raw = decodeURIComponent(sku);
  const v = useLoad(sig => resolveVariant(raw, {signal: sig}), [raw]);
  return (
    <Block s={v} h="h-96">
      {id => (id ? <Detail variantId={id} /> : <p className="rounded-xl bg-muted px-4 py-10 text-center text-ink-3">No product found for “{raw}”.</p>)}
    </Block>
  );
}

function Detail({variantId}: {variantId: string}) {
  const {warehouseId} = useDashScope();
  const can = useCan();
  const [tick, setTick] = useState(0);
  const [edit, setEdit] = useState<Threshold | null>(null);
  const [busy, setBusy] = useState(false);
  const head = useLoad(sig => S.product(variantId, {signal: sig}), [variantId]);
  const kpis = useLoad(sig => S.productKpis(variantId, warehouseId, {signal: sig}), [variantId, warehouseId]);
  const batches = useLoad(sig => S.productBatches(variantId, warehouseId, {signal: sig}), [variantId, warehouseId]);
  const counts = useLoad(sig => S.counts(variantId, warehouseId, 20, {signal: sig}), [variantId, warehouseId]);
  const threshold = useLoad(sig => (warehouseId ? S.threshold(warehouseId, variantId, {signal: sig}) : Promise.resolve(null)), [variantId, warehouseId, tick]);
  const p = head.data;
  const k = kpis.data;
  const accounting = k && k.unposted !== undefined ? k.onHand - k.unposted : undefined;
  const download = async () => {
    if (!p) return;
    setBusy(true);
    try {
      saveFile(await S.recordsCsv({q: p.sku, warehouseId}), `physical-stock-${p.sku}.csv`);
    } catch (e) {
      toast.error('Download failed', errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rise space-y-5">
      <InvHeader
        crumbs={[{label: 'Inventory Management', href: '/in-stock'}, {label: 'Physical Stock', href: '/in-stock/physical'}, {label: 'Physical Stock Detail'}]}
        title="03.03 Physical Stock Detail"
        subtitle={
          <>
            Item-wise physical stock, location, batch and count information.{' '}
            <span className="text-ink-3">{p ? `· ${p.name} (${p.sku})` : ''}</span>
          </>
        }
        actions={
          <>
            {can('counts.count') || can('counts.manage') ? (
              <Link href="/in-stock/cycle-count/scan" aria-label="Scan & count" className={iconBtn}>
                <ScanLine size={17} />
              </Link>
            ) : null}
            <button type="button" aria-label="Download stock detail" onClick={download} disabled={busy || !p} className={iconBtn}>
              <Download size={17} />
            </button>
            <Link href={productHref(variantId)} className="inline-flex h-10 items-center rounded-xl border border-line bg-surface px-4 text-[0.88rem] font-semibold shadow-card hover:border-brand">
              Product stock details
            </Link>
          </>
        }
      />
      <InvTabs />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <InvKpi label="Physical Stock" value={kpis.status === 'loading' ? '…' : nf(k?.onHand)} unit={p?.packLabel ?? 'Packs'} tone="orange" hint={k?.asOf ? `As of ${timeText(k.asOf)}` : undefined} />
        <InvKpi label="Accounting Stock" value={kpis.status === 'loading' ? '…' : nf(accounting)} unit={p?.packLabel ?? 'Packs'} tone="blue" hint="Physical − received without a posted GRN" />
        <InvKpi label="Variance (GRN pending)" value={kpis.status === 'loading' ? '…' : nf(k?.unposted)} tone="amber" />
        <InvKpi label="Available" value={kpis.status === 'loading' ? '…' : nf(k?.available)} tone="green" hint={p ? `${p.brand.name ?? '—'} · ${p.category.name ?? '—'}` : undefined} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <InvCard title="Stock Breakdown (Physical)">
          <Block s={kpis} h="h-40">
            {t => (
              <div>
                {(
                  [
                    ['Available', t.available],
                    ['Reserved / picked / packed', t.reserved],
                    ['QC hold', t.qcHold],
                    ['Quarantined', t.quarantined],
                    ['Damaged', t.damaged],
                    ['Expired', t.expired],
                    ['Returned', t.returned],
                  ] as const
                ).map(([kk, n]) => (
                  <KV key={kk} k={kk} v={nf(n)} className="border-b border-line last:border-0" />
                ))}
              </div>
            )}
          </Block>
        </InvCard>
        <InvCard
          title="Thresholds"
          action={
            threshold.data && can('warehouse.configure') ? (
              <button type="button" onClick={() => setEdit(threshold.data ?? null)} className="inline-flex items-center gap-1 text-[0.84rem] font-semibold text-brand">
                <Pencil size={14} /> Edit
              </button>
            ) : null
          }>
          {!warehouseId ? (
            <p className="text-[0.86rem] text-ink-3">Pick a warehouse in the header to see its minimum, safety and target stock.</p>
          ) : (
            <Block s={threshold} h="h-32">
              {t =>
                t ? (
                  <div>
                    <KV k="Minimum (reorder level)" v={nf(t.reorderLevel)} className="border-b border-line" />
                    <KV k="Safety stock" v={nf(t.safetyStock)} className="border-b border-line" />
                    <KV k="Target stock" v={nf(t.targetStock)} className="border-b border-line" />
                    <KV k="Last changed" v={t.updatedAt ? timeText(t.updatedAt) : 'Never set'} />
                  </div>
                ) : null
              }
            </Block>
          )}
        </InvCard>
        <InvCard title="Warehouse Location" action={<Link href="/in-stock/locations" aria-label="Open storage locations" className="text-brand"><MapPin size={16} /></Link>}>
          <Block s={batches} h="h-32">
            {bs => {
              const bins = bs.flatMap(b => b.bins.map(x => ({...x, wh: b.warehouse.code ?? b.warehouse.name, batchNo: b.batchNo}))).sort((a, b) => b.qty - a.qty).slice(0, 6);
              return bins.length ? (
                <div>
                  {bins.map(x => (
                    <KV key={`${x.id}${x.batchNo}`} k={<Link href={`/storage/bin/${x.id}`} className="font-mono hover:text-brand">{`${x.wh} › ${x.code ?? '—'}`}</Link>} v={`${nf(x.qty)} · ${x.batchNo}`} className="border-b border-line last:border-0" />
                  ))}
                </div>
              ) : (
                <p className="text-[0.86rem] text-ink-3">Not stored in any bin.</p>
              );
            }}
          </Block>
        </InvCard>
      </div>

      <InvCard title="QC Information" note="(by batch, FEFO order)">
        <Block s={batches} h="h-40">
          {bs => (
            <InvTable head={['Batch No.', 'Warehouse', 'Mfg. Date', 'Expiry Date', `Qty (${p?.packLabel ?? 'packs'})`, 'Available', 'Status', '']}>
              {bs.map(b => (
                <tr key={`${b.batchId}${b.warehouse.id}`}>
                  <Td className="font-mono text-[0.84rem]">{b.batchNo}</Td>
                  <Td>{b.warehouse.code ?? b.warehouse.name}</Td>
                  <Td>{b.mfgDate ?? '—'}</Td>
                  <Td>{b.expiryDate ?? (b.isOpening ? 'Opening stock' : '—')}</Td>
                  <Td className="font-semibold">{nf(b.onHand)}</Td>
                  <Td>{nf(b.available)}</Td>
                  <Td>
                    <Pill tone={QC_TONE[b.quality.status]}>{b.quality.label}</Pill>
                  </Td>
                  <Td>
                    <Link href={`${recordHref(b.batchId)}?tab=quality`} className="font-semibold text-brand hover:underline">
                      QC report
                    </Link>
                  </Td>
                </tr>
              ))}
              {!bs.length ? (
                <tr>
                  <Td className="py-8 text-center text-ink-3">No batches in stock.</Td>
                </tr>
              ) : null}
            </InvTable>
          )}
        </Block>
      </InvCard>

      <InvCard title="Count History">
        <Block s={counts} h="h-32">
          {cs => (
            <InvTable head={['Count No.', 'Count Date', 'Count Type', 'System', 'Counted', 'Variance', 'By']}>
              {cs.map(c => (
                <tr key={c.countId}>
                  <Td className="font-mono text-[0.84rem]">{c.countNo}</Td>
                  <Td>{timeText(c.countedAt)}</Td>
                  <Td>{label(c.countType)}</Td>
                  <Td>{nf(c.systemQty)}</Td>
                  <Td className="font-semibold">{nf(c.countedQty)}</Td>
                  <Td className={c.variance < 0 ? 'text-red' : c.variance > 0 ? 'text-green' : undefined}>{c.variance > 0 ? `+${nf(c.variance)}` : nf(c.variance)}</Td>
                  <Td>{c.countedBy?.name ?? '—'}</Td>
                </tr>
              ))}
              {!cs.length ? (
                <tr>
                  <Td className="py-8 text-center text-ink-3">This SKU has not been counted yet.</Td>
                </tr>
              ) : null}
            </InvTable>
          )}
        </Block>
      </InvCard>

      {edit && warehouseId ? <ThresholdModal t={edit} warehouseId={warehouseId} variantId={variantId} onClose={() => setEdit(null)} onDone={() => (setEdit(null), setTick(x => x + 1))} /> : null}
    </div>
  );
}

function ThresholdModal({t, warehouseId, variantId, onClose, onDone}: {t: Threshold; warehouseId: string; variantId: string; onClose: () => void; onDone: () => void}) {
  const [f, setF] = useState({reorderLevel: String(t.reorderLevel), safetyStock: String(t.safetyStock), targetStock: String(t.targetStock)});
  const write = useWrite();
  const save = async () => {
    const body = {reorderLevel: Number(f.reorderLevel), safetyStock: Number(f.safetyStock), targetStock: Number(f.targetStock)};
    if (Object.values(body).some(n => !Number.isInteger(n) || n < 0)) return write.setFieldErrors({form: 'Enter whole numbers, 0 or more.'});
    if (body.targetStock !== 0 && body.targetStock < body.reorderLevel) return write.setFieldErrors({targetStock: 'Target must be 0 or at least the minimum.'});
    const r = await write.run(key => S.setThreshold(warehouseId, variantId, body, key), {success: 'Thresholds saved'});
    if (r) onDone();
  };
  const field = (k: keyof typeof f, l: string) => (
    <FlowField label={l} required>
      <input inputMode="numeric" value={f[k]} onChange={e => setF({...f, [k]: e.target.value.replace(/\D/g, '')})} className={fieldCls} aria-label={l} />
    </FlowField>
  );
  return (
    <FieldModal open title="Edit thresholds" sub="Minimum drives low-stock alerts; target drives restock suggestions." primary="Save" onPrimary={save} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')}>
      {field('reorderLevel', 'Minimum (reorder level)')}
      {field('safetyStock', 'Safety stock')}
      {field('targetStock', 'Target stock')}
    </FieldModal>
  );
}
