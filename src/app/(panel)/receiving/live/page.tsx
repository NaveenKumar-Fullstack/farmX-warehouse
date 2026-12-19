'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useState} from 'react';
import {Archive, ArrowRight, CalendarDays, CheckCircle2, ChevronDown, FlaskConical, Forklift, RefreshCw, Search, TriangleAlert} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {BackLink} from '@/components/inbound/GateKit';
import {Chip, Kpi, type Tone} from '@/components/inbound/RecvKit';
import {ApiErrorState, EmptyState, PageSkeleton, Pager} from '@/components/ui/ApiStates';
import {AssetImage} from '@/components/ui/AssetImage';
import {Dropdown} from '@/components/ui/Dropdown';
import {cn, fmt} from '@/lib/hooks';
import {fmtDate, fmtDateTime, istDay, receivingCore, type QueueStage, type ReceivingRow} from '@/repositories/receiving-core.repository';
import {scopeQuery, toast, useScope} from '@/store';

type Tab = 'yet' | 'progress' | 'qc' | 'hold';
const TAB_STAGE: Record<Tab, QueueStage> = {yet: 'YET_TO_RECEIVE', progress: 'IN_PROGRESS', qc: 'PENDING_QC', hold: 'QC_HOLD'};
const STAGE_TONE: Record<QueueStage, Tone> = {YET_TO_RECEIVE: 'amber', IN_PROGRESS: 'blue', PENDING_QC: 'sky', QC_PASSED: 'green', QC_HOLD: 'orange'};
const action = (r: ReceivingRow): {label: string; href: string} => {
  switch (r.queueStage) {
    case 'YET_TO_RECEIVE':
      return {label: 'Start Receiving', href: `/receiving/workspace?id=${r.id}`};
    case 'IN_PROGRESS':
      return {label: 'Continue', href: `/receiving/items?id=${r.id}`};
    case 'PENDING_QC':
      return {label: 'Start QC', href: `/receiving/inspection?id=${r.id}`};
    default:
      return {label: 'Review', href: `/receiving/verify/${r.id}`};
  }
};
const LIMIT = 10;
const selectCls = 'inline-flex h-10 items-center justify-between gap-2 rounded-none border-0 bg-transparent px-3 text-[0.86rem] font-normal shadow-none';

