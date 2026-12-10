'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useMemo, useState, type ReactNode} from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  Boxes,
  CalendarDays,
  ChevronDown,
  CircleCheck,
  Clock3,
  FileText,
  LayoutGrid,
  MoreHorizontal,
  Package,
  PieChart,
  RefreshCw,
  Rocket,
  Scale,
  ScanLine,
  Search,
  ShieldCheck,
  Sun,
  Trash2,
  TriangleAlert,
  Truck,
  User,
  Hourglass,
  Waypoints,
} from 'lucide-react';
import {ColorDonut} from '@/components/charts';
import {InvCard, InvTabs, Pill} from '@/components/inventory/InvKit';
import Image from 'next/image';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {downloadCsv, inventoryStockRepository, type InvStatus, type Overview, type Ownership, type ProductRow} from '@/repositories/inventory-stock.repository';
import {toast} from '@/store';
import type {StatusTone} from '@/types';

const OWN_TONE: Record<Ownership, StatusTone> = {'FarmX-owned': 'orange', SOR: 'purple', JIT: 'blue', Ageing: 'purple'};
const STATUS_TONE: Record<InvStatus, StatusTone> = {'In Stock': 'green', 'Low Stock': 'amber', 'At Risk': 'red', 'Out of Stock': 'red'};
const CELL: Record<string, string> = {occupied: 'bg-[#86e3bd] dark:bg-[#1f7a57]', partial: 'bg-[#fcd34d] dark:bg-[#a37b12]', empty: 'bg-[#fecdd3] dark:bg-[#7a2b36]'};
const RANGES = ['27 Nov 2026 – 27 Nov 2026', '21 Nov 2026 – 27 Nov 2026', '28 Oct 2026 – 27 Nov 2026'];
const TOP_TAB: Record<string, string> = {low: 'Low Stock', fast: 'Fast Moving', moderate: 'Moderate', slow: 'Slow Moving', dead: 'Dead Stock'};
const TOP_ICON: Record<string, ReactNode> = {
  low: <TriangleAlert size={15} className="text-amber" />,
  fast: <Rocket size={15} className="text-brand" />,
  moderate: <BarChart3 size={15} className="text-blue" />,
  slow: <Hourglass size={15} className="text-ink-2" />,
  dead: <Trash2 size={15} className="text-red" />,
};
type SortKey = 'sku' | 'batch' | 'stock' | 'ownership' | 'status';

/** Small KPI card: icon + label, right-side round icon, big value + unit and a hint line. */
function Kpi({icon, label, side, value, unit, hint}: {icon: ReactNode; label: string; side: ReactNode; value: ReactNode; unit?: string; hint: ReactNode}) {
  return (
    <div className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 text-ink-2">{icon}</span>
        <p className="flex-1 text-[0.9rem] font-semibold">{label}</p>
        {side}
      </div>
      <p className="mt-3 text-[1.75rem] leading-tight font-bold tracking-tight">
        {value} {unit ? <span className="text-[0.95rem] font-normal text-ink-2">{unit}</span> : null}
      </p>
      <p className="mt-1.5 text-[0.78rem] text-ink-3">{hint}</p>
    </div>
  );
}

