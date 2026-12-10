'use client';
import {useRouter} from 'next/navigation';
import {useEffect, useMemo, useState} from 'react';
import {Archive, CalendarDays, Check, CheckCircle2, Clock3, FileText, Search, TrendingUp, TriangleAlert} from 'lucide-react';
import {BoxPages} from '@/components/inbound/GateKit';
import {Box, Chip, GridTable, Kpi, LineTabs, PageCard, StagePills, grnCrumbs, outlineBtn, primaryBtn, type Tone} from '@/components/inbound/RecvKit';
import {Dropdown} from '@/components/ui/Dropdown';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {GrnQueueRow, GrnStatus} from '@/mocks/grnflow.mock';
import {grnflowRepository} from '@/repositories/grnflow.repository';
import {toast} from '@/store';

const TONE: Record<GrnStatus, Tone> = {'Ready for GRN': 'blue', 'Pending Approval': 'amber', Blocked: 'red', Generated: 'green'};
const TABS = [
  {id: 'queue', label: 'GRN Queue'},
  {id: 'cons', label: 'Consignments', href: '/inbound/consignments'},
  {id: 'debit', label: 'Vendor Debit Notes', href: '/receiving/debit-note'},
  {id: 'score', label: 'Vendor Scorecard', href: '/receiving/scorecard'},
];
const PAGE = 6;
const ctrl = 'h-9 rounded-sm px-3 text-[0.84rem] shadow-none';

