'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Box,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Lock,
  Menu,
  MoreHorizontal,
  Package,
  Printer,
  ScanLine,
  ShieldCheck,
  Tag,
  Users,
} from 'lucide-react';
import {PCheck, PickSelect, PP, PTag, pbtn} from '@/components/pickpack/PickKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {QUEUE_TONE, type ActivePickList, type ActiveStatus, type PickKpi, type VerifyItem} from '@/mocks/pickpack-picking.mock';
import {pickPackPickingRepository as repo} from '@/repositories/pickpack-picking.repository';
import {toast} from '@/store';

const KPI_ICON = {list: ClipboardList, pallet: Box, lock: Lock, box: Package, check: CheckCircle2, shield: ShieldCheck} as const;
const ACTIVE_TONE: Record<ActiveStatus, 'blue' | 'orange' | 'green' | 'grey'> = {'In Picking': 'blue', 'In Packing': 'orange', Completed: 'green', 'Awaiting Pick': 'grey'};
const FILTERS = ['All', 'In Picking', 'In Packing', 'Completed'] as const;
type Filter = (typeof FILTERS)[number];

/* ------------------------------ small pieces ------------------------------ */

function Ring({pct}: {pct: number}) {
  const r = 19;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 48 48" className="size-12 shrink-0" role="img" aria-label={`${pct}%`}>
      <circle cx="24" cy="24" r={r} fill="none" stroke="var(--track)" strokeWidth="4" />
      <circle cx="24" cy="24" r={r} fill="none" stroke={pct > 20 ? '#16a34a' : '#ff5a14'} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(pct / 100) * c} ${c}`} transform="rotate(-90 24 24)" />
      <text x="24" y="27.5" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={pct > 20 ? '#16a34a' : '#ff5a14'}>
        {pct}%
      </text>
    </svg>
  );
}

function KpiCard({k}: {k: PickKpi}) {
  const Icon = KPI_ICON[k.icon];
  return (
    <div className="flex min-w-0 flex-col rounded-[18px] border border-line bg-surface p-4 shadow-card">
      <div className="flex items-start gap-2">
        <Icon size={15} className="mt-0.5 shrink-0 text-ink-2" />
        <p className="min-w-0 flex-1 text-[0.84rem] leading-snug font-medium">{k.label}</p>
        {k.badge === 'menu' ? (
          <span className="grid size-6 shrink-0 place-items-center rounded-md bg-orange-soft text-brand">
            <Menu size={12} />
          </span>
        ) : k.badge === 'check' ? (
          <span className="grid size-6 shrink-0 place-items-center rounded-md bg-green-soft text-green">
            <Check size={12} strokeWidth={3} />
          </span>
        ) : null}
      </div>
      {k.ring != null ? (
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <p className="text-[1.6rem] leading-none font-bold tracking-tight">{k.value}</p>
          <Ring pct={k.ring} />
        </div>
      ) : (
        <>
          <p className="mt-3 text-[1.6rem] leading-none font-bold tracking-tight">{k.value}</p>
          <p className="mt-2 text-[0.76rem] leading-snug text-ink-2">
            <span className="inline-flex items-center gap-0.5 font-semibold text-green">
              <ArrowUpRight size={12} />
              {k.delta}
            </span>{' '}
            {k.deltaNote}
          </p>
        </>
      )}
    </div>
  );
}

function Card({title, icon, note, action, children, className}: {title: string; icon: React.ReactNode; note?: string; action?: React.ReactNode; children: React.ReactNode; className?: string}) {
  return (
    <section className={cn('flex min-w-0 flex-col rounded-[20px] border border-line bg-surface p-4 shadow-card', className)}>
      <div className="mb-3 flex items-center gap-2">
        <span className="text-ink-2">{icon}</span>
        <h2 className="min-w-0 flex-1 text-[0.95rem] leading-snug font-bold">
          {title} {note ? <span className="text-[0.84rem] font-normal text-ink-2">{note}</span> : null}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Pseudo barcode bars (deterministic widths). */
function Barcode({className, bars = 34}: {className?: string; bars?: number}) {
  let x = 0;
  const rects = Array.from({length: bars}, (_, i) => {
    const w = [1, 2, 1, 3, 1, 1, 2][i % 7]!;
    const r = <rect key={i} x={x} y="0" width={w} height="30" fill="currentColor" />;
    x += w + ([1, 2, 1][i % 3] ?? 1);
    return r;
  });
  return (
    <svg viewBox={`0 0 ${x} 30`} preserveAspectRatio="none" className={className} aria-hidden>
      {rects}
    </svg>
  );
}

function QrMark({className}: {className?: string}) {
  const box = (x: number, y: number) => (
    <g key={`${x}${y}`}>
      <rect x={x} y={y} width="9" height="9" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x={x + 3} y={y + 3} width="3" height="3" fill="currentColor" />
    </g>
  );
  return (
    <svg viewBox="0 0 26 26" className={className} aria-hidden>
      {box(1, 1)}
      {box(16, 1)}
      {box(1, 16)}
      <rect x="16" y="16" width="3" height="3" fill="currentColor" />
      <rect x="21" y="16" width="3" height="3" fill="currentColor" />
      <rect x="18.5" y="19.5" width="3" height="3" fill="currentColor" />
      <rect x="16" y="22" width="3" height="3" fill="currentColor" />
      <rect x="21" y="22" width="3" height="3" fill="currentColor" />
    </svg>
  );
}

/** Smooth path through points (Catmull-Rom → cubic Bézier). */
function smooth(pts: [number, number][]) {
  return pts
    .map((p, i) => {
      if (!i) return `M${p[0]},${p[1]}`;
      const p0 = pts[i - 2] ?? pts[i - 1]!;
      const p1 = pts[i - 1]!;
      const p3 = pts[i + 1] ?? p;
      const c1 = [p1[0] + (p[0] - p0[0]) / 6, p1[1] + (p[1] - p0[1]) / 6];
      const c2 = [p[0] - (p3[0] - p1[0]) / 6, p[1] - (p3[1] - p1[1]) / 6];
      return `C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p[0]},${p[1]}`;
    })
    .join(' ');
}

function ProductivityChart({labels, values, peak, peakLabel}: {labels: string[]; values: number[]; peak: number; peakLabel: string}) {
  const W = 380;
  const H = 170;
  const L = 26;
  const B = 18;
  const max = 250;
  const x = (i: number) => L + 8 + (i * (W - L - 24)) / (labels.length - 1);
  const y = (v: number) => 8 + (1 - v / max) * (H - B - 8);
  const pts = values.map((v, i) => [x(i), y(v)] as [number, number]);
  const line = smooth(pts);
  const px = x(peak);
  const py = y(values[peak]!);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Picking productivity; peak ${values[peak]} items at ${peakLabel}`}>
      <defs>
        <linearGradient id="pp-area" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ff5a14" stopOpacity=".22" />
          <stop offset="1" stopColor="#ff5a14" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 50, 100, 150, 200, 250].map(t => (
        <g key={t}>
          <text x={L - 6} y={y(t) + 2.5} fontSize="7" textAnchor="end" fill="var(--ink-3)">
            {t}
          </text>
          <line x1={L} x2={W - 4} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeDasharray="3 3" strokeWidth=".7" />
        </g>
      ))}
      <path d={`${line} L${pts.at(-1)![0]},${y(0)} L${pts[0]![0]},${y(0)} Z`} fill="url(#pp-area)" />
      <path d={line} fill="none" stroke="#ff5a14" strokeWidth="1.8" />
      {pts.map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r={i === pts.length - 1 ? 3 : 2.4} fill={i === pts.length - 1 ? 'var(--surface)' : '#fff'} stroke="#ff5a14" strokeWidth="1.3" />
      ))}
      <line x1={px} x2={px} y1={py} y2={y(0)} stroke="#ff5a14" strokeOpacity=".25" strokeDasharray="2 2" />
      <g transform={`translate(${Math.min(px - 30, W - 64)},${Math.max(py - 40, 0)})`}>
        <rect width="60" height="30" rx="5" fill="var(--surface)" stroke="var(--line)" />
        <text x="30" y="13" textAnchor="middle" fontSize="8" fontWeight="700" fill="var(--ink)">
          {values[peak]} items
        </text>
        <text x="30" y="23" textAnchor="middle" fontSize="7" fill="var(--ink-3)">
          {peakLabel}
        </text>
      </g>
      {labels.map((l, i) => (
        <text key={l} x={x(i)} y={H - 4} fontSize="7" textAnchor="middle" fill="var(--ink-3)">
          {l}
        </text>
      ))}
    </svg>
  );
}