/** Inward vs outward two-line chart. */
function MovementChart({data}: {data: Overview['movement']}) {
  const W = 300;
  const H = 140;
  const left = 26;
  const top = 10;
  const bottom = 18;
  const min = 150;
  const max = 600;
  const x = (i: number) => left + ((W - left - 6) * i) / (data.length - 1);
  const y = (v: number) => top + (H - top - bottom) * (1 - (v - min) / (max - min));
  const path = (k: 'inward' | 'outward') =>
    data
      .map((d, i) => {
        if (i === 0) return `M ${x(i)} ${y(d[k])}`;
        const px = x(i - 1);
        const py = y(data[i - 1]![k]);
        const cx = (px + x(i)) / 2;
        return `C ${cx} ${py}, ${cx} ${y(d[k])}, ${x(i)} ${y(d[k])}`;
      })
      .join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Inward vs outward stock movement">
      {[150, 300, 450, 600].map(t => (
        <g key={t}>
          <line x1={left} x2={W - 4} y1={y(t)} y2={y(t)} stroke="var(--line)" />
          <text x={left - 5} y={y(t) + 3} fontSize="7" textAnchor="end" fill="var(--ink-3)">
            {t}
          </text>
        </g>
      ))}
      <path d={path('inward')} fill="none" stroke="#10b981" strokeWidth="2" />
      <path d={path('outward')} fill="none" stroke="#f97316" strokeWidth="2" />
      {data.map((d, i) => (
        <g key={d.label}>
          <circle cx={x(i)} cy={y(d.inward)} r="6" fill="transparent">
            <title>{`${d.label}: inward ${d.inward} t, outward ${d.outward} t`}</title>
          </circle>
          <text x={x(i)} y={H - 4} fontSize="7" textAnchor="middle" fill="var(--ink-3)">
            {d.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Tick gauge (Stock Health). */
function TickGauge({pct}: {pct: number}) {
  const N = 34;
  const cx = 70;
  const cy = 72;
  return (
    <svg viewBox="0 0 140 84" className="w-[150px]" role="img" aria-label={`${pct}% healthy`}>
      {Array.from({length: N}, (_, i) => {
        const a = Math.PI - (Math.PI * i) / (N - 1);
        const f = i / (N - 1);
        const color = f * 100 <= pct ? (f < 0.5 ? '#16a34a' : f < 0.8 ? '#22c55e' : '#84cc16') : 'var(--track)';
        return <line key={i} x1={cx + Math.cos(a) * 48} y1={cy - Math.sin(a) * 48} x2={cx + Math.cos(a) * 64} y2={cy - Math.sin(a) * 64} stroke={color} strokeWidth="3.2" strokeLinecap="round" />;
      })}
      <text x={cx} y={cy - 6} textAnchor="middle" fontSize="20" fontWeight="700" fill="var(--ink)">
        {pct}%
      </text>
      <text x={cx} y={cy + 8} textAnchor="middle" fontSize="9" fill="var(--ink-3)">
        Healthy
      </text>
    </svg>
  );
}

function SelectPill({value, options, onChange, label}: {value: string; options: string[]; onChange: (v: string) => void; label: string}) {
  return (
    <label className="relative inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-[0.84rem] font-medium">
      {value}
      <ChevronDown size={14} className="text-ink-3" />
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {options.map(o => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}

export default function StockOverviewPage() {
  const router = useRouter();
  const res = useResource(inventoryStockRepository.overview);
  const d = res.data;
  const [range, setRange] = useState(RANGES[0]!);
  const [own, setOwn] = useState<Ownership>('FarmX-owned');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All Categories');
  const [ownF, setOwnF] = useState('All Ownership');
  const [statF, setStatF] = useState('All Status');
  const [sel, setSel] = useState<string[]>([]);
  const [sort, setSort] = useState<{key: SortKey; dir: 1 | -1} | null>(null);
  const [menu, setMenu] = useState<string | null>(null);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = (d?.products ?? []).filter(
      p =>
        (!s || `${p.name} ${p.sku} ${p.batch} ${p.location}`.toLowerCase().includes(s)) &&
        (cat === 'All Categories' || p.category === cat) &&
        (ownF === 'All Ownership' || p.ownership === ownF) &&
        (statF === 'All Status' || p.status === statF),
    );
    if (!sort) return list;
    const val = (p: ProductRow) => (sort.key === 'stock' ? p.stock : String(p[sort.key]));
    return [...list].sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * sort.dir);
  }, [d, q, cat, ownF, statF, sort]);

  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const k = d.kpis;
  const cats = ['All Categories', ...new Set(d.products.map(p => p.category))];
  const allSel = rows.length > 0 && rows.every(r => sel.includes(r.id));
  const sortBy = (key: SortKey) => setSort(s => (s?.key === key ? {key, dir: s.dir === 1 ? -1 : 1} : {key, dir: 1}));
  const SortTh = ({label, k: key}: {label: string; k: SortKey}) => (
    <button type="button" onClick={() => sortBy(key)} className="inline-flex items-center gap-1 uppercase hover:text-brand">
      {label} <ArrowUpDown size={11} className={sort?.key === key ? 'text-brand' : undefined} />
    </button>
  );
  const pickOwnership = (o: Ownership) => {
    setOwn(o);
    setOwnF(o);
    document.getElementById('product-inventory')?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };
  const exportRows = (list: ProductRow[]) => {
    downloadCsv('product-inventory.csv', [['Product', 'SKU', 'Batch', 'Expiry', 'Location', 'Stock', 'Unit', 'Ownership', 'Status'], ...list.map(p => [p.name, p.sku, p.batch, p.expiry, p.location, p.stock, p.unit, p.ownership, p.status])]);
    toast.success('Export ready', `${list.length} product rows downloaded as CSV.`);
  };

  return (
    <div className="rise space-y-5">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[20px] border border-line bg-[linear-gradient(100deg,var(--hero-from),var(--surface)_55%)] p-5 shadow-card sm:p-6">
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[46%] [mask-image:linear-gradient(90deg,transparent,#000_40%)] md:block">
          <Image src="/Forklift with Pallets (3).png" alt="" fill sizes="720px" className="object-cover" priority />
        </div>
        <div className="relative max-w-[640px] space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[0.84rem] font-semibold">
              <Sun size={14} className="text-amber" /> {d.greeting} 👋
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[0.8rem] text-ink-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-green">
                <span className="size-2 rounded-full bg-green" /> Live
              </span>
              <span className="text-ink-3">·</span> Updated {d.updated} ({d.updatedAgo})
              <button
                type="button"
                aria-label="Refresh"
                onClick={() => {
                  res.retry();
                  toast.info('Refreshing stock', 'Pulling the latest inventory snapshot.');
                }}
                className="text-ink-3 hover:text-brand">
                <RefreshCw size={13} />
              </button>
            </span>
          </div>
          <h1 className="text-[clamp(1.7rem,3vw,2.2rem)] leading-tight font-bold tracking-tight">Inventory Management</h1>
          <p className="text-[0.92rem] text-ink-2">Real-time stock visibility, movement and reconciliation across the warehouse.</p>
          <label className="relative inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[0.88rem] font-medium shadow-card">
            <CalendarDays size={15} className="text-ink-2" /> {range} <ChevronDown size={14} className="text-ink-3" />
            <select
              aria-label="Date range"
              value={range}
              onChange={e => {
                setRange(e.target.value);
                toast.info('Date range updated', e.target.value);
              }}
              className="absolute inset-0 cursor-pointer opacity-0">
              {RANGES.map(r => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <InvTabs />

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link href="/in-stock/physical" className="block">
          <Kpi
            icon={<Package size={16} />}
            label="Total Stock (Physical)"
            side={
              <span className="grid size-9 place-items-center rounded-full bg-orange-soft text-brand">
                <Boxes size={16} />
              </span>
            }
            value={fmt(k.physical.value)}
            unit="tons"
            hint={
              <>
                <span className="font-semibold text-green">↑ {k.physical.delta}</span> vs yesterday
              </>
            }
          />
        </Link>
        <Link href="/in-stock/accounting" className="block">
          <Kpi icon={<FileText size={16} />} label="Accounting Stock" side={<span className="grid size-9 place-items-center rounded-full bg-blue-soft text-blue"><CircleCheck size={16} /></span>} value={fmt(k.accounting.value)} unit="tons" hint="GRN & documents" />
        </Link>
        <Link href="/in-stock/reconciliation/variance" className="block">
          <Kpi
            icon={<Scale size={16} />}
            label="Variance"
            side={<span className="grid size-9 place-items-center rounded-full bg-orange-soft text-brand"><ArrowUpDown size={16} /></span>}
            value={fmt(k.variance.value)}
            unit="tons"
            hint={
              <>
                <span className="font-semibold text-ink">{k.variance.pct}</span> of accounting stock
              </>
            }
          />
        </Link>
        <Link href="/in-stock/batch" className="block">
          <Kpi
            icon={<ScanLine size={16} />}
            label="Traceability"
            side={<span className="grid size-9 place-items-center rounded-full bg-green-soft text-green"><CircleCheck size={16} /></span>}
            value={`${k.traceability.pct}%`}
            hint={
              <>
                <span className="font-semibold text-ink">{fmt(k.traceability.lots)}</span> lots traceable
              </>
            }
          />
        </Link>
      </div>

      {/* Ownership + Storage */}
      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <InvCard title="Ownership Visibility" icon={<Waypoints size={16} className="text-ink-2" />}>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {d.ownership.map(o => {
              const on = own === o.id;
              const icon = o.id === 'FarmX-owned' ? <span className="grid size-4 place-items-center rounded bg-brand text-[0.6rem] font-bold text-white">F</span> : o.id === 'SOR' ? <User size={15} /> : o.id === 'JIT' ? <Truck size={15} /> : <Clock3 size={15} />;
              return (
                <button key={o.id} type="button" onClick={() => pickOwnership(o.id)} className={cn('rounded-2xl border p-3 text-left transition', on ? 'border-[#fdba8c] bg-orange-soft/60' : 'border-line hover:border-line-strong')}>
                  <p className="flex items-start gap-2 text-[0.86rem] font-semibold">
                    <span className="mt-0.5 text-ink-2">{icon}</span>
                    {o.label}
                  </p>
                  <p className="mt-2 text-[1.3rem] font-bold">
                    {fmt(o.tons)} <span className="text-[0.8rem] font-normal text-ink-2">tons</span>
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-track">
                      <span className={cn('block h-full rounded-full', o.id === 'FarmX-owned' || o.id === 'SOR' ? 'bg-brand' : 'bg-blue')} style={{width: `${o.pct}%`}} />
                    </span>
                    <span className="text-[0.76rem] font-semibold text-ink-2">{o.pct}%</span>
                  </div>
                </button>
              );
            })}
          </div>
        </InvCard>
        <InvCard title="Storage Location" icon={<LayoutGrid size={16} className="text-ink-2" />}>
          <div className="flex flex-wrap items-center gap-5">
            <div className="min-w-[260px] flex-1">
              <div className="grid grid-cols-[18px_repeat(6,1fr)] gap-1.5 text-center text-[0.72rem] text-ink-2">
                <span />
                {d.grid.cols.map(c => (
                  <span key={c}>{c}</span>
                ))}
                {d.grid.rows.map(r => (
                  <div key={r.row} className="contents">
                    <span className="self-center text-[0.76rem] font-semibold text-ink">{r.row}</span>
                    {r.cells.map((c, i) => (
                      <button key={i} type="button" title={`${r.row}-${d.grid.cols[i]} · ${c}`} onClick={() => toast.info(`Location ${r.row}-${d.grid.cols[i]}`, `Status: ${c[0]!.toUpperCase()}${c.slice(1)}`)} className={cn('h-4 rounded-[4px] transition hover:brightness-95', CELL[c])} />
                    ))}
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-1.5 text-[0.8rem] text-ink-2">
              <p className="flex items-center gap-2"><span className="size-2 rounded-full bg-[#34d399]" /> Occupied ({d.grid.legend.occupied})</p>
              <p className="flex items-center gap-2"><span className="size-2 rounded-full bg-[#fbbf24]" /> Partial ({d.grid.legend.partial})</p>
              <p className="flex items-center gap-2"><span className="size-2 rounded-full bg-[#fb7185]" /> Empty ({d.grid.legend.empty})</p>
              <Link href="/in-stock/locations" className="mt-1 inline-flex items-center gap-1 rounded-lg bg-orange-soft px-2.5 py-1 text-[0.76rem] font-semibold text-brand">
                View Map <ArrowRight size={12} />
              </Link>
            </div>
          </div>
        </InvCard>
      </div>

      {/* Charts row */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <InvCard title="Category Mix" note="(by Stock)" icon={<PieChart size={16} className="text-ink-2" />}>
          <div className="flex items-center gap-4">
            <ColorDonut parts={d.categories} center={fmt(k.physical.value)} sub="tons" size={112} thickness={14} />
            <ul className="flex-1 space-y-2 text-[0.8rem]">
              {d.categories.map(c => (
                <li key={c.label} className="flex items-center gap-2">
                  <span className="size-2 rounded-full" style={{background: c.color}} />
                  <span className="flex-1 text-ink-2">{c.label}</span>
                  <b>{c.value}%</b>
                </li>
              ))}
            </ul>
          </div>
        </InvCard>
        <InvCard
          title="Stock Movement"
          icon={<ArrowUpDown size={16} className="text-ink-2" />}
          action={
            <span className="flex gap-3 text-[0.74rem] text-ink-2">
              <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-green" /> Inward</span>
              <span className="inline-flex items-center gap-1"><span className="size-2 rounded-full bg-orange" /> Outward</span>
            </span>
          }>
          <Link href="/in-stock/movements" aria-label="Open stock movement" className="block">
            <MovementChart data={d.movement} />
          </Link>
        </InvCard>
        <InvCard title="Ageing Distribution" note="(by Days)" icon={<Clock3 size={16} className="text-ink-2" />}>
          <div className="flex h-[112px] items-end gap-2.5">
            {d.ageing.map(a => (
              <div key={a.label} className="flex flex-1 flex-col items-center gap-1" title={`${a.label} days: ${a.pct}%`}>
                <span className="text-[0.72rem] font-semibold">{a.pct}%</span>
                <span className="grow-bar w-full rounded-t-md" style={{height: `${Math.max(6, a.pct * 1.7)}px`, background: a.color}} />
                <span className="text-[0.68rem] text-ink-2">{a.label}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-center text-[0.7rem] text-ink-3">Stock Age (Days)</p>
        </InvCard>
        <InvCard title="Stock Health" icon={<ShieldCheck size={16} className="text-ink-2" />}>
          <div className="flex items-center justify-between gap-3">
            <TickGauge pct={d.health.pct} />
            <ul className="space-y-2 text-[0.8rem]">
              {d.health.parts.map(p => (
                <li key={p.label} className="flex items-center gap-2">
                  <span className={cn('size-2 rounded-full', p.tone === 'green' ? 'bg-green' : p.tone === 'amber' ? 'bg-amber' : 'bg-red')} />
                  <span className="w-14 text-ink-2">{p.label}</span>
                  <b>{p.pct}%</b>
                </li>
              ))}
            </ul>
          </div>
        </InvCard>
      </div>

      {/* Top 5 lists */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {d.tops.map(t => (
          <section key={t.id} className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
            <div className="flex items-start gap-2">
              <span className="mt-0.5">{TOP_ICON[t.id]}</span>
              <h2 className="flex-1 text-[0.9rem] leading-tight font-semibold">
                {t.title} <span className="font-normal text-ink-3">(Top 5)</span>
              </h2>
              <Link href={`/in-stock/all?tab=${encodeURIComponent(TOP_TAB[t.id]!)}`} className="text-[0.74rem] font-semibold whitespace-nowrap text-brand hover:underline">
                View All →
              </Link>
            </div>
            <ul className="mt-3 space-y-2.5 text-[0.8rem]">
              {t.rows.map(r => (
                <li key={r.name} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-ink-2">{r.name}</span>
                  <b className="whitespace-nowrap">{r.qty}</b>
                  {r.trend === 'up' ? <ArrowUp size={12} className="text-green" /> : r.trend === 'down' ? <ArrowDown size={12} className="text-red" /> : <span className="w-3 text-ink-3">—</span>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {/* Product inventory */}
      <section id="product-inventory" className="scroll-mt-24 rounded-[18px] border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-center gap-2.5 px-5 pt-5 pb-4">
          <Package size={17} className="text-ink-2" />
          <h2 className="flex-1 text-[1.05rem] font-semibold">Product Inventory</h2>
          <label className="flex h-9 min-w-[220px] items-center gap-2 rounded-full border border-line px-3.5 text-[0.84rem]">
            <Search size={14} className="text-ink-3" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search products, SKU, batch..." className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3" />
          </label>
          <SelectPill label="Category" value={cat} options={cats} onChange={setCat} />
          <SelectPill label="Ownership" value={ownF} options={['All Ownership', 'FarmX-owned', 'SOR', 'JIT', 'Ageing']} onChange={setOwnF} />
          <SelectPill label="Status" value={statF} options={['All Status', 'In Stock', 'Low Stock', 'At Risk']} onChange={setStatF} />
        </div>
        {sel.length ? (
          <div className="mx-5 mb-3 flex flex-wrap items-center gap-3 rounded-xl bg-orange-soft px-4 py-2 text-[0.84rem]">
            <b>{sel.length} selected</b>
            <button type="button" className="font-semibold text-brand hover:underline" onClick={() => exportRows((d.products ?? []).filter(p => sel.includes(p.id)))}>
              Export selected
            </button>
            <button type="button" className="text-ink-2 hover:underline" onClick={() => setSel([])}>
              Clear
            </button>
          </div>
        ) : null}
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[960px] text-left">
            <thead className="bg-table-head text-[0.74rem] font-semibold tracking-wide text-ink-2 uppercase">
              <tr>
                <th className="w-12 px-5 py-3">
                  <input type="checkbox" aria-label="Select all" checked={allSel} onChange={() => setSel(allSel ? [] : rows.map(r => r.id))} className="size-4 accent-[#ff5a14]" />
                </th>
                <th className="px-3 py-3">Product</th>
                <th className="px-3 py-3"><SortTh label="SKU" k="sku" /></th>
                <th className="px-3 py-3"><SortTh label="Batch / Expiry" k="batch" /></th>
                <th className="px-3 py-3">Location</th>
                <th className="px-3 py-3"><SortTh label="Stock" k="stock" /></th>
                <th className="px-3 py-3"><SortTh label="Ownership" k="ownership" /></th>
                <th className="px-3 py-3"><SortTh label="Status" k="status" /></th>
                <th className="w-14 px-3 py-3" />
              </tr>
            </thead>
            <tbody className="text-[0.88rem] [&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-0">
              {rows.map(p => (
                <tr key={p.id} className="hover:bg-surface-2">
                  <td className="px-5 py-3.5">
                    <input type="checkbox" aria-label={`Select ${p.name}`} checked={sel.includes(p.id)} onChange={() => setSel(s => (s.includes(p.id) ? s.filter(x => x !== p.id) : [...s, p.id]))} className="size-4 accent-[#ff5a14]" />
                  </td>
                  <td className="px-3 py-3.5 font-semibold">
                    <Link href={`/in-stock/physical/${encodeURIComponent(p.sku)}`} className="hover:text-brand">
                      {p.name}
                    </Link>
                  </td>
                  <td className="px-3 py-3.5 text-[0.82rem] text-ink-2">{p.sku}</td>
                  <td className="px-3 py-3.5 text-ink-2">
                    <span className="inline-flex items-center gap-2">
                      <span className="size-1.5 rounded-full bg-green" /> {p.batch} / {p.expiry}
                    </span>
                  </td>
                  <td className="px-3 py-3.5 text-ink-2">{p.location}</td>
                  <td className="px-3 py-3.5 font-semibold">
                    {fmt(p.stock)} {p.unit}
                  </td>
                  <td className="px-3 py-3.5">
                    <Pill tone={OWN_TONE[p.ownership]} className="rounded-md">{p.ownership}</Pill>
                  </td>
                  <td className="px-3 py-3.5">
                    <Pill tone={STATUS_TONE[p.status]} dot className="rounded-md">{p.status}</Pill>
                  </td>
                  <td className="relative px-3 py-3.5">
                    <button type="button" aria-label={`Actions for ${p.name}`} onClick={() => setMenu(m => (m === p.id ? null : p.id))} className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-muted hover:text-ink">
                      <MoreHorizontal size={18} />
                    </button>
                    {menu === p.id ? (
                      <div className="absolute top-11 right-3 z-20 w-44 overflow-hidden rounded-xl border border-line bg-surface py-1 text-[0.84rem] shadow-pop">
                        {[
                          {label: 'View stock detail', href: `/in-stock/physical/${encodeURIComponent(p.sku)}`},
                          {label: 'Batch traceability', href: `/in-stock/batch/${encodeURIComponent(p.batch)}`},
                          {label: 'Adjust stock', href: '/in-stock/adjustment'},
                          {label: 'Transfer stock', href: '/in-stock/transfer'},
                        ].map(m => (
                          <button key={m.label} type="button" onClick={() => router.push(m.href)} className="block w-full px-3.5 py-2 text-left hover:bg-muted">
                            {m.label}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </td>
                </tr>
              ))}
              {!rows.length ? (
                <tr>
                  <td colSpan={9} className="px-5 py-10 text-center text-ink-3">
                    No products match these filters.{' '}
                    <button
                      type="button"
                      className="font-semibold text-brand"
                      onClick={() => {
                        setQ('');
                        setCat('All Categories');
                        setOwnF('All Ownership');
                        setStatF('All Status');
                      }}>
                      Reset filters
                    </button>
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between px-5 py-3.5 text-[0.82rem] text-ink-2">
          <span>
            Showing {rows.length} of {d.products.length} products
          </span>
          <button type="button" onClick={() => exportRows(rows)} className="inline-flex items-center gap-1.5 font-semibold text-brand hover:underline">
            Export list
          </button>
        </div>
      </section>
    </div>
  );
}
