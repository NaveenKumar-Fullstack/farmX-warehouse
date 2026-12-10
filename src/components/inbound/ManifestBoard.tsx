'use client';
import {useRouter} from 'next/navigation';
import {useMemo, useState, type ReactNode} from 'react';
import {ArrowRight, ChevronLeft, ChevronRight, Download, Eye, ScanQrCode, Search, SlidersHorizontal, Trash2, Truck} from 'lucide-react';
import {ConfirmDialog} from '@/components/gate/GateDialogs';
import {IconBtn} from '@/components/gate/GateParts';
import {PageHead} from '@/components/ui/PageHead';
import {EmptyState, ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import type {ManifestRow, ManifestTab} from '@/mocks/grnflow.mock';
import {grnflowRepository} from '@/repositories/grnflow.repository';
import {toast} from '@/store';
import {StepStrip, downloadCsv} from './RecvKit';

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
  /** Button or icon actions for a row; `remove` is wired to the delete dialog. */
  action: (r: ManifestRow, go: (href: string) => void, remove: () => void) => ReactNode;
  footer: (showing: string, total: number) => ReactNode;
  strip: {title: string; body: string; steps: string[]};
  file: string;
}

const PILL = 'inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[0.88rem] font-semibold transition';
export const statusChip = (label: string, cls: string) => (
  <span className={cn('inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[0.8rem] font-semibold whitespace-nowrap', cls)}>
    <span className="size-1.5 rounded-full bg-current" /> {label}
  </span>
);
export const orangeAction = (label: string, onClick: () => void) => (
  <button onClick={onClick} className="brand-gradient inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-[0.86rem] font-semibold whitespace-nowrap text-white shadow-[0_8px_18px_-10px_var(--brand)] hover:brightness-105">
    {label} <ArrowRight size={15} />
  </button>
);
export const viewDelete = (id: string, onView: () => void, onDelete: () => void) => (
  <span className="flex justify-center gap-2">
    <IconBtn label={`View ${id}`} onClick={onView} tone="green">
      <Eye size={17} />
    </IconBtn>
    <IconBtn label={`Delete ${id}`} onClick={onDelete} tone="red">
      <Trash2 size={16} />
    </IconBtn>
  </span>
);

