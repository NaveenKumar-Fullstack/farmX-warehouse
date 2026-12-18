'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useMemo, useState, type ReactNode} from 'react';
import {Archive, Ban, Clock3, Download, FileCheck2, ReceiptText, Search} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {useLoad} from '@/api/useOp';
import {BoxPages} from '@/components/inbound/GateKit';
import {Box, Chip, GridTable, LineTabs, PageCard, StagePills, grnCrumbs, type Tone} from '@/components/inbound/RecvKit';
import {ApiErrorState, PageSkeleton} from '@/components/ui/ApiStates';
import {Dropdown} from '@/components/ui/Dropdown';
import {cn, fmt} from '@/lib/hooks';
import {GRN_LABEL, GRN_TONE, QC_LABEL, QC_TONE, dateTime, exportTabOf, lastDays, receivingGrnRepository as repo, type GrnStatus, type QueueStage, type ReceivingFilter} from '@/repositories/receiving-grn.repository';
import {toast, useScope} from '@/store';

type Tab = 'all' | GrnStatus | 'variance';
type Qc = 'all' | Extract<QueueStage, 'PENDING_QC' | 'QC_PASSED' | 'QC_HOLD'>;
const QC_OPTS: {id: Qc; label: string}[] = [
  {id: 'all', label: 'All QC status'},
  {id: 'PENDING_QC', label: 'Pending QC'},
  {id: 'QC_PASSED', label: 'QC passed'},
  {id: 'QC_HOLD', label: 'QC hold'},
];
const PAGE = 5;
const ctrl = 'h-9 rounded-sm px-3 text-[0.84rem] shadow-none';

