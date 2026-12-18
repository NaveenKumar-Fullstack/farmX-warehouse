'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useMemo, useState, type ReactNode} from 'react';
import {ArrowRight, ChevronLeft, ChevronRight, Download, Eye, ScanQrCode, Search, SlidersHorizontal, Trash2, Truck} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {IconBtn} from '@/components/gate/GateParts';
import {FormModal} from '@/components/inbound/GateKit';
import {ApiErrorState, EmptyState, PageSkeleton, pageNumbers} from '@/components/ui/ApiStates';
import {PageHead} from '@/components/ui/PageHead';
import {cn, fmt} from '@/lib/hooks';
import {exportTabOf, lastDays, manifestCounts, showBackendError, manifestFilter, receivingGrnRepository as repo, toManifestRow, type ManifestRow, type ManifestTab} from '@/repositories/receiving-grn.repository';
import {toast, useScope} from '@/store';
import {useCan} from '@/store/shell';
import {StepStrip} from './RecvKit';

export type {ManifestRow, ManifestTab};
export interface BoardTab {
  id: string;
  label: (counts: Record<ManifestTab, number>) => string;
  rows: ManifestTab[];
}
export interface BoardConfig {
  title: string;
  idLabel: string;
  acceptedLabel: string;
  tabs: BoardTab[];
  initial: string;
  pageSize: number;
  status: (r: ManifestRow) => {label: string; cls: string};
  /** Button or icon actions for a row; `remove` opens the "cancel receiving" dialog (POST receiving/{id}/void). */
  action: (r: ManifestRow, go: (href: string) => void, remove: () => void) => ReactNode;
  footer: (showing: string, total: number) => ReactNode;
  strip: {title: string; body: string; steps: string[]};
  file: string;
}

const PILL = 'inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[0.88rem] font-semibold transition';
export const statusChip = (label: string, cls: string) => (
  <span className={cn('inline-flex max-w-full items-center gap-1.5 rounded-lg px-2.5 py-1 text-[0.8rem] font-semibold', cls)}>
    <span className="size-1.5 shrink-0 rounded-full bg-current" /> <span className="truncate">{label}</span>
  </span>
);
export const orangeAction = (label: string, onClick: () => void) => (
  <button onClick={onClick} className="brand-gradient inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-[0.86rem] font-semibold whitespace-nowrap text-white shadow-[0_8px_18px_-10px_var(--brand)] hover:brightness-105">
    {label} <ArrowRight size={15} />
  </button>
);

/** View + cancel icons; cancel shows only with inventory.receive (the void route's guard). */
function ViewDelete({id, onView, onDelete}: {id: string; onView: () => void; onDelete: () => void}) {
  const can = useCan();
  return (
    <span className="flex justify-center gap-2">
      <IconBtn label={`View ${id}`} onClick={onView} tone="green">
        <Eye size={17} />
      </IconBtn>
      {can('inventory.receive') ? (
        <IconBtn label={`Cancel ${id}`} onClick={onDelete} tone="red">
          <Trash2 size={16} />
        </IconBtn>
      ) : null}
    </span>
  );
}
export const viewDelete = (id: string, onView: () => void, onDelete: () => void) => <ViewDelete id={id} onView={onView} onDelete={onDelete} />;

