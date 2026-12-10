'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useMemo, useState} from 'react';
import {ArrowUp} from 'lucide-react';
import {FlowCrumbs} from '@/components/inbound/GateKit';
import {Box, Chip, GridTable, primaryBtn} from '@/components/inbound/RecvKit';
import {Dropdown} from '@/components/ui/Dropdown';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import type {GrnTab} from '@/mocks/grnflow.mock';
import {grnflowRepository} from '@/repositories/grnflow.repository';

type Tab = GrnTab | 'ledger';
const STATUS: Record<GrnTab, {label: string; tone: 'green' | 'amber' | 'red' | 'blue'}> = {
  ready: {label: 'Ready for GRN', tone: 'green'},
  pending: {label: 'Pending Approval', tone: 'amber'},
  blocked: {label: 'Blocked', tone: 'red'},
  generated: {label: 'Generated', tone: 'blue'},
};
const filterCls = 'h-9 rounded-sm px-3 text-[0.84rem] shadow-none';

/** Receiving trend: smooth area chart with a hover read-out. */
function Trend({data}: {data: {day: string; kg: number; cons: number}[]}) {
  const [hi, setHi] = useState(data.reduce((m, p, i) => (p.kg > data[m].kg ? i : m), 0));
  const W = 540;
  const H = 150;
  const max = Math.max(...data.map(p => p.kg)) * 1.15;
  const x = (i: number) => 20 + (i * (W - 40)) / (data.length - 1);
  const y = (v: number) => H - (v / max) * (H - 10);
  const line = data.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.kg)}`).join(' ');
  const p = data[hi];
  return (
    <div>
      <p className="mb-1 ml-auto w-fit rounded-full border border-line px-3 py-1 text-[0.76rem] font-semibold tracking-[0.03em]" aria-live="polite">
        {p.day}: {p.kg.toLocaleString('en-IN')} kg · {p.cons} Consignments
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
        <path d={`${line} L${x(data.length - 1)},${H} L${x(0)},${H} Z`} fill="url(#grn-area)" />
        <path d={line} fill="none" stroke="#ea580c" strokeWidth="2.5" strokeLinejoin="round" />
        <circle cx={x(hi)} cy={y(p.kg)} r="5" fill="#c2410c" stroke="var(--surface)" strokeWidth="2" />
        {data.map((d, i) => (
          <g key={d.day}>
            <text x={x(i)} y={H + 20} textAnchor="middle" fontSize="11" fill="var(--ink-2)">
              {d.day}
            </text>
            <rect x={x(i) - 30} y="0" width="60" height={H} fill="transparent" onMouseEnter={() => setHi(i)} onFocus={() => setHi(i)} tabIndex={0} aria-label={`${d.day}: ${d.kg} kg`} />
          </g>
        ))}
      </svg>
    </div>
  );
}

/** Figma "GRN & Consignments" overview. */
export default function GrnDashboardPage() {
  const router = useRouter();
  const res = useResource(grnflowRepository.dashboard);
  const [tab, setTab] = useState<Tab>('ready');
  const [range, setRange] = useState('7d');
  const [supplier, setSupplier] = useState('all');
  const [wh, setWh] = useState('main');
  const [status, setStatus] = useState('all');
  const d = res.data;
  const rows = useMemo(() => (d ? d.rows.filter(r => r.tab === tab && (supplier === 'all' || r.supplier === supplier) && (status === 'all' || r.tab === status)) : []), [d, tab, supplier, status]);

  if (res.status === 'error') return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const suppliers = [...new Set(d.rows.map(r => r.supplier))];
  const perfColors = ['#1f8a70', '#f59e0b', '#dc2626'];
  const C = 2 * Math.PI * 42;

  return (
    <div className="rise space-y-4">
      <div>
        <FlowCrumbs items={[{label: 'Inbound Operations', href: '/inbound/dashboard'}, {label: 'GRN & Consignments'}]} />
        <h1 className="mt-2 text-[clamp(1.7rem,3vw,2.2rem)] leading-tight font-bold tracking-tight">GRN &amp; Consignments</h1>
        <p className="mt-1 text-ink-2">Accept verified stock, generate Goods Received Notes (GRN) and manage consignments.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Dropdown value={range} onChange={setRange} ariaLabel="Date range" className={filterCls} options={[{id: '7d', label: 'Last 7 Days'}, {id: '30d', label: 'Last 30 Days'}, {id: 'today', label: 'Today'}]} />
        <Dropdown value={supplier} onChange={setSupplier} ariaLabel="Supplier" className={cn(filterCls, 'min-w-[150px]')} options={[{id: 'all', label: 'All Suppliers'}, ...suppliers.map(s => ({id: s, label: s}))]} />
        <Dropdown value={wh} onChange={setWh} ariaLabel="Warehouse" className={filterCls} options={[{id: 'main', label: 'Main Warehouse'}, {id: 'eluru', label: 'Mother WH – Eluru'}, {id: 'tanuku', label: 'Tanuku C&F'}]} />
        <Dropdown value={status} onChange={setStatus} ariaLabel="Status" className={filterCls} options={[{id: 'all', label: 'All Status'}, ...d.tabs.map(t => ({id: t.id, label: t.label}))]} />
        <span className="flex-1" />
        <Link href="/inbound/grn/create" className={cn(primaryBtn, 'h-9')}>
          + Generate GRN
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {d.kpis.map(k => (
          <div key={k.label} className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
            <p className="text-[0.76rem] font-semibold tracking-[0.04em] text-ink-2">{k.label}</p>
            <p className="mt-1 text-[1.6rem] leading-tight font-semibold tracking-tight">{k.value}</p>
            <p className="mt-1 flex items-center gap-1 text-[0.74rem] font-semibold tracking-[0.04em] text-[#0f6b4f] dark:text-green">
              <ArrowUp size={12} /> {k.delta}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
        <Box>
          <h2 className="text-[1.12rem] font-semibold">Receiving Trend</h2>
          <p className="text-[0.76rem] font-semibold tracking-[0.04em] text-ink-2">Received quantity (kg) vs. consignments over time</p>
          <Trend data={d.trend} />
        </Box>
        <Box title="Supplier Performance (Last 7 Days)">
          <div className="flex flex-wrap items-center gap-6">
            <svg viewBox="0 0 100 100" className="size-[130px] shrink-0 -rotate-90" role="img" aria-label={`${d.perf[0].pct}% on-time GRN`}>
              {(() => {
                let off = 0;
                return d.perf.map((p, i) => {
                  const len = (p.pct / 100) * C;
                  const el = <circle key={p.label} cx="50" cy="50" r="42" fill="none" stroke={perfColors[i]} strokeWidth="9" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} />;
                  off += len;
                  return el;
                });
              })()}
              <text x="50" y="48" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--ink)" transform="rotate(90 50 50)">
                {d.perf[0].pct}%
              </text>
              <text x="50" y="62" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="var(--ink-2)" transform="rotate(90 50 50)">
                On-time GRN
              </text>
            </svg>
            <ul className="min-w-[180px] flex-1 space-y-3 text-[0.86rem]">
              {d.perf.map((p, i) => (
                <li key={p.label} className="flex items-center gap-2">
                  <span className="size-2 rounded-full" style={{background: perfColors[i]}} />
                  <span className="flex-1">{p.label}</span>
                  <b>{p.pct}%</b>
                </li>
              ))}
            </ul>
          </div>
        </Box>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
        <Box>
          <div className="flex flex-wrap gap-x-2 gap-y-2 border-b border-line pb-3">
            {d.tabs.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} aria-pressed={tab === t.id} className={cn('h-8 rounded-sm px-3 text-[0.84rem] font-semibold', tab === t.id ? 'bg-[#c2410c] text-white' : 'text-ink-2 hover:text-ink')}>
                {t.label} ({t.count})
              </button>
            ))}
            <Link href="/inbound/ledger" className="h-8 rounded-sm px-3 py-1.5 text-[0.84rem] font-semibold text-ink-2 hover:text-ink">
              Consignment Ledger
            </Link>
          </div>
          <GridTable className="mt-4" head={['Consignment No.', 'ASN No.', 'Supplier', 'Items', 'Received Qty', 'Status']} min={520}>
            {rows.map(r => (
              <tr key={r.cn} onClick={() => router.push(`/inbound/consignments/${r.cn}`)} className="cursor-pointer transition hover:bg-surface-2">
                <td className="px-3 py-3 font-bold">{r.cn}</td>
                <td className="px-3 py-3">{r.asn}</td>
                <td className="px-3 py-3">{r.supplier}</td>
                <td className="px-3 py-3">{r.items}</td>
                <td className="px-3 py-3 whitespace-nowrap">{r.qty}</td>
                <td className="px-3 py-3">
                  <Chip tone={STATUS[r.tab].tone}>{STATUS[r.tab].label}</Chip>
                </td>
              </tr>
            ))}
            {!rows.length ? (
              <tr>
                <td colSpan={6} className="px-3 py-8 text-center text-ink-2">
                  No consignments for this filter.
                </td>
              </tr>
            ) : null}
          </GridTable>
        </Box>
        <Box
          title="Exception Alerts"
          right={
            <Link href="/inbound/consignments" className="text-[0.86rem] font-semibold text-[#c2410c] dark:text-orange">
              View All
            </Link>
          }>
          <ul className="space-y-3">
            {d.alerts.map(a => (
              <li key={a.title}>
                <Link href={a.href} className={cn('flex items-center gap-3 rounded-xl border p-3 transition hover:border-brand', a.tone === 'orange' ? 'border-[#fde3d3] bg-[#fff9f5] dark:border-line dark:bg-orange-soft/20' : 'border-line bg-surface-2/50')}>
                  <span className="min-w-0 flex-1">
                    <b className="block text-[0.9rem]">{a.title}</b>
                    <span className="text-[0.76rem] font-semibold tracking-[0.04em] text-ink-2">{a.ref}</span>
                  </span>
                  <span className="grid size-7 place-items-center rounded-full bg-surface text-[0.8rem] font-bold shadow-card">{a.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Box>
      </div>
    </div>
  );
}
