'use client';
import {useRouter} from 'next/navigation';
import {useMemo, useState, type ReactNode} from 'react';
import {Archive, Ban, Clock3, Download, FileCheck2, ReceiptText, Search} from 'lucide-react';
import {BoxPages} from '@/components/inbound/GateKit';
import {Box, Chip, GridTable, LineTabs, PageCard, StagePills, downloadCsv, grnCrumbs, type Tone} from '@/components/inbound/RecvKit';
import {Dropdown} from '@/components/ui/Dropdown';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {ConsignmentRow} from '@/mocks/grnflow.mock';
import {grnflowRepository} from '@/repositories/grnflow.repository';

type Tab = 'all' | ConsignmentRow['grn'] | 'variance';
const GRN_TONE: Record<ConsignmentRow['grn'], Tone> = {'Ready for GRN': 'green', 'Pending Approval': 'amber', Generated: 'blue', Blocked: 'red'};
const PAGE = 5;
const ctrl = 'h-9 rounded-sm px-3 text-[0.84rem] shadow-none';

/** Figma "GRN & Consignments" — consignment list. */
export default function ConsignmentsPage() {
  const router = useRouter();
  const res = useResource(grnflowRepository.consignments);
  const [tab, setTab] = useState<Tab>('all');
  const [q, setQ] = useState('');
  const [supplier, setSupplier] = useState('all');
  const [grn, setGrn] = useState('all');
  const [qc, setQc] = useState('all');
  const [page, setPage] = useState(1);
  const all = res.data;

  const rows = useMemo(() => {
    if (!all) return [];
    const n = q.trim().toLowerCase();
    return all.filter(
      r =>
        (tab === 'all' || (tab === 'variance' ? r.received !== r.expected : r.grn === tab)) &&
        (supplier === 'all' || r.supplier === supplier) &&
        (grn === 'all' || r.grn === grn) &&
        (qc === 'all' || r.qc === qc) &&
        (!n || `${r.id} ${r.supplier} ${r.vehicle}`.toLowerCase().includes(n)),
    );
  }, [all, tab, q, supplier, grn, qc]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!all) return <PageSkeleton />;
  const n = (s: ConsignmentRow['grn']) => all.filter(r => r.grn === s).length;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const cur = Math.min(page, pages);
  const shown = rows.slice((cur - 1) * PAGE, cur * PAGE);
  const reset = () => setPage(1);
  const tabs: {id: Tab; label: string}[] = [
    {id: 'all', label: 'Consignments'},
    {id: 'Ready for GRN', label: `Ready for GRN (${n('Ready for GRN')})`},
    {id: 'Pending Approval', label: `Pending Approval (${n('Pending Approval')})`},
    {id: 'Blocked', label: `Blocked (${n('Blocked')})`},
    {id: 'Generated', label: `Generated GRN (${n('Generated')})`},
    {id: 'variance', label: 'Vendor Variance'},
  ];
  const kpis: {tone: Tone; icon: ReactNode; label: string; value: number; tab: Tab}[] = [
    {tone: 'orange', icon: <Archive size={18} />, label: 'Total Consignments', value: all.length, tab: 'all'},
    {tone: 'green', icon: <ReceiptText size={18} />, label: 'Ready for GRN', value: n('Ready for GRN'), tab: 'Ready for GRN'},
    {tone: 'amber', icon: <Clock3 size={18} />, label: 'Pending Approval', value: n('Pending Approval'), tab: 'Pending Approval'},
    {tone: 'red', icon: <Ban size={18} />, label: 'Blocked GRN', value: n('Blocked'), tab: 'Blocked'},
    {tone: 'blue', icon: <FileCheck2 size={18} />, label: 'Generated GRN', value: n('Generated'), tab: 'Generated'},
  ];

  return (
    <div className="rise space-y-4">
      <PageCard crumbs={grnCrumbs().slice(0, 1).concat({label: 'GRN & Consignments', href: '/inbound'})} title="GRN & Consignments" subtitle="Verify received stock, manage consignments and generate Goods Received Notes (GRN)." right={<StagePills labels={['ASN', 'Gate', 'Receiving & QC', 'GRN', 'QR', 'Put-away']} current={3} className="max-w-[380px]" />} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {kpis.map(k => (
          <button key={k.label} onClick={() => (setTab(k.tab), reset())} aria-pressed={tab === k.tab} className={cn('flex items-center gap-3 rounded-[18px] border bg-surface p-4 text-left shadow-card transition', tab === k.tab ? 'border-[#fdba8c]' : 'border-line hover:border-line-strong')}>
            <span className={cn('grid size-11 shrink-0 place-items-center rounded-full', k.tone === 'orange' ? 'bg-orange-soft text-[#c2410c]' : k.tone === 'green' ? 'bg-green-soft text-[#0f6b4f]' : k.tone === 'amber' ? 'bg-amber-soft text-[#b45309]' : k.tone === 'red' ? 'bg-red-soft text-red' : 'bg-blue-soft text-[#1d4ed8]')}>{k.icon}</span>
            <span>
              <b className="block text-[1.45rem] leading-tight">{k.value}</b>
              <span className="text-[0.74rem] font-semibold tracking-[0.05em] text-ink-2">{k.label}</span>
            </span>
          </button>
        ))}
      </div>

      <Box>
        <LineTabs tabs={tabs} value={tab} onChange={t => (setTab(t), reset())} />
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <label className="flex h-9 min-w-[220px] flex-[1_1_320px] items-center gap-2 rounded-sm border border-line bg-surface-2/60 px-3">
            <Search size={14} className="text-ink-2" />
            <input value={q} onChange={e => (setQ(e.target.value), reset())} placeholder="Search by Consignment ID, Supplier, Vehicle..." aria-label="Search consignments" className="min-w-0 flex-1 bg-transparent text-[0.84rem] outline-none placeholder:text-ink-3" />
          </label>
          <Dropdown value={supplier} onChange={v => (setSupplier(v), reset())} ariaLabel="Supplier" label={supplier === 'all' ? 'Supplier' : supplier} className={cn(ctrl, 'min-w-[130px]')} options={[{id: 'all', label: 'All suppliers'}, ...[...new Set(all.map(r => r.supplier))].map(s => ({id: s, label: s}))]} />
          <Dropdown value={grn} onChange={v => (setGrn(v), reset())} ariaLabel="GRN status" label={grn === 'all' ? 'GRN Status' : grn} className={ctrl} options={[{id: 'all', label: 'All GRN status'}, ...(['Ready for GRN', 'Pending Approval', 'Generated', 'Blocked'] as const).map(s => ({id: s, label: s}))]} />
          <Dropdown value={qc} onChange={v => (setQc(v), reset())} ariaLabel="QC status" align="right" label={qc === 'all' ? 'QC Status' : `QC ${qc}`} className={ctrl} options={[{id: 'all', label: 'All QC status'}, {id: 'Passed', label: 'Passed'}, {id: 'Failed', label: 'Failed'}]} />
          <button
            onClick={() =>
              downloadCsv(
                'farmx-consignments.csv',
                ['Consignment ID', 'Supplier', 'Vehicle No.', 'Expected Qty (kg)', 'Received Qty (kg)', 'Dock', 'Arrival Time', 'GRN Status', 'QC Status'],
                rows.map(r => [r.id, r.supplier, r.vehicle, r.expected, r.received, r.dock, r.arrival, r.grn, r.qc]),
              )
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-[#fdd5bd] px-3 text-[0.84rem] font-semibold text-[#c2410c] hover:bg-orange-soft dark:border-line dark:text-orange">
            <Download size={14} /> Export
          </button>
        </div>

        <GridTable className="mt-4" head={['Consignment ID', 'Supplier', 'Vehicle No.', 'Expected Qty', 'Received Qty', 'Dock', 'Arrival Time', 'GRN Status', 'QC Status']} min={930}>
          {shown.map(r => (
            <tr key={r.id} onClick={() => router.push(`/inbound/consignments/${r.id}`)} className="cursor-pointer transition hover:bg-surface-2">
              <td className="px-3 py-3 font-bold text-[#c2410c] dark:text-orange">{r.id}</td>
              <td className="px-3 py-3">{r.supplier}</td>
              <td className="px-3 py-3 whitespace-nowrap">{r.vehicle}</td>
              <td className="px-3 py-3 whitespace-nowrap">{r.expected.toLocaleString('en-IN')} Kg</td>
              <td className={cn('px-3 py-3 whitespace-nowrap', r.received !== r.expected && 'font-semibold text-[#b45309] dark:text-amber')}>{r.received.toLocaleString('en-IN')} Kg</td>
              <td className="px-3 py-3">
                <Chip tone="orange">{r.dock}</Chip>
              </td>
              <td className="px-3 py-3 whitespace-nowrap">{r.arrival}</td>
              <td className="px-3 py-3">
                <Chip tone={GRN_TONE[r.grn]}>{r.grn === 'Generated' ? 'Generated' : r.grn}</Chip>
              </td>
              <td className="px-3 py-3">
                {r.qc === 'Passed' ? (
                  <Chip tone="green" check>
                    Passed
                  </Chip>
                ) : (
                  <Chip tone="red">Failed</Chip>
                )}
              </td>
            </tr>
          ))}
          {!shown.length ? (
            <tr>
              <td colSpan={9} className="px-3 py-8 text-center text-ink-2">
                No consignments match these filters.
              </td>
            </tr>
          ) : null}
        </GridTable>
        <BoxPages page={cur} pages={pages} onPage={setPage} total={`Showing ${rows.length ? `${(cur - 1) * PAGE + 1}–${Math.min(cur * PAGE, rows.length)}` : 0} of ${rows.length} consignments`} />
      </Box>
    </div>
  );
}