/** Figma "GRN & Consignments" — GRN queue with the shipment side panel. */
export default function GrnQueuePage() {
  const router = useRouter();
  const res = useResource(grnflowRepository.queue);
  const [rows, setRows] = useState<GrnQueueRow[]>([]);
  const [sel, setSel] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | GrnStatus>('all');
  const [vendor, setVendor] = useState('all');
  const [range, setRange] = useState('all');
  const [page, setPage] = useState(1);
  const d = res.data;
  useEffect(() => {
    if (!d) return;
    setRows(d.rows);
    setSel(d.rows[0].asn);
  }, [d]);

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return rows.filter(r => (status === 'all' || r.status === status) && (vendor === 'all' || r.vendor === vendor) && (range === 'all' || r.asnDate.startsWith(range)) && (!n || `${r.asn} ${r.po} ${r.vendor} ${r.grn ?? ''}`.toLowerCase().includes(n)));
  }, [rows, q, status, vendor, range]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d || !rows.length) return <PageSkeleton />;

  const n = (s: GrnStatus) => rows.filter(r => r.status === s).length;
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const cur = Math.min(page, pages);
  const shown = list.slice((cur - 1) * PAGE, cur * PAGE);
  const r = rows.find(x => x.asn === sel) ?? rows[0];
  const generate = () => {
    const id = `GRN-2025-${String(1486 + n('Generated')).padStart(5, '0')}`;
    setRows(p => p.map(x => (x.asn === r.asn ? {...x, status: 'Generated', grn: id} : x)));
    toast.success('GRN generated', `${id} · ${r.vendor}`);
  };

  return (
    <div className="rise space-y-4">
      <PageCard crumbs={[{label: 'Home', href: '/dashboard'}, ...grnCrumbs().slice(0, 1), {label: 'GRN & Consignments'}]} title="GRN & Consignments" subtitle="Generate Goods Receipt Notes (GRN), manage consignments and track vendor-wise receipts." right={<StagePills labels={['ASN Verified', 'Gate & Dock', 'Receiving & QC', 'GRN (Current)', 'QR Generation', 'Put-away']} current={3} />} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi tone="blue" icon={<FileText size={18} />} label="Ready for GRN" value={n('Ready for GRN')} />
        <Kpi tone="amber" icon={<Clock3 size={18} />} label="Pending Approval" value={n('Pending Approval')} />
        <Kpi tone="red" icon={<TriangleAlert size={18} />} label="Blocked GRN" value={n('Blocked')} />
        <Kpi tone="green" icon={<CheckCircle2 size={18} />} label="Generated GRN" value={d.kpis.generatedBase + n('Generated')} />
        <Kpi tone="orange" icon={<Archive size={18} />} label="Total Consignments" value={d.kpis.total} />
        <Kpi tone="green" icon={<TrendingUp size={18} />} label="Vendor Variance" value={<span className="text-[#0f6b4f] dark:text-green">{d.kpis.variance}</span>} />
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-[1.9fr_1fr]">
        <Box>
          <LineTabs tabs={TABS} value="queue" />
          <div className="mt-4 flex flex-wrap items-stretch divide-x divide-line rounded-sm border border-line">
            <label className="flex min-w-[200px] flex-1 items-center gap-2 px-3">
              <Search size={15} className="text-ink-2" />
              <input value={q} onChange={e => (setQ(e.target.value), setPage(1))} placeholder="Search by ASN, PO, Vendor, or GRN..." aria-label="Search GRN queue" className="h-9 min-w-0 flex-1 bg-transparent text-[0.84rem] outline-none placeholder:text-ink-3" />
            </label>
            <Dropdown value={status} onChange={v => (setStatus(v), setPage(1))} ariaLabel="Status" label={`Status: ${status === 'all' ? 'All' : status}`} className={cn(ctrl, 'min-w-[120px] border-0')} options={[{id: 'all', label: 'All'}, ...(['Ready for GRN', 'Pending Approval', 'Blocked', 'Generated'] as const).map(s => ({id: s, label: s}))]} />
            <Dropdown value={vendor} onChange={v => (setVendor(v), setPage(1))} ariaLabel="Vendor" align="right" label={`Vendor: ${vendor === 'all' ? 'All' : vendor}`} className={cn(ctrl, 'min-w-[120px] border-0')} options={[{id: 'all', label: 'All'}, ...[...new Set(rows.map(x => x.vendor))].map(v => ({id: v, label: v}))]} />
          </div>
          <div className="mt-2">
            <Dropdown value={range} onChange={v => (setRange(v), setPage(1))} ariaLabel="Date range" icon={<CalendarDays size={14} />} label={range === 'all' ? 'Date Range' : `ASN ${range} Jan 2025`} className={ctrl} options={[{id: 'all', label: 'All dates'}, {id: '08', label: '08 Jan 2025'}, {id: '09', label: '09 Jan 2025'}, {id: '10', label: '10 Jan 2025'}, {id: '11', label: '11 Jan 2025'}]} />
          </div>
          <GridTable className="mt-4" head={['ASN No.', 'PO No.', 'Vendor', 'Items', 'Received Qty', 'GRN Status']} min={640}>
            {shown.map(x => (
              <tr key={x.asn} onClick={() => setSel(x.asn)} aria-selected={x.asn === r.asn} className={cn('cursor-pointer transition hover:bg-surface-2', x.asn === r.asn && 'bg-[#fffaf6] dark:bg-orange-soft/20')}>
                <td className={cn('px-3 py-3 font-bold whitespace-nowrap', x.asn === r.asn && 'text-[#c2410c] dark:text-orange')}>{x.asn}</td>
                <td className="px-3 py-3 whitespace-nowrap">{x.po}</td>
                <td className="px-3 py-3">{x.vendor}</td>
                <td className="px-3 py-3">{x.items}</td>
                <td className="px-3 py-3">{x.qty.toLocaleString('en-IN')}</td>
                <td className="px-3 py-3">
                  <Chip tone={TONE[x.status]}>{x.status === 'Generated' ? `Generated · ${x.grn}` : x.status}</Chip>
                </td>
              </tr>
            ))}
            {!shown.length ? (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-ink-2">
                  No consignments match.
                </td>
              </tr>
            ) : null}
          </GridTable>
          <BoxPages page={cur} pages={pages} onPage={setPage} total={`Showing ${list.length ? `${(cur - 1) * PAGE + 1}–${Math.min(cur * PAGE, list.length)}` : 0} of ${list.length} consignments`} />
        </Box>

        <Box className="xl:sticky xl:top-20">
          <div className="flex items-center gap-3 border-b border-line pb-3">
            <h2 className="flex-1 text-[1.15rem] font-semibold">{r.asn}</h2>
            <Chip tone={TONE[r.status]}>{r.status}</Chip>
          </div>
          <h3 className="mt-3 font-semibold">Shipment Details</h3>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-3 border-b border-line pb-3 text-[0.86rem]">
            {[
              ['Vendor', r.vendor],
              ['Consignment No.', r.cn],
              ['PO No.', r.po],
              ['ASN Date', r.asnDate],
              ['Expected Date', r.expected],
              ['Receiving Dock', r.dock],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-[0.74rem] font-semibold tracking-[0.04em] text-ink-2">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-3 font-semibold">Received Items ({r.items})</h3>
          <GridTable className="mt-2" head={['Item / SKU', 'Qty', 'Status']} min={300}>
            {r.lines.map(l => (
              <tr key={l.name} className="text-[0.8rem]">
                <td className="px-3 py-1.5 font-semibold">{l.name}</td>
                <td className="px-3 py-1.5 font-semibold whitespace-nowrap">{l.qty}</td>
                <td className={cn('px-3 py-1.5 font-semibold whitespace-nowrap', l.status === 'Accepted' ? 'text-[#0f6b4f] dark:text-green' : 'text-[#b42318]')}>
                  {l.status === 'Accepted' ? '✓' : '✕'} {l.status}
                </td>
              </tr>
            ))}
          </GridTable>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button onClick={() => router.push(r.status === 'Generated' ? `/inbound/grn/${r.grn}` : '/inbound/grn/create')} className={outlineBtn}>
              {r.status === 'Generated' ? 'View GRN' : 'Preview GRN'}
            </button>
            <button
              disabled={r.status === 'Generated'}
              onClick={() => {
                if (r.status === 'Blocked') return toast.error('GRN blocked', 'Resolve the rejected line before generating.');
                if (r.status === 'Pending Approval') return router.push('/inbound/grn/GRN-2025-01486');
                generate();
              }}
              className={cn(primaryBtn, '!rounded-sm')}>
              <Check size={15} /> {r.status === 'Pending Approval' ? 'Review Approval' : r.status === 'Generated' ? 'Generated' : 'Generate GRN'}
            </button>
          </div>
        </Box>
      </div>
    </div>
  );
}