function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Figma "GRN & Consignments" — consignment list (an inbound consignment = a receiving, GET /v1/wms/receiving). */
export default function ConsignmentsPage() {
  const router = useRouter();
  const wh = useScope(s => s.warehouse);
  const warehouseId = wh && wh !== 'all' ? wh : undefined;
  const [tab, setTab] = useState<Tab>('all');
  const [q, setQ] = useState('');
  const query = useDebounced(q);
  const [supplier, setSupplier] = useState('all');
  const [qc, setQc] = useState<Qc>('all');
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);

  const filter = useMemo<ReceivingFilter>(() => {
    const base: ReceivingFilter = {warehouseId, q: query, vendorId: supplier === 'all' ? undefined : supplier};
    if (tab === 'variance') return {...base, tab: 'variances'};
    if (tab !== 'all') return {...base, grnStatus: tab};
    return qc === 'all' ? {...base, tab: 'pending'} : {...base, stage: qc};
  }, [warehouseId, query, supplier, tab, qc]);
  const counts = useLoad(signal => repo.counts(warehouseId, {signal}), [warehouseId]);
  const list = useLoad(signal => repo.list({...filter, page, limit: PAGE}, {signal}), [filter, page]);
  const rows = useMemo(() => list.data?.items ?? [], [list.data]);
  const supplierOptions = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of rows) if (r.vendor) m.set(r.vendor.id, r.vendor.name ?? r.vendor.id);
    return [...m.entries()].map(([id, label]) => ({id, label}));
  }, [rows]);

  if (list.status === 'error' && !list.data) return <ApiErrorState error={list.error} onRetry={list.retry} />;
  if (!list.data) return <PageSkeleton />;
  const c = counts.data;
  const n = (s: GrnStatus): number | null => (c ? {READY: c.grn.ready, PENDING_APPROVAL: c.grn.pendingApproval, BLOCKED: c.grn.blocked, GENERATED: c.grn.generated}[s] : null);
  const lbl = (x: number | null) => (x === null ? '' : ` (${fmt(x)})`);
  const total = typeof list.data.meta.total === 'number' ? list.data.meta.total : rows.length;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const cur = Math.min(page, pages);
  const reset = () => setPage(1);
  const tabs: {id: Tab; label: string}[] = [
    {id: 'all', label: `Open Consignments${lbl(c?.pending ?? null)}`},
    {id: 'READY', label: `Ready for GRN${lbl(n('READY'))}`},
    {id: 'PENDING_APPROVAL', label: `Pending Approval${lbl(n('PENDING_APPROVAL'))}`},
    {id: 'BLOCKED', label: `Blocked${lbl(n('BLOCKED'))}`},
    {id: 'GENERATED', label: `Generated GRN${lbl(n('GENERATED'))}`},
    {id: 'variance', label: `Vendor Variance${lbl(c?.variances ?? null)}`},
  ];
  const kpis: {tone: Tone; icon: ReactNode; label: string; value: number | null; tab: Tab}[] = [
    {tone: 'orange', icon: <Archive size={18} />, label: 'Open Consignments', value: c?.pending ?? null, tab: 'all'},
    {tone: 'green', icon: <ReceiptText size={18} />, label: 'Ready for GRN', value: n('READY'), tab: 'READY'},
    {tone: 'amber', icon: <Clock3 size={18} />, label: 'Pending Approval', value: n('PENDING_APPROVAL'), tab: 'PENDING_APPROVAL'},
    {tone: 'red', icon: <Ban size={18} />, label: 'Blocked GRN', value: n('BLOCKED'), tab: 'BLOCKED'},
    {tone: 'blue', icon: <FileCheck2 size={18} />, label: 'Generated GRN', value: n('GENERATED'), tab: 'GENERATED'},
  ];
  const exportCsv = async () => {
    setExporting(true);
    try {
      saveFile(await repo.exportCsv({tab: exportTabOf(filter), warehouseId, ...lastDays(30)}), 'farmx-consignments.csv');
    } catch (e) {
      toast.error('Export failed', errorMessage(e));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="rise space-y-4">
      <PageCard crumbs={grnCrumbs().slice(0, 1).concat({label: 'GRN & Consignments', href: '/inbound'})} title="GRN & Consignments" subtitle="Verify received stock, manage consignments and generate Goods Received Notes (GRN)." right={<StagePills labels={['ASN', 'Gate', 'Receiving & QC', 'GRN', 'QR', 'Put-away']} current={3} className="max-w-[380px]" />} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {kpis.map(k => (
          <button key={k.label} onClick={() => (setTab(k.tab), reset())} aria-pressed={tab === k.tab} className={cn('flex min-w-0 items-center gap-3 rounded-[18px] border bg-surface p-4 text-left shadow-card transition', tab === k.tab ? 'border-[#fdba8c]' : 'border-line hover:border-line-strong')}>
            <span className={cn('grid size-11 shrink-0 place-items-center rounded-full', k.tone === 'orange' ? 'bg-orange-soft text-[#c2410c]' : k.tone === 'green' ? 'bg-green-soft text-[#0f6b4f]' : k.tone === 'amber' ? 'bg-amber-soft text-[#b45309]' : k.tone === 'red' ? 'bg-red-soft text-red' : 'bg-blue-soft text-[#1d4ed8]')}>{k.icon}</span>
            <span className="min-w-0">
              <b className="block text-[1.45rem] leading-tight">{k.value === null ? '—' : fmt(k.value)}</b>
              <span className="block truncate text-[0.74rem] font-semibold tracking-[0.05em] text-ink-2" title={k.label}>
                {k.label}
              </span>
            </span>
          </button>
        ))}
      </div>

      <Box>
        <LineTabs tabs={tabs} value={tab} onChange={t => (setTab(t), reset())} />
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <label className="flex h-9 min-w-0 flex-[1_1_240px] items-center gap-2 rounded-sm border border-line bg-surface-2/60 px-3">
            <Search size={14} className="shrink-0 text-ink-2" />
            <input value={q} onChange={e => (setQ(e.target.value), reset())} placeholder="Search by RCV, GRN, PO, Supplier, Vehicle..." aria-label="Search consignments" className="min-w-0 flex-1 bg-transparent text-[0.84rem] outline-none placeholder:text-ink-3" />
          </label>
          <Dropdown value={supplier} onChange={v => (setSupplier(v), reset())} ariaLabel="Supplier" label={supplier === 'all' ? 'Supplier' : (supplierOptions.find(o => o.id === supplier)?.label ?? 'Supplier')} className={cn(ctrl, 'max-w-full min-w-[130px]')} options={[{id: 'all', label: 'All suppliers'}, ...supplierOptions]} />
          <Dropdown value={qc} onChange={v => (setQc(v), setTab('all'), reset())} ariaLabel="QC status" align="right" label={QC_OPTS.find(o => o.id === qc)?.label ?? 'QC Status'} className={ctrl} options={QC_OPTS} />
          <button onClick={exportCsv} disabled={exporting} title="Last 30 days, CSV" className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-[#fdd5bd] px-3 text-[0.84rem] font-semibold text-[#c2410c] hover:bg-orange-soft disabled:opacity-50 dark:border-line dark:text-orange">
            <Download size={14} /> {exporting ? 'Exporting…' : 'Export'}
          </button>
        </div>

        {list.status === 'error' ? (
          <ApiErrorState error={list.error} onRetry={list.retry} className="mt-4 border-0 shadow-none" />
        ) : (
          <GridTable className={cn('mt-4', list.status === 'loading' && 'opacity-60')} head={['Consignment ID', 'Supplier', 'Vehicle No.', 'Expected Qty', 'Received Qty', 'Dock', 'Arrival Time', 'GRN Status', 'QC Status']} min={930}>
            {rows.map(r => (
              <tr key={r.id} onClick={() => router.push(`/inbound/consignments/${r.id}`)} className="cursor-pointer transition hover:bg-surface-2">
                <td className="px-3 py-3 font-bold whitespace-nowrap text-[#c2410c] dark:text-orange">
                  {r.rcvNo}
                  {r.grnNo ? <span className="block text-[0.74rem] font-semibold text-ink-2">{r.grnNo}</span> : null}
                </td>
                <td className="max-w-[200px] px-3 py-3">
                  <span className="block truncate" title={r.vendor?.name ?? undefined}>
                    {r.vendor?.name ?? '—'}
                  </span>
                </td>
                <td className="px-3 py-3 whitespace-nowrap">{r.vehicleRegNo ?? '—'}</td>
                <td className="px-3 py-3 whitespace-nowrap">{r.mode === 'BLIND' && r.status !== 'GRN_POSTED' ? '—' : `${fmt(r.expectedUnits)} units`}</td>
                <td className={cn('px-3 py-3 whitespace-nowrap', r.countedUnits !== r.expectedUnits && r.countedUnits > 0 && 'font-semibold text-[#b45309] dark:text-amber')}>{fmt(r.receivedQty)} units</td>
                <td className="px-3 py-3">{r.dockCode ? <Chip tone="orange">{r.dockCode}</Chip> : '—'}</td>
                <td className="px-3 py-3 whitespace-nowrap">{dateTime(r.createdAt)}</td>
                <td className="px-3 py-3">{r.grnStatus ? <Chip tone={GRN_TONE[r.grnStatus]}>{GRN_LABEL[r.grnStatus]}</Chip> : <Chip tone="grey">{r.statusLabel}</Chip>}</td>
                <td className="px-3 py-3">
                  {r.qcStatus ? (
                    <Chip tone={QC_TONE[r.qcStatus]} check={r.qcStatus === 'PASSED'}>
                      {QC_LABEL[r.qcStatus]}
                    </Chip>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            ))}
            {!rows.length ? (
              <tr>
                <td colSpan={9} className="px-3 py-8 text-center text-ink-2">
                  No consignments match these filters.
                </td>
              </tr>
            ) : null}
          </GridTable>
        )}
        <BoxPages page={cur} pages={pages} onPage={setPage} total={`Showing ${rows.length ? `${(cur - 1) * PAGE + 1}–${(cur - 1) * PAGE + rows.length}` : 0} of ${fmt(total)} consignments`} />
      </Box>
    </div>
  );
}
