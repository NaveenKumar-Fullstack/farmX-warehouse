'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Box,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Copy,
  CreditCard,
  Database,
  Filter,
  Package,
  PieChart,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Truck,
  User,
  Zap,
} from 'lucide-react';
import {MiniSelect, orangeBtn} from '@/components/refill/RefillKit';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, useResource} from '@/lib/hooks';
import {fulfilmentFlowRepository} from '@/repositories/fulfilment-flow.repository';
import {toast} from '@/store';

const FLOW_ICON = {db: Database, card: CreditCard, box: Package, user: User} as const;
const KPI_ICON = {cube: Box, card: CreditCard, box: Package, clip: ClipboardList, pack: Package, truck: Truck, check: CheckCircle2} as const;
const KPI_TILE: Record<string, string> = {
  grey: 'border border-line bg-surface text-ink',
  green: 'bg-green-soft text-green',
  purple: 'bg-purple-soft text-purple',
  orange: 'bg-orange-soft text-brand',
  amber: 'bg-[#fff3e4] text-[#e08a12]',
};
const CHANNEL: Record<string, string> = {ERP: 'bg-orange-soft text-brand', a: 'bg-[#fff6d6] text-[#a16207]', f: 'bg-blue-soft text-blue', S: 'bg-green-soft text-green'};
const RECENT_TONE: Record<string, string> = {Dispatched: 'bg-green-soft text-green', Packed: 'bg-blue-soft text-blue', Picked: 'bg-purple-soft text-purple', Allocated: 'bg-[#fff3e4] text-[#b4570d]', Pending: 'bg-orange-soft text-brand'};

const Chan = ({c}: {c: string}) => <span className={cn('inline-grid h-5 min-w-5 place-items-center rounded px-1 text-[0.66rem] font-bold', CHANNEL[c] ?? 'bg-muted')}>{c}</span>;