/** Segmented semicircle gauge (orange → amber). */
function Gauge({pct}: {pct: number}) {
  const r = 56;
  const segs = 22;
  const lit = Math.round((pct / 100) * segs);
  const span = Math.PI * 1.08;
  const start = Math.PI + (span - Math.PI) / 2;
  return (
    <svg viewBox="0 0 150 96" className="h-auto w-full max-w-[170px]" role="img" aria-label={`Packing accuracy ${pct}%`}>
      {Array.from({length: segs}, (_, i) => {
        const a0 = start - (i / segs) * span - 0.02;
        const a1 = start - ((i + 1) / segs) * span + 0.04;
        const p = (a: number, rr: number) => `${75 + rr * Math.cos(a)},${80 - rr * Math.sin(a)}`;
        const t = i / (segs - 1);
        const color = i < lit ? `rgb(${255},${Math.round(90 + t * 110)},${Math.round(20 + t * 16)})` : 'var(--track)';
        return <path key={i} d={`M${p(a0, r)} A${r},${r} 0 0 0 ${p(a1, r)} L${p(a1, r - 13)} A${r - 13},${r - 13} 0 0 1 ${p(a0, r - 13)} Z`} fill={color} />;
      }).reverse()}
      <text x="75" y="76" textAnchor="middle" fontSize="19" fontWeight="800" fill="var(--ink)">
        {pct}%
      </text>
      <text x="75" y="90" textAnchor="middle" fontSize="8" fill="var(--ink-2)">
        Accuracy
      </text>
    </svg>
  );
}