/** Detail links in board configs point at the row's receiving (the consignment / GRN id). */
const DETAIL = /^\/(inbound\/grn|inbound\/consignments|receiving\/verify)\/([^/?#]+)/;
const linkFor = (href: string, receivingId: string) => href.replace(DETAIL, (m, base: string, seg: string) => (seg === 'create' ? m : `/${base}/${encodeURIComponent(receivingId)}`));

function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Shared "queue" layout: pill tabs, search card, wide table, pager and the step strip (GET /v1/wms/receiving). */
export function ManifestBoard({cfg}: {cfg: BoardConfig}) {
  const router = useRouter();
  const wh = useScope(s => s.warehouse);
  const warehouseId = wh && wh !== 'all' ? wh : undefined;
  const [tab, setTab] = useState(cfg.initial);
  const [q, setQ] = useState('');
  const query = useDebounced(q);
  const [vendor, setVendor] = useState<{id: string; name: string} | null>(null);
  const [filters, setFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [del, setDel] = useState<ManifestRow | null>(null);
  const [exporting, setExporting] = useState(false);
  const w = useWrite();
  const t = cfg.tabs.find(x => x.id === tab) ?? cfg.tabs[0];
  const filter = useMemo(() => ({...manifestFilter(t.rows), warehouseId, q: query.trim().length >= 2 ? query.trim() : undefined, vendorId: vendor?.id}), [t, warehouseId, query, vendor]);

  const counts = useLoad(signal => repo.counts(warehouseId, {signal}), [warehouseId]);
  const list = useLoad(signal => repo.list({...filter, page, limit: cfg.pageSize}, {signal}), [filter, page, cfg.pageSize]);
  const rows = useMemo(() => (list.data?.items ?? []).map(toManifestRow), [list.data]);
  const vendorOptions = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of list.data?.items ?? []) if (r.vendor) m.set(r.vendor.id, r.vendor.name ?? r.vendor.id);
    if (vendor) m.set(vendor.id, vendor.name);
    return [...m.entries()].map(([id, name]) => ({id, name}));
  }, [list.data, vendor]);

  if (counts.status === 'error' && !counts.data) return <ApiErrorState error={counts.error} onRetry={counts.retry} />;
  if (!counts.data || (!list.data && list.status === 'loading')) return <PageSkeleton />;
  const c = manifestCounts(counts.data);
  const total = typeof list.data?.meta.total === 'number' ? list.data.meta.total : rows.length;
  const pages = Math.max(1, Math.ceil(total / cfg.pageSize));
  const cur = Math.min(page, pages);
  const showing = rows.length ? `${(cur - 1) * cfg.pageSize + 1} - ${(cur - 1) * cfg.pageSize + rows.length}` : '0';
  const reload = () => (list.retry(), counts.retry());

  const exportCsv = async () => {
    setExporting(true);
    try {
      saveFile(await repo.exportCsv({tab: exportTabOf(filter), warehouseId, ...lastDays(30)}), cfg.file);
    } catch (e) {
      toast.error('Export failed', errorMessage(e));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHead title={cfg.title} subtitle="Every consignment from the gate handover to the GRN, live from receiving.">
        <div role="tablist" className="no-scrollbar flex max-w-full gap-2 overflow-x-auto">
          {cfg.tabs.map(x => {
            const on = x.id === tab;
            return (
              <button key={x.id} role="tab" aria-selected={on} onClick={() => (setTab(x.id), setPage(1))} className={cn(PILL, on ? 'brand-gradient text-white shadow-[0_8px_18px_-10px_var(--brand)]' : 'bg-blue-soft/70 text-ink-2 hover:text-ink')}>
                {on ? <span className="size-1.5 rounded-full bg-white" /> : null}
                {x.label(c)}
              </button>
            );
          })}
        </div>
      </PageHead>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-card">
        <label className="flex h-11 min-w-0 flex-[1_1_240px] items-center gap-3 rounded-xl bg-blue-soft/70 px-4 sm:max-w-md">
          <Search size={18} className="shrink-0 text-ink-2" />
          <input value={q} onChange={e => (setQ(e.target.value), setPage(1))} placeholder="Search RCV, GRN, PO, vehicle or vendor..." aria-label={`Search ${cfg.title}`} className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none placeholder:text-ink-3" />
        </label>
        <span className="hidden flex-1 sm:block" />
        <div className="relative">
          <button onClick={() => setFilters(f => !f)} aria-expanded={filters} className={cn('inline-flex h-10 items-center gap-2 rounded-xl bg-blue-soft/70 px-4 text-[0.88rem] font-semibold', vendor && 'text-brand')}>
            <SlidersHorizontal size={16} /> Filters {vendor ? '(1)' : ''}
          </button>
          {filters ? (
            <div className="pop-in absolute right-0 z-20 mt-2 w-[min(15rem,80vw)] rounded-2xl border border-line bg-surface p-3 shadow-pop">
              <p className="px-1 pb-2 text-[0.74rem] font-semibold tracking-wider text-ink-3 uppercase">Vendor</p>
              {vendorOptions.length ? (
                vendorOptions.map(o => (
                  <label key={o.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-[0.86rem] hover:bg-muted">
                    <input type="checkbox" checked={vendor?.id === o.id} onChange={e => (setVendor(e.target.checked ? o : null), setPage(1))} className="size-4 shrink-0 accent-[var(--brand)]" />
                    <span className="min-w-0 truncate" title={o.name}>
                      {o.name}
                    </span>
                  </label>
                ))
              ) : (
                <p className="px-2 py-2 text-[0.84rem] text-ink-3">No vendors on this page.</p>
              )}
              <div className="mt-2 flex justify-between border-t border-line px-1 pt-2">
                <button onClick={() => (setVendor(null), setPage(1))} className="text-[0.84rem] text-ink-2">
                  Clear
                </button>
                <button onClick={() => setFilters(false)} className="text-[0.84rem] font-semibold text-brand">
                  Done
                </button>
              </div>
            </div>
          ) : null}
        </div>
        <button onClick={exportCsv} disabled={exporting} title="Last 30 days, CSV" className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-soft/70 px-4 text-[0.88rem] font-semibold disabled:opacity-50">
          <Download size={16} /> {exporting ? 'Exporting…' : 'Export'}
        </button>
      </div>

      <section className="rise min-w-0 overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        {list.status === 'error' ? (
          <ApiErrorState error={list.error} onRetry={list.retry} className="border-0 shadow-none" />
        ) : rows.length ? (
          <div className={cn('thin-scroll overflow-x-auto', list.status === 'loading' && 'opacity-60')}>
            <table className="w-full min-w-[960px] text-left text-[0.9rem]">
              <thead className="bg-table-head text-[0.74rem] font-semibold tracking-[0.05em] whitespace-nowrap text-ink-2 uppercase">
                <tr>
                  <th className="px-4 py-5">{cfg.idLabel}</th>
                  <th className="px-4 py-5">Vendor</th>
                  <th className="px-4 py-5">PO Number</th>
                  <th className="px-4 py-5 text-center">Expected Qty</th>
                  <th className="px-4 py-5 text-center">{cfg.acceptedLabel}</th>
                  <th className="px-4 py-5 text-center">Rejected Qty</th>
                  <th className="px-4 py-5 text-center">Status</th>
                  <th className="px-4 py-5 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(r => {
                  const s = cfg.status(r);
                  return (
                    <tr key={r.receivingId} className="rise transition hover:bg-surface-2">
                      <td className="px-4 py-5">
                        <span className="flex items-center gap-2 font-bold whitespace-nowrap">
                          <Truck size={17} className="shrink-0 text-ink-2" /> {r.id}
                        </span>
                        <span className="mt-0.5 block max-w-[200px] truncate text-[0.78rem] text-ink-2" title={r.statusLabel}>
                          {r.grnNo ?? r.statusLabel}
                        </span>
                      </td>
                      <td className="max-w-[230px] px-4 py-5">
                        <span className="block truncate font-semibold" title={r.vendor}>
                          {r.vendor}
                        </span>
                        <span className="block truncate text-[0.82rem] text-ink-2" title={r.product}>
                          {r.product}
                        </span>
                      </td>
                      <td className="px-4 py-5">
                        <span className="rounded-md bg-blue-soft px-2 py-1 font-mono text-[0.84rem] font-semibold whitespace-nowrap">{r.po}</span>
                      </td>
                      <td className="px-4 py-5 text-center font-semibold">{fmt(r.expected)}</td>
                      <td className="px-4 py-5 text-center">{r.accepted === undefined ? '—' : <b>{fmt(r.accepted)}</b>}</td>
                      <td className="px-4 py-5 text-center">{r.rejected === undefined ? '—' : <span className={cn(r.rejected > 0 && 'font-semibold text-red')}>{fmt(r.rejected)}</span>}</td>
                      <td className="max-w-[180px] px-4 py-5 text-center">{statusChip(s.label, s.cls)}</td>
                      <td className="px-4 py-5 text-center">
                        {cfg.action(
                          r,
                          href => router.push(linkFor(href, r.receivingId)),
                          () => setDel(r),
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title={query || vendor ? 'Nothing matches' : 'No consignments here'} body={query || vendor ? 'Clear the search or vendor filter.' : 'Receivings appear here once the gate hands a vehicle over to receiving.'} />
        )}
        <div className="flex flex-wrap items-center gap-3 px-4 py-4 text-[0.84rem]">
          <p className="min-w-0 flex-1 text-ink-2">{cfg.footer(showing, total)}</p>
          <nav aria-label="Pages" className="flex flex-wrap items-center gap-2">
            <button disabled={cur === 1 || list.status === 'loading'} onClick={() => setPage(cur - 1)} aria-label="Previous page" className="grid size-9 place-items-center rounded-lg bg-surface-2 text-ink-2 disabled:opacity-40">
              <ChevronLeft size={16} />
            </button>
            {pageNumbers(cur, pages).map((p, i) =>
              p === null ? (
                <span key={`gap${i}`} className="px-1 text-ink-3">
                  …
                </span>
              ) : (
                <button key={p} onClick={() => setPage(p)} aria-current={cur === p ? 'page' : undefined} className={cn('grid size-9 place-items-center rounded-lg font-semibold', cur === p ? 'brand-gradient text-white' : 'bg-orange-soft text-brand')}>
                  {p}
                </button>
              ),
            )}
            <button disabled={cur === pages || list.status === 'loading'} onClick={() => setPage(cur + 1)} aria-label="Next page" className="grid size-9 place-items-center rounded-lg bg-surface-2 text-ink-2 disabled:opacity-40">
              <ChevronRight size={16} />
            </button>
          </nav>
        </div>
      </section>

      <StepStrip icon={<ScanQrCode size={20} />} title={cfg.strip.title} body={cfg.strip.body} steps={cfg.strip.steps} />

      <FormModal
        open={!!del}
        onClose={() => setDel(null)}
        title={`Cancel ${del?.id ?? ''}?`}
        desc={`${del?.vendor ?? ''} · ${del?.po ?? ''}. Before the CN the receiving is cancelled; after the CN it is voided only if no stock has moved. Nothing is deleted.`}
        primary={w.busy ? 'Cancelling…' : 'Cancel receiving'}
        cancel="Keep"
        fields={[{label: 'Reason (min 5 characters)', value: '', edit: true, required: true}]}
        onPrimary={async values => {
          const reason = values[0] ?? '';
          if (!del) return;
          if (reason.trim().length < 5) return void toast.error('Reason too short', 'Enter at least 5 characters.');
          const ok = await w.run(key => repo.voidReceiving(del.receivingId, reason.trim(), key), {success: `${del.id} cancelled`, reload, onError: showBackendError('Could not cancel')});
          if (ok) {
            setDel(null);
            reload();
          }
        }}
      />
    </div>
  );
}
