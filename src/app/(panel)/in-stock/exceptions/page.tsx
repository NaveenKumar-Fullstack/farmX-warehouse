'use client';
import Link from 'next/link';
import {useEffect, useState} from 'react';
import {AlertTriangle, Plus, Search} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, label, nf, pctText, timeText, useDashScope} from '@/components/dashboard/useDash';
import {useWrite} from '@/components/dashboard/useWrite';
import {FieldModal, FlowField, fieldCls} from '@/components/gate/FieldModal';
import {PageNav} from '@/components/stock/PageNav';
import {StatTile, StockHeader, StockTabs, productHref, recordHref} from '@/components/stock/StockShell';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {Button} from '@/components/ui/primitives';
import {cn} from '@/lib/hooks';
import {EX_STATUSES, SEVERITIES, STOCK_EXCEPTION_TYPES, exceptionRepository as X, type ExFilter, type StockExType} from '@/repositories/ledger.repository';
import {stockRepository as S, type ProductRow} from '@/repositories/stock.repository';
import {useCan} from '@/store/shell';

const SEV_CLS: Record<string, string> = {CRITICAL: 'bg-red text-white', HIGH: 'bg-red-soft text-red', MEDIUM: 'bg-amber-soft text-amber', LOW: 'bg-muted text-ink-2'};
const ST_CLS: Record<string, string> = {OPEN: 'bg-orange-soft text-brand', IN_REVIEW: 'bg-blue-soft text-blue', PENDING_APPROVAL: 'bg-amber-soft text-amber', RESOLVED: 'bg-green-soft text-green', CLOSED: 'bg-muted text-ink-2', CANCELLED: 'bg-muted text-ink-3'};
const sel = 'h-10 rounded-lg border border-line bg-surface px-2.5 text-[0.86rem]';