export default function ReceivingLivePage() {
  const router = useRouter();
  const warehouse = useScope(s => s.warehouse);
  const [tab, setTab] = useState<Tab>('yet');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [vendor, setVendor] = useState('all');
  const [cat, setCat] = useState('all');
  const [day, setDay] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim().length >= 2 ? search.trim() : ''), 350);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(1), [tab, q, vendor, cat, day, warehouse]);

  const counts = useLoad(signal => receivingCore.counts(scopeQuery().warehouseId, {signal}), [warehouse]);
  const list = useLoad(
    signal =>
      receivingCore.list(
        {...scopeQuery(), stage: TAB_STAGE[tab], q: q || undefined, vendorId: vendor === 'all' ? undefined : vendor, categoryId: cat === 'all' ? undefined : cat, scheduledDate: day || undefined},
        {page, limit: LIMIT},
        {signal},
      ),
    [warehouse, tab, q, vendor, cat, day, page],
  );
  const vendors = useLoad(signal => receivingCore.topVendors({...scopeQuery(), from: istDay(89), to: istDay(0), limit: 20}, {signal}), [warehouse]);
  const cats = useLoad(signal => receivingCore.categories(scopeQuery().warehouseId, {signal}), [warehouse]);
  const wh = scopeQuery().warehouseId;
  const overview = useLoad(signal => (wh ? receivingCore.overview(wh, {}, {signal}) : Promise.resolve(null)), [wh]);

  if (counts.status === 'error' && !counts.data) return <ApiErrorState error={counts.error} onRetry={counts.retry} />;
  const c = counts.data;
  if (!c) return <PageSkeleton />;
  const rows = list.data?.items ?? [];
  const n = (s: QueueStage) => c.stages[s] ?? 0;
  const tabs: {id: Tab; label: string}[] = [
    {id: 'yet', label: `Yet to receive (${fmt(n('YET_TO_RECEIVE'))})`},
    {id: 'progress', label: `Receiving in progress (${fmt(n('IN_PROGRESS'))})`},
    {id: 'qc', label: `Pending QC (${fmt(n('PENDING_QC'))})`},
    {id: 'hold', label: `QC Hold / Failed (${fmt(n('QC_HOLD'))})`},
  ];
  const go = (t: Tab) => setTab(t);
  const refresh = () => (counts.retry(), list.retry(), overview.retry(), toast.success('Queue refreshed'));
  const vendorOpts = (vendors.data ?? []).filter(v => v.vendor.id).map(v => ({id: v.vendor.id as string, label: v.vendor.name ?? 'Unnamed vendor'}));
  const catOpts = (cats.data ?? []).filter(x => x.categoryId).map(x => ({id: x.categoryId as string, label: x.name ?? 'Unnamed category'}));
  const vendorLabel = vendor === 'all' ? 'Vendor' : (vendorOpts.find(v => v.id === vendor)?.label ?? 'Vendor');
  const catLabel = cat === 'all' ? 'Product Category' : (catOpts.find(x => x.id === cat)?.label ?? 'Category');

  return (
    <div className="rise space-y-4">
      <BackLink />
      <section className="relative overflow-hidden rounded-[22px] border border-line bg-[linear-gradient(110deg,var(--surface)_40%,#eef2f8)] p-5 shadow-card sm:p-6 dark:bg-surface">
        <div className="grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-[0.88rem] text-ink-2">
              <span className="size-2 rounded-full bg-green" /> Live • Updated {overview.data ? fmtDateTime(overview.data.asOf) : 'just now'}
              <button onClick={refresh} aria-label="Refresh queue" className="grid size-7 place-items-center rounded-md hover:bg-muted">
                <RefreshCw size={14} className={cn(list.status === 'loading' && 'animate-spin')} />
              </button>
            </p>
            <h1 className="mt-3 text-[clamp(1.8rem,3.2vw,2.3rem)] leading-tight font-bold tracking-tight">Receiving Queue</h1>
            <p className="mt-1 text-ink-2">Every consignment is counted, checked and timestamped before it is stocked.</p>
            {overview.data ? (
              <div className="mt-4 flex flex-wrap gap-2 text-[0.82rem]">
                <span className="rounded-full bg-surface px-3 py-1 font-semibold shadow-card">At gate: {overview.data.atGate === null ? '—' : fmt(overview.data.atGate)}</span>
                <span className="rounded-full bg-surface px-3 py-1 font-semibold shadow-card">GRN ready: {fmt(overview.data.grnReady)}</span>
                <span className="rounded-full bg-surface px-3 py-1 font-semibold shadow-card">GRN today: {fmt(overview.data.receivedGrn)}</span>
              </div>
            ) : !wh ? (
              <p className="mt-4 text-[0.82rem] text-ink-3">Select a warehouse for gate and GRN totals.</p>
            ) : null}
          </div>
          <AssetImage name="warehouse" priority sizes="360px" className="hidden h-auto w-full max-w-[360px] justify-self-end md:block" />
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <button onClick={() => go('yet')} className="min-w-0 text-left">
          <Kpi tint tone="orange" icon={<Archive size={18} />} label="Yet to Receive" value={fmt(n('YET_TO_RECEIVE'))} />
        </button>
        <button onClick={() => go('progress')} className="min-w-0 text-left">
          <Kpi tint tone="orange" icon={<Forklift size={18} />} label="Receiving in Progress" value={fmt(n('IN_PROGRESS'))} />
        </button>
        <button onClick={() => go('qc')} className="min-w-0 text-left">
          <Kpi tint tone="blue" icon={<FlaskConical size={18} />} label="Pending QC" value={fmt(n('PENDING_QC'))} />
        </button>
        <Link href="/inbound/grn-queue" className="min-w-0">
          <Kpi tint tone="green" icon={<CheckCircle2 size={18} />} label="QC Passed" value={fmt(n('QC_PASSED'))} />
        </Link>
        <button onClick={() => go('hold')} className="min-w-0 text-left">
          <Kpi tint tone="red" icon={<TriangleAlert size={18} />} label="QC Hold / Failed" value={fmt(n('QC_HOLD'))} />
        </button>
      </div>

      <section className="min-w-0 rounded-[22px] border border-line bg-surface p-4 shadow-card sm:p-5">
        <div role="tablist" className="no-scrollbar flex gap-2 overflow-x-auto">
          {tabs.map(t => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => go(t.id)} className={cn('h-9 shrink-0 rounded-full px-4 text-[0.86rem] font-semibold transition', tab === t.id ? 'bg-[linear-gradient(180deg,#ff5a1f,#ea3e0a)] text-white shadow-[0_8px_18px_-10px_#ea3e0a]' : 'bg-blue-soft/70 text-ink-2 hover:text-ink')}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-stretch rounded-sm border border-line [&>*]:border-line [&>*:not(:last-child)]:border-r">
          <label className="flex min-w-0 items-center gap-2 px-3" title="Scheduled (due) date">
            <CalendarDays size={15} className="shrink-0 text-ink-2" />
            <input type="date" value={day} onChange={e => setDay(e.target.value)} aria-label="Scheduled date" className="h-10 min-w-0 bg-transparent text-[0.86rem] outline-none" />
          </label>
          <label className="flex min-w-[180px] flex-1 items-center gap-2 px-3">
            <Search size={15} className="shrink-0 text-ink-2" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by RCV, PO, vendor or vehicle..." aria-label="Search receiving queue" className="h-10 min-w-0 flex-1 bg-transparent text-[0.86rem] outline-none placeholder:text-ink-3" />
          </label>
          <Dropdown
            value={vendor}
            onChange={setVendor}
            ariaLabel="Vendor"
            align="right"
            label={
              <span className="inline-flex max-w-[180px] min-w-0 items-center justify-between gap-3">
                <span className="truncate">{vendorLabel}</span> <ChevronDown size={14} className="shrink-0" />
              </span>
            }
            className={selectCls}
            options={[{id: 'all', label: 'All vendors'}, ...vendorOpts]}
          />
          <Dropdown
            value={cat}
            onChange={setCat}
            ariaLabel="Product category"
            align="right"
            label={<span className="block max-w-[180px] truncate">{catLabel}</span>}
            className={selectCls}
            options={[{id: 'all', label: 'All categories'}, ...catOpts]}
          />
        </div>

        <div className="mt-4">
          {list.status === 'error' && !list.data ? (
            <ApiErrorState error={list.error} onRetry={list.retry} />
          ) : !list.data ? (
            <PageSkeleton />
          ) : (
            <div className="thin-scroll overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[860px] text-left text-[0.86rem]">
                <thead className="bg-surface-2 text-[0.82rem] font-semibold text-ink-2">
                  <tr>
                    {['Receiving', 'ASN / PO', 'Vendor', 'Items', 'Scheduled', 'Status', 'Next Action'].map(h => (
                      <th key={h} className="px-4 py-3 font-semibold whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((r, i) => {
                    const a = action(r);
                    return (
                      <tr key={r.id} className={cn('transition hover:bg-surface-2', i === 0 && page === 1 && 'bg-[#fffaf6] dark:bg-orange-soft/20')}>
                        <td className="px-4 py-3.5">
                          <Link href={`/receiving/${r.id}`} className="font-bold text-[#e5480f] hover:underline">
                            {r.rcvNo}
                          </Link>
                          <span className="block text-[0.76rem] text-ink-3">{r.vehicleRegNo ?? r.gateEntryNo ?? 'Manual'}</span>
                        </td>
                        <td className="max-w-[180px] px-4 py-3.5">
                          <span className="block truncate" title={r.asnNo ?? undefined}>
                            {r.asnNo ?? '—'}
                          </span>
                          <span className="block truncate text-[0.78rem] text-ink-2">{r.poNo ?? '—'}</span>
                        </td>
                        <td className="max-w-[200px] px-4 py-3.5 font-medium">
                          <span className="block truncate" title={r.vendor?.name ?? undefined}>
                            {r.vendor?.name ?? '—'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {r.lineCount} · {fmt(r.expectedUnits)} units
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">{r.scheduledAt ? fmtDate(r.scheduledAt) : fmtDate(r.createdAt)}</td>
                        <td className="max-w-[200px] px-4 py-3.5">
                          <Chip tone={r.queueStage ? STAGE_TONE[r.queueStage] : 'grey'}>
                            <span className="truncate" title={r.statusLabel}>
                              {r.statusLabel}
                            </span>
                          </Chip>
                        </td>
                        <td className="px-4 py-3.5">
                          <button onClick={() => router.push(a.href)} className="inline-flex h-8 items-center gap-1 rounded-full bg-[linear-gradient(180deg,#ff5a1f,#ea3e0a)] px-3.5 text-[0.8rem] font-semibold whitespace-nowrap text-white shadow-[0_6px_14px_-8px_#ea3e0a] hover:brightness-105">
                            {a.label} <ArrowRight size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!rows.length ? <EmptyState title="No consignments here" body={q || vendor !== 'all' || cat !== 'all' || day ? 'Clear the search or filters.' : 'Nothing is at this stage right now.'} /> : null}
            </div>
          )}
        </div>
        <Pager meta={list.data?.meta} page={page} limit={LIMIT} onPage={setPage} loading={list.status === 'loading'} rowsShown={rows.length} />
      </section>
    </div>
  );
}
