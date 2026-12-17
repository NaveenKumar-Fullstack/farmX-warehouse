'use client';
import {useEffect, useState} from 'react';
import {Barcode, Loader2, PackagePlus, Pencil, Search, X} from 'lucide-react';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {Block, nf, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {QrDialog, QrHeader, QrTabs, qrBtn, qrCard, qrPrimary} from '@/components/qr/QrParts';
import {Pager} from '@/components/ui/ApiStates';
import {Badge} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {commandRepository, type ProductHit} from '@/repositories/command.repository';
import {qrRepository as Q, type BarcodeMap} from '@/repositories/qr.repository';
import {toast} from '@/store';
import {useCan} from '@/store/shell';

const field = 'h-10 w-full rounded-lg border border-line bg-surface px-3 text-[0.88rem] outline-none focus:border-[#d9480f]';
type Status = 'ACTIVE' | 'RETIRED';

/** Figma W7.08 "Vendor Barcode / GS1 Mapping" on labels/barcode-maps. Vendor barcodes / GTINs resolve to a FarmX SKU at scan time. */
export default function Gs1Page() {
  const can = useCan();
  const manage = can('labels.manage');
  const [tab, setTab] = useState<Status>('ACTIVE');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<BarcodeMap[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [tick, setTick] = useState(0);
  const [form, setForm] = useState<BarcodeMap | 'new' | null>(null);
  const [retire, setRetire] = useState<BarcodeMap | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim().length >= 2 ? q.trim() : ''), 300);
    return () => clearTimeout(t);
  }, [q]);
  const f = {status: tab, ...(query ? {q: query} : {})};
  const res = useLoad(
    async sig => {
      const p = await Q.maps(f, undefined, {signal: sig});
      setRows(p.items);
      setCursor(p.meta.nextCursor ?? null);
      return p;
    },
    [tab, query, tick],
  );
  const loadMore = async () => {
    if (!cursor) return;
    setMore(true);
    try {
      const p = await Q.maps(f, cursor);
      setRows(r => [...r, ...p.items]);
      setCursor(p.meta.nextCursor ?? null);
    } catch (e) {
      toast.error('Could not load more', errorMessage(e));
    } finally {
      setMore(false);
    }
  };
  const reload = () => setTick(t => t + 1);

  return (
    <div className="rise space-y-5">
      <QrHeader icon={Barcode} title="Vendor Barcode / GS1 Mapping" crumb="Barcode / GS1 Mapping" subtitle="Map vendor barcodes and GTINs to a FarmX SKU so scans resolve to the right product.">
        {manage ? (
          <button onClick={() => setForm('new')} className={qrPrimary}>
            <PackagePlus size={16} /> Add mapping
          </button>
        ) : null}
      </QrHeader>
      <section className={cn(qrCard, 'space-y-4 p-4')}>
        <div className="flex flex-wrap items-center gap-3">
          <QrTabs<Status>
            tabs={[
              {id: 'ACTIVE', label: 'Active'},
              {id: 'RETIRED', label: 'Retired'},
            ]}
            value={tab}
            onChange={setTab}
          />
          <span className="flex-1" />
          <label className="flex h-10 min-w-0 flex-[0_1_340px] items-center gap-2 rounded-lg border border-line px-3 focus-within:border-[#d9480f]">
            <Search size={16} className="text-ink-3" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search barcode, SKU or product..." aria-label="Search mappings" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
          </label>
        </div>
        <Block s={res} h="h-60">
          {() => (
            <div className="thin-scroll overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[860px] text-left text-[0.88rem]">
                <thead className="bg-surface-2 font-semibold">
                  <tr>
                    {['Vendor barcode', 'GTIN', 'FarmX SKU', 'Product', 'Vendor', tab === 'ACTIVE' ? 'Since' : 'Retired', 'Status', ''].map(h => (
                      <th key={h} className="px-3 py-3">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map(m => (
                    <tr key={m.id}>
                      <td className="px-3 py-3 font-mono">{m.vendorBarcode}</td>
                      <td className="px-3 py-3 font-mono text-[0.82rem]">{m.variant.gtin ?? '—'}</td>
                      <td className="px-3 py-3 font-mono text-[0.82rem]">{m.variant.sku ?? '—'}</td>
                      <td className="px-3 py-3">
                        {m.variant.name ?? '—'}
                        {m.note ? <span className="block text-[0.76rem] text-ink-3">{m.note}</span> : null}
                      </td>
                      <td className="px-3 py-3">{m.vendor?.name ?? '—'}</td>
                      <td className="px-3 py-3 text-[0.82rem]">{timeText(m.retiredAt ?? m.createdAt)}</td>
                      <td className="px-3 py-3">
                        <Badge tone={m.status === 'ACTIVE' ? 'green' : 'grey'}>{m.status === 'ACTIVE' ? 'Active' : 'Retired'}</Badge>
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        {manage && m.status === 'ACTIVE' ? (
                          <>
                            <button onClick={() => setForm(m)} aria-label={`Edit ${m.vendorBarcode}`} className="inline-grid size-8 place-items-center rounded-md hover:bg-muted">
                              <Pencil size={15} />
                            </button>
                            <button onClick={() => setRetire(m)} aria-label={`Retire ${m.vendorBarcode}`} className="inline-grid size-8 place-items-center rounded-md text-red hover:bg-red-soft">
                              <X size={15} />
                            </button>
                          </>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                  {!rows.length ? (
                    <tr>
                      <td colSpan={8} className="px-3 py-10 text-center text-ink-3">
                        {query ? 'Nothing matches.' : tab === 'ACTIVE' ? 'No active mappings yet.' : 'No retired mappings.'}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          )}
        </Block>
        <Pager meta={{nextCursor: cursor}} page={1} limit={20} onLoadMore={loadMore} loading={more} rowsShown={rows.length} />
      </section>
      {form ? <MapForm m={form === 'new' ? null : form} onClose={() => setForm(null)} onSaved={() => (setForm(null), reload())} reload={reload} /> : null}
      {retire ? <RetireDialog m={retire} onClose={() => setRetire(null)} onDone={() => (setRetire(null), reload())} reload={reload} /> : null}
    </div>
  );
}

function MapForm({m, onClose, onSaved, reload}: {m: BarcodeMap | null; onClose: () => void; onSaved: () => void; reload: () => void}) {
  const {warehouseId} = useDashScope();
  const [barcode, setBarcode] = useState(m?.vendorBarcode ?? '');
  const [variant, setVariant] = useState<Pick<ProductHit, 'variantId' | 'sku' | 'name'> | null>(m ? {variantId: m.variant.variantId, sku: m.variant.sku, name: m.variant.name ?? m.variant.variantId} : null);
  const [note, setNote] = useState(m?.note ?? '');
  const [find, setFind] = useState('');
  const [hits, setHits] = useState<ProductHit[]>([]);
  const write = useWrite();
  useEffect(() => {
    if (find.trim().length < 2) return setHits([]);
    const c = new AbortController();
    const t = setTimeout(() => {
      commandRepository
        .searchProducts(warehouseId, find.trim(), {signal: c.signal})
        .then(setHits)
        .catch(() => setHits([]));
    }, 300);
    return () => (clearTimeout(t), c.abort());
  }, [find, warehouseId]);
  const save = async () => {
    if (!variant) return write.setFieldErrors({variantId: 'Pick a FarmX product.'});
    if (!m && !barcode.trim()) return write.setFieldErrors({vendorBarcode: 'Enter the vendor barcode.'});
    const r = await write.run(
      key => (m ? Q.updateMap(m.id, {expectedVersion: m.version, variantId: variant.variantId, note: note.trim() || null}, key) : Q.createMap({vendorBarcode: barcode.trim(), variantId: variant.variantId, note: note.trim() || null}, key)),
      {success: m ? 'Mapping updated' : 'Mapping added', reload},
    );
    if (r) onSaved();
  };
  const err = write.fieldErrors;
  return (
    <QrDialog
      open
      onClose={onClose}
      icon={Barcode}
      tone="orange"
      title={m ? `Edit ${m.vendorBarcode}` : 'Add barcode mapping'}
      actions={
        <>
          <button onClick={onClose} className={qrBtn}>
            Cancel
          </button>
          <button onClick={save} disabled={write.busy} className={qrPrimary}>
            {write.busy ? <Loader2 size={15} className="animate-spin" /> : null} Save
          </button>
        </>
      }>
      <div className="space-y-3 text-ink">
        <label className="block text-[0.82rem] text-ink-2">
          Vendor barcode / GTIN
          <input value={barcode} onChange={e => setBarcode(e.target.value)} disabled={!!m} className={cn(field, 'mt-1 font-mono')} />
          {err.vendorBarcode ? <span className="text-red">{err.vendorBarcode}</span> : null}
        </label>
        <div className="text-[0.82rem] text-ink-2">
          FarmX product
          {variant ? (
            <p className="mt-1 flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 text-[0.88rem] text-ink">
              <span className="min-w-0 flex-1">
                {variant.name} <span className="font-mono text-[0.76rem] text-ink-2">{variant.sku ?? ''}</span>
              </span>
              <button onClick={() => setVariant(null)} aria-label="Change product" className="text-ink-3 hover:text-red">
                <X size={14} />
              </button>
            </p>
          ) : (
            <>
              <input value={find} onChange={e => setFind(e.target.value)} placeholder="Search SKU or product" className={cn(field, 'mt-1')} />
              {hits.length ? (
                <ul className="mt-1 max-h-40 overflow-y-auto rounded-lg border border-line">
                  {hits.map(h => (
                    <li key={h.variantId}>
                      <button onClick={() => (setVariant(h), setFind(''))} className="w-full px-3 py-2 text-left text-[0.86rem] text-ink hover:bg-muted">
                        {h.name} <span className="font-mono text-[0.74rem] text-ink-2">{h.sku ?? ''}</span>
                        <span className="float-right text-[0.74rem] text-ink-3">{nf(h.available)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          )}
          {err.variantId ? <span className="text-red">{err.variantId}</span> : null}
        </div>
        <label className="block text-[0.82rem] text-ink-2">
          Note
          <input value={note} onChange={e => setNote(e.target.value)} className={cn(field, 'mt-1')} />
        </label>
      </div>
    </QrDialog>
  );
}

function RetireDialog({m, onClose, onDone, reload}: {m: BarcodeMap; onClose: () => void; onDone: () => void; reload: () => void}) {
  const [reason, setReason] = useState('');
  const write = useWrite();
  const go = async () => {
    if (reason.trim().length < 3) return write.setFieldErrors({reason: 'Give a reason.'});
    const r = await write.run(key => Q.retireMap(m.id, {expectedVersion: m.version, reason: reason.trim()}, key), {success: 'Mapping retired', reload});
    if (r) onDone();
  };
  return (
    <QrDialog
      open
      onClose={onClose}
      icon={X}
      tone="red"
      title={`Retire ${m.vendorBarcode}?`}
      actions={
        <>
          <button onClick={onClose} className={qrBtn}>
            Keep
          </button>
          <button onClick={go} disabled={write.busy} className={qrPrimary}>
            Retire
          </button>
        </>
      }>
      <p>Scans of this barcode will no longer resolve to {m.variant.name ?? 'the product'}.</p>
      <input value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason" aria-label="Reason" className={cn(field, 'mt-3')} />
      {write.fieldErrors.reason ? <p className="mt-1 text-[0.82rem] text-red">{write.fieldErrors.reason}</p> : null}
    </QrDialog>
  );
}