/** Stock Exceptions: the exceptions register (fulfilment/exceptions, needs fulfilment.view) with KPI tabs, filters, detail and Raise. */
export default function StockExceptionsPage() {
  const can = useCan();
  const {warehouseId} = useDashScope();
  const [f, setF] = useState<ExFilter>({});
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [tick, setTick] = useState(0);
  const [view, setView] = useState<string | null>(null);
  const [raise, setRaise] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setF(x => ({...x, q: q.trim() || undefined})), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => setPage(1), [f, warehouseId]);
  const allowed = can('fulfilment.view');
  const kpis = useLoad(sig => (allowed ? X.kpis(warehouseId, {signal: sig}) : Promise.resolve(null)), [warehouseId, tick, allowed]);
  const res = useLoad(sig => (allowed ? X.list({...f, warehouseId}, page, limit, {signal: sig}) : Promise.resolve(null)), [JSON.stringify(f), warehouseId, page, limit, tick, allowed]);
  const k = kpis.data;
  const v = (n: number | undefined) => (kpis.status === 'loading' ? '…' : nf(n));
  const pickTab = (key: string) => setF(x => ({...x, status: (EX_STATUSES as readonly string[]).includes(key) ? key : undefined, type: (STOCK_EXCEPTION_TYPES as readonly string[]).includes(key) ? key : undefined}));
  const activeTab = f.status ?? f.type ?? 'ALL';

  return (
    <div className="rise space-y-5">
      <StockHeader
        crumb="Stock Exceptions"
        title="Stock Exceptions"
        badge="W4.12"
        subtitle="Damage, quality, temperature, scan and ownership issues raised against stock."
        action={
          can('inventory.exception_raise') ? (
            <Button onClick={() => setRaise(true)}>
              <Plus size={16} /> Raise exception
            </Button>
          ) : null
        }
      />
      <StockTabs />
      {!allowed ? (
        <p className="rounded-2xl border border-line bg-surface px-5 py-10 text-center text-ink-2 shadow-card">The exceptions register needs the “View fulfilment” permission. You can still raise an exception if your role allows it.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <StatTile label="Open" value={v(k?.open)} hint="Not yet resolved" color="orange" />
            <StatTile label="Critical" value={v(k?.critical)} hint="Severity critical" color="red" />
            <StatTile label="Overdue" value={v(k?.overdue)} hint="Past SLA" color="red" />
            <StatTile label="Pending approval" value={v(k?.pendingApproval)} hint="Awaiting a decision" color="blue" />
            <StatTile label="Resolved within SLA" value={kpis.status === 'loading' ? '…' : pctText(k?.resolvedWithinSlaPct)} hint={k?.asOf ? `As of ${timeText(k.asOf)}` : ''} color="green" />
          </div>

          <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
              <div role="tablist" className="no-scrollbar flex flex-1 gap-1 overflow-x-auto">
                {[{key: 'ALL', label: 'All', count: undefined as number | undefined}, ...(k?.tabs ?? [])].map(t => (
                  <button key={t.key} role="tab" aria-selected={activeTab === t.key} onClick={() => pickTab(t.key)} className={cn('shrink-0 rounded-lg px-3.5 py-2 text-[0.88rem] font-medium', activeTab === t.key ? 'brand-gradient text-white' : 'text-ink-2 hover:bg-muted')}>
                    {t.label}
                    {t.count !== undefined ? <span className="ml-1.5 opacity-75">{nf(t.count)}</span> : null}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 px-4 py-3">
              <label className="flex h-10 min-w-[240px] flex-1 items-center gap-2 rounded-lg border border-line px-3 sm:max-w-sm">
                <Search size={15} className="text-ink-3" />
                <input value={q} onChange={e => setQ(e.target.value)} placeholder="Exception no., SKU, title" aria-label="Search exceptions" className="min-w-0 flex-1 bg-transparent text-[0.88rem] outline-none" />
              </label>
              <select value={f.type ?? ''} onChange={e => setF({...f, type: e.target.value || undefined})} aria-label="Type" className={sel}>
                <option value="">All types</option>
                {STOCK_EXCEPTION_TYPES.map(t => (
                  <option key={t} value={t}>
                    {label(t)}
                  </option>
                ))}
              </select>
              <select value={f.status ?? ''} onChange={e => setF({...f, status: e.target.value || undefined})} aria-label="Status" className={sel}>
                <option value="">All statuses</option>
                {EX_STATUSES.map(s => (
                  <option key={s} value={s}>
                    {label(s)}
                  </option>
                ))}
              </select>
              <select value={f.severity ?? ''} onChange={e => setF({...f, severity: e.target.value || undefined})} aria-label="Severity" className={sel}>
                <option value="">Any severity</option>
                {SEVERITIES.map(s => (
                  <option key={s} value={s}>
                    {label(s)}
                  </option>
                ))}
              </select>
            </div>
            <Block s={res} h="h-64" className="m-4">
              {d =>
                d ? (
                  <>
                    <div className="thin-scroll overflow-x-auto">
                      <table className="w-full min-w-[980px] text-left text-[0.9rem]">
                        <thead className="bg-surface-2 text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2 uppercase">
                          <tr>
                            {['Exception', 'Type', 'Product', 'Warehouse / location', 'Impacted', 'Severity', 'Status', 'SLA', ''].map(x => (
                              <th key={x} className="px-3 py-3.5">
                                {x}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {d.items.map(e => (
                            <tr key={e.id} className="hover:bg-surface-2">
                              <td className="px-3 py-3">
                                <p className="font-mono text-[0.84rem] font-semibold">{e.exNo}</p>
                                <p className="max-w-[240px] truncate text-[0.8rem] text-ink-2">{e.title}</p>
                              </td>
                              <td className="px-3 py-3">{e.typeLabel}</td>
                              <td className="px-3 py-3">
                                {e.variantId ? (
                                  <Link href={productHref(e.variantId)} className="hover:text-brand">
                                    {e.productName ?? e.sku}
                                  </Link>
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td className="px-3 py-3">
                                {e.warehouse.code ?? e.warehouse.name}
                                {e.reportedLocation ? <span className="text-ink-3"> · {e.reportedLocation}</span> : null}
                              </td>
                              <td className="px-3 py-3">{nf(e.impactedQty)}</td>
                              <td className="px-3 py-3">
                                <span className={cn('rounded px-1.5 py-0.5 text-[0.74rem] font-semibold', SEV_CLS[e.severity])}>{label(e.severity)}</span>
                              </td>
                              <td className="px-3 py-3">
                                <span className={cn('rounded px-1.5 py-0.5 text-[0.74rem] font-semibold', ST_CLS[e.status])}>{label(e.status)}</span>
                              </td>
                              <td className={cn('px-3 py-3 text-[0.84rem]', e.overdue && 'font-semibold text-red')}>{e.slaDueAt ? `${e.overdue ? 'Overdue · ' : ''}${timeText(e.slaDueAt)}` : '—'}</td>
                              <td className="px-3 py-3">
                                <button type="button" onClick={() => setView(e.id)} className="font-semibold text-brand hover:underline">
                                  View
                                </button>
                              </td>
                            </tr>
                          ))}
                          {!d.items.length ? (
                            <tr>
                              <td colSpan={9} className="py-14 text-center text-ink-2">
                                No exceptions here.
                              </td>
                            </tr>
                          ) : null}
                        </tbody>
                      </table>
                    </div>
                    <PageNav meta={d.meta} page={page} limit={limit} rows={d.items.length} onPage={setPage} onLimit={setLimit} />
                  </>
                ) : null
              }
            </Block>
          </section>
        </>
      )}
      <ExceptionDetailModal id={view} onClose={() => setView(null)} />
      {raise ? <RaiseModal onClose={() => setRaise(false)} onDone={() => (setRaise(false), setTick(t => t + 1))} /> : null}
    </div>
  );
}

function ExceptionDetailModal({id, onClose}: {id: string | null; onClose: () => void}) {
  return (
    <Modal open={!!id} onClose={onClose} label="Exception" className="max-w-lg p-6">
      {id ? <ExBody id={id} onClose={onClose} /> : null}
    </Modal>
  );
}
function ExBody({id, onClose}: {id: string; onClose: () => void}) {
  const res = useLoad(sig => X.get(id, {signal: sig}), [id]);
  return (
    <Block s={res} h="h-60">
      {e => (
        <>
          <div className="flex items-start gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-red-soft text-red">
              <AlertTriangle size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[1.15rem] font-semibold">{e.exNo}</p>
              <p className="text-[0.86rem] text-ink-2">{e.title}</p>
            </div>
            <ModalClose onClick={onClose} />
          </div>
          <dl className="mt-4 space-y-2 text-[0.86rem]">
            {(
              [
                ['Type', `${e.typeLabel}${e.cause ? ` · ${e.cause}` : ''}`],
                ['Severity / status', `${label(e.severity)} · ${label(e.status)}`],
                ['Product', e.productName ?? e.sku ?? '—'],
                ['Quantity', `impacted ${nf(e.impactedQty)} · required ${nf(e.requiredQty)} · available ${nf(e.availableQty)}`],
                ['Location', `${e.warehouse.name ?? e.warehouse.code ?? '—'}${e.reportedLocation ? ` · ${e.reportedLocation}` : ''}`],
                ['Raised', timeText(e.createdAt)],
                ['SLA', e.slaDueAt ? `${timeText(e.slaDueAt)}${e.slaMinutesLeft !== null ? ` · ${e.slaMinutesLeft} min left` : ''}` : '—'],
                ['Resolved', e.resolvedAt ? timeText(e.resolvedAt) : '—'],
                ['Root cause', e.investigation?.rootCauseCode ? label(e.investigation.rootCauseCode) : '—'],
                ['Corrective action', e.investigation?.correctiveAction ?? '—'],
              ] as const
            ).map(([kk, v]) => (
              <div key={kk} className="flex justify-between gap-3 border-b border-line pb-1.5">
                <dt className="text-ink-2">{kk}</dt>
                <dd className="text-right font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          {e.links.length ? (
            <p className="mt-3 text-[0.82rem] text-ink-2">
              Linked: {e.links.map(l => l.label ?? `${label(l.refType)} ${l.refId.slice(0, 8)}`).join(' · ')}
            </p>
          ) : null}
          <div className="mt-5 flex justify-end gap-2">
            {e.batchId ? (
              <Button variant="outline" href={recordHref(e.batchId)}>
                Open batch
              </Button>
            ) : null}
            <Button href={`/fulfilment/exceptions?q=${encodeURIComponent(e.exNo)}`}>Work it in fulfilment</Button>
          </div>
        </>
      )}
    </Block>
  );
}

function RaiseModal({onClose, onDone}: {onClose: () => void; onDone: () => void}) {
  const {warehouseId} = useDashScope();
  const [type, setType] = useState<StockExType>('DAMAGE');
  const [severity, setSeverity] = useState<string>('MEDIUM');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [product, setProduct] = useState<ProductRow | null>(null);
  const [qty, setQty] = useState('');
  const [loc, setLoc] = useState('');
  const write = useWrite();
  const found = useLoad(sig => (text.trim().length >= 2 && !product ? S.search(text.trim(), warehouseId, {signal: sig}) : Promise.resolve([] as ProductRow[])), [text, product, warehouseId]);
  const save = async () => {
    const errs: Record<string, string> = {};
    if (!warehouseId) errs.warehouseId = 'Pick a warehouse in the header.';
    if (title.trim().length < 5) errs.title = 'Describe the issue (5+ characters).';
    if (qty && Number(qty) < 1) errs.qty = 'Quantity must be 1 or more.';
    if (Object.keys(errs).length) return write.setFieldErrors(errs);
    const r = await write.run(
      key => X.raise({type, severity, warehouseId: warehouseId!, variantId: product?.variantId, impactedQty: qty ? Number(qty) : undefined, reportedLocation: loc.trim() || undefined, title: title.trim()}, key),
      {success: 'Exception raised'},
    );
    if (r) onDone();
  };
  return (
    <FieldModal open title="Raise stock exception" sub="Goes to the exceptions register with an SLA by severity." primary="Raise exception" onPrimary={save} onClose={onClose} busy={write.busy} error={Object.values(write.fieldErrors).join(' · ')} tone="red">
      <FlowField label="Type" required>
        <select value={type} onChange={e => setType(e.target.value as StockExType)} className={fieldCls} aria-label="Type">
          {STOCK_EXCEPTION_TYPES.map(t => (
            <option key={t} value={t}>
              {label(t)}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="Severity">
        <select value={severity} onChange={e => setSeverity(e.target.value)} className={fieldCls} aria-label="Severity">
          {SEVERITIES.map(s => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
      </FlowField>
      <FlowField label="What happened" required>
        <input value={title} onChange={e => setTitle(e.target.value.slice(0, 200))} className={fieldCls} aria-label="What happened" />
      </FlowField>
      <FlowField label="Product">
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
            <input value={text} onChange={e => setText(e.target.value)} placeholder="Optional · SKU or name" className={fieldCls} aria-label="Product" />
            {(found.data ?? []).length ? (
              <ul className="mt-1 max-h-40 overflow-y-auto rounded-lg border border-line">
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
      <FlowField label="Impacted quantity">
        <input inputMode="numeric" value={qty} onChange={e => setQty(e.target.value.replace(/\D/g, ''))} className={fieldCls} aria-label="Impacted quantity" />
      </FlowField>
      <FlowField label="Location">
        <input value={loc} onChange={e => setLoc(e.target.value.slice(0, 120))} placeholder="Bin or area" className={fieldCls} aria-label="Location" />
      </FlowField>
    </FieldModal>
  );
}
