'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useEffect, useState, type ReactNode} from 'react';
import {ArrowDown, ArrowRight, ArrowUp, ArrowUpDown, BarChart3, Boxes, CalendarDays, ChevronDown, CircleCheck, Clock3, Download, FileText, Hourglass, LayoutGrid, MoreHorizontal, Package, PieChart, RefreshCw, Rocket, Scale, ScanLine, Search, ShieldCheck, Trash2, TriangleAlert, Truck, User, Waypoints} from 'lucide-react';
import {saveFile} from '@/api/download';
import {errorMessage} from '@/api/errors';
import {ASSETS} from '@/constants/assets';
import {useLoad} from '@/api/useOp';
import {ColorDonut} from '@/components/charts';
import {Block, DeltaText, label, nf, pctText, timeText, useDashScope} from '@/components/dashboard/useDash';
import {InvCard, InvTabs, Pill} from '@/components/inventory/InvKit';
import {productHref, recordHref} from '@/components/stock/StockShell';
import {Pager} from '@/components/ui/ApiStates';
import {cn} from '@/lib/hooks';
import {gridBins, storageRepository} from '@/repositories/storage.repository';
import {OWNER_LABEL, OWNER_TYPES, STOCK_STATUSES, stockRepository as S, type OwnerType, type RecordFilter, type RecordRow, type StockStatus, type Trend} from '@/repositories/stock.repository';
import {toast} from '@/store';
import {ADJUST_REQUEST, useCan} from '@/store/shell';
import type {StatusTone} from '@/types';

const OWN_TONE: Record<OwnerType, StatusTone> = {FARMX: 'orange', SOR: 'purple', JIT: 'blue'};
const LEVEL: Record<'IN' | 'LOW' | 'OUT', {tone: StatusTone; text: string}> = {IN: {tone: 'green', text: 'In Stock'}, LOW: {tone: 'amber', text: 'Low Stock'}, OUT: {tone: 'red', text: 'Out of Stock'}};
const PALETTE = ['#ff6a1a', '#2563eb', '#10b981', '#a855f7', '#f59e0b', '#94a3b8'];
const AGE_COLORS = ['#10b981', '#84cc16', '#f59e0b', '#f97316', '#ef4444', '#991b1b'];
const SORTS = [
  {id: 'expiry', label: 'Expiry'},
  {id: 'available', label: 'Available'},
  {id: 'onHand', label: 'On hand'},
  {id: 'received', label: 'Received'},
] as const;

/** Small KPI card: icon + label, right-side round icon, big value + unit and a hint line. */
function Kpi({icon, label: text, side, value, unit, hint}: {icon: ReactNode; label: string; side: ReactNode; value: ReactNode; unit?: string; hint: ReactNode}) {
  return (
    <div className="h-full rounded-[18px] border border-line bg-surface p-4 shadow-card">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 text-ink-2">{icon}</span>
        <p className="flex-1 text-[0.9rem] font-semibold">{text}</p>
        {side}
      </div>
      <p className="mt-3 text-[1.75rem] leading-tight font-bold tracking-tight">
        {value} {unit ? <span className="text-[0.95rem] font-normal text-ink-2">{unit}</span> : null}
      </p>
      <div className="mt-1.5 text-[0.78rem] text-ink-3">{hint}</div>
    </div>
  );
}