function Card({title, note, icon, action, children, className}: {title: string; note?: string; icon: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string}) {
  return (
    <section className={cn('min-w-0 rounded-[18px] border border-line bg-surface p-4 shadow-card', className)}>
      <div className="mb-3 flex items-center gap-2">
        <span className="text-ink">{icon}</span>
        <h2 className="flex-1 truncate text-[0.98rem] font-bold">
          {title} {note ? <span className="text-[0.82rem] font-normal text-ink-2">{note}</span> : null}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Donut({parts, total}: {parts: {label: string; pct: number; color: string}[]; total: string}) {
  const r = 44;
  const c = 2 * Math.PI * r;
  let off = 0;
  return (
    <svg viewBox="0 0 120 120" className="size-[128px] shrink-0" role="img" aria-label={`${total} orders by status`}>
      {parts.map(p => {
        const len = (p.pct / 100) * c;
        const el = <circle key={p.label} cx="60" cy="60" r={r} fill="none" stroke={p.color} strokeWidth="14" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} transform="rotate(-90 60 60)" />;
        off += len;
        return el;
      })}
      <text x="60" y="60" textAnchor="middle" fontSize="17" fontWeight="700" fill="var(--ink)">
        {total}
      </text>
      <text x="60" y="74" textAnchor="middle" fontSize="8" fill="var(--ink-2)">
        Orders
      </text>
    </svg>
  );
}

function SlaChart({hours, within, breaching}: {hours: string[]; within: number[]; breaching: number[]}) {
  const W = 200;
  const H = 90;
  const x = (i: number) => 18 + (i * (W - 26)) / (hours.length - 1);
  // Within-SLA plotted 80-100 % on the upper band; breaching mapped to the lower band.
  const yIn = (v: number) => 6 + (1 - (v - 80) / 20) * (H - 16);
  const yOut = (v: number) => H - 10 - (v / 10) * 18;
  const path = (vals: number[], y: (v: number) => number) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H + 12}`} className="h-auto w-full" role="img" aria-label="SLA trend by hour">
      {[100, 95, 90, 85, 80].map(t => (
        <g key={t}>
          <text x="0" y={yIn(t) + 2} fontSize="4.5" fill="var(--ink-3)">
            {t}%
          </text>
          <line x1="14" x2={W} y1={yIn(t)} y2={yIn(t)} stroke="var(--line)" strokeDasharray="2 2" strokeWidth=".4" />
        </g>
      ))}
      <path d={`${path(within, yIn)} L${x(hours.length - 1)},${yOut(breaching.at(-1)!)} ${breaching.map((v, i) => `L${x(hours.length - 1 - i)},${yOut(breaching[hours.length - 1 - i]!)}`).join(' ')} Z`} fill="#ff5a14" opacity=".07" />
      <path d={path(within, yIn)} fill="none" stroke="#ff5a14" strokeWidth="1" />
      <path d={path(breaching, yOut)} fill="none" stroke="#ef4444" strokeWidth="1" />
      {within.map((v, i) => (
        <circle key={`w${i}`} cx={x(i)} cy={yIn(v)} r="1.3" fill="#ff5a14" />
      ))}
      {breaching.map((v, i) => (
        <circle key={`b${i}`} cx={x(i)} cy={yOut(v)} r="1.3" fill="#ef4444" />
      ))}
      <rect x={x(5) - 12} y={yIn(within[5]!) - 10} width="13" height="6" rx="1.5" fill="#ff5a14" />
      <text x={x(5) - 5.5} y={yIn(within[5]!) - 5.6} fontSize="3.6" fill="#fff" textAnchor="middle">
        {within[5]}%
      </text>
      <rect x={x(5) - 12} y={yOut(breaching[5]!) - 10} width="11" height="6" rx="1.5" fill="#ef4444" />
      <text x={x(5) - 6.5} y={yOut(breaching[5]!) - 5.6} fontSize="3.6" fill="#fff" textAnchor="middle">
        {breaching[5]}%
      </text>
      {hours.map((h, i) => (
        <text key={h} x={x(i)} y={H + 9} fontSize="4.2" fill="var(--ink-3)" textAnchor="middle">
          {h}
        </text>
      ))}
    </svg>
  );
}

export default function FulfilmentOperationsPage() {
  const router = useRouter();
  const res = useResource(fulfilmentFlowRepository.ops);
  const [channel, setChannel] = useState('All Channels');
  const [range, setRange] = useState('Today');
  const d = res.data;
  if (res.status === 'error' && !d) return <ErrorState error={res.error} onRetry={res.retry} />;
  if (!d) return <PageSkeleton />;
  const c = d.customer;
  const fmt = (n: number) => n.toLocaleString('en-IN');

  return (
    <div className="rise space-y-4">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[20px] border border-line bg-surface p-5 shadow-card">
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[42%] [mask-image:linear-gradient(90deg,transparent,#000_45%)] md:block">
          <Image src="/Forklift with Pallets (3).png" alt="" fill sizes="520px" priority className="object-cover" />
        </div>
        <div className="relative space-y-3">
          <div className="flex flex-wrap gap-2.5 text-[0.82rem]">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 font-medium">
              <span className="text-[#f59e0b]">☀</span> Good Morning, Aisha 👋
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-ink-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-green">
                <span className="size-2 rounded-full bg-green" /> Live
              </span>
              · Updated 27 Nov 2026, 10:42 AM (2 min ago)
              <button type="button" aria-label="Refresh" onClick={() => (res.retry(), toast.info('Refreshing orders'))} className="hover:text-brand">
                <RefreshCw size={13} />
              </button>
            </span>
          </div>
          <h1 className="text-[clamp(1.6rem,2.6vw,2rem)] leading-tight font-bold tracking-tight">Fulfilment Operations</h1>
          <p className="text-[0.92rem] text-ink-2">Process, allocate and fulfil ERP and marketplace orders efficiently.</p>
          <div className="flex flex-wrap gap-2.5">
            <MiniSelect label="Channel" value={channel} options={['All Channels', 'ERP', 'Amazon', 'Flipkart', 'Shopify']} onChange={setChannel} className="w-[136px]" />
            <MiniSelect label="Date range" value={range} options={['Today', 'Yesterday', 'Last 7 days']} onChange={setRange} className="w-[100px]" />
          </div>
        </div>
      </section>

      {/* Client flow */}
      <section className="flex flex-wrap items-center gap-3 rounded-[18px] border border-line bg-surface p-3 shadow-card">
        <div className="px-2">
          <p className="text-[0.86rem] font-semibold">Client Flow</p>
          <p className="text-[0.76rem] text-ink-2">(Order to Fulfilment)</p>
        </div>
        {d.flow.map((f, i) => {
          const Icon = FLOW_ICON[f.icon as keyof typeof FLOW_ICON];
          return (
            <div key={f.title} className="contents">
              {i ? <ChevronRight size={14} className="text-brand" /> : null}
              <Link href={['/fulfilment/new', '/fulfilment/compliance', '/fulfilment/allocation', '/fulfilment/tasks'][i]!} className="flex min-w-[150px] flex-1 items-center gap-2.5 rounded-xl border border-line px-2.5 py-2.5 hover:border-brand">
                <span className="grid size-9 place-items-center rounded-lg bg-orange-soft text-brand">
                  <Icon size={17} />
                </span>
                <span>
                  <span className="block text-[0.84rem] font-semibold">{f.title}</span>
                  <span className="block text-[0.74rem] text-ink-2">{f.sub}</span>
                </span>
              </Link>
            </div>
          );
        })}
      </section>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {d.kpis.map(k => {
          const Icon = KPI_ICON[k.icon as keyof typeof KPI_ICON];
          return (
            <div key={k.label} className="flex min-w-0 gap-2.5 rounded-[16px] border border-line bg-surface p-3.5 shadow-card">
              <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg', KPI_TILE[k.tone])}>
                <Icon size={15} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[0.76rem] text-ink-2">{k.label}</p>
                <p className="text-[1.35rem] leading-tight font-bold">{k.value}</p>
                <p className="text-[0.68rem] text-ink-3">
                  {'delta' in k && k.delta ? <span className={cn('font-semibold', 'down' in k && k.down ? 'text-red' : 'text-green')}>{k.delta} </span> : null}
                  {'hint' in k ? k.hint : null}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts row */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Card title="Order Funnel" icon={<Filter size={16} />}>
          <ul className="space-y-1.5">
            {d.funnel.map((f, i) => (
              <li key={f.label} className="flex items-center gap-3">
                <span className="flex w-[118px] shrink-0 justify-center">
                  <span className="block rounded-sm py-1.5 text-center text-[0.72rem] font-semibold" style={{width: `${100 - i * 9}%`, background: ['#ff5a14', '#ff6b2c', '#ff8a4d', '#ffa66e', '#ffc093', '#ffd9b8'][i], color: i < 3 ? '#fff' : 'var(--ink)'}}>
                    {f.label}
                  </span>
                </span>
                <span className="text-[0.84rem] font-semibold">{fmt(f.value)}</span>
                <span className="text-[0.66rem] text-ink-3">({f.pct})</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Order Status" icon={<PieChart size={16} />}>
          <div className="flex items-center gap-3">
            <Donut parts={d.status} total="2,968" />
            <ul className="min-w-0 flex-1 space-y-2 text-[0.78rem]">
              {d.status.map(s => (
                <li key={s.label} className="flex items-center gap-1.5">
                  <span className="size-2 shrink-0 rounded-full" style={{background: s.color}} />
                  <span className="flex-1 truncate">{s.label}</span>
                  <b>{s.pct}%</b>
                </li>
              ))}
            </ul>
          </div>
        </Card>
        <Card title="Fulfilment Timeline" note="(Today)" icon={<Clock size={16} />}>
          <ol className="mt-3 grid grid-cols-6 text-center">
            {d.timeline.map((t, i) => (
              <li key={t.label} className="relative">
                {i ? <span className={cn('absolute top-2.5 right-1/2 h-0.5 w-full', t.state === 'todo' ? 'bg-line' : 'bg-green')} /> : null}
                <span className={cn('relative mx-auto grid size-5 place-items-center rounded-full border-2', t.state === 'done' ? 'border-green bg-green text-white' : t.state === 'now' ? 'border-brand bg-surface' : 'border-line bg-surface')}>{t.state === 'done' ? <Check size={11} strokeWidth={3} /> : null}</span>
                <p className="mt-2 truncate text-[0.6rem] font-semibold">{t.label}</p>
                <p className="text-[0.56rem] text-ink-3">{t.time}</p>
                <p className="mt-1 text-[0.7rem] font-bold">{t.value}</p>
              </li>
            ))}
          </ol>
        </Card>
        <Card title="SLA / Order Ageing Trend" icon={<TrendingUp size={16} />}>
          <div className="mb-1 flex gap-4 text-[0.7rem]">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-brand" /> Within SLA
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-red" /> Breaching SLA
            </span>
          </div>
          <SlaChart {...d.sla} />
        </Card>
      </div>

      {/* Tables row */}
      <div className="grid gap-3 xl:grid-cols-[1.15fr_0.85fr_1.1fr]">
        <Card
          title="Priority Orders"
          note="(High Value / SLA Risk)"
          icon={<Zap size={16} className="fill-[#fbbf24] text-[#fbbf24]" />}
          action={
            <Link href="/fulfilment/new" className="inline-flex items-center gap-1 text-[0.8rem] font-semibold whitespace-nowrap text-brand">
              View All <ArrowRight size={13} />
            </Link>
          }>
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-[0.8rem]">
              <thead className="text-[0.64rem] font-semibold tracking-wider text-ink-3 uppercase">
                <tr>
                  {['Order ID', 'Channel', 'Customer', 'Value', 'SLA / Due'].map(h => (
                    <th key={h} className="py-2 pr-2">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.priority.map(p => (
                  <tr key={p.id} className="cursor-pointer hover:bg-muted/50" onClick={() => router.push('/fulfilment/allocation')}>
                    <td className="py-2.5 pr-2 font-semibold">{p.id}</td>
                    <td className="pr-2">
                      <Chan c={p.channel} />
                    </td>
                    <td className="pr-2">{p.customer}</td>
                    <td className="pr-2 font-semibold">{p.value}</td>
                    <td className="text-[0.7rem] whitespace-nowrap text-red">
                      <AlertTriangle size={11} className="mr-0.5 inline fill-[#fbbf24] text-[#a16207]" />
                      {p.sla}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card
          title="Recent Orders"
          icon={<CalendarDays size={16} />}
          action={
            <Link href="/fulfilment/processing" className="inline-flex items-center gap-1 text-[0.8rem] font-semibold whitespace-nowrap text-brand">
              View All <ArrowRight size={13} />
            </Link>
          }>
          <table className="w-full text-left text-[0.8rem]">
            <thead className="text-[0.64rem] font-semibold tracking-wider text-ink-3 uppercase">
              <tr>
                {['Order ID', 'Channel', 'Time', 'Status'].map(h => (
                  <th key={h} className="py-2 pr-2">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {d.recent.map(r => (
                <tr key={r.id}>
                  <td className="py-2.5 pr-2 font-semibold">{r.id}</td>
                  <td className="pr-2">
                    <Chan c={r.channel} />
                  </td>
                  <td className="pr-2 whitespace-nowrap">{r.time}</td>
                  <td>
                    <span className={cn('rounded-full px-2 py-0.5 text-[0.66rem] font-semibold', RECENT_TONE[r.status])}>{r.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card
          title="Customer / Order Detail"
          icon={<User size={16} />}
          action={
            <Link href="/fulfilment/dispatched" className="inline-flex items-center gap-1 text-[0.8rem] font-semibold whitespace-nowrap text-brand">
              View Timeline <ArrowRight size={13} />
            </Link>
          }>
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-full bg-green-soft text-green">
              <Sparkles size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-bold">{c.name}</p>
              <p className="text-[0.74rem] text-ink-2">Customer ID: {c.id}</p>
            </div>
            <div className="text-right">
              <p className="text-[0.66rem] text-ink-3">Order ID</p>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(c.order);
                  toast.success('Order ID copied', c.order);
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-line px-2 py-0.5 text-[0.8rem] font-semibold">
                {c.order} <Copy size={11} />
              </button>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-4 gap-2 text-[0.7rem]">
            {[
              ['Channel', c.channel],
              ['Order Value', c.value],
              ['Order Date', c.date],
            ].map(([k, v]) => (
              <div key={k}>
                <p className="text-ink-3">{k}</p>
                <p className="mt-0.5 text-[0.8rem] font-semibold">{v}</p>
              </div>
            ))}
            <div>
              <p className="text-ink-3">SLA / Due</p>
              <p className="mt-0.5 font-semibold text-red">⚠ {c.sla}</p>
            </div>
          </div>
          <Link href="/fulfilment/tasks" className="mt-3 flex items-center gap-3 rounded-xl border border-line p-2.5 hover:border-brand">
            <span className="relative size-11 shrink-0 overflow-hidden rounded-lg">
              <Image src="/Forklift with Pallets (4).png" alt="" fill sizes="44px" className="object-cover" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[0.82rem] font-semibold">
                {c.items} <span className="font-normal text-ink-2">({c.units})</span>
              </span>
              <span className="block truncate text-[0.72rem] text-ink-2">{c.products}</span>
            </span>
            <ChevronRight size={15} className="text-ink-3" />
          </Link>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button type="button" onClick={() => router.push('/fulfilment/allocation')} className={cn(orangeBtn, 'h-auto px-2 py-2 text-[0.74rem] leading-tight')}>
              <Package size={13} /> Allocate Orders
            </button>
            <button type="button" onClick={() => router.push('/fulfilment/tasks')} className="flex items-center justify-center gap-1 rounded-xl border border-brand px-2 py-2 text-[0.74rem] leading-tight font-semibold text-brand hover:bg-orange-soft">
              <User size={13} /> Send to Picker
            </button>
            <button type="button" onClick={() => router.push('/fulfilment/dispatched')} className="flex items-center justify-center gap-1 rounded-xl border border-line px-2 py-2 text-[0.74rem] leading-tight font-semibold hover:border-brand">
              <Clock size={13} /> View Timeline
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}
