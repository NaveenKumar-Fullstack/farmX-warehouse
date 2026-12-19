'use client';
import Link from 'next/link';
import {type ReactNode} from 'react';
import {Archive, ArrowUp, BarChart3, Box, CalendarDays, CircleCheck, Clock, Layers, PackageCheck, RefreshCw, ShieldCheck, Users, Wallet} from 'lucide-react';
import {ProductName, VendorName} from '@/components/vendor/VendorFlow';
import {useDashScope} from '@/components/dashboard/useDash';
import {ApiErrorState, ComingSoon} from '@/components/ui/ApiStates';
import {PageSkeleton} from '@/components/ui/primitives';
import {useLoad} from '@/api/useOp';
import {CardLink} from '@/components/ui/CardLink';
import {cn} from '@/lib/hooks';
import {vendorDashboardRepository as repo, type OwnershipKpis, type Scorecard, type TitleEvent, type TopVendor} from '@/repositories/vendor-dashboard.repository';

/** ₹ from a rupee decimal string, compact (Cr / L). */
const money = (v: string | number | null | undefined) => {
  if (v === null || v === undefined || v === '') return '—';
  const n = Number(v);
  if (Math.abs(n) >= 1e7) return `₹ ${(n / 1e7).toFixed(2)} Cr`;
  if (Math.abs(n) >= 1e5) return `₹ ${(n / 1e5).toFixed(2)} L`;
  return `₹ ${n.toLocaleString('en-IN', {maximumFractionDigits: 0})}`;
};
const nf = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toLocaleString('en-IN'));
const pct = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${n.toLocaleString('en-IN', {maximumFractionDigits: 1})}%`);

/* ------------------------------------------------------------------ layout bits */

function Card({title, action, children, className}: {title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string}) {
  return (
    <section className={cn('flex min-w-0 flex-col rounded-[18px] border border-line bg-surface p-5 shadow-card', className)}>
      {title ? (
        <div className="mb-3 flex items-start gap-3">
          <h2 className="min-w-0 flex-1 text-[0.98rem] leading-snug font-bold">{title}</h2>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

function Kpi({label, value, icon, tile, delta, href}: {href?: string; label: string; value: ReactNode; icon: ReactNode; tile: string; delta?: number}) {
  return (
    <CardLink href={href} className="flex min-w-0 items-center gap-3 rounded-[18px] border border-line bg-surface px-3.5 py-5 shadow-card">
      <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl', tile)}>{icon}</span>
      <div className="min-w-0">
        <p className="text-[0.74rem] leading-tight text-ink-2">{label}</p>
        <p className="mt-1 flex items-baseline gap-2 whitespace-nowrap">
          <span className="text-[1.3rem] leading-tight font-bold">{value}</span>
          {delta != null ? (
            <span className="inline-flex items-center text-[0.7rem] font-semibold text-green">
              <ArrowUp size={11} strokeWidth={2.6} />+{delta}%
            </span>
          ) : null}
        </p>
      </div>
    </CardLink>
  );
}

function Dot({color}: {color: string}) {
  return <span className="size-2 shrink-0 rounded-full" style={{background: color}} />;
}

/* ------------------------------------------------------------------ hero */

const TABS = [
  {label: 'Overview', href: '/vendors'},
  {label: 'Vendors', href: '/vendors/portal'},
  {label: 'PO & Supply', href: '/in-stock/restock/po'},
  {label: 'Consignment / SOR', href: '/vendors/ownership'},
  {label: 'Payables', href: '/vendors/payables'},
  {label: 'Settlement', href: '/vendors/settlement'},
  {label: 'Scorecard', href: '/vendors/portal'},
];

const BOARD_COLS = ['#0f9fa8', '#0f9fa8', '#1d8fd8', '#0f9fa8', '#0f9fa8', '#1d8fd8'];
const DOT_COLORS = ['#22c55e', '#f59e0b', '#3b82f6', '#ef4444'];

/** Six-step workflow board with people working at desks (Figma hero illustration). */
function WorkflowIllustration() {
  return (
    <svg viewBox="0 0 380 160" preserveAspectRatio="xMidYMid meet" className="h-full w-full" role="img" aria-label="Vendor workflow board with six steps and a team at their desks">
      <defs>
        <linearGradient id="vsFloor" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#eef6fb" />
          <stop offset="1" stopColor="#e3eef6" />
        </linearGradient>
      </defs>
      <rect width="380" height="160" rx="12" fill="url(#vsFloor)" />
      {/* board */}
      <rect x="6" y="6" width="368" height="86" rx="6" fill="#ffffff" stroke="#d6e3ee" />
      {BOARD_COLS.map((c, i) => {
        const x = 12 + i * 60;
        return (
          <g key={i}>
            <rect x={x} y="12" width="54" height="74" rx="3" fill="#f7fafc" stroke="#dfe8f0" />
            <rect x={x} y="12" width="54" height="12" rx="3" fill={c} />
            <rect x={x + 8} y="16.5" width="38" height="3" rx="1.5" fill="#fff" opacity="0.85" />
            {[0, 1, 2, 3].map(r => (
              <g key={r}>
                <circle cx={x + 6} cy={31 + r * 8} r="2" fill={DOT_COLORS[(i + r) % 4]} />
                <rect x={x + 11} y={29.8 + r * 8} width={34 - ((i + r) % 3) * 6} height="2.6" rx="1.3" fill="#c9d5e1" />
              </g>
            ))}
            {[0, 1, 2].map(b => (
              <rect key={b} x={x + 5 + b * 16} y="66" width="13" height="13" rx="2" fill={b === 1 ? '#fde3cf' : '#dbeafe'} stroke={b === 1 ? '#fb923c' : '#60a5fa'} strokeWidth="0.8" />
            ))}
            {i < 5 ? <path d={`M${x + 55} 49 l4 0`} stroke="#94a3b8" strokeWidth="1.2" /> : null}
          </g>
        );
      })}
      {/* desks & people */}
      {[30, 120, 210, 300].map((x, i) => (
        <g key={x}>
          {/* chair */}
          <rect x={x - 4} y="118" width="12" height="22" rx="3" fill="#334155" />
          {/* person */}
          <circle cx={x + 10} cy="111" r="6" fill="#f2c4a0" />
          <path d={`M${x + 4} 105 q6 -6 12 0`} fill={i % 2 ? '#3f2a1d' : '#1f2937'} />
          <path d={`M${x + 1} 140 q0 -20 9 -22 q9 2 9 22 z`} fill={i % 2 ? '#2563eb' : '#0f766e'} />
          {/* desk */}
          <rect x={x + 16} y="128" width="50" height="4" rx="1.5" fill="#cbd5e1" />
          <rect x={x + 20} y="132" width="3" height="18" fill="#94a3b8" />
          <rect x={x + 59} y="132" width="3" height="18" fill="#94a3b8" />
          {/* monitor */}
          <rect x={x + 32} y="108" width="26" height="17" rx="2" fill="#1e3a5f" />
          <rect x={x + 34} y="110" width="22" height="13" rx="1" fill="#38bdf8" opacity="0.55" />
          <rect x={x + 43} y="125" width="4" height="3" fill="#475569" />
          <rect x={x + 22} y="125" width="8" height="3" rx="1" fill="#f97316" />
        </g>
      ))}
      {/* standing person + plant */}
      <circle cx="366" cy="104" r="5.5" fill="#e9b48e" />
      <path d="M359 150 l1 -38 q6 -5 12 0 l1 38 z" fill="#f97316" />
      <rect x="2" y="134" width="12" height="16" rx="2" fill="#e2a46b" />
      <circle cx="8" cy="128" r="8" fill="#22c55e" opacity="0.85" />
    </svg>
  );
}

function Hero() {
  return (
    <header className="relative overflow-hidden rounded-[18px] border border-line bg-[linear-gradient(90deg,var(--surface)_45%,#fff3e8)] shadow-card dark:bg-surface">
      <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[40%] items-center py-2 pr-2 md:flex">
        <WorkflowIllustration />
      </div>
      <div className="relative z-10 px-6 py-6 md:pr-[40%] xl:pr-[38%]">
        <h1 className="text-[clamp(1.6rem,2.4vw,1.9rem)] leading-tight font-bold tracking-tight">
          Vendor &amp; <span className="text-brand">Settlement</span>
        </h1>
        <p className="mt-1.5 text-[0.86rem] text-ink-2">Manage vendors, consumption (SOR/Purchase), payables and settlements.</p>
      </div>
      <nav aria-label="Vendor sections" className="relative z-10 -mt-1 flex flex-wrap gap-2 px-6 pb-6">
        {TABS.map((t, i) => (
          <Link
            key={t.label}
            href={t.href}
            aria-current={i === 0 ? 'page' : undefined}
            className={cn(
              'inline-flex h-8 items-center rounded-lg border px-3.5 text-[0.76rem] whitespace-nowrap transition',
              i === 0 ? 'border-brand bg-brand font-semibold text-white shadow-[0_8px_18px_-10px_#ff5a14]' : 'border-line bg-surface font-medium text-ink hover:border-brand hover:text-brand',
            )}>
            {t.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

/* ------------------------------------------------------------------ charts */

function Donut({parts, colors, size, stroke, children, label}: {parts: {pct: number}[]; colors: string[]; size: number; stroke: number; children: ReactNode; label: string}) {
  const r = 50 - stroke / 2 - 1;
  const c = 2 * Math.PI * r;
  const gap = parts.length > 1 ? 1.6 : 0;
  let acc = 0;
  return (
    <div className="relative shrink-0" style={{width: size, height: size}}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img" aria-label={label}>
        <circle cx={50} cy={50} r={r} fill="none" className="stroke-track" strokeWidth={stroke} />
        {parts.map((p, i) => {
          const len = (p.pct / 100) * c;
          const el = <circle key={i} cx={50} cy={50} r={r} fill="none" stroke={colors[i]} strokeWidth={stroke} strokeDasharray={`${Math.max(0, len - gap)} ${c - len + gap}`} strokeDashoffset={-acc} />;
          acc += len;
          return el;
        })}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ panels */
const LINE = '#f97316';

/** No panel route returns this yet (Future). */
function Soon({text}: {text: string}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center">
      <ComingSoon />
      <p className="max-w-[260px] text-[0.74rem] text-ink-2">{text}</p>
    </div>
  );
}

const PERF_ICON = [
  {Icon: CircleCheck, tile: 'bg-green-soft text-green'},
  {Icon: ShieldCheck, tile: 'bg-blue-soft text-blue'},
  {Icon: RefreshCw, tile: 'bg-orange-soft text-orange'},
  {Icon: Clock, tile: 'bg-purple-soft text-purple'},
];

function VendorPerformance({s}: {s: Scorecard}) {
  const rows = [
    {label: 'On time in full', value: pct(s.otifPct), target: `target ${s.targets.otifPct}%`},
    {label: 'Acceptance (QC)', value: pct(s.acceptancePct), target: `rejection ≤ ${s.targets.rejectionPct}%`},
    {label: 'Receipt variance', value: pct(s.receiptVariancePct), target: `target ≤ ${s.targets.receiptVariancePct}%`},
    {label: 'Shelf-life quality', value: pct(s.expiryQualityPct), target: `target ${s.targets.expiryQualityPct}%`},
  ];
  return (
    <>
      <ul className="space-y-3">
        {rows.map((r, i) => {
          const P = PERF_ICON[i]!;
          return (
            <li key={r.label} className="flex items-center gap-3">
              <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', P.tile)}>
                <P.Icon size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[0.76rem] text-ink-2">{r.label}</p>
                <p className="text-[0.66rem] text-ink-3">{r.target}</p>
              </div>
              <b className="text-[0.95rem]">{r.value}</b>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 border-t border-line pt-3 text-[0.74rem] text-ink-2">
        {nf(s.receivings)} receipts · rating <b className="text-ink">{s.rating.band ? `${s.rating.band} (${s.rating.score})` : '—'}</b> · {nf(s.claims.active)} open claims, {nf(s.claims.overdueResponses)} overdue vendor responses
      </p>
    </>
  );
}

const SPLIT = [
  {key: 'SOR', label: 'SOR (consignment)', color: LINE},
  {key: 'FARMX', label: 'Purchase (FarmX-owned)', color: '#a855f7'},
  {key: 'JIT', label: 'Vendor-title (JIT)', color: '#38bdf8'},
] as const;

function PurchaseVsSor({k}: {k: OwnershipKpis}) {
  return (
    <div className="flex flex-wrap items-center gap-5">
      <Donut parts={SPLIT.map(p => ({pct: k[p.key].pctOfTotal}))} colors={SPLIT.map(p => p.color)} size={150} stroke={16} label={SPLIT.map(p => `${p.label} ${k[p.key].pctOfTotal}%`).join(', ')}>
        <p className="text-[0.66rem] text-ink-3">{k.unit}</p>
        <p className="text-[0.95rem] font-bold">{nf(k.SOR.onHand + k.FARMX.onHand + k.JIT.onHand)}</p>
      </Donut>
      <ul className="min-w-0 flex-1 space-y-2.5 text-[0.76rem]">
        {SPLIT.map(p => (
          <li key={p.key} className="flex items-center gap-2">
            <Dot color={p.color} />
            <span className="min-w-0 flex-1 truncate">{p.label}</span>
            <b className="whitespace-nowrap">{money(k[p.key].value)}</b>
            <span className="w-12 text-right text-ink-3">{pct(k[p.key].pctOfTotal)}</span>
          </li>
        ))}
        <li className="pt-1 text-[0.68rem] text-ink-3">Valued at {k.valueBasis.toLowerCase().replace(/_/g, ' ')}</li>
      </ul>
    </div>
  );
}

function TopVendors({v}: {v: TopVendor[]}) {
  if (!v.length) return <p className="py-6 text-center text-[0.8rem] text-ink-2">No receipts in this period.</p>;
  return (
    <ul className="divide-y divide-line">
      {v.map((t, i) => (
        <li key={t.vendor.id} className="flex items-center gap-2.5 py-3 first:pt-1 last:pb-0">
          <span className={cn('grid size-9 shrink-0 place-items-center rounded-full text-[0.7rem] font-bold', ['bg-orange-soft text-orange', 'bg-blue-soft text-blue', 'bg-green-soft text-green'][i % 3])}>{i + 1}</span>
          <p className="min-w-0 flex-1 truncate text-[0.78rem] font-bold" title={t.vendor.name ?? ''}>
            {t.vendor.name ?? '—'}
          </p>
          <p className="shrink-0 text-[0.78rem] font-bold whitespace-nowrap">{nf(t.receivings)} receipts</p>
        </li>
      ))}
    </ul>
  );
}

function TitleEvents({rows}: {rows: TitleEvent[]}) {
  if (!rows.length) return <p className="py-6 text-center text-[0.8rem] text-ink-2">No title events yet.</p>;
  return (
    <div className="thin-scroll overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-[0.78rem]">
        <thead>
          <tr className="text-[0.7rem] text-ink-3">
            {['When', 'Event', 'Reference', 'Vendor', 'Product', 'Qty', 'Unit price'].map(h => (
              <th key={h} className="px-2 py-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.slice(0, 8).map(t => (
            <tr key={t.id}>
              <td className="px-2 py-2.5 whitespace-nowrap">{new Date(t.occurredAt).toLocaleString('en-IN', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'})}</td>
              <td className="px-2 py-2.5">
                <span className={cn('rounded-full px-2 py-0.5 text-[0.68rem] font-semibold', t.kind === 'TRANSFER' ? 'bg-blue-soft text-blue' : t.kind === 'LOSS' ? 'bg-red-soft text-red' : 'bg-amber-soft text-[#b45309]')}>
                  {t.kind === 'TRANSFER' ? 'Title transfer' : t.kind === 'LOSS' ? 'Loss' : 'Reversal'}
                </span>
              </td>
              <td className="px-2 py-2.5 whitespace-nowrap">{t.refNo ?? '—'}</td>
              <td className="px-2 py-2.5">
                <VendorName id={t.vendorId} />
              </td>
              <td className="px-2 py-2.5">
                <ProductName id={t.variantId} />
              </td>
              <td className="px-2 py-2.5">{nf(t.qty)}</td>
              <td className="px-2 py-2.5 whitespace-nowrap">{t.unitPrice === null ? '—' : `₹${t.unitPrice.toLocaleString('en-IN')}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** "Create PO" and "Process Settlement" are not warehouse actions (D2). */
