'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useMemo, useState} from 'react';
import {Archive, CalendarDays, Check, CheckCircle2, Clock3, Download, FileText, Search, Send, TrendingUp, TriangleAlert} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {useWrite} from '@/components/dashboard/useWrite';
import {BoxPages} from '@/components/inbound/GateKit';
import {Box, Chip, GridTable, Kpi, LineTabs, PageCard, StagePills, grnCrumbs, outlineBtn, primaryBtn} from '@/components/inbound/RecvKit';
import {ApiErrorState, EmptyState, PageSkeleton} from '@/components/ui/ApiStates';
import {Dropdown} from '@/components/ui/Dropdown';
import {cn, fmt} from '@/lib/hooks';
import {GRN_LABEL, GRN_STATUSES, GRN_TONE, dateOnly, lastDays, receivingGrnRepository as repo, showBackendError, type GrnStatus, type ReceivingRow} from '@/repositories/receiving-grn.repository';
import {toast, useScope} from '@/store';
import {useCan} from '@/store/shell';

const TABS = [
  {id: 'queue', label: 'GRN Queue'},
  {id: 'cons', label: 'Consignments', href: '/inbound/consignments'},
  {id: 'debit', label: 'Vendor Debit Notes', href: '/receiving/debit-note'},
  {id: 'score', label: 'Vendor Scorecard', href: '/receiving/scorecard'},
];
type Range = 'all' | '7d' | '30d' | '90d';
const RANGE_DAYS: Record<Exclude<Range, 'all'>, number> = {'7d': 7, '30d': 30, '90d': 90};
const RANGE_LABEL: Record<Range, string> = {all: 'Any date', '7d': 'Last 7 days', '30d': 'Last 30 days', '90d': 'Last 90 days'};
const PAGE = 6;
const ctrl = 'h-9 rounded-sm px-3 text-[0.84rem] shadow-none';