/** Shared "queue" layout: pill tabs, search card, wide table, pager and the step strip. */
export function ManifestBoard({cfg}: {cfg: BoardConfig}) {
  const router = useRouter();
  const res = useResource(grnflowRepository.manifests);
  const [tab, setTab] = useState(cfg.initial);
  const [q, setQ] = useState('');
  const [vendors, setVendors] = useState<string[]>([]);
  const [filters, setFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [removed, setRemoved] = useState<string[]>([]);
  const [del, setDel] = useState<ManifestRow | null>(null);
  const d = res.data;
  const t = cfg.tabs.find(x => x.id === tab) ?? cfg.tabs[0];

  const rows = useMemo(() => {
    if (!d) return [];
    const n = q.trim().toLowerCase();
    return d.rows.filter(r => t.rows.includes(r.tab) && !removed.includes(r.id) && (!vendors.length || vendors.includes(r.vendor)) && (!n || `${r.id} ${r.vendor} ${r.product} ${r.po}`.toLowerCase().includes(n)));
  }, [d, t, q, vendors, removed]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const pages = Math.max(1, Math.ceil(rows.length / cfg.pageSize));
  const cur = Math.min(page, pages);
  const shown = rows.slice((cur - 1) * cfg.pageSize, cur * cfg.pageSize);
  const allVendors = [...new Set(d.rows.map(r => r.vendor))];
  const showing = rows.length ? `${(cur - 1) * cfg.pageSize + 1} - ${Math.min(cur * cfg.pageSize, rows.length)}` : '0';

  return (
    <div className="space-y-5">
      <PageHead title={cfg.title} subtitle="Every vehicle is identified, checked and timestamped before it enters.">
        <div role="tablist" className="no-scrollbar flex gap-2 overflow-x-auto">
          {cfg.tabs.map(x => {
            const on = x.id === tab;
            return (
              <button key={x.id} role="tab" aria-selected={on} onClick={() => (setTab(x.id), setPage(1))} className={cn(PILL, on ? 'brand-gradient text-white shadow-[0_8px_18px_-10px_var(--brand)]' : 'bg-blue-soft/70 text-ink-2 hover:text-ink')}>
                {on ? <span className="size-1.5 rounded-full bg-white" /> : null}
                {x.label(d.counts)}
              </button>
            );
          })}
        </div>
      </PageHead>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-3 shadow-card">
        <label className="flex h-11 min-w-0 flex-[1_1_280px] items-center gap-3 rounded-xl bg-blue-soft/70 px-4 sm:max-w-md">
          <Search size={18} className="text-ink-2" />
          <input value={q} onChange={e => (setQ(e.target.value), setPage(1))} placeholder="Search by Shipment ID, Vendor, PO Number..." aria-label={`Search ${cfg.title}`} className="min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none placeholder:text-ink-3" />
        </label>
        <span className="flex-1" />
        <div className="relative">
          <button onClick={() => setFilters(f => !f)} aria-expanded={filters} className={cn('inline-flex h-10 items-center gap-2 rounded-xl bg-blue-soft/70 px-4 text-[0.88rem] font-semibold', vendors.length > 0 && 'text-brand')}>
            <SlidersHorizontal size={16} /> Filters {vendors.length ? `(${vendors.length})` : ''}
          </button>
          {filters ? (
            <div className="pop-in absolute right-0 z-20 mt-2 w-60 rounded-2xl border border-line bg-surface p-3 shadow-pop">
              <p className="px-1 pb-2 text-[0.74rem] font-semibold tracking-wider text-ink-3 uppercase">Vendor</p>
              {allVendors.map(o => (
                <label key={o} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-[0.86rem] hover:bg-muted">
                  <input type="checkbox" checked={vendors.includes(o)} onChange={e => (setVendors(p => (e.target.checked ? [...p, o] : p.filter(x => x !== o))), setPage(1))} className="size-4 accent-[var(--brand)]" />
                  {o}
                </label>
              ))}
              <div className="mt-2 flex justify-between border-t border-line px-1 pt-2">
                <button onClick={() => setVendors([])} className="text-[0.84rem] text-ink-2">
                  Clear
                </button>
                <button onClick={() => setFilters(false)} className="text-[0.84rem] font-semibold text-brand">
                  Done
                </button>
              </div>
            </div>
          ) : null}
        </div>
        <button
          onClick={() =>
            downloadCsv(
              cfg.file,
              [cfg.idLabel, 'Vendor', 'Product', 'PO Number', 'Expected Qty', cfg.acceptedLabel, 'Rejected Qty', 'Status'],
              rows.map(r => [r.id, r.vendor, r.product, r.po, r.expected, r.accepted ?? '', r.rejected ?? '', cfg.status(r).label]),
            )
          }
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-soft/70 px-4 text-[0.88rem] font-semibold">
          <Download size={16} /> Export
        </button>
      </div>

      <section className="rise overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        {shown.length ? (
          <div className="thin-scroll overflow-x-auto">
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
                {shown.map(r => {
                  const s = cfg.status(r);
                  return (
                    <tr key={r.id} className="rise transition hover:bg-surface-2">
                      <td className="px-4 py-5">
                        <span className="flex items-center gap-2 font-bold whitespace-nowrap">
                          <Truck size={17} className="text-ink-2" /> {r.id}
                        </span>
                      </td>
                      <td className="max-w-[230px] px-4 py-5">
                        <span className="block font-semibold">{r.vendor}</span>
                        <span className="text-[0.82rem] text-ink-2">{r.product}</span>
                      </td>
                      <td className="px-4 py-5">
                        <span className="rounded-md bg-blue-soft px-2 py-1 font-mono text-[0.84rem] font-semibold whitespace-nowrap">{r.po}</span>
                      </td>
                      <td className="px-4 py-5 text-center font-semibold">{fmt(r.expected)}</td>
                      <td className="px-4 py-5 text-center">{r.accepted === undefined ? '—' : <b>{fmt(r.accepted)}</b>}</td>
                      <td className="px-4 py-5 text-center">{r.rejected === undefined ? '—' : <span className={cn(r.rejected > 0 && 'font-semibold text-red')}>{r.rejected}</span>}</td>
                      <td className="px-4 py-5 text-center">{statusChip(s.label, s.cls)}</td>
                      <td className="px-4 py-5 text-center">{cfg.action(r, href => router.push(href), () => setDel(r))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="Nothing matches" body="Clear the search or vendor filter." />
        )}
        <div className="flex flex-wrap items-center gap-3 px-4 py-4 text-[0.84rem]">
          <p className="flex-1 text-ink-2">{cfg.footer(showing, rows.length)}</p>
          <nav aria-label="Pages" className="flex items-center gap-2">
            <button disabled={cur === 1} onClick={() => setPage(cur - 1)} aria-label="Previous page" className="grid size-9 place-items-center rounded-lg bg-surface-2 text-ink-2 disabled:opacity-40">
              <ChevronLeft size={16} />
            </button>
            {Array.from({length: pages}, (_, i) => i + 1).map(p => (
              <button key={p} onClick={() => setPage(p)} aria-current={cur === p ? 'page' : undefined} className={cn('grid size-9 place-items-center rounded-lg font-semibold', cur === p ? 'brand-gradient text-white' : 'bg-orange-soft text-brand')}>
                {p}
              </button>
            ))}
            <button disabled={cur === pages} onClick={() => setPage(cur + 1)} aria-label="Next page" className="grid size-9 place-items-center rounded-lg bg-surface-2 text-ink-2 disabled:opacity-40">
              <ChevronRight size={16} />
            </button>
          </nav>
        </div>
      </section>

      <StepStrip icon={<ScanQrCode size={20} />} title={cfg.strip.title} body={cfg.strip.body} steps={cfg.strip.steps} />

      <ConfirmDialog
        open={!!del}
        busy={false}
        title={`Delete ${del?.id ?? ''}?`}
        body={`${del?.vendor ?? ''} · ${del?.po ?? ''} will be removed from this list.`}
        onCancel={() => setDel(null)}
        onConfirm={() => {
          if (!del) return;
          setRemoved(p => [...p, del.id]);
          toast.success('Removed', del.id);
          setDel(null);
        }}
      />
    </div>
  );
}
