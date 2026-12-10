'use client';
import Link from 'next/link';
import {useState, type ReactNode} from 'react';
import {
  Archive,
  ArrowRight,
  ArrowUp,
  BarChart3,
  Box,
  CalendarDays,
  CircleCheck,
  Clock,
  Copy,
  CreditCard,
  Diamond,
  FilePlus2,
  PackageCheck,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  Users,
  Wallet,
} from 'lucide-react';
import {Modal, ModalClose} from '@/components/ui/Modal';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {vendorDashboardRepository, type VendorDashboard, type VendorTxn, type VendorTxnStatus} from '@/repositories/vendor-dashboard.repository';
import {toast} from '@/store';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const cr = (n: number) => `₹ ${n.toFixed(2)} Cr`;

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

function Kpi({label, value, icon, tile, delta}: {label: string; value: string; icon: ReactNode; tile: string; delta?: number}) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-[18px] border border-line bg-surface px-3.5 py-5 shadow-card">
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
    </div>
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

const SOR_BAR = '#fdac6b';
const PURCHASE_BAR = '#c58af9';
const LINE = '#f97316';

function SupplyTrend({t}: {t: VendorDashboard['trend']}) {
  const W = 320;
  const H = 150;
  const x0 = 26;
  const top = 8;
  const base = 124;
  const y = (v: number) => base - (v / 100) * (base - top);
  const slot = (W - x0) / t.months.length;
  const cx = (i: number) => x0 + slot * i + slot / 2;
  const line = t.consumption.map((v, i) => `${i ? 'L' : 'M'}${cx(i)},${y(v)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Monthly SOR and purchase supply with consumption trend, June to November">
      {[0, 25, 50, 75, 100].map(v => (
        <g key={v}>
          <line x1={x0} x2={W} y1={y(v)} y2={y(v)} className="stroke-line" strokeWidth={1} />
          <text x={x0 - 6} y={y(v) + 3} textAnchor="end" className="fill-ink-3" fontSize={8.5}>
            {v}
          </text>
        </g>
      ))}
      {t.months.map((m, i) => {
        const s = t.sor[i]!;
        const p = t.purchase[i]!;
        return (
          <g key={m}>
            <rect x={cx(i) - 8} y={y(s)} width={16} height={base - y(s)} fill={SOR_BAR} />
            <rect x={cx(i) - 8} y={y(s + p)} width={16} height={y(s) - y(s + p)} rx={1.5} fill={PURCHASE_BAR} />
            <text x={cx(i)} y={H - 8} textAnchor="middle" className="fill-ink-2" fontSize={9}>
              {m}
            </text>
          </g>
        );
      })}
      <path d={line} fill="none" stroke={LINE} strokeWidth={1.8} />
      {t.consumption.map((v, i) => (
        <circle key={i} cx={cx(i)} cy={y(v)} r={3.2} fill="#fff" stroke={LINE} strokeWidth={1.8} />
      ))}
    </svg>
  );
}

/** Smooth path through points (cubic Bézier with horizontal tangents). */
function smooth(pts: [number, number][]) {
  return pts
    .map(([x, y], i) => {
      if (!i) return `M${x},${y}`;
      const [px, py] = pts[i - 1]!;
      const mx = (px + x) / 2;
      return `C${mx},${py} ${mx},${y} ${x},${y}`;
    })
    .join(' ');
}

function PurchaseVsSor({d}: {d: VendorDashboard['purchaseVsSor']}) {
  const W = 360;
  const H = 170;
  const x0 = 36;
  const top = 10;
  const base = 144;
  const max = 4;
  const y = (v: number) => base - (v / max) * (base - top);
  const step = (W - x0 - 14) / (d.months.length - 1);
  const x = (i: number) => x0 + 8 + step * i;
  const pPts = d.purchase.map((v, i) => [x(i), y(v)] as [number, number]);
  const sPts = d.sor.map((v, i) => [x(i), y(v)] as [number, number]);
  const area = (pts: [number, number][]) => `${smooth(pts)} L${pts.at(-1)![0]},${base} L${pts[0]![0]},${base} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Purchase versus SOR stock value per month, June to November">
      <defs>
        <linearGradient id="vsPur" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#a855f7" stopOpacity="0.35" />
          <stop offset="1" stopColor="#a855f7" stopOpacity="0.04" />
        </linearGradient>
        <linearGradient id="vsSor" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fb923c" stopOpacity="0.3" />
          <stop offset="1" stopColor="#fb923c" stopOpacity="0.03" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3, 4].map(v => (
        <g key={v}>
          <line x1={x0} x2={W} y1={y(v)} y2={y(v)} className="stroke-line" strokeWidth={1} />
          <text x={x0 - 6} y={y(v) + 3} textAnchor="end" className="fill-ink-3" fontSize={8.5}>
            {v ? `₹${v} Cr` : '0'}
          </text>
        </g>
      ))}
      <path d={area(pPts)} fill="url(#vsPur)" />
      <path d={area(sPts)} fill="url(#vsSor)" />
      <path d={smooth(pPts)} fill="none" stroke="#a855f7" strokeWidth={2} />
      <path d={smooth(sPts)} fill="none" stroke="#f97316" strokeWidth={2} />
      {d.months.map((m, i) => (
        <text key={m} x={x(i)} y={H - 8} textAnchor="middle" className="fill-ink-2" fontSize={9}>
          {m}
        </text>
      ))}
    </svg>
  );
}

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