function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Side panel: the selected receiving's detail + GRN verification and the GRN actions. */
function GrnSide({row, onChanged}: {row: ReceivingRow; onChanged: () => void}) {
  const router = useRouter();
  const can = useCan();
  const w = useWrite();
  const [pdfBusy, setPdfBusy] = useState(false);
  const ver = useLoad(signal => repo.verification(row.id, {signal}), [row.id]);
  const status = row.grnStatus;
  const reload = () => (ver.retry(), onChanged());

  const generate = () =>
    w.run(key => repo.generateGrn(row.id, key), {onError: showBackendError('GRN not posted'), reload}).then(r => {
      if (!r) return;
      toast.success('GRN generated', r.grns.map(g => g.grnNo).join(', ') || row.rcvNo);
      reload();
    });
  const submit = () =>
    w.run(key => repo.submitGrn(row.id, null, key), {success: 'Submitted for approval', onError: showBackendError('Could not submit'), reload}).then(r => {
      if (r) reload();
    });
  const pdf = async () => {
    setPdfBusy(true);
    try {
      saveFile(await repo.grnPdf(row.id), `${row.grnNo ?? row.rcvNo}.pdf`);
    } catch (e) {
      toast.error('Download failed', errorMessage(e));
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <Box className="xl:sticky xl:top-20">
      <div className="flex flex-wrap items-center gap-3 border-b border-line pb-3">
        <h2 className="min-w-0 flex-1 truncate text-[1.15rem] font-semibold" title={row.rcvNo}>
          {row.rcvNo}
        </h2>
        {status ? <Chip tone={GRN_TONE[status]}>{GRN_LABEL[status]}</Chip> : <Chip tone="grey">{row.statusLabel}</Chip>}
      </div>
      <h3 className="mt-3 font-semibold">Shipment Details</h3>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-3 border-b border-line pb-3 text-[0.86rem]">
        {[
          ['Vendor', row.vendor?.name ?? '—'],
          ['GRN No.', row.grnNo ?? '—'],
          ['PO No.', row.poNo ?? '—'],
          ['ASN No.', row.asnNo ?? '—'],
          ['Received On', dateOnly(row.createdAt)],
          ['Receiving Dock', row.dockCode ?? '—'],
        ].map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2">{k}</dt>
            <dd className="break-words">{v}</dd>
          </div>
        ))}
      </dl>
      {ver.status === 'error' && !ver.data ? (
        <ApiErrorState error={ver.error} onRetry={ver.retry} className="mt-3 border-0 py-6 shadow-none" />
      ) : !ver.data ? (
        <div className="mt-3 h-32 animate-pulse rounded-xl bg-muted" />
      ) : (
        <>
          <h3 className="mt-3 font-semibold">Received Items ({ver.data.lines.length})</h3>
          <GridTable className="mt-2" head={['Item / SKU', 'Accepted', 'Status']} min={300}>
            {ver.data.lines.map(l => (
              <tr key={l.lineNo} className="text-[0.8rem]">
                <td className="max-w-[180px] px-3 py-1.5">
                  <span className="block truncate font-semibold" title={l.name ?? undefined}>
                    {l.name ?? '—'}
                  </span>
                  <span className="block truncate text-[0.72rem] text-ink-2">{l.sku ?? '—'}</span>
                </td>
                <td className="px-3 py-1.5 font-semibold whitespace-nowrap">
                  {fmt(l.accepted)} / {fmt(l.received)}
                </td>
                <td className={cn('px-3 py-1.5 font-semibold whitespace-nowrap', l.rejected > 0 || l.short > 0 ? 'text-[#b42318]' : 'text-[#0f6b4f] dark:text-green')}>
                  {l.rejected > 0 ? `✕ ${fmt(l.rejected)} rejected` : l.short > 0 ? `${fmt(l.short)} short` : '✓ OK'}
                </td>
              </tr>
            ))}
            {!ver.data.lines.length ? (
              <tr>
                <td colSpan={3} className="px-3 py-4 text-center text-ink-2">
                  No lines counted yet.
                </td>
              </tr>
            ) : null}
          </GridTable>
          <ul className="mt-3 space-y-1.5">
            {ver.data.prerequisites.map(p => (
              <li key={p.key} className="flex items-start gap-2 text-[0.82rem]">
                <span className={cn('mt-0.5 grid size-4 shrink-0 place-items-center rounded-full text-[0.6rem] text-white', p.done ? 'bg-[#0f8a5f]' : 'bg-[#d97706]')}>{p.done ? '✓' : '!'}</span>
                <span className="min-w-0 flex-1 break-words">
                  <b>{p.label}</b> <span className="text-ink-2">· {p.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button onClick={() => router.push(`/inbound/grn/${row.id}`)} className={cn(outlineBtn, 'min-w-0 px-3')}>
          {status === 'GENERATED' ? 'View GRN' : 'Preview GRN'}
        </button>
        {status === 'GENERATED' ? (
          <button onClick={pdf} disabled={pdfBusy} className={cn(primaryBtn, 'min-w-0 !rounded-sm px-3')}>
            <Download size={15} /> {pdfBusy ? 'Preparing…' : 'Download GRN'}
          </button>
        ) : status === 'READY' && can('receiving.grn') ? (
          <button onClick={generate} disabled={w.busy || ver.data?.canGenerateGrn === false} className={cn(primaryBtn, 'min-w-0 !rounded-sm px-3')}>
            <Check size={15} /> {w.busy ? 'Posting…' : 'Generate GRN'}
          </button>
        ) : status === 'PENDING_APPROVAL' ? (
          <button disabled className={cn(primaryBtn, 'min-w-0 !rounded-sm px-3')} title="GRN approval is done by an admin approver">
            <Clock3 size={15} /> Awaiting approval
          </button>
        ) : status === 'BLOCKED' ? (
          <button disabled className={cn(primaryBtn, 'min-w-0 !rounded-sm px-3')} title="Clear the prerequisites first">
            <TriangleAlert size={15} /> Blocked
          </button>
        ) : null}
      </div>
      {status === 'READY' && can('receiving.grn') ? (
        <button onClick={submit} disabled={w.busy || ver.data?.canGenerateGrn === false} className="mt-2 inline-flex w-full items-center justify-center gap-1.5 text-[0.82rem] font-semibold text-ink-2 hover:text-brand disabled:opacity-50">
          <Send size={13} /> Submit for approval instead
        </button>
      ) : null}
    </Box>
  );
}

/** Figma "GRN & Consignments" — GRN queue (GET /v1/wms/receiving?grnStatus=…) with the shipment side panel. */
export default function GrnQueuePage() {
  const wh = useScope(s => s.warehouse);
  const warehouseId = wh && wh !== 'all' ? wh : undefined;
  const [sel, setSel] = useState('');
  const [q, setQ] = useState('');
  const query = useDebounced(q);
  const [status, setStatus] = useState<GrnStatus>('READY');
  const [vendor, setVendor] = useState('all');
  const [range, setRange] = useState<Range>('all');
  const [page, setPage] = useState(1);
  const period = useMemo(() => (range === 'all' ? {} : lastDays(RANGE_DAYS[range])), [range]);

  const counts = useLoad(signal => repo.counts(warehouseId, {signal}), [warehouseId]);
  const list = useLoad(
    signal => repo.list({warehouseId, grnStatus: status, q: query, vendorId: vendor === 'all' ? undefined : vendor, ...period, page, limit: PAGE}, {signal}),
    [warehouseId, status, query, vendor, period, page],
  );
  const rows = useMemo(() => list.data?.items ?? [], [list.data]);
  useEffect(() => {
    if (rows.length && !rows.some(r => r.id === sel)) setSel(rows[0].id);
  }, [rows, sel]);
  const vendorOptions = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of rows) if (r.vendor) m.set(r.vendor.id, r.vendor.name ?? r.vendor.id);
    return [...m.entries()].map(([id, label]) => ({id, label}));
  }, [rows]);

  if (list.status === 'error' && !list.data) return <ApiErrorState error={list.error} onRetry={list.retry} />;
  if (!list.data) return <PageSkeleton />;

  const c = counts.data;
  const total = typeof list.data.meta.total === 'number' ? list.data.meta.total : rows.length;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const cur = Math.min(page, pages);
  const r = rows.find(x => x.id === sel) ?? rows[0];
  const v = (n: number | undefined) => (n === undefined ? '—' : fmt(n));
  const reset = () => setPage(1);

  return (
    <div className="rise space-y-4">
      <PageCard crumbs={[{label: 'Home', href: '/dashboard'}, ...grnCrumbs().slice(0, 1), {label: 'GRN & Consignments'}]} title="GRN & Consignments" subtitle="Generate Goods Receipt Notes (GRN), manage consignments and track vendor-wise receipts." right={<StagePills labels={['ASN Verified', 'Gate & Dock', 'Receiving & QC', 'GRN (Current)', 'QR Generation', 'Put-away']} current={3} />} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi tone="blue" icon={<FileText size={18} />} label="Ready for GRN" value={v(c?.grn.ready)} />
        <Kpi tone="amber" icon={<Clock3 size={18} />} label="Pending Approval" value={v(c?.grn.pendingApproval)} />
        <Kpi tone="red" icon={<TriangleAlert size={18} />} label="Blocked GRN" value={v(c?.grn.blocked)} />
        <Kpi tone="green" icon={<CheckCircle2 size={18} />} label="Generated GRN" value={v(c?.grn.generated)} />
        <Kpi tone="orange" icon={<Archive size={18} />} label="Open Consignments" value={v(c?.pending)} />
        <Kpi tone="green" icon={<TrendingUp size={18} />} label="Vendor Variance" value={v(c?.variances)} />
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[1.9fr_1fr]">
        <Box>
          <LineTabs tabs={TABS} value="queue" />
          <div className="mt-4 flex flex-wrap items-stretch divide-line rounded-sm border border-line sm:divide-x">
            <label className="flex min-w-0 flex-[1_1_220px] items-center gap-2 px-3">
              <Search size={15} className="shrink-0 text-ink-2" />
              <input value={q} onChange={e => (setQ(e.target.value), reset())} placeholder="Search by RCV, ASN, PO, Vendor or GRN..." aria-label="Search GRN queue" className="h-9 min-w-0 flex-1 bg-transparent text-[0.84rem] outline-none placeholder:text-ink-3" />
            </label>
            <Dropdown value={status} onChange={x => (setStatus(x), reset())} ariaLabel="Status" label={`Status: ${GRN_LABEL[status]}`} className={cn(ctrl, 'min-w-[120px] border-0')} options={GRN_STATUSES.map(s => ({id: s, label: GRN_LABEL[s]}))} />
            <Dropdown value={vendor} onChange={x => (setVendor(x), reset())} ariaLabel="Vendor" align="right" label={`Vendor: ${vendor === 'all' ? 'All' : (vendorOptions.find(o => o.id === vendor)?.label ?? 'Selected')}`} className={cn(ctrl, 'max-w-full min-w-[120px] border-0')} options={[{id: 'all', label: 'All'}, ...vendorOptions]} />
          </div>
          <div className="mt-2">
            <Dropdown value={range} onChange={x => (setRange(x), reset())} ariaLabel="Date range" icon={<CalendarDays size={14} />} label={range === 'all' && status === 'GENERATED' ? 'Last 90 days' : RANGE_LABEL[range]} className={ctrl} options={(['all', '7d', '30d', '90d'] as const).map(id => ({id, label: RANGE_LABEL[id]}))} />
          </div>
          {list.status === 'error' ? (
            <ApiErrorState error={list.error} onRetry={list.retry} className="mt-4 border-0 shadow-none" />
          ) : (
            <GridTable className={cn('mt-4', list.status === 'loading' && 'opacity-60')} head={['RCV / ASN No.', 'PO No.', 'Vendor', 'Items', 'Received Qty', 'GRN Status']} min={640}>
              {rows.map(x => (
                <tr key={x.id} onClick={() => setSel(x.id)} aria-selected={x.id === r?.id} className={cn('cursor-pointer transition hover:bg-surface-2', x.id === r?.id && 'bg-[#fffaf6] dark:bg-orange-soft/20')}>
                  <td className={cn('px-3 py-3 font-bold whitespace-nowrap', x.id === r?.id && 'text-[#c2410c] dark:text-orange')}>
                    {x.rcvNo}
                    {x.asnNo ? <span className="block text-[0.74rem] font-semibold text-ink-2">{x.asnNo}</span> : null}
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">{x.poNo ?? '—'}</td>
                  <td className="max-w-[200px] px-3 py-3">
                    <span className="block truncate" title={x.vendor?.name ?? undefined}>
                      {x.vendor?.name ?? '—'}
                    </span>
                  </td>
                  <td className="px-3 py-3">{x.lineCount}</td>
                  <td className="px-3 py-3 whitespace-nowrap">{fmt(x.receivedQty)}</td>
                  <td className="px-3 py-3">{x.grnStatus ? <Chip tone={GRN_TONE[x.grnStatus]}>{x.grnStatus === 'GENERATED' && x.grnNo ? `Generated · ${x.grnNo}` : GRN_LABEL[x.grnStatus]}</Chip> : '—'}</td>
                </tr>
              ))}
              {!rows.length ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-ink-2">
                    No consignments match.
                  </td>
                </tr>
              ) : null}
            </GridTable>
          )}
          <BoxPages page={cur} pages={pages} onPage={setPage} total={`Showing ${rows.length ? `${(cur - 1) * PAGE + 1}–${(cur - 1) * PAGE + rows.length}` : 0} of ${fmt(total)} consignments`} />
        </Box>

        {r ? (
          <GrnSide key={r.id} row={r} onChanged={() => (list.retry(), counts.retry())} />
        ) : (
          <Box className="xl:sticky xl:top-20">
            <EmptyState title="Nothing selected" body={`No ${GRN_LABEL[status].toLowerCase()} consignments for these filters.`} />
          </Box>
        )}
      </div>
    </div>
  );
}
