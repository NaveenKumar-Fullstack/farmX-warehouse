'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useMemo, useState, type ReactNode} from 'react';
import {ArrowDown, ArrowUp} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {FlowCrumbs} from '@/components/inbound/GateKit';
import {Box, Chip, GridTable, primaryBtn} from '@/components/inbound/RecvKit';
import {ApiErrorState, ComingSoon, EmptyState, PageSkeleton} from '@/components/ui/ApiStates';
import {Dropdown} from '@/components/ui/Dropdown';
import {cn, fmt} from '@/lib/hooks';
import {GRN_LABEL, GRN_TONE, lastDays, receivingGrnRepository as repo, type GrnStatus, type InboundOverview} from '@/repositories/receiving-grn.repository';
import {useScope} from '@/store';
import {useCan} from '@/store/shell';

type Range = 'today' | '7d' | '30d';
const RANGE_DAYS: Record<Range, number> = {today: 1, '7d': 7, '30d': 30};
const TABS: GrnStatus[] = ['READY', 'PENDING_APPROVAL', 'BLOCKED', 'GENERATED'];
const filterCls = 'h-9 rounded-sm px-3 text-[0.84rem] shadow-none';
const dayLabel = (d: string) => new Date(`${d}T00:00:00+05:30`).toLocaleDateString('en-IN', {day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata'});

/** Receiving trend: smooth area chart with a hover read-out (overview.trend: received units + consignments per day). */
function Trend({data}: {data: InboundOverview['trend']}) {
  const [hi, setHi] = useState(() => data.reduce((m, p, i) => (p.receivedQty > data[m].receivedQty ? i : m), 0));
  if (!data.length) return <EmptyState title="No receipts in this period" />;
  const W = 540;
  const H = 150;
  const max = Math.max(1, ...data.map(p => p.receivedQty)) * 1.15;
  const x = (i: number) => (data.length === 1 ? W / 2 : 20 + (i * (W - 40)) / (data.length - 1));
  const y = (v: number) => H - (v / max) * (H - 10);
  const line = data.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.receivedQty)}`).join(' ');
  const p = data[Math.min(hi, data.length - 1)];
  const every = Math.max(1, Math.ceil(data.length / 8));
  const step = data.length > 1 ? (W - 40) / (data.length - 1) : 60;
  return (
    <div className="min-w-0">
      <p className="mb-1 ml-auto w-fit max-w-full rounded-full border border-line px-3 py-1 text-[0.76rem] font-semibold tracking-[0.03em] break-words" aria-live="polite">
        {dayLabel(p.day)}: {fmt(p.receivedQty)} units · {p.consignments} Consignments
      </p>
      <svg viewBox={`0 0 ${W} ${H + 26}`} className="w-full" role="img" aria-label="Received quantity by day">
        <defs>
          <linearGradient id="grn-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#f97316" stopOpacity=".32" />
            <stop offset="1" stopColor="#f97316" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map(f => (
          <line key={f} x1="20" x2={W - 20} y1={H * f} y2={H * f} stroke="var(--line)" strokeDasharray="4 4" />
        ))}
        {data.length > 1 ? <path d={`${line} L${x(data.length - 1)},${H} L${x(0)},${H} Z`} fill="url(#grn-area)" /> : null}
        <path d={line} fill="none" stroke="#ea580c" strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx={x(Math.min(hi, data.length - 1))} cy={y(p.receivedQty)} r="5" fill="#c2410c" stroke="var(--surface)" strokeWidth="2" />
        {data.map((d, i) => (
          <g key={d.day}>
            {i % every === 0 ? (
              <text x={x(i)} y={H + 20} textAnchor="middle" fontSize="11" fill="var(--ink-2)">
                {dayLabel(d.day)}
              </text>
            ) : null}
            <rect x={x(i) - step / 2} y="0" width={step} height={H} fill="transparent" onMouseEnter={() => setHi(i)} onFocus={() => setHi(i)} tabIndex={0} aria-label={`${d.day}: ${d.receivedQty} units`} />
          </g>
        ))}
      </svg>
    </div>
  );
}

/** Figma "GRN & Consignments" overview (GET receiving/overview, counts, top-vendors, receiving list). */
export default function GrnDashboardPage() {
  const router = useRouter();
  const can = useCan();
  const wh = useScope(s => s.warehouse);
  const warehouseId = wh && wh !== 'all' ? wh : '';
  const [tab, setTab] = useState<GrnStatus>('READY');
  const [range, setRange] = useState<Range>('7d');
  const [supplier, setSupplier] = useState('all');
  const period = useMemo(() => lastDays(RANGE_DAYS[range]), [range]);

  const overview = useLoad(signal => (warehouseId ? repo.overview(warehouseId, period, {signal}) : Promise.resolve(null)), [warehouseId, period]);
  const counts = useLoad(signal => (warehouseId ? repo.counts(warehouseId, {signal}) : Promise.resolve(null)), [warehouseId]);
  const vendors = useLoad(signal => (warehouseId ? repo.topVendors({warehouseId, ...period, limit: 5}, {signal}) : Promise.resolve(null)), [warehouseId, period]);
  const rows = useLoad(
    signal => (warehouseId ? repo.list({warehouseId, grnStatus: tab, vendorId: supplier === 'all' ? undefined : supplier, page: 1, limit: 6}, {signal}) : Promise.resolve(null)),
    [warehouseId, tab, supplier],
  );

  const head = (
    <div className="min-w-0">
      <FlowCrumbs items={[{label: 'Inbound Operations', href: '/inbound/dashboard'}, {label: 'GRN & Consignments'}]} />
      <h1 className="mt-2 text-[clamp(1.7rem,3vw,2.2rem)] leading-tight font-bold tracking-tight">GRN &amp; Consignments</h1>
      <p className="mt-1 text-ink-2">Accept verified stock, generate Goods Received Notes (GRN) and manage consignments.</p>
    </div>
  );
  if (!warehouseId)
    return (
      <div className="rise space-y-4">
        {head}
        <Box>
          <EmptyState title="Select a warehouse" body="Pick a warehouse in the switcher above to see its GRN and consignments." />
        </Box>
      </div>
    );
  if (overview.status === 'error' && !overview.data) return <ApiErrorState error={overview.error} onRetry={overview.retry} />;
  const d = overview.data;
  if (!d) return <PageSkeleton />;

  const c = counts.data;
  const tabCount = (s: GrnStatus) => (c ? {READY: c.grn.ready, PENDING_APPROVAL: c.grn.pendingApproval, BLOCKED: c.grn.blocked, GENERATED: c.grn.generated}[s] : null);
  const delta = d.received.delta.changePct;
  const kpis: {label: string; value: number | null; sub?: ReactNode}[] = [
    {
      label: 'Received Consignments',
      value: d.received.consignments,
      sub:
        delta === null ? null : (
          <span className={cn('flex items-center gap-1', delta >= 0 ? 'text-[#0f6b4f] dark:text-green' : 'text-[#b42318]')}>
            {delta >= 0 ? <ArrowUp size={12} /> : <ArrowDown size={12} />} {Math.abs(delta)}% vs previous period
          </span>
        ),
    },
    {label: 'At Gate', value: d.atGate},
    {label: 'In Receiving', value: d.inReceiving},
    {label: 'Awaiting QC', value: d.awaitingQc},
    {label: 'GRN Ready', value: d.grnReady},
    {label: 'GRN Posted Today', value: d.receivedGrn},
  ];
  const alerts = [
    {title: 'QC holds', ref: 'Stock held after inspection', count: d.qcHolds, href: '/inbound/consignments', tone: 'orange'},
    {title: 'Open discrepancies', ref: 'Variances waiting for a decision', count: d.discrepancies, href: '/receiving/variances', tone: 'orange'},
    {title: 'Labels pending', ref: 'Consignments waiting for QR labels', count: d.qrPending, href: '/qr-label', tone: 'grey'},
    {title: 'GRN ready', ref: 'Inspected, ready to post', count: d.grnReady, href: '/inbound/grn', tone: 'grey'},
  ];
  const vmax = Math.max(1, ...(vendors.data ?? []).map(v => v.receivings));
  const list = rows.data?.items ?? [];

  return (
    <div className="rise space-y-4">
      {head}

      <div className="flex flex-wrap items-center gap-2">
        <Dropdown value={range} onChange={setRange} ariaLabel="Date range" className={filterCls} options={[{id: '7d', label: 'Last 7 Days'}, {id: '30d', label: 'Last 30 Days'}, {id: 'today', label: 'Today'}]} />
        <Dropdown
          value={supplier}
          onChange={setSupplier}
          ariaLabel="Supplier"
          className={cn(filterCls, 'max-w-full min-w-[150px]')}
          options={[{id: 'all', label: 'All Suppliers'}, ...(vendors.data ?? []).map(v => ({id: v.vendor.id, label: v.vendor.name ?? v.vendor.id}))]}
        />
        <span className="flex-1" />
        {can('receiving.grn') ? (
          <Link href="/inbound/grn/create" className={cn(primaryBtn, 'h-9')}>
            + Generate GRN
          </Link>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {kpis.map(k => (
          <div key={k.label} className="min-w-0 rounded-[18px] border border-line bg-surface p-4 shadow-card">
            <p className="truncate text-[0.76rem] font-semibold tracking-[0.04em] text-ink-2" title={k.label}>
              {k.label}
            </p>
            <p className="mt-1 text-[1.6rem] leading-tight font-semibold tracking-tight">{k.value === null ? '—' : fmt(k.value)}</p>
            {k.sub ? <div className="mt-1 text-[0.74rem] font-semibold tracking-[0.04em]">{k.sub}</div> : null}
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
        <Box>
          <h2 className="text-[1.12rem] font-semibold">Receiving Trend</h2>
          <p className="text-[0.76rem] font-semibold tracking-[0.04em] text-ink-2">Received quantity (units) vs. consignments, {dayLabel(d.period.from)} – {dayLabel(d.period.to)}</p>
          <Trend key={`${d.period.from}${d.period.to}`} data={d.trend} />
        </Box>
        <Box title="Top Suppliers by GRN" right={<ComingSoon label="On-time % soon" />}>
          {vendors.status === 'error' && !vendors.data ? (
            <ApiErrorState error={vendors.error} onRetry={vendors.retry} className="border-0 py-6 shadow-none" />
          ) : !vendors.data ? (
            <div className="h-32 animate-pulse rounded-xl bg-muted" />
          ) : !vendors.data.length ? (
            <EmptyState title="No GRNs in this period" />
          ) : (
            <ul className="space-y-3 text-[0.86rem]">
              {vendors.data.map(v => (
                <li key={v.vendor.id} className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate" title={v.vendor.name ?? undefined}>
                      {v.vendor.name ?? '—'}
                    </span>
                    <b className="shrink-0">{v.receivings} GRN</b>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-muted">
                    <div className="h-2 rounded-full bg-[#ea580c]" style={{width: `${(v.receivings / vmax) * 100}%`}} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Box>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
        <Box>
          <div className="no-scrollbar flex gap-x-2 gap-y-2 overflow-x-auto border-b border-line pb-3 sm:flex-wrap">
            {TABS.map(t => (
              <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className={cn('h-8 shrink-0 rounded-sm px-3 text-[0.84rem] font-semibold whitespace-nowrap', tab === t ? 'bg-[#c2410c] text-white' : 'text-ink-2 hover:text-ink')}>
                {GRN_LABEL[t]} {tabCount(t) === null ? '' : `(${tabCount(t)})`}
              </button>
            ))}
            <Link href="/inbound/ledger" className="h-8 shrink-0 rounded-sm px-3 py-1.5 text-[0.84rem] font-semibold whitespace-nowrap text-ink-2 hover:text-ink">
              Consignment Ledger
            </Link>
          </div>
          {rows.status === 'error' ? (
            <ApiErrorState error={rows.error} onRetry={rows.retry} className="mt-4 border-0 shadow-none" />
          ) : (
            <GridTable className={cn('mt-4', rows.status === 'loading' && 'opacity-60')} head={['Consignment No.', 'ASN / PO', 'Supplier', 'Items', 'Received Qty', 'Status']} min={560}>
              {list.map(r => (
                <tr key={r.id} onClick={() => router.push(`/inbound/consignments/${r.id}`)} className="cursor-pointer transition hover:bg-surface-2">
                  <td className="px-3 py-3 font-bold whitespace-nowrap">{r.rcvNo}</td>
                  <td className="max-w-[140px] px-3 py-3">
                    <span className="block truncate" title={r.asnNo ?? r.poNo ?? undefined}>
                      {r.asnNo ?? r.poNo ?? '—'}
                    </span>
                  </td>
                  <td className="max-w-[180px] px-3 py-3">
                    <span className="block truncate" title={r.vendor?.name ?? undefined}>
                      {r.vendor?.name ?? '—'}
                    </span>
                  </td>
                  <td className="px-3 py-3">{r.lineCount}</td>
                  <td className="px-3 py-3 whitespace-nowrap">{fmt(r.receivedQty)} units</td>
                  <td className="px-3 py-3">{r.grnStatus ? <Chip tone={GRN_TONE[r.grnStatus]}>{r.grnNo && r.grnStatus === 'GENERATED' ? r.grnNo : GRN_LABEL[r.grnStatus]}</Chip> : <Chip tone="grey">{r.statusLabel}</Chip>}</td>
                </tr>
              ))}
              {!list.length && rows.status !== 'loading' ? (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-ink-2">
                    No consignments for this filter.
                  </td>
                </tr>
              ) : null}
            </GridTable>
          )}
        </Box>
        <Box
          title="Exception Alerts"
          right={
            <Link href="/inbound/consignments" className="text-[0.86rem] font-semibold text-[#c2410c] dark:text-orange">
              View All
            </Link>
          }>
          <ul className="space-y-3">
            {alerts.map(a => (
              <li key={a.title}>
                <Link href={a.href} className={cn('flex items-center gap-3 rounded-xl border p-3 transition hover:border-brand', a.tone === 'orange' && a.count > 0 ? 'border-[#fde3d3] bg-[#fff9f5] dark:border-line dark:bg-orange-soft/20' : 'border-line bg-surface-2/50')}>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[0.9rem]">{a.title}</b>
                    <span className="block truncate text-[0.76rem] font-semibold tracking-[0.04em] text-ink-2">{a.ref}</span>
                  </span>
                  <span className="grid h-7 min-w-7 shrink-0 place-items-center rounded-full bg-surface px-1.5 text-[0.8rem] font-bold shadow-card">{fmt(a.count)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Box>
      </div>
    </div>
  );
}