const QUICK = [
  {label: 'Record Supply', href: '/inbound/expected', Icon: PackageCheck},
  {label: 'Manage SOR', href: '/vendors/ownership', Icon: Box},
  {label: 'Consignment Ageing', href: '/vendors/ageing', Icon: Layers},
  {label: 'Vendor Scorecard', href: '/vendors/portal', Icon: BarChart3},
  {label: 'Payment Schedule', href: '/vendors/payables', Icon: CalendarDays},
];

function State<T>({res, children}: {res: {status: string; data?: T; error?: unknown; retry: () => void}; children: (d: T) => ReactNode}) {
  if (res.status === 'error') return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (res.data === undefined) return <PageSkeleton />;
  return <>{children(res.data)}</>;
}

/* ------------------------------------------------------------------ page */

export default function VendorSettlementPage() {
  const {warehouseId, period} = useDashScope();
  const range = {warehouseId, from: period.from, to: period.to};
  const kpis = useLoad(sig => repo.ownershipKpis(warehouseId, {signal: sig}), [warehouseId]);
  const top = useLoad(sig => repo.topVendors(range, {signal: sig}), [warehouseId, period.from, period.to]);
  const score = useLoad(sig => repo.scorecard(range, {signal: sig}), [warehouseId, period.from, period.to]);
  const titles = useLoad(sig => repo.recentTitleEvents(warehouseId, {signal: sig}), [warehouseId]);
  const k = kpis.data;

  return (
    <div className="rise space-y-5">
      <Hero />

      {kpis.status === 'error' ? (
        <ApiErrorState error={kpis.error} onRetry={kpis.retry} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          <Kpi label="SOR Vendors" href="/vendors/stock" value={nf(k?.SOR.vendorCount)} tile="bg-orange-soft text-brand" icon={<Users size={19} />} />
          <Kpi label="SOR Stock Value" href="/vendors/stock" value={money(k?.SOR.value)} tile="bg-purple-soft text-purple" icon={<Archive size={19} />} />
          <Kpi label="Purchase Stock Value" href="/in-stock/ownership" value={money(k?.FARMX.value)} tile="bg-amber-soft text-amber" icon={<Box size={19} />} />
          <Kpi label="Title Pending" href="/vendors/ownership" value={money(k?.titlePending.value)} tile="bg-blue-soft text-blue" icon={<ShieldCheck size={19} />} />
          <Kpi label="Pending Settlement" href="/vendors/settlement" value={<ComingSoon />} tile="bg-red-soft text-red" icon={<Wallet size={19} />} />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[1.4fr_1.3fr_1.15fr]">
        <Card title="Supply & Consumption Trend">
          <Soon text="No panel route returns the SOR / purchase supply trend yet." />
        </Card>
        <Card title="Vendor Performance">
          <State res={score}>{s => <VendorPerformance s={s} />}</State>
        </Card>
        <Card title="Settlement Status" className="lg:col-span-2 xl:col-span-1">
          <Soon text="Visible after settlement read access is enabled." />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[1.2fr_1.45fr_1.15fr]">
        <Card title="Procurement by Category">
          <Soon text="Procurement by category has no panel route yet." />
        </Card>
        <Card title="Purchase vs SOR (Value)">
          <State res={kpis}>{d => <PurchaseVsSor k={d} />}</State>
        </Card>
        <Card
          className="lg:col-span-2 xl:col-span-1"
          title={
            <>
              Top Vendors <span className="block text-[0.7rem] font-normal text-ink-3">(By receipts in the period)</span>
            </>
          }
          action={
            <Link href="/vendors/portal" className="shrink-0 text-[0.76rem] font-semibold whitespace-nowrap text-brand hover:underline">
              View All →
            </Link>
          }>
          <State res={top}>{v => <TopVendors v={v} />}</State>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[2.6fr_1fr]">
        <Card
          title="Recent Title Events"
          action={
            <Link href="/vendors/ownership" className="shrink-0 text-[0.76rem] font-semibold whitespace-nowrap text-brand hover:underline">
              View All →
            </Link>
          }>
          <State res={titles}>{p => <TitleEvents rows={p.items} />}</State>
        </Card>
        <Card title="Quick Actions">
          <div className="grid flex-1 grid-cols-3 content-center gap-2.5 pt-2">
            {QUICK.map(a => (
              <Link
                key={a.label}
                href={a.href}
                className="flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-1 py-3 text-center text-[0.72rem] leading-tight font-semibold shadow-card transition hover:border-brand hover:text-brand">
                <a.Icon size={19} className="text-brand" />
                {a.label}
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
