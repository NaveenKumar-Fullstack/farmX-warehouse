'use client';
import {ApiErrorState} from '@/components/ui/ApiStates';
import Link from 'next/link';
import type {ReactNode} from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  BarChart3,
  Box,
  Check,
  CircleCheck,
  Clock,
  FileText,
  House,
  PieChart,
  Plus,
  PlusCircle,
  QrCode,
  TriangleAlert,
  Truck,
  UserRound,
  Warehouse,
  Zap,
} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {useDashScope} from '@/components/dashboard/useDash';
import {humanize, TRANSFER_JOURNEY, whText} from '@/components/transfer/TransferFlow';
import {PageSkeleton} from '@/components/ui/primitives';
import {CardLink} from '@/components/ui/CardLink';
import {cn} from '@/lib/hooks';
import {paise, transferRepository, type TransferAnalytics, type TransferKpis} from '@/repositories/transfer.repository';

const fmt = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toLocaleString('en-IN'));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthLabel = (ym: string) => MONTHS[Number(ym.slice(5, 7)) - 1] ?? ym;

function Panel({title, icon, action, children, className}: {title: ReactNode; icon: ReactNode; action?: ReactNode; children: ReactNode; className?: string}) {
  return (
    <section className={cn('min-w-0 rounded-[18px] border border-line bg-surface p-5 shadow-card', className)}>
      <div className="mb-4 flex items-start gap-2">
        <span className="mt-0.5 text-brand">{icon}</span>
        <h2 className="min-w-0 flex-1 text-[1rem] leading-snug font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Kpi({label, value, icon, tile, delta, href}: {href?: string; label: string; value: number | null | undefined; icon: ReactNode; tile: string; delta: ReactNode}) {
  return (
    <CardLink href={href} className="flex min-w-0 items-center gap-3.5 rounded-[18px] border border-line bg-surface px-4 py-5 shadow-card">
      <span className={cn('grid size-12 shrink-0 place-items-center rounded-xl', tile)}>{icon}</span>
      <div className="min-w-0">
        <p className="text-[0.74rem] leading-tight text-ink-2">{label}</p>
        <p className="mt-0.5 text-[1.55rem] leading-tight font-bold">{fmt(value)}</p>
        <div className="mt-0.5 text-[0.68rem] font-medium">{delta}</div>
      </div>
    </CardLink>
  );
}

/** C47: change against the period before (server-computed); "—" when it sends none. */
function Delta({pct}: {pct: number | null | undefined}) {
  if (pct === null || pct === undefined) return <span className="text-ink-3">— vs previous period</span>;
  const up = pct >= 0;
  return (
    <span className={up ? 'text-green' : 'text-red'}>
      {up ? <ArrowUp size={10} className="inline" /> : <ArrowDown size={10} className="inline" />} {up ? '+' : ''}
      {pct.toLocaleString('en-IN', {maximumFractionDigits: 1})}% <span className="font-normal text-ink-3">vs previous period</span>
    </span>
  );
}

const STEP_HREF = ['/transfer/create', '/transfer/approvals', '/transfer/pick', '/transfer/in-transit', '/transfer/receiving'];
const STEP_ICON = [FileText, UserRound, QrCode, Truck, House];

/** Journey strip; each step shows its live count from the KPIs. */
function FlowSteps({k}: {k: TransferKpis}) {
  const counts = [null, k.pendingApproval, k.picking + k.readyToShip, k.inTransit, k.toComplete];
  return (
    <ol className="flex items-start justify-between gap-1 pt-6 pb-2">
      {TRANSFER_JOURNEY.map((s, i) => {
        const Icon = STEP_ICON[i]!;
        const n = counts[i];
        const active = !!n;
        return (
          <li key={s} className="contents">
            {i ? <ArrowRight size={18} className={cn('mt-4 shrink-0', active ? 'text-brand' : 'text-ink-3/60')} aria-hidden /> : null}
            <Link href={STEP_HREF[i]!} className="group flex min-w-0 flex-1 flex-col items-center text-center">
              <span className={cn('relative grid size-12 place-items-center rounded-full transition group-hover:scale-105', active || i === 0 ? 'bg-orange-soft text-brand' : 'bg-[#eef1f6] text-[#59647a] dark:bg-muted dark:text-ink-2')}>
                <Icon size={19} />
                {i === 0 ? (
                  <span className="absolute -right-0.5 -bottom-0.5 grid size-[18px] place-items-center rounded-full border-2 border-surface bg-brand text-white">
                    <Check size={10} strokeWidth={3} />
                  </span>
                ) : n ? (
                  <span className="absolute -top-1 -right-1 rounded-full bg-brand px-1.5 py-px text-[0.62rem] font-bold text-white">{fmt(n)}</span>
                ) : null}
              </span>
              <span className="mt-2 text-[0.78rem] leading-tight font-medium group-hover:text-brand">{s}</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

function TrendChart({trend}: {trend: TransferAnalytics['trend']}) {
  if (!trend.length) return <p className="py-10 text-center text-[0.8rem] text-ink-2">No transfers dispatched in this range.</p>;
  const W = 360;
  const H = 128;
  const x0 = 30;
  const top = 8;
  const base = 104;
  const step = Math.max(1, Math.ceil(Math.max(...trend.flatMap(t => [t.inUnits, t.outUnits])) / 4));
  const max = step * 4;
  const y = (v: number) => base - (v / max) * (base - top);
  const slot = (W - x0) / trend.length;
  const cx = (i: number) => x0 + slot * i + slot / 2;
  const avg = trend.map(t => (t.inUnits + t.outUnits) / 2);
  const line = avg.map((v, i) => `${i ? 'L' : 'M'}${cx(i)},${y(v)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Transfer units in and out per month">
      {[0, step, step * 2, step * 3, max].map(v => (
        <g key={v}>
          <line x1={x0} x2={W} y1={y(v)} y2={y(v)} className="stroke-line" strokeWidth={1} />
          <text x={x0 - 8} y={y(v) + 3} textAnchor="end" className="fill-ink-3" fontSize={8}>
            {v.toLocaleString('en-IN')}
          </text>
        </g>
      ))}
      {trend.map((m, i) => (
        <g key={m.month}>
          <rect x={cx(i) - 17} y={y(m.inUnits)} width={15} height={base - y(m.inUnits)} rx={2} fill="#ff6a13" />
          <rect x={cx(i) + 2} y={y(m.outUnits)} width={15} height={base - y(m.outUnits)} rx={2} fill="#ffc48f" />
          <text x={cx(i)} y={H - 6} textAnchor="middle" className="fill-ink-2" fontSize={8.5}>
            {monthLabel(m.month)}
          </text>
        </g>
      ))}
      <path d={line} fill="none" stroke="#ff6a13" strokeWidth={1.6} />
      {avg.map((v, i) => (
        <circle key={i} cx={cx(i)} cy={y(v)} r={3.2} fill="#fff" stroke="#ff6a13" strokeWidth={1.6} />
      ))}
    </svg>
  );
}

/** WH-A → WH-B FarmX truck scene (Figma illustration card). */
function TruckScene() {
  return (
    <svg viewBox="0 0 400 245" preserveAspectRatio="xMidYMid slice" className="h-full min-h-[220px] w-full" role="img" aria-label="FarmX truck moving stock from WH-A to WH-B">
      <defs>
        <linearGradient id="trSky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f3f4f7" />
          <stop offset="1" stopColor="#e6e9ef" />
        </linearGradient>
      </defs>
      <rect width="400" height="245" fill="url(#trSky)" />
      {/* left warehouse */}
      <path d="M0 40 L66 22 L128 44 L128 195 L0 195 Z" fill="#e2e5ec" />
      <path d="M66 22 L128 44 L128 195 L66 195 Z" fill="#cfd4de" />
      <path d="M0 40 L66 22 L128 44" fill="none" stroke="#ff6a13" strokeWidth={4} strokeLinejoin="round" />
      <text x="10" y="100" fontSize="20" fontWeight="800" fill="#1f2433">
        WH-A
      </text>
      <rect x="0" y="122" width="44" height="73" fill="#c2c8d3" />
      {/* forklift hint */}
      <rect x="0" y="168" width="8" height="14" fill="#ff6a13" />
      <path d="M10 150 L10 184 L28 184" fill="none" stroke="#3b4252" strokeWidth={2.5} />
      {/* right warehouse */}
      <path d="M272 44 L334 22 L400 40 L400 195 L272 195 Z" fill="#e2e5ec" />
      <path d="M272 44 L334 22 L334 195 L272 195 Z" fill="#d7dbe3" />
      <path d="M272 44 L334 22 L400 40" fill="none" stroke="#ff6a13" strokeWidth={4} strokeLinejoin="round" />
      <text x="342" y="100" fontSize="20" fontWeight="800" fill="#1f2433">
        WH-B
      </text>
      <rect x="350" y="122" width="50" height="73" fill="#c2c8d3" />
      {/* direction chevrons */}
      {[0, 1, 2].map(i => (
        <path key={i} d={`M${168 + i * 16} 64 l12 14 l-12 14`} fill="none" stroke="#ff6a13" strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {/* road */}
      <rect y="195" width="400" height="50" fill="#d5d9e1" />
      <rect y="195" width="400" height="3" fill="#c4c9d3" />
      {/* truck */}
      <rect x="84" y="125" width="158" height="62" rx="3" fill="#ff6a13" />
      <text x="163" y="163" textAnchor="middle" fontSize="19" fontWeight="800" fill="#fff">
        FarmX
      </text>
      <path d="M244 140 L268 140 L284 160 L284 187 L244 187 Z" fill="#fff" stroke="#e3e6ec" />
      <path d="M252 146 L266 146 L277 160 L252 160 Z" fill="#2d3445" />
      <rect x="242" y="182" width="44" height="6" rx="2" fill="#e3e6ec" />
      {[118, 212, 266].map(cx => (
        <g key={cx}>
          <circle cx={cx} cy={191} r={11} fill="#262b38" />
          <circle cx={cx} cy={191} r={4} fill="#c9ced8" />
        </g>
      ))}
    </svg>
  );
}

const TYPE_COLORS = ['#ff6a13', '#ff9a4d', '#ffc48f', '#ffe3c7'];
function Donut({data}: {data: TransferAnalytics['byType']}) {
  const total = data.reduce((n, d) => n + d.count, 0);
  if (!total) return <p className="py-8 text-center text-[0.8rem] text-ink-2">No transfers in this range.</p>;
  const r = 46;
  const c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="flex items-center gap-4">
      <div className="relative size-[122px] shrink-0">
        <svg viewBox="0 0 120 120" className="size-full -rotate-90" role="img" aria-label="Transfers by type">
          {data.map((d, i) => {
            const len = (d.pct / 100) * c;
            const el = <circle key={d.type} cx={60} cy={60} r={r} fill="none" stroke={TYPE_COLORS[i % TYPE_COLORS.length]} strokeWidth={16} strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-acc} />;
            acc += len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 grid place-content-center text-center">
          <p className="text-[1.3rem] leading-none font-bold">{fmt(total)}</p>
          <p className="mt-1 text-[0.66rem] text-ink-2">Transfers</p>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-2.5">
        {data.map((d, i) => (
          <li key={d.type} className="flex items-center gap-2 text-[0.74rem]">
            <span className="size-2 shrink-0 rounded-full" style={{background: TYPE_COLORS[i % TYPE_COLORS.length]}} />
            <span className="min-w-0 flex-1 leading-tight">{humanize(d.type)}</span>
            <span className="font-bold">{d.pct}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const CHIP = ['bg-blue-soft text-blue', 'bg-green-soft text-green', 'bg-red-soft text-red', 'bg-purple-soft text-purple', 'bg-orange-soft text-brand'];
const BAR_OPACITY = [1, 0.9, 0.7, 0.5, 0.35];
const initials = (s: string | null) =>
  (s ?? '?')
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0]!.toUpperCase())
    .join('');
const none = (text: string) => <p className="py-8 text-center text-[0.8rem] text-ink-2">{text}</p>;

export default function WarehouseTransfersPage() {
  const {warehouseId, period} = useDashScope();
  const res = useLoad(
    async sig => {
      const [kpis, analytics, recent] = await Promise.all([
        transferRepository.kpis({warehouseId, from: period.from, to: period.to}, {signal: sig}),
        transferRepository.analytics({warehouseId}, {signal: sig}),
        transferRepository.list({warehouseId}, undefined, 6, {signal: sig}),
      ]);
      return {kpis, analytics, recent: recent.items};
    },
    [warehouseId, period.from, period.to],
  );
  const d = res.data;
  if (res.status === 'error' && !d) return <ApiErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const k = d.kpis;
  const a = d.analytics;
  const recent = d.recent;
  const whUnits = (w: TransferAnalytics['byWarehouse'][number]) => w.inUnits + w.outUnits;
  const whMax = Math.max(1, ...a.byWarehouse.map(whUnits));

  return (
    <div className="rise space-y-5">
      <header className="flex flex-wrap items-start gap-4 rounded-[18px] bg-[linear-gradient(90deg,transparent_35%,#fff4ea)] py-1 pr-1 dark:bg-none">
        <div className="min-w-0 flex-1">
          <nav aria-label="Breadcrumb" className="text-[0.74rem] text-ink-2">
            <Link href="/dashboard" className="hover:text-brand">
              Warehouse
            </Link>
            <span className="mx-1.5 text-ink-3">/</span>
            <span className="font-medium text-ink">Warehouse Transfers</span>
          </nav>
          <h1 className="mt-1.5 text-[clamp(1.7rem,2.8vw,2.1rem)] leading-tight font-bold tracking-tight">
            Warehouse <span className="text-brand">Transfers</span>
          </h1>
          <p className="mt-1 text-[0.86rem] text-ink-2">Move stock between warehouses, locations and storage zones with complete visibility.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-5">
          <Link href="/transfer/create" className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand px-5 text-[0.86rem] font-semibold text-white shadow-[0_10px_22px_-12px_#ff5a14] hover:brightness-105">
            <Plus size={16} /> Create Transfer
          </Link>
          <Link href="/transfer/approvals" className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-surface px-4 text-[0.86rem] font-semibold shadow-card hover:border-brand">
            <FileText size={15} /> Transfer Request
          </Link>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <Kpi label="Total Transfers" value={k.total} tile="bg-orange-soft text-brand" icon={<ArrowLeftRight size={20} />} delta={<Delta pct={k.delta?.changePct.total} />} />
        <Kpi label="In Transit" href="/transfer/in-transit" value={k.inTransit} tile="bg-blue-soft text-blue" icon={<Truck size={20} />} delta={<span className="text-ink-3">{paise(k.valueInTransitPaise)} on the way</span>} />
        <Kpi label="Completed" href="/transfer/completed" value={k.completed} tile="bg-green-soft text-green" icon={<CircleCheck size={20} />} delta={<Delta pct={k.delta?.changePct.completed} />} />
        <Kpi
          label="Pending Approval" href="/transfer/approvals"
          value={k.pendingApproval}
          tile="bg-[#fff6d6] text-[#e0a100] dark:bg-amber-soft dark:text-amber"
          icon={<Clock size={20} />}
          delta={
            <span className="text-ink-3">
              {fmt(k.picking)} picking · {fmt(k.readyToShip)} ready
            </span>
          }
        />
        <Kpi
          label="Exceptions" href="/transfer/variances"
          value={k.exceptions}
          tile="bg-red-soft text-red"
          icon={<TriangleAlert size={20} />}
          delta={
            k.openClaims ? (
              <span className="text-red">{fmt(k.openClaims)} open claims</span>
            ) : (
              <span className="text-ink-3">No open claims</span>
            )
          }
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
        <Panel title="Transfer Flow" icon={<ArrowLeftRight size={16} />}>
          <FlowSteps k={k} />
        </Panel>
        <Panel
          title="Transfer Trend"
          icon={<BarChart3 size={16} />}
          action={
            <div className="flex gap-3 text-[0.7rem] text-ink-2">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[#ff6a13]" /> Transfer In
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-[#ffc48f]" /> Transfer Out
              </span>
            </div>
          }>
          <TrendChart trend={a.trend} />
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[1.3fr_1fr_0.75fr]">
        <div className="min-h-[220px] overflow-hidden rounded-[18px] border border-line shadow-card lg:col-span-2 xl:col-span-1">
          <TruckScene />
        </div>
        <Panel title="Transfer by Type" icon={<PieChart size={16} />} className="relative">
          <div className="relative pt-2">
            <Donut data={a.byType} />
          </div>
        </Panel>
        <Panel title="Top Transfer Products" icon={<Box size={16} />}>
          {a.topProducts.length ? (
            <ul className="space-y-3.5">
              {a.topProducts.map((t, i) => (
                <li key={t.variantId} className="flex items-center gap-3">
                  <span className={cn('grid h-8 w-9 shrink-0 place-items-center rounded-lg text-[0.68rem] font-bold', CHIP[i % CHIP.length])}>{initials(t.name ?? t.sku)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2 text-[0.74rem]">
                      <span className="min-w-0 flex-1 truncate font-medium" title={t.sku ?? undefined}>
                        {t.name ?? t.sku ?? '—'}
                      </span>
                      <span className="font-bold">{t.pct}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 rounded-full bg-track">
                      <div className="h-full rounded-full bg-brand" style={{width: `${t.pct}%`, opacity: BAR_OPACITY[i]}} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            none('No transfers in this range.')
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[2.1fr_1fr_1fr]">
        <Panel
          title="Recent Transfers"
          icon={<FileText size={16} />}
          className="lg:col-span-2 xl:col-span-1"
          action={
            <Link href="/transfer/flow" className="text-[0.76rem] font-semibold text-brand hover:underline">
              View All →
            </Link>
          }>
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[430px] border-collapse text-left">
              <thead className="text-[0.68rem] font-semibold text-ink-2">
                <tr className="border-b border-line">
                  <th className="py-2 pr-2">TR No.</th>
                  <th className="px-1.5 py-2">From Warehouse</th>
                  <th className="px-1.5 py-2">To Warehouse</th>
                  <th className="px-1.5 py-2 text-right">Items</th>
                  <th className="py-2 pl-1.5 text-right">Units</th>
                </tr>
              </thead>
              <tbody className="text-[0.76rem]">
                {recent.map(t => (
                  <tr key={t.id} className="border-b border-line last:border-0">
                    <td className="py-3.5 pr-2 font-bold whitespace-nowrap">{t.trNo}</td>
                    <td className={cn('px-1.5 py-3.5 whitespace-nowrap', t.source.id === warehouseId ? 'font-semibold text-ink' : 'text-ink-2')}>{whText(t.source)}</td>
                    <td className={cn('px-1.5 py-3.5 whitespace-nowrap', t.destination.id === warehouseId ? 'font-semibold text-ink' : 'text-ink-2')}>{whText(t.destination)}</td>
                    <td className="px-1.5 py-3.5 text-right">{t.itemsCount}</td>
                    <td className="py-3.5 pl-1.5 text-right font-bold">{fmt(t.units)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!recent.length ? none('No transfers yet.') : null}
          </div>
        </Panel>
        <Panel title="Transfer by Warehouse" icon={<Warehouse size={16} />}>
          {a.byWarehouse.length ? (
            <ul className="space-y-4 pt-6">
              {a.byWarehouse.map(w => {
                const v = whUnits(w);
                return (
                  <li key={w.warehouse.id} className="flex items-center gap-2.5 text-[0.76rem]" title={`${fmt(w.inUnits)} in · ${fmt(w.outUnits)} out`}>
                    <span className="min-w-0 flex-1 truncate">
                      {whText(w.warehouse)}
                      {w.warehouse.code ? ` (${w.warehouse.code})` : ''}
                    </span>
                    <span className="h-1.5 w-7 shrink-0 overflow-hidden rounded-full bg-track">
                      <span className="block h-full rounded-full bg-brand" style={{width: `${Math.max(12, (v / whMax) * 100)}%`, opacity: 0.4 + (v / whMax) * 0.6}} />
                    </span>
                    <span className="w-12 text-right font-bold">{fmt(v)}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            none('No transfers with other warehouses in this range.')
          )}
        </Panel>
        <Panel title="Quick Actions" icon={<Zap size={16} />}>
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            {[
              {label: 'Create Transfer', href: '/transfer/create', Icon: PlusCircle},
              {label: 'Approval Queue', href: '/transfer/approvals', Icon: UserRound, badge: k.pendingApproval},
              {label: 'In Transit Tracking', href: '/transfer/in-transit', Icon: Truck},
              {label: 'Transfer Reports', href: '/transfer/completed', Icon: BarChart3},
            ].map(q => (
              <Link key={q.label} href={q.href} className="relative flex min-h-[92px] flex-col items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-1.5 py-3 text-center text-[0.74rem] leading-tight font-medium shadow-card transition hover:border-brand">
                <q.Icon size={20} className="text-brand" />
                {q.label}
                {q.badge ? <span className="absolute -top-1.5 right-1.5 rounded-full bg-brand px-1.5 py-px text-[0.62rem] font-bold text-white">{q.badge}</span> : null}
              </Link>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