const PERF_ICON = [
  {Icon: CircleCheck, tile: 'bg-green-soft text-green'},
  {Icon: ShieldCheck, tile: 'bg-blue-soft text-blue'},
  {Icon: RefreshCw, tile: 'bg-orange-soft text-orange'},
  {Icon: Clock, tile: 'bg-purple-soft text-purple'},
];

function VendorPerformance({p}: {p: VendorDashboard['performance']}) {
  return (
    <div className="flex flex-1 items-center gap-4">
      <Donut parts={[{pct: p.onTimeSupply}]} colors={[LINE]} size={112} stroke={11} label={`On-time supply ${p.onTimeSupply}%`}>
        <p className="text-[1.35rem] leading-none font-bold">{p.onTimeSupply}%</p>
        <p className="mt-1 text-[0.62rem] whitespace-nowrap text-ink-2">On-time Supply</p>
      </Donut>
      <ul className="min-w-0 flex-1 space-y-3.5">
        {p.metrics.map((m, i) => {
          const {Icon, tile} = PERF_ICON[i % PERF_ICON.length]!;
          return (
            <li key={m.key} className="flex items-center gap-2 text-[0.74rem]">
              <span className={cn('grid size-5 shrink-0 place-items-center rounded-full', tile)}>
                <Icon size={11} strokeWidth={2.4} />
              </span>
              <span className="min-w-0 flex-1 leading-tight">{m.label}</span>
              <span className="font-bold">{m.pct}%</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const SETTLE_COLORS = ['#22c55e', '#f97316', '#ef4444'];

function SettlementStatus({s}: {s: VendorDashboard['settlement']}) {
  return (
    <div className="flex flex-1 items-center gap-3">
      <Donut parts={s.parts} colors={SETTLE_COLORS} size={100} stroke={10} label="Settlement status: settled, pending and overdue">
        <p className="text-[0.86rem] leading-none font-bold whitespace-nowrap">₹{s.pendingCr.toFixed(2)} Cr</p>
        <p className="mt-1 text-[0.62rem] text-ink-2">Pending</p>
      </Donut>
      <ul className="min-w-0 flex-1 space-y-3.5">
        {s.parts.map((p, i) => (
          <li key={p.key} className="flex items-start gap-1.5 text-[0.74rem]">
            <span className="mt-1.5">
              <Dot color={SETTLE_COLORS[i]!} />
            </span>
            <span className="min-w-0 flex-1 leading-tight">{p.label}</span>
            <span className="text-right leading-tight">
              <span className="block font-bold whitespace-nowrap">₹{p.valueCr.toFixed(2)} Cr</span>
              <span className="text-[0.66rem] text-ink-3">({p.pct}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const CAT_COLORS = ['#f97316', '#a855f7', '#3b82f6', '#22c55e', '#ec4899', '#d1d5db'];

function ProcurementByCategory({c}: {c: VendorDashboard['categories']}) {
  return (
    <div className="flex flex-1 items-center gap-4">
      <Donut parts={c.parts} colors={CAT_COLORS} size={116} stroke={12} label="Procurement split by category">
        <p className="text-[0.92rem] leading-none font-bold whitespace-nowrap">₹{c.totalCr.toFixed(2)} Cr</p>
        <p className="mt-1 text-[0.62rem] text-ink-2">Total</p>
      </Donut>
      <ul className="min-w-0 flex-1 space-y-2.5">
        {c.parts.map((p, i) => (
          <li key={p.label} className="flex items-center gap-2 text-[0.74rem]">
            <Dot color={CAT_COLORS[i]!} />
            <span className="min-w-0 flex-1 truncate">{p.label}</span>
            <span className="font-bold">{p.pct}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const TONE: Record<string, string> = {orange: 'bg-orange-soft text-orange', blue: 'bg-blue-soft text-blue', green: 'bg-green-soft text-green'};

function TopVendors({v}: {v: VendorDashboard['topVendors']}) {
  return (
    <ul className="divide-y divide-line">
      {v.map(t => (
        <li key={t.code} className="flex items-center gap-2.5 py-3 first:pt-1 last:pb-0">
          <span className={cn('grid size-9 shrink-0 place-items-center rounded-full text-[0.62rem] font-bold', TONE[t.tone])}>{t.code}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[0.78rem] font-bold" title={t.name}>
              {t.name}
            </p>
            <p className="truncate text-[0.68rem] text-ink-3" title={t.category}>
              {t.category}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[0.78rem] font-bold whitespace-nowrap">{cr(t.valueCr)}</p>
            <p className="inline-flex items-center text-[0.68rem] font-semibold text-green">
              <ArrowUp size={10} strokeWidth={2.6} />+{t.delta}%
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

const STATUS_CHIP: Record<VendorTxnStatus, {chip: string; dot: string}> = {
  Received: {chip: 'bg-green-soft text-green', dot: 'bg-green'},
  'In Use': {chip: 'bg-blue-soft text-blue', dot: 'bg-blue'},
  'GRN Completed': {chip: 'bg-green-soft text-green', dot: 'bg-green'},
  'Settlement Due': {chip: 'bg-amber-soft text-[#b45309] dark:text-amber', dot: 'bg-amber'},
};

function StatusChip({s}: {s: VendorTxnStatus}) {
  const c = STATUS_CHIP[s];
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[0.68rem] font-semibold whitespace-nowrap', c.chip)}>
      <span className={cn('size-1.5 rounded-full', c.dot)} />
      {s}
    </span>
  );
}

function TypeChip({t}: {t: VendorTxn['type']}) {
  return t === 'SOR' ? (
    <span className="inline-flex items-center gap-1 rounded-md bg-orange-soft px-2 py-0.5 text-[0.68rem] font-semibold text-orange">
      <Diamond size={9} strokeWidth={2.6} /> SOR
    </span>
  ) : (
    <span className="inline-flex rounded-md bg-purple-soft px-2 py-0.5 text-[0.68rem] font-semibold text-purple">Purchase</span>
  );
}

function Transactions({rows, onOpen}: {rows: VendorTxn[]; onOpen: (t: VendorTxn) => void}) {
  return (
    <div className="thin-scroll overflow-x-auto">
      <table className="w-full min-w-[600px] border-collapse text-left">
        <thead className="text-[0.66rem] font-semibold tracking-wide text-ink-2 uppercase">
          <tr className="border-b border-line">
            <th className="py-2.5 pr-2">PO / Ref No</th>
            <th className="px-2 py-2.5">Vendor</th>
            <th className="px-2 py-2.5">Type</th>
            <th className="px-2 py-2.5">Materials</th>
            <th className="px-2 py-2.5">Value</th>
            <th className="py-2.5 pl-2">Status</th>
          </tr>
        </thead>
        <tbody className="text-[0.76rem]">
          {rows.map(t => (
            <tr
              key={t.ref}
              tabIndex={0}
              onClick={() => onOpen(t)}
              onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpen(t))}
              aria-label={`Open ${t.ref} details`}
              className="cursor-pointer border-b border-line outline-none last:border-0 hover:bg-muted/60 focus-visible:bg-muted/60">
              <td className="py-3.5 pr-2 font-bold whitespace-nowrap">{t.ref}</td>
              <td className="px-2 py-3.5 whitespace-nowrap">{t.vendor}</td>
              <td className="px-2 py-3.5">
                <TypeChip t={t.type} />
              </td>
              <td className="px-2 py-3.5 leading-tight">
                <span className="block whitespace-nowrap">{t.material}</span>
                <span className="text-[0.7rem] whitespace-nowrap text-ink-3">({t.qty})</span>
              </td>
              <td className="px-2 py-3.5 font-bold whitespace-nowrap">{inr(t.value)}</td>
              <td className="py-3.5 pl-2">
                <StatusChip s={t.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TxnModal({t, onClose}: {t: VendorTxn | null; onClose: () => void}) {
  const copy = async () => {
    if (!t) return;
    try {
      await navigator.clipboard.writeText(t.ref);
      toast.success('Reference copied', t.ref);
    } catch {
      toast.error('Could not copy', 'Clipboard access is blocked in this browser.');
    }
  };
  return (
    <Modal open={!!t} onClose={onClose} label={t ? `${t.ref} details` : 'Transaction details'} className="sm:max-w-md">
      {t ? (
        <div className="p-6">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[0.72rem] text-ink-3">Vendor transaction</p>
              <h2 className="text-[1.15rem] font-bold">{t.ref}</h2>
            </div>
            <ModalClose onClick={onClose} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <TypeChip t={t.type} />
            <StatusChip s={t.status} />
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3.5 text-[0.8rem]">
            {[
              ['Vendor', t.vendor],
              ['Value', inr(t.value)],
              ['Material', t.material],
              ['Quantity', t.qty],
              ['Date', t.date],
              ['Warehouse', t.warehouse],
            ].map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-[0.7rem] text-ink-3">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 flex flex-wrap justify-end gap-2.5">
            <button onClick={copy} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 text-[0.8rem] font-semibold hover:border-brand">
              <Copy size={14} /> Copy Ref
            </button>
            <Link href={t.type === 'SOR' ? '/vendors/settlement' : '/vendors/payables'} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-4 text-[0.8rem] font-semibold text-white hover:brightness-105">
              {t.type === 'SOR' ? 'Open Settlement' : 'Open Payables'} <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

const QUICK = [
  {label: 'Create PO', href: '/in-stock/restock/request', Icon: FilePlus2},
  {label: 'Record Supply', href: '/inbound/expected', Icon: PackageCheck},
  {label: 'Process Settlement', href: '/vendors/settlement', Icon: CreditCard},
  {label: 'Manage SOR', href: '/vendors/ownership', Icon: Box},
  {label: 'Vendor Scorecard', href: '/vendors/portal', Icon: BarChart3},
  {label: 'Payment Schedule', href: '/vendors/payables', Icon: CalendarDays},
];

/* ------------------------------------------------------------------ page */

export default function VendorSettlementPage() {
  const res = useResource(() => vendorDashboardRepository.dashboard());
  const [open, setOpen] = useState<VendorTxn | null>(null);
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const k = d.kpis;

  return (
    <div className="rise space-y-5">
      <Hero />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <Kpi label="Total Vendors" value={String(k.totalVendors)} delta={k.totalVendorsDelta} tile="bg-orange-soft text-brand" icon={<Users size={19} />} />
        <Kpi label="Active Supply" value={String(k.activeSupply)} delta={k.activeSupplyDelta} tile="bg-orange-soft text-brand" icon={<ShoppingCart size={19} />} />
        <Kpi label="SOR Stock Value" value={cr(k.sorStockCr)} tile="bg-purple-soft text-purple" icon={<Archive size={19} />} />
        <Kpi label="Purchase Stock Value" value={cr(k.purchaseStockCr)} tile="bg-amber-soft text-amber" icon={<Box size={19} />} />
        <Kpi label="Pending Settlement" value={cr(k.pendingSettlementCr)} tile="bg-red-soft text-red" icon={<Wallet size={19} />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[1.4fr_1.3fr_1.15fr]">
        <Card
          title="Supply & Consumption Trend"
          action={
            <div className="flex shrink-0 flex-col gap-1 text-[0.7rem] text-ink-2">
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <Dot color={LINE} /> SOR (Consignment)
              </span>
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <Dot color="#a855f7" /> Purchase
              </span>
            </div>
          }>
          <div className="mt-auto">
            <SupplyTrend t={d.trend} />
          </div>
        </Card>
        <Card title="Vendor Performance">
          <VendorPerformance p={d.performance} />
        </Card>
        <Card title="Settlement Status" className="lg:col-span-2 xl:col-span-1">
          <SettlementStatus s={d.settlement} />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[1.2fr_1.45fr_1.15fr]">
        <Card title="Procurement by Category">
          <ProcurementByCategory c={d.categories} />
        </Card>
        <Card
          title="Purchase vs SOR (Value)"
          action={
            <div className="flex shrink-0 gap-3 text-[0.7rem] text-ink-2">
              <span className="flex items-center gap-1.5">
                <Dot color="#a855f7" /> Purchase
              </span>
              <span className="flex items-center gap-1.5">
                <Dot color={LINE} /> SOR
              </span>
            </div>
          }>
          <div className="mt-auto">
            <PurchaseVsSor d={d.purchaseVsSor} />
          </div>
        </Card>
        <Card
          className="lg:col-span-2 xl:col-span-1"
          title={
            <>
              Top Vendors <span className="block text-[0.7rem] font-normal text-ink-3">(By Supply Value)</span>
            </>
          }
          action={
            <Link href="/vendors/portal" className="shrink-0 text-[0.76rem] font-semibold whitespace-nowrap text-brand hover:underline">
              View All →
            </Link>
          }>
          <TopVendors v={d.topVendors} />
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[2.6fr_1fr]">
        <Card
          title="Recent Vendor Transactions"
          action={
            <Link href="/vendors/payables" className="shrink-0 text-[0.76rem] font-semibold whitespace-nowrap text-brand hover:underline">
              View All Transactions →
            </Link>
          }>
          <Transactions rows={d.transactions} onOpen={setOpen} />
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

      <TxnModal t={open} onClose={() => setOpen(null)} />
    </div>
  );
}