/** Inward vs outward two-line chart (dashboard/movement-trend). */
function MovementChart({data}: {data: Trend['series']}) {
  const W = 300;
  const H = 140;
  const left = 30;
  const top = 10;
  const bottom = 18;
  if (data.length < 2) return <p className="py-10 text-center text-[0.84rem] text-ink-3">Not enough movement in this period.</p>;
  const max = Math.max(10, ...data.flatMap(d => [d.inbound, d.outbound]));
  const x = (i: number) => left + ((W - left - 6) * i) / (data.length - 1);
  const y = (v: number) => top + (H - top - bottom) * (1 - v / max);
  const path = (k: 'inbound' | 'outbound') =>
    data
      .map((d, i) => {
        if (i === 0) return `M ${x(i)} ${y(d[k])}`;
        const px = x(i - 1);
        const py = y(data[i - 1]![k]);
        const cx = (px + x(i)) / 2;
        return `C ${cx} ${py}, ${cx} ${y(d[k])}, ${x(i)} ${y(d[k])}`;
      })
      .join(' ');
  const ticks = [0, max / 3, (2 * max) / 3, max].map(Math.round);
  const every = Math.ceil(data.length / 7);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Inward vs outward stock movement">
      {ticks.map(t => (
        <g key={t}>
          <line x1={left} x2={W - 4} y1={y(t)} y2={y(t)} stroke="var(--line)" />
          <text x={left - 5} y={y(t) + 3} fontSize="7" textAnchor="end" fill="var(--ink-3)">
            {nf(t)}
          </text>
        </g>
      ))}
      <path d={path('inbound')} fill="none" stroke="#10b981" strokeWidth="2" />
      <path d={path('outbound')} fill="none" stroke="#f97316" strokeWidth="2" />
      {data.map((d, i) => (
        <g key={d.day}>
          <circle cx={x(i)} cy={y(d.inbound)} r="6" fill="transparent">
            <title>{`${d.day}: inward ${nf(d.inbound)}, outward ${nf(d.outbound)}`}</title>
          </circle>
          {i % every === 0 ? (
            <text x={x(i)} y={H - 4} fontSize="7" textAnchor="middle" fill="var(--ink-3)">
              {d.day.slice(5)}
            </text>
          ) : null}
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
        {Math.round(pct)}%
      </text>
      <text x={cx} y={cy + 8} textAnchor="middle" fontSize="9" fill="var(--ink-3)">
        In stock
      </text>
    </svg>
  );
}

function SelectPill({value, options, onChange, label: aria}: {value: string; options: readonly {id: string; label: string}[]; onChange: (v: string) => void; label: string}) {
  return (
    <label className="relative inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-[0.84rem] font-medium">
      {options.find(o => o.id === value)?.label ?? value}
      <ChevronDown size={14} className="text-ink-3" />
      <select aria-label={aria} value={value} onChange={e => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {options.map(o => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

type TopItem = {name: string; qty: string; trend?: 'up' | 'down' | 'flat'; href?: string};
function TopCard({title, icon, href, s}: {title: string; icon: ReactNode; href: string; s: {status: string; data?: TopItem[]; error?: unknown; retry: () => void}}) {
  return (
    <section className="rounded-[18px] border border-line bg-surface p-4 shadow-card">
      <div className="flex items-start gap-2">
        <span className="mt-0.5">{icon}</span>
        <h2 className="flex-1 text-[0.9rem] leading-tight font-semibold">
          {title} <span className="font-normal text-ink-3">(Top 5)</span>
        </h2>
        <Link href={href} className="text-[0.74rem] font-semibold whitespace-nowrap text-brand hover:underline">
          View All →
        </Link>
      </div>
      <Block s={s} h="h-28" className="mt-3">
        {rows => (
          <ul className="mt-3 space-y-2.5 text-[0.8rem]">
            {rows.map((r, i) => (
              <li key={`${r.name}${i}`} className="flex items-center gap-2">
                {r.href ? (
                  <Link href={r.href} className="min-w-0 flex-1 truncate text-ink-2 hover:text-brand">
                    {r.name}
                  </Link>
                ) : (
                  <span className="min-w-0 flex-1 truncate text-ink-2">{r.name}</span>
                )}
                <b className="whitespace-nowrap">{r.qty}</b>
                {r.trend === 'up' ? <ArrowUp size={12} className="text-green" /> : r.trend === 'down' ? <ArrowDown size={12} className="text-red" /> : r.trend === 'flat' ? <span className="w-3 text-ink-3">—</span> : null}
              </li>
            ))}
            {!rows.length ? <li className="text-ink-3">Nothing here.</li> : null}
          </ul>
        )}
      </Block>
    </section>
  );
}

/** W4.00 In-stock landing: KPIs, ownership, storage heat grid, charts, top-5 lists and the product inventory (stock/records). */
export default function StockOverviewPage() {
  const {warehouseId, period} = useDashScope();
  const can = useCan();
  const [tick, setTick] = useState(0);
  const [fresh, setFresh] = useState(false);
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [categoryId, setCategory] = useState('');
  const [ownerType, setOwner] = useState<OwnerType | ''>('');
  const [status, setStatus] = useState<StockStatus | ''>('');
  const [sort, setSort] = useState<NonNullable<RecordFilter['sort']>>('expiry');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [menu, setMenu] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => setPage(1), [warehouseId, query, categoryId, ownerType, status, sort]);

  const kpis = useLoad(sig => S.overviewKpis(warehouseId, {signal: sig, fresh}), [warehouseId, tick]);
  const own = useLoad(sig => S.ownershipKpis(warehouseId, {signal: sig}), [warehouseId, tick]);
  const grid = useLoad(sig => (warehouseId ? storageRepository.grid({warehouseId}, {signal: sig}) : Promise.resolve(null)), [warehouseId, tick]);
  const cats = useLoad(sig => S.byCategory({warehouseId, top: 5}, {signal: sig}), [warehouseId, tick]);
  const trend = useLoad(sig => S.trend({warehouseId, from: period.from, to: period.to}, {signal: sig}), [warehouseId, period.from, period.to, tick]);
  const ageing = useLoad(sig => S.ageing(warehouseId, '30,60,90,180', {signal: sig}), [warehouseId, tick]);
  const health = useLoad(sig => S.productsKpis(warehouseId, {signal: sig}), [warehouseId, tick]);
  const catOpts = useLoad(sig => S.options('category', undefined, warehouseId, {signal: sig}), [warehouseId]);
  const low = useLoad(async sig => (await S.alerts({type: 'low', warehouseId}, 1, 5, {signal: sig})).items.map(a => ({name: a.product.name, qty: `${nf(a.available)} / ${nf(a.minimum)}`, href: productHref(a.product.variantId)})), [warehouseId, tick]);
  const fast = useLoad(async sig => (await S.topMovers(warehouseId, 5, {signal: sig})).map(m => ({name: m.variant.name ?? m.variant.sku ?? '—', qty: nf(m.issued), trend: (m.changePct === null ? 'flat' : m.changePct > 0 ? 'up' : m.changePct < 0 ? 'down' : 'flat') as TopItem['trend'], href: productHref(m.variant.id)})), [warehouseId, tick]);
  const moderate = useLoad(async sig => (await S.products({warehouseId, velocityClass: 'MODERATE', sort: 'onHand'}, 1, 5, {signal: sig})).items.map(p => ({name: p.name, qty: nf(p.physical), href: productHref(p.variantId)})), [warehouseId, tick]);
  const slow = useLoad(async sig => (await S.slowMoving(warehouseId, 5, 60, {signal: sig})).map(r => ({name: r.variant.name ?? r.variant.sku ?? '—', qty: r.daysSinceLastIssue === null ? 'never' : `${r.daysSinceLastIssue} d`, href: productHref(r.variant.variantId)})), [warehouseId, tick]);
  const dead = useLoad(async sig => (await S.products({warehouseId, velocityClass: 'DEAD', sort: 'onHand'}, 1, 5, {signal: sig})).items.map(p => ({name: p.name, qty: nf(p.physical), href: productHref(p.variantId)})), [warehouseId, tick]);
  const filter: RecordFilter = {warehouseId, q: query || undefined, categoryId: categoryId || undefined, ownerType: ownerType || undefined, status: status || undefined, sort};
  const records = useLoad(sig => S.records(filter, page, limit, {signal: sig}), [warehouseId, query, categoryId, ownerType, status, sort, page, limit, tick]);

  const refresh = () => {
    setFresh(true);
    setTick(t => t + 1);
    toast.info('Refreshing stock', 'Pulling the latest inventory snapshot.');
  };
  const pickOwnership = (o: OwnerType) => {
    setOwner(o);
    document.getElementById('product-inventory')?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };
  const exportCsv = async () => {
    setExporting(true);
    try {
      saveFile(await S.recordsCsv(filter), 'stock-records.csv');
    } catch (e) {
      toast.error('Export failed', errorMessage(e));
    } finally {
      setExporting(false);
    }
  };
  const k = kpis.data;

  return (
    <div className="rise space-y-5">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[20px] border border-line bg-[linear-gradient(100deg,var(--hero-from),var(--surface)_55%)] p-5 shadow-card sm:p-6">
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[46%] [mask-image:linear-gradient(90deg,transparent,#000_40%)] md:block">
          <Image src={ASSETS.warehouse.src} alt="" fill sizes="720px" className="object-contain object-right-bottom" priority />
        </div>
        <div className="relative max-w-[640px] space-y-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[0.8rem] text-ink-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-green">
              <span className="size-2 rounded-full bg-green" /> Live
            </span>
            <span className="text-ink-3">·</span> Updated {k?.asOf ? timeText(k.asOf) : '…'}
            <button type="button" aria-label="Refresh" onClick={refresh} className="text-ink-3 hover:text-brand">
              <RefreshCw size={13} />
            </button>
          </span>
          <h1 className="text-[clamp(1.7rem,3vw,2.2rem)] leading-tight font-bold tracking-tight">Inventory Management</h1>
          <p className="text-[0.92rem] text-ink-2">Real-time stock visibility, movement and reconciliation across the warehouse.</p>
          <span className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[0.88rem] font-medium shadow-card" title="Change the period in the header">
            <CalendarDays size={15} className="text-ink-2" /> {period.from} – {period.to}
          </span>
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
            value={kpis.status === 'loading' ? '…' : nf(k?.onHand)}
            unit="packs"
            hint={<DeltaText pct={k?.delta?.onHand?.changePct} />}
          />
        </Link>
        <Link href="/in-stock/accounting" className="block">
          <Kpi icon={<FileText size={16} />} label="Accounting Stock" side={<span className="grid size-9 place-items-center rounded-full bg-blue-soft text-blue"><CircleCheck size={16} /></span>} value="—" hint="GRN & documents · Accounting Stock page" />
        </Link>
        <Link href="/in-stock/reconciliation/variance" className="block">
          <Kpi icon={<Scale size={16} />} label="Variance" side={<span className="grid size-9 place-items-center rounded-full bg-orange-soft text-brand"><ArrowUpDown size={16} /></span>} value="—" hint="Physical vs accounting · Reconciliation page" />
        </Link>
        <Link href="/in-stock/batch" className="block">
          <Kpi
            icon={<ScanLine size={16} />}
            label="Traceability"
            side={<span className="grid size-9 place-items-center rounded-full bg-green-soft text-green"><CircleCheck size={16} /></span>}
            value={kpis.status === 'loading' ? '…' : pctText(k?.traceabilityPct)}
            hint={
              <>
                Units received with batch + expiry · <span className="font-semibold text-ink">{nf(k?.nearExpiryBatches)}</span> batches near expiry
              </>
            }
          />
        </Link>
      </div>

      {/* Ownership + Storage */}
      <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        <InvCard title="Ownership Visibility" icon={<Waypoints size={16} className="text-ink-2" />} action={<Link href="/in-stock/ownership" className="text-[0.8rem] font-semibold text-brand hover:underline">Ownership →</Link>}>
          <Block s={own} h="h-28">
            {o => (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {OWNER_TYPES.map(t => {
                  const v = o[t];
                  const on = ownerType === t;
                  const icon = t === 'FARMX' ? <span className="grid size-4 place-items-center rounded bg-brand text-[0.6rem] font-bold text-white">F</span> : t === 'SOR' ? <User size={15} /> : <Truck size={15} />;
                  return (
                    <button key={t} type="button" onClick={() => pickOwnership(t)} className={cn('rounded-2xl border p-3 text-left transition', on ? 'border-[#fdba8c] bg-orange-soft/60' : 'border-line hover:border-line-strong')}>
                      <p className="flex items-start gap-2 text-[0.86rem] font-semibold">
                        <span className="mt-0.5 text-ink-2">{icon}</span>
                        {v.label}
                      </p>
                      <p className="mt-2 text-[1.3rem] font-bold">
                        {nf(v.onHand)} <span className="text-[0.8rem] font-normal text-ink-2">packs</span>
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-track">
                          <span className={cn('block h-full rounded-full', t === 'JIT' ? 'bg-blue' : 'bg-brand')} style={{width: `${Math.min(100, v.pctOfTotal)}%`}} />
                        </span>
                        <span className="text-[0.76rem] font-semibold text-ink-2">{pctText(v.pctOfTotal)}</span>
                      </div>
                    </button>
                  );
                })}
                <Link href="/in-stock/ownership" className="rounded-2xl border border-line p-3 text-left transition hover:border-line-strong">
                  <p className="flex items-start gap-2 text-[0.86rem] font-semibold">
                    <Clock3 size={15} className="mt-0.5 text-ink-2" /> SOR past return window
                  </p>
                  <p className="mt-2 text-[1.3rem] font-bold">
                    {nf(o.ageingRisk.units)} <span className="text-[0.8rem] font-normal text-ink-2">packs</span>
                  </p>
                  <p className="mt-2 text-[0.76rem] text-ink-3">Title pending: {nf(o.titlePending.units)}</p>
                </Link>
              </div>
            )}
          </Block>
        </InvCard>
        <InvCard title="Storage Location" icon={<LayoutGrid size={16} className="text-ink-2" />}>
          {!warehouseId ? (
            <p className="py-6 text-center text-[0.86rem] text-ink-3">Pick a warehouse in the header to see its storage grid.</p>
          ) : (
            <Block s={grid} h="h-28">
              {g => {
                if (!g) return null;
                const bins = gridBins(g).slice(0, 24);
                const cls = (st: string) => (st === 'FULL' || st === 'OCCUPIED' ? 'bg-[#86e3bd] dark:bg-[#1f7a57]' : st === 'AVAILABLE' ? 'bg-[#fecdd3] dark:bg-[#7a2b36]' : st === 'RESERVED' ? 'bg-[#fcd34d] dark:bg-[#a37b12]' : 'bg-[#cbd5e1] dark:bg-[#334155]');
                return (
                  <div className="flex flex-wrap items-center gap-5">
                    <div className="grid min-w-[240px] flex-1 grid-cols-6 gap-1.5">
                      {bins.map(b => (
                        <Link key={b.id} href={`/storage/bin/${b.id}`} title={`${b.code} · ${label(b.state)}${b.fillPct !== null ? ` · ${Math.round(b.fillPct)}%` : ''}`} className={cn('h-4 rounded', cls(b.state))} />
                      ))}
                      {!bins.length ? <p className="col-span-6 text-[0.84rem] text-ink-3">No bins set up.</p> : null}
                    </div>
                    <div className="space-y-1.5 text-[0.8rem] text-ink-2">
                      <p className="flex items-center gap-2"><span className="size-2 rounded-full bg-[#34d399]" /> Occupied ({nf(g.summary.occupied + g.summary.full)})</p>
                      <p className="flex items-center gap-2"><span className="size-2 rounded-full bg-[#fbbf24]" /> Reserved ({nf(g.summary.reserved)})</p>
                      <p className="flex items-center gap-2"><span className="size-2 rounded-full bg-[#fb7185]" /> Empty ({nf(g.summary.available)})</p>
                      <Link href="/in-stock/locations" className="mt-1 inline-flex items-center gap-1 rounded-lg bg-orange-soft px-2.5 py-1 text-[0.76rem] font-semibold text-brand">
                        View Map <ArrowRight size={12} />
                      </Link>
                    </div>
                  </div>
                );
              }}
            </Block>
          )}
        </InvCard>
      </div>

      {/* Charts row */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <InvCard title="Category Mix" note="(by Stock)" icon={<PieChart size={16} className="text-ink-2" />}>
          <Block s={cats} h="h-28">
            {c => {
              const parts = [...c.segments.map(sg => ({label: sg.name, value: sg.sharePct})), ...(c.others ? [{label: 'Others', value: c.others.sharePct}] : [])].map((p, i) => ({...p, color: PALETTE[i % PALETTE.length]!}));
              return (
                <div className="flex items-center gap-3">
                  <ColorDonut parts={parts} center={nf(c.total)} sub="packs" size={112} thickness={14} />
                  <ul className="min-w-0 flex-1 space-y-2 text-[0.8rem]">
                    {parts.map(p => (
                      <li key={p.label} className="flex items-center gap-2">
                        <span className="size-2 rounded-full" style={{background: p.color}} />
                        <span className="flex-1 truncate text-ink-2">{p.label}</span>
                        <b>{pctText(p.value)}</b>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            }}
          </Block>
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
            <Block s={trend} h="h-28">
              {t => <MovementChart data={t.series} />}
            </Block>
          </Link>
        </InvCard>
        <InvCard title="Ageing Distribution" note="(by Days)" icon={<Clock3 size={16} className="text-ink-2" />}>
          <Block s={ageing} h="h-28">
            {a => (
              <>
                <div className="flex h-[112px] items-end gap-2.5">
                  {a.buckets.map((b, i) => (
                    <div key={b.key} className="flex flex-1 flex-col items-center gap-1" title={`${b.key} days: ${nf(b.units)} units`}>
                      <span className="text-[0.72rem] font-semibold">{Math.round(b.sharePct)}%</span>
                      <span className="grow-bar w-full rounded-t-md" style={{height: `${Math.max(6, b.sharePct * 0.8)}px`, background: AGE_COLORS[i % AGE_COLORS.length]}} />
                      <span className="text-[0.68rem] text-ink-2">{b.key}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-center text-[0.7rem] text-ink-3">Stock Age (Days)</p>
              </>
            )}
          </Block>
        </InvCard>
        <InvCard title="Stock Health" icon={<ShieldCheck size={16} className="text-ink-2" />}>
          <Block s={health} h="h-28">
            {h => (
              <div className="flex items-center justify-between gap-3">
                <TickGauge pct={h.health.inStockPct} />
                <ul className="space-y-2 text-[0.8rem]">
                  {(
                    [
                      ['In stock', h.health.inStockPct, 'bg-green'],
                      ['Low', h.health.lowPct, 'bg-amber'],
                      ['Out', h.health.outPct, 'bg-red'],
                      ['Non-moving', h.health.nonMovingPct, 'bg-ink-3'],
                    ] as const
                  ).map(([t, v, c]) => (
                    <li key={t} className="flex items-center gap-2">
                      <span className={cn('size-2 rounded-full', c)} />
                      <span className="w-20 text-ink-2">{t}</span>
                      <b>{pctText(v)}</b>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Block>
        </InvCard>
      </div>

      {/* Top 5 lists */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <TopCard title="Low Stock" icon={<TriangleAlert size={15} className="text-amber" />} href="/in-stock/low-stock" s={low} />
        <TopCard title="Fast Moving" icon={<Rocket size={15} className="text-brand" />} href="/in-stock/all?velocity=FAST" s={fast} />
        <TopCard title="Moderate" icon={<BarChart3 size={15} className="text-blue" />} href="/in-stock/all?velocity=MODERATE" s={moderate} />
        <TopCard title="Slow Moving" icon={<Hourglass size={15} className="text-ink-2" />} href="/in-stock/all?velocity=SLOW" s={slow} />
        <TopCard title="Dead Stock" icon={<Trash2 size={15} className="text-red" />} href="/in-stock/all?velocity=DEAD" s={dead} />
      </div>

      {/* Product inventory */}
      <section id="product-inventory" className="scroll-mt-24 rounded-[18px] border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-center gap-2.5 px-5 pt-5 pb-4">
          <Package size={17} className="text-ink-2" />
          <h2 className="flex-1 text-[1.05rem] font-semibold">Product Inventory</h2>
          <label className="flex h-9 min-w-[220px] items-center gap-2 rounded-full border border-line px-3.5 text-[0.84rem]">
            <Search size={14} className="text-ink-3" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search products, SKU, batch, bin..." aria-label="Search products" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3" />
          </label>
          <SelectPill label="Category" value={categoryId} options={[{id: '', label: 'All Categories'}, ...(catOpts.data ?? []).map(c => ({id: c.id, label: c.name ?? c.id}))]} onChange={setCategory} />
          <SelectPill label="Ownership" value={ownerType} options={[{id: '', label: 'All Ownership'}, ...OWNER_TYPES.map(o => ({id: o, label: OWNER_LABEL[o]}))]} onChange={v => setOwner(v as OwnerType | '')} />
          <SelectPill label="Status" value={status} options={[{id: '', label: 'All Status'}, ...STOCK_STATUSES.map(s => ({id: s, label: label(s)}))]} onChange={v => setStatus(v as StockStatus | '')} />
          <SelectPill label="Sort" value={sort} options={SORTS.map(s => ({id: s.id, label: `Sort: ${s.label}`}))} onChange={v => setSort(v as typeof sort)} />
          <button type="button" onClick={exportCsv} disabled={exporting} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-[0.84rem] font-medium hover:border-brand disabled:opacity-50">
            <Download size={14} /> Export
          </button>
        </div>
        <Block s={records} h="h-64" className="mx-5 mb-5">
          {d => (
            <>
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[960px] text-left">
                  <thead className="bg-table-head text-[0.74rem] font-semibold tracking-wide text-ink-2 uppercase">
                    <tr>
                      {['Product', 'SKU', 'Batch / Expiry', 'Location', 'Stock', 'Ownership', 'Status', ''].map(h => (
                        <th key={h} className="px-3 py-3 first:pl-5">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="text-[0.88rem] [&>tr]:border-b [&>tr]:border-line [&>tr:last-child]:border-0">
                    {d.items.map((r: RecordRow) => (
                      <tr key={r.positionId} className="hover:bg-surface-2">
                        <td className="px-3 py-3.5 pl-5 font-semibold">
                          <Link href={`/in-stock/physical/${r.product.variantId}`} className="hover:text-brand">
                            {r.product.name}
                          </Link>
                          <span className="block text-[0.76rem] font-normal text-ink-3">{r.product.packLabel}</span>
                        </td>
                        <td className="px-3 py-3.5 font-mono text-[0.82rem] text-ink-2">{r.product.sku}</td>
                        <td className="px-3 py-3.5 text-ink-2">
                          <Link href={recordHref(r.batch.id)} className="hover:text-brand">
                            {r.batch.batchNo}
                          </Link>{' '}
                          / {r.expiryDate ?? '—'}
                        </td>
                        <td className="px-3 py-3.5 text-ink-2">
                          {r.warehouse.code ?? r.warehouse.name} › {r.bin?.code ?? 'Not in a bin'}
                        </td>
                        <td className="px-3 py-3.5 font-semibold">
                          {nf(r.onHand)} <span className="text-[0.78rem] font-normal text-ink-3">({nf(r.available)} avail.)</span>
                        </td>
                        <td className="px-3 py-3.5">
                          <Pill tone={OWN_TONE[r.ownerType]} className="rounded-md">
                            {r.ownership}
                          </Pill>
                        </td>
                        <td className="px-3 py-3.5">
                          {r.levelStatus ? (
                            <Pill tone={LEVEL[r.levelStatus].tone} dot className="rounded-md">
                              {LEVEL[r.levelStatus].text}
                            </Pill>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="relative px-3 py-3.5">
                          <button type="button" aria-label="Row actions" onClick={() => setMenu(menu === r.positionId ? null : r.positionId)} className="grid size-8 place-items-center rounded-lg hover:bg-muted">
                            <MoreHorizontal size={16} />
                          </button>
                          {menu === r.positionId ? (
                            <div className="absolute top-12 right-3 z-20 w-48 rounded-xl border border-line bg-surface p-1.5 text-[0.86rem] shadow-pop" onMouseLeave={() => setMenu(null)}>
                              <Link href={productHref(r.product.variantId)} className="block rounded-lg px-3 py-2 hover:bg-muted">
                                View stock detail
                              </Link>
                              <Link href={recordHref(r.batch.id)} className="block rounded-lg px-3 py-2 hover:bg-muted">
                                Batch traceability
                              </Link>
                              {can(ADJUST_REQUEST) ? (
                                <Link href="/in-stock/adjustment" className="block rounded-lg px-3 py-2 hover:bg-muted">
                                  Adjust stock
                                </Link>
                              ) : null}
                              {can('floor.move') && r.bin ? (
                                <Link href={`/in-stock/transfer?bin=${r.bin.id}`} className="block rounded-lg px-3 py-2 hover:bg-muted">
                                  Transfer stock
                                </Link>
                              ) : null}
                            </div>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                    {!d.items.length ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-ink-3">
                          No stock matches these filters.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
              <div className="px-5 pb-4">
                <Pager meta={d.meta} page={page} limit={limit} onPage={setPage} onLimit={setLimit} rowsShown={d.items.length} />
              </div>
            </>
          )}
        </Block>
      </section>
    </div>
  );
}