function Donut({pct, parts}: {pct: number; parts: {label: string; pct: number; color: string}[]}) {
  const r = 42;
  const c = 2 * Math.PI * r;
  let off = 0;
  return (
    <svg viewBox="0 0 110 110" className="size-[112px] shrink-0" role="img" aria-label={`${pct}% complete`}>
      {parts.map(p => {
        const len = (p.pct / 100) * c;
        const el = <circle key={p.label} cx="55" cy="55" r={r} fill="none" stroke={p.color} strokeWidth="13" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} transform="rotate(-90 55 55)" />;
        off += len;
        return el;
      })}
      <text x="55" y="57" textAnchor="middle" fontSize="18" fontWeight="800" fill="var(--ink)">
        {pct}%
      </text>
      <text x="55" y="70" textAnchor="middle" fontSize="8" fill="var(--ink-2)">
        Complete
      </text>
    </svg>
  );
}

const initials = (n: string) =>
  n
    .split(/\s+/)
    .map(p => p[0])
    .join('')
    .slice(0, 2);
const Avatar = ({name}: {name: string}) => <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#ffe3d2] text-[0.62rem] font-bold text-brand">{initials(name)}</span>;

function RowMenu({row, open, onToggle}: {row: ActivePickList; open: boolean; onToggle: () => void}) {
  return (
    <span className="relative inline-block">
      <button type="button" aria-label={`Actions for ${row.id}`} aria-expanded={open} onClick={onToggle} className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-muted">
        <MoreHorizontal size={16} />
      </button>
      {open ? (
        <span className="absolute top-full right-0 z-20 mt-1 flex w-40 flex-col rounded-xl border border-line bg-surface p-1 text-left text-[0.82rem] shadow-card">
          <Link href={`${PP.bin}?task=${row.id}`} className="rounded-lg px-3 py-2 hover:bg-muted">
            Open pick list
          </Link>
          <Link href={PP.scan} className="rounded-lg px-3 py-2 hover:bg-muted">
            Scan items
          </Link>
          <Link href={PP.exceptions} className="rounded-lg px-3 py-2 text-red hover:bg-muted">
            Raise exception
          </Link>
        </span>
      ) : null}
    </span>
  );
}

/* ---------------------------------- page ---------------------------------- */

export default function PickPackOverviewPage() {
  const router = useRouter();
  const res = useResource(repo.overview);
  const [wh, setWh] = useState('All warehouses');
  const [range, setRange] = useState('Today');
  const [checks, setChecks] = useState<VerifyItem[] | null>(null);
  const [initialPending, setInitialPending] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<Filter>('All');
  const [menu, setMenu] = useState<string | null>(null);
  const [mode, setMode] = useState<'Hourly' | 'Daily'>('Hourly');
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;

  const list = checks ?? d.checklist;
  const pending = initialPending ?? d.checklist.filter(c => !c.done).map(c => c.label);
  const allDone = list.every(c => c.done);
  const setItem = (label: string, done: boolean) => {
    setChecks(list.map(c => (c.label === label ? {...c, done} : c)));
    void repo.setChecklistItem(label, done);
  };
  const verifyPack = async () => {
    setBusy(true);
    try {
      if (!allDone) {
        if (!initialPending) setInitialPending(list.filter(c => !c.done).map(c => c.label));
        setChecks(await repo.verifyPack());
        toast.success('Pack verified', `${d.label.carton} for ${d.label.orderId} is labelled and ready for dispatch.`);
      } else {
        const reopen = pending.length ? pending : list.slice(-2).map(c => c.label);
        for (const l of reopen) await repo.setChecklistItem(l, false);
        setChecks(list.map(c => (reopen.includes(c.label) ? {...c, done: false} : c)));
        toast.info('Verification reopened', 'Remaining checklist items were cleared.');
      }
    } finally {
      setBusy(false);
    }
  };
  const printLabel = () => {
    toast.info('Sending label to printer', `${d.label.carton} · ${d.label.orderId}`);
    if (typeof window !== 'undefined') window.print();
  };

  const rows = d.active.filter(r => filter === 'All' || r.status === filter);
  const chip = (f: Filter) => `${f} (${f === 'All' ? d.activeCounts.all : d.activeCounts[f]})`;
  const series = d.productivity[mode];
  const flowHref = [PP.bin, PP.scan, PP.packing, PP.verify];

  return (
    <div className="space-y-5">
      {/* Hero */}
      <section className="grid overflow-hidden rounded-[20px] border border-line bg-surface shadow-card md:grid-cols-[1fr_minmax(0,380px)]">
        <div className="flex flex-col justify-center gap-1 p-5 md:px-6">
          <p className="flex items-center gap-1.5 text-[0.74rem] font-semibold text-brand">
            <span className="grid size-3.5 place-items-center rounded-[3px] bg-green text-white">
              <Check size={9} strokeWidth={3.5} />
            </span>
            FarmX Warehouse · Picking &amp; Packing
          </p>
          <h1 className="text-[clamp(1.6rem,2.6vw,2rem)] leading-tight font-extrabold tracking-tight">Picking &amp; Packing</h1>
          <p className="text-[0.84rem] text-ink-2">Assigned pallet → scan and pick → verify → pack → scan-out.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <PickSelect label="Warehouse" value={wh} options={['All warehouses', 'Mother WH – Eluru', 'Cold Store – Vijayawada']} onChange={setWh} className="w-[150px]" />
            <PickSelect label="Date range" value={range} options={['Today', 'Yesterday', 'This week']} onChange={setRange} className="w-[116px]" />
          </div>
        </div>
        <div className="relative min-h-[160px]">
          <Image src="/Inbound operations hero.png" alt="Warehouse picker loading pallets" fill sizes="380px" priority className="object-cover object-[85%_50%]" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(10,12,16,.82)_0%,rgba(10,12,16,.55)_45%,rgba(10,12,16,0)_80%)]" />
          <div className="absolute inset-y-0 left-0 flex max-w-[60%] flex-col justify-center p-5 text-white">
            <p className="text-[1.45rem] leading-[1.1] font-extrabold">
              Pick. Pack.
              <br />
              Fulfill.
            </p>
            <p className="mt-2 text-[0.76rem] leading-snug text-white/85">Faster order processing for fresher, happier customers.</p>
          </div>
        </div>
      </section>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {d.kpis.map(k => (
          <KpiCard key={k.key} k={k} />
        ))}
      </div>

      {/* Photo · scanner · verification · label */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.3fr_0.62fr_0.95fr_0.95fr]">
        <section className="relative min-h-[220px] overflow-hidden rounded-[20px] shadow-card">
          <Image src="/Inbound operations hero.png" alt="Picker scanning cartons on a pallet" fill sizes="(min-width:1280px) 340px, 50vw" className="object-cover object-[78%_60%]" />
          <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(10,12,16,.85)_0%,rgba(10,12,16,.2)_55%,rgba(10,12,16,0)_100%)]" />
          <div className="absolute inset-x-0 bottom-0 p-5 text-white">
            <p className="text-[1.15rem] font-extrabold">Scan • Pack • Verify</p>
            <p className="mt-1 max-w-[180px] text-[0.78rem] leading-snug text-white/85">Faster, accurate and traceable packing</p>
          </div>
        </section>

        <Card title="Scan Item / Pallet" icon={<ScanLine size={15} />} action={<MoreHorizontal size={16} className="text-ink-3" />}>
          <div className="flex flex-1 flex-col items-center text-center">
            <div className="relative mt-1 grid h-[62px] w-[110px] place-items-center">
              {['top-0 left-0 border-t-2 border-l-2', 'top-0 right-0 border-t-2 border-r-2', 'bottom-0 left-0 border-b-2 border-l-2', 'bottom-0 right-0 border-b-2 border-r-2'].map(c => (
                <span key={c} className={cn('absolute size-3 border-brand', c)} />
              ))}
              <Barcode className="h-8 w-[60px] text-ink" bars={18} />
            </div>
            <p className="mt-3 text-[0.84rem] font-bold">Ready to Scan</p>
            <p className="mt-0.5 text-[0.7rem] leading-snug text-ink-2">Scan item, carton or pallet barcode</p>
            <button type="button" onClick={() => router.push(PP.scan)} className={pbtn('orange', 'mt-auto h-12 w-full gap-1.5 px-3 text-[0.82rem] leading-tight')}>
              <Camera size={14} />
              Open Scanner
            </button>
          </div>
        </Card>

        <Card title="Package Verification" icon={<ClipboardCheck size={15} />}>
          <div className="space-y-2.5">
            {list.map(c => (
              <div key={c.label} className="flex items-center gap-2">
                <PCheck checked={c.done} onChange={v => setItem(c.label, v)} className={cn('flex-1 text-[0.8rem]', !c.done && 'text-ink-2')}>
                  {c.label}
                </PCheck>
                <span className={cn('inline-flex items-center gap-1 text-[0.74rem] font-semibold', c.done ? 'text-green' : 'text-ink-3')}>
                  {c.done ? <Check size={11} strokeWidth={3} /> : '–'}
                  {c.done && c.note ? c.note : null}
                </span>
              </div>
            ))}
          </div>
          <button type="button" disabled={busy} onClick={verifyPack} className="mt-4 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#f6c56b]/70 bg-[#fff8ec] text-[0.84rem] font-semibold text-ink transition hover:brightness-[.98] disabled:opacity-60 dark:bg-amber-soft">
            <CheckCircle2 size={14} className="text-brand" />
            {allDone ? 'Pack Verified · Undo' : 'Verify Pack'}
          </button>
        </Card>

        <Card title="Carton Label" note="(Preview)" icon={<Tag size={15} />}>
          <div className="rounded-xl border border-line p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[0.84rem] leading-none font-extrabold">FarmX</p>
                <p className="text-[0.5rem] font-semibold tracking-wider text-ink-2">WAREHOUSE</p>
              </div>
              <Barcode className="h-7 w-[92px] text-ink" />
            </div>
            <div className="mt-2.5 flex items-center gap-2">
              <dl className="grid flex-1 grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[0.66rem]">
                <dt className="text-ink-2">Order ID</dt>
                <dd className="font-semibold">{d.label.orderId}</dd>
                <dt className="text-ink-2">Carton No.</dt>
                <dd className="font-semibold">{d.label.carton}</dd>
                <dt className="text-ink-2">Pick List</dt>
                <dd className="font-semibold">{d.label.pickList}</dd>
                <dt className="text-ink-2">Items / Qty</dt>
                <dd className="font-semibold">{d.label.items}</dd>
              </dl>
              <QrMark className="size-10 shrink-0 text-ink" />
            </div>
          </div>
          <button type="button" onClick={printLabel} className="mt-3 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-muted text-[0.84rem] font-semibold transition hover:border-brand">
            <Printer size={14} />
            Print Label
          </button>
        </Card>
      </div>

      {/* Active pick lists · productivity */}
      <div className="grid gap-3 lg:grid-cols-[1.45fr_1fr]">
        <Card title="Active Pick Lists" icon={<ClipboardList size={15} />}>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {FILTERS.map(f => (
              <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={cn('rounded-full px-3 py-1.5 text-[0.74rem] font-semibold transition', filter === f ? 'bg-[linear-gradient(180deg,#ff8a3d,#ff5a14)] text-white shadow-[0_6px_14px_-8px_#ff5a14]' : 'bg-muted text-ink-2 hover:text-ink')}>
                {chip(f)}
              </button>
            ))}
            <Link href={PP.queue} className="inline-flex items-center gap-1 text-[0.76rem] font-semibold text-brand hover:underline">
              View All <ArrowRight size={12} />
            </Link>
          </div>
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[540px] text-[0.8rem]">
              <thead>
                <tr className="border-b border-line text-left text-[0.66rem] font-semibold tracking-wider text-ink-3 uppercase">
                  <th className="py-2.5 pr-2">Pick List ID</th>
                  <th className="pr-2">Order ID</th>
                  <th className="pr-2">Assigned To</th>
                  <th className="pr-2">Items</th>
                  <th className="pr-2">Status</th>
                  <th className="text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.length ? (
                  rows.map(r => (
                    <tr key={r.id} className="border-b border-line last:border-0">
                      <td className="py-3 pr-2 font-bold whitespace-nowrap">{r.id}</td>
                      <td className="pr-2 text-ink-2">{r.order}</td>
                      <td className="pr-2">
                        <span className="flex items-center gap-2">
                          <Avatar name={r.assignee} />
                          {r.assignee}
                        </span>
                      </td>
                      <td className="pr-2 text-ink-2">{r.items}</td>
                      <td className="pr-2">
                        <PTag tone={ACTIVE_TONE[r.status]} className="rounded-md text-[0.68rem]">
                          {r.status}
                        </PTag>
                      </td>
                      <td className="text-center">
                        <RowMenu row={r} open={menu === r.id} onToggle={() => setMenu(menu === r.id ? null : r.id)} />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-ink-2">
                      No pick lists in this status.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card
          title="Picking Productivity"
          icon={<BarChart3 size={15} />}
          action={
            <span className="flex rounded-full bg-muted p-0.5">
              {(['Hourly', 'Daily'] as const).map(m => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={cn('rounded-full px-3 py-1 text-[0.72rem] font-semibold transition', mode === m ? 'bg-[linear-gradient(180deg,#ff8a3d,#ff5a14)] text-white' : 'text-ink-2 hover:text-ink')}>
                  {m}
                </button>
              ))}
            </span>
          }>
          <div className="mt-auto pt-6">
            <ProductivityChart {...series} />
          </div>
        </Card>
      </div>

      {/* Accuracy · completion · distribution */}
      <div className="grid gap-3 md:grid-cols-3">
        <Card title="Packing Accuracy" icon={<ShieldCheck size={15} />}>
          <div className="flex flex-1 items-center gap-3">
            <div className="flex-1">
              <Gauge pct={d.accuracy.pct} />
            </div>
            <dl className="w-[46%] shrink-0 text-[0.78rem]">
              {d.accuracy.rows.map(r => (
                <div key={r.label} className="flex items-start justify-between gap-2 py-1">
                  <dt className="text-ink-2">{r.label}</dt>
                  <dd className="font-bold">{r.value}</dd>
                </div>
              ))}
              <div className="mt-1 flex justify-between gap-2 border-t border-line pt-1.5">
                <dt className="font-semibold">Total Packed</dt>
                <dd className="font-bold">{d.accuracy.total}</dd>
              </div>
            </dl>
          </div>
        </Card>
        <Card title="Pack Completion" icon={<Package size={15} />}>
          <div className="flex flex-1 items-center gap-4">
            <Donut pct={d.completion.pct} parts={d.completion.parts} />
            <ul className="min-w-0 flex-1 space-y-2 text-[0.78rem]">
              {d.completion.parts.map(p => (
                <li key={p.label} className="flex items-center gap-2">
                  <span className="size-2 shrink-0 rounded-full" style={{background: p.color}} />
                  <span className="flex-1 text-ink-2">{p.label}</span>
                  <span className="font-bold">
                    {p.value} <span className="font-normal text-ink-2">({p.pct}%)</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
        <Card title="Task Distribution" note="(Active)" icon={<Users size={15} />}>
          <ul className="space-y-2.5 text-[0.78rem]">
            {d.distribution.map(t => (
              <li key={t.label} className="grid grid-cols-[76px_1fr_auto] items-center gap-2">
                <span className="text-ink-2">{t.label}</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-track">
                  <span className="block h-full rounded-full" style={{width: `${Math.min(100, t.pct * 2.2)}%`, background: t.color}} />
                </span>
                <span className="text-right font-bold">
                  {t.value} <span className="font-normal text-ink-2">({t.pct}%)</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Flow */}
      <nav aria-label="Picking flow" className="flex flex-wrap items-stretch gap-2 rounded-[20px] border border-line bg-surface p-3 shadow-card lg:flex-nowrap">
        {d.flow.map((s, i) => (
          <span key={s.title} className="flex min-w-[200px] flex-1 items-center gap-2">
            {i ? <ChevronRight size={16} className="hidden shrink-0 text-ink-3 lg:block" /> : null}
            <Link href={flowHref[i]!} aria-current={s.state === 'active' ? 'step' : undefined} className={cn('flex flex-1 items-center gap-3 rounded-2xl border p-3 transition hover:border-brand', s.state === 'active' ? 'border-brand/50 bg-orange-soft' : 'border-line bg-surface')}>
              <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl border', s.state === 'active' ? 'border-brand/40 bg-surface text-brand' : 'border-line text-ink-2')}>{i === 1 ? <ScanLine size={16} /> : i === 3 ? <ShieldCheck size={16} /> : <Box size={16} />}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.84rem] font-bold">{s.title}</span>
                <span className="block text-[0.72rem] leading-snug text-ink-2">{s.sub}</span>
              </span>
              {s.state === 'done' ? (
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-green text-white">
                  <Check size={12} strokeWidth={3} />
                </span>
              ) : null}
            </Link>
          </span>
        ))}
      </nav>

      {/* Assigned picker queue */}
      <section className="rounded-[20px] border border-line bg-surface p-4 shadow-card">
        <div className="mb-3 flex items-center gap-3">
          <h2 className="flex-1 text-[0.98rem] font-bold">Assigned picker queue</h2>
          <Link href={PP.queue} className={pbtn('orange', 'h-10 px-4 text-[0.84rem]')}>
            Pick list
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-[0.78rem]">
            <thead>
              <tr className="bg-muted text-left text-[0.7rem] font-semibold text-ink-2">
                <th className="rounded-l-lg px-3 py-2.5">Task</th>
                <th className="px-3">Order</th>
                <th className="px-3">Product image</th>
                <th className="px-3">Pallet</th>
                <th className="px-3">Assigned</th>
                <th className="rounded-r-lg px-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {d.queue.map(q => (
                <tr key={q.task} className="border-b border-line last:border-0">
                  <td className="px-3 py-3 whitespace-nowrap">{q.task}</td>
                  <td className="px-3 whitespace-nowrap">{q.order}</td>
                  <td className="px-3">
                    <span className="flex items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-[#fff7f0] text-[1.1rem] dark:bg-muted" aria-hidden>
                        {q.emoji}
                      </span>
                      <span>
                        <span className="block font-semibold">{q.product}</span>
                        <span className="block text-[0.68rem] text-ink-3">{q.sku}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-3 whitespace-nowrap">{q.pallet}</td>
                  <td className="px-3">{q.assigned}</td>
                  <td className="px-3">
                    <PTag tone={QUEUE_TONE[q.status]} className="rounded-md text-[0.7rem]">
                      {q.status}
                    </PTag>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
