'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useState, type ReactNode} from 'react';
import {Check, Cpu, FileText, House, MapPin, Plus, Settings, ShieldCheck, Truck, UserCog, Users, Warehouse, Wrench, Boxes, CircleDot} from 'lucide-react';
import {ErrorState, PageSkeleton} from '@/components/ui/primitives';
import {cn, fmt, useResource} from '@/lib/hooks';
import {setupRepository, type StorageDashboard} from '@/repositories/setup.repository';

type Tab = 'storage' | 'pincodes' | 'documents';
const TABS: {id: Tab | 'all'; label: string; href?: string}[] = [
  {id: 'all', label: 'All Warehouse', href: '/setup'},
  {id: 'storage', label: 'Storage Configuration'},
  {id: 'pincodes', label: 'Pincodes & Coverage'},
  {id: 'documents', label: 'Documents & Devices'},
];

const KPI_ICON: Record<string, ReactNode> = {
  warehouses: <House size={19} />,
  docks: <Truck size={19} />,
  equipment: <Settings size={19} />,
  users: <Users size={19} />,
  roles: <ShieldCheck size={19} />,
};
const CONFIG_ICON: Record<string, ReactNode> = {
  master: <Warehouse size={15} />,
  bins: <MapPin size={15} />,
  docks: <Truck size={15} />,
  equipment: <Cpu size={15} />,
  users: <UserCog size={15} />,
};

const card = 'rounded-2xl border border-line bg-surface shadow-card';

export default function StorageSetupPage() {
  const res = useResource(() => setupRepository.storageDashboard(), []);
  const [tab, setTab] = useState<Tab>('storage');
  const d = res.data;

  return (
    <div className="space-y-5">
      {/* Hero */}
      <section className="flex items-center gap-6 overflow-hidden rounded-3xl border border-line bg-gradient-to-b from-[#f3f4f7] to-[#fafbfc] px-7 py-6 shadow-card dark:from-surface dark:to-surface-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(1.7rem,2.6vw,2.2rem)] leading-tight font-bold tracking-tight text-[#1b2232] dark:text-ink">Warehouses Setup</h1>
          <p className="mt-2 text-[0.95rem] text-ink-2">Storage, warehouses, service PINs, devices and permissions.</p>
        </div>
        <div className="relative hidden h-[104px] w-[190px] shrink-0 overflow-hidden rounded-xl shadow-card sm:block">
          <Image src={`/${encodeURIComponent('Warehouse Isometric Exterior.png')}`} alt="FarmX warehouse building" fill sizes="190px" className="object-cover" priority />
        </div>
      </section>

      {/* Tabs */}
      <nav role="tablist" className={cn(card, 'no-scrollbar flex gap-1 overflow-x-auto p-1.5')}>
        {TABS.map(t => {
          const on = t.id === tab;
          const cls = cn(
            'inline-flex h-10 shrink-0 items-center rounded-xl px-4 text-[0.92rem] font-semibold transition',
            on ? 'bg-gradient-to-b from-[#ff5a1f] to-[#f03a00] text-white shadow-[0_6px_14px_-6px_rgba(240,58,0,0.7)]' : 'text-ink-2 hover:bg-muted',
          );
          return t.href ? (
            <Link key={t.id} href={t.href} className={cls} role="tab" aria-selected={false}>
              {t.label}
            </Link>
          ) : (
            <button key={t.id} role="tab" aria-selected={on} className={cls} onClick={() => setTab(t.id as Tab)}>
              {t.label}
            </button>
          );
        })}
      </nav>

      {res.status === 'error' ? (
        <ErrorState error={res.error} onRetry={res.retry} />
      ) : !d ? (
        <PageSkeleton />
      ) : tab === 'storage' ? (
        <StorageBody d={d} />
      ) : tab === 'pincodes' ? (
        <CoverageBody d={d} />
      ) : (
        <DocumentsBody d={d} />
      )}
    </div>
  );
}

// ── Storage Configuration ───────────────────────────────────────────────────
function StorageBody({d}: {d: StorageDashboard}) {
  const u = d.utilization;
  return (
    <div className="grid gap-4 lg:grid-cols-[180px_minmax(0,1fr)]">
      <RackPhoto />
      <div className="min-w-0 space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {d.kpis.map(k => (
            <div key={k.key} className={cn(card, 'p-3.5 transition hover:-translate-y-0.5 hover:shadow-pop')}>
              <span className="grid size-10 place-items-center rounded-full border border-line bg-surface text-ink shadow-card">{KPI_ICON[k.key]}</span>
              <p className="mt-3 truncate text-[0.84rem] text-ink-3">{k.label}</p>
              <p className="text-[1.45rem] leading-tight font-bold tracking-tight">{fmt(k.value)}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {/* Utilization */}
          <div className={cn(card, 'flex flex-col p-4')}>
            <h3 className="text-[0.98rem] leading-snug font-bold">Warehouse Utilization</h3>
            <div className="mt-4 flex flex-1 flex-col items-center gap-4 xl:flex-row xl:items-center">
              <Ring value={u.percent} />
              <dl className="grid w-full grid-cols-2 gap-3 xl:grid-cols-1">
                <div>
                  <dt className="text-[0.78rem] text-ink-3">Used Space</dt>
                  <dd className="text-[1.05rem] font-bold">{fmt(u.used)}</dd>
                  <dd className="text-[0.76rem] text-ink-3">{u.unit}</dd>
                </div>
                <div>
                  <dt className="text-[0.78rem] text-ink-3">Total Capacity</dt>
                  <dd className="text-[1.05rem] font-bold">{fmt(u.total)}</dd>
                  <dd className="text-[0.76rem] text-ink-3">{u.unit}</dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Configuration Status */}
          <div className={cn(card, 'p-4')}>
            <h3 className="text-[0.98rem] leading-snug font-bold">Configuration Status</h3>
            <ul className="mt-4 space-y-3.5">
              {d.config.map(c => (
                <li key={c.key} className="flex items-center gap-2 text-[0.82rem]">
                  <span className="shrink-0 text-ink-3">{CONFIG_ICON[c.key]}</span>
                  <span className="min-w-0 flex-1 truncate text-ink-2">{c.label}</span>
                  <span className={cn('inline-flex shrink-0 items-center gap-0.5 font-semibold', c.done ? 'text-green' : 'text-amber')}>
                    {c.done ? <Check size={13} strokeWidth={3} /> : null}
                    {c.done ? 'Done' : 'Pending'}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Quick Setup */}
          <div className={cn(card, 'p-4')}>
            <h3 className="text-[0.98rem] leading-snug font-bold">Quick Setup</h3>
            <div className="mt-4 space-y-2.5">
              <Link
                href="/setup/add"
                className="flex h-10 items-center gap-2 rounded-xl bg-gradient-to-b from-[#ff6a26] to-[#f04a00] px-3 text-[0.84rem] font-semibold text-white shadow-[0_6px_14px_-6px_rgba(240,74,0,0.7)] transition hover:brightness-105">
                <Plus size={17} /> Add Warehouse
              </Link>
              {[
                {href: '/setup/logistics', label: 'Storage Location', icon: <MapPin size={16} />},
                {href: '/setup/labels', label: 'Equipment', icon: <Wrench size={16} />},
                {href: '/setup/users', label: 'User & Permissions', icon: <Users size={16} />},
              ].map(b => (
                <Link key={b.href} href={b.href} className="flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-[0.84rem] font-semibold text-ink-2 transition hover:border-brand/40 hover:text-brand">
                  <span className="shrink-0 text-brand">{b.icon}</span>
                  <span className="truncate">{b.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Ring({value}: {value: number}) {
  const r = 46;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-[124px] shrink-0">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90">
        <defs>
          <linearGradient id="util-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ff8a3d" />
            <stop offset="100%" stopColor="#f04a00" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--track)" strokeWidth="12" />
        <circle cx="60" cy="60" r={r} fill="none" stroke="url(#util-ring)" strokeWidth="12" strokeLinecap="round" strokeDasharray={`${(value / 100) * c} ${c}`} className="transition-[stroke-dasharray] duration-700" />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="text-[1.45rem] leading-none font-bold">{value}%</p>
          <p className="mt-1 text-[0.74rem] text-ink-3">Utilized</p>
        </div>
      </div>
    </div>
  );
}

/** Tall racks "photo": a pallet-racking aisle drawn in SVG with the forklift artwork in front. */
function RackPhoto() {
  const rows = [0, 1, 2, 3, 4];
  return (
    <div className={cn(card, 'hidden p-2.5 lg:block')}>
      <div className="relative h-full min-h-[380px] overflow-hidden rounded-xl bg-gradient-to-b from-[#c9ccd1] via-[#b9bcc2] to-[#8e9197]">
        <svg viewBox="0 0 160 400" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden>
          {/* ceiling lights */}
          <rect x="20" y="8" width="40" height="4" rx="2" fill="#fff" opacity="0.8" />
          <rect x="95" y="14" width="34" height="3" rx="1.5" fill="#fff" opacity="0.6" />
          {/* floor */}
          <polygon points="0,330 160,300 160,400 0,400" fill="#9a9a96" />
          {/* rack uprights */}
          {[6, 70, 122].map(x => (
            <rect key={x} x={x} y="40" width="5" height={x === 6 ? 300 : 270} fill="#3a4a63" />
          ))}
          {rows.map(i => {
            const y = 70 + i * 55;
            return (
              <g key={i}>
                <rect x="6" y={y} width="121" height="5" fill="#e0662a" />
                {[12, 34, 54, 78, 98].map((bx, j) => (
                  <rect key={bx} x={bx} y={y - 28 + ((i + j) % 2) * 6} width={18} height={28 - ((i + j) % 2) * 6} rx="1" fill={(i + j) % 3 === 0 ? '#d9b98a' : '#c9a473'} stroke="#a7845a" strokeWidth="0.6" />
                ))}
              </g>
            );
          })}
        </svg>
        <div className="absolute right-2 bottom-3 h-[78px] w-[74px]">
          <Image src={`/${encodeURIComponent('Forklift with Pallets.png')}`} alt="Forklift with pallets" fill sizes="74px" className="object-contain drop-shadow-lg" />
        </div>
      </div>
    </div>
  );
}

// ── Pincodes & Coverage ─────────────────────────────────────────────────────
const PIN_TONE: Record<string, string> = {Serviceable: 'bg-green-soft text-green', Limited: 'bg-amber-soft text-amber', Paused: 'bg-red-soft text-red'};

function CoverageBody({d}: {d: StorageDashboard}) {
  const live = d.coverage.filter(c => c.status === 'Serviceable').length;
  return (
    <div className={cn(card, 'overflow-hidden')}>
      <SectionHead icon={<MapPin size={17} />} title="Pincodes & Coverage" sub={`${d.coverage.length} service PINs · ${live} serviceable`} />
      <SimpleTable head={['PIN code', 'Area', 'District', 'Warehouse', 'Radius', 'Delivery', 'Status']}>
        {d.coverage.map(c => (
          <tr key={c.pin} className="hover:bg-surface-2">
            <td className="px-4 py-3 font-semibold">{c.pin}</td>
            <td className="px-4 py-3">{c.area}</td>
            <td className="px-4 py-3 text-ink-2">{c.district}</td>
            <td className="px-4 py-3 text-ink-2">{c.warehouse}</td>
            <td className="px-4 py-3">{c.radius} km</td>
            <td className="px-4 py-3">
              {c.days} day{c.days > 1 ? 's' : ''}
            </td>
            <td className="px-4 py-3">
              <span className={cn('rounded-full px-2.5 py-1 text-[0.74rem] font-semibold', PIN_TONE[c.status])}>{c.status}</span>
            </td>
          </tr>
        ))}
      </SimpleTable>
    </div>
  );
}

// ── Documents & Devices ─────────────────────────────────────────────────────
const DOC_TONE: Record<string, string> = {Verified: 'bg-green-soft text-green', Pending: 'bg-amber-soft text-amber', Expiring: 'bg-red-soft text-red', Online: 'bg-green-soft text-green', Offline: 'bg-grey-soft text-ink-3'};

function DocumentsBody({d}: {d: StorageDashboard}) {
  return (
    <div className="space-y-4">
      <div className={cn(card, 'overflow-hidden')}>
        <SectionHead icon={<FileText size={17} />} title="Documents" sub="Statutory and firm documents per warehouse" />
        <SimpleTable head={['Document', 'Warehouse', 'Number', 'Expiry', 'Status']}>
          {d.documents.map(x => (
            <tr key={x.name + x.warehouse} className="hover:bg-surface-2">
              <td className="px-4 py-3 font-semibold">{x.name}</td>
              <td className="px-4 py-3 text-ink-2">{x.warehouse}</td>
              <td className="px-4 py-3 font-mono text-[0.8rem]">{x.number}</td>
              <td className="px-4 py-3 text-ink-2">{x.expiry}</td>
              <td className="px-4 py-3">
                <span className={cn('rounded-full px-2.5 py-1 text-[0.74rem] font-semibold', DOC_TONE[x.status])}>{x.status}</span>
              </td>
            </tr>
          ))}
        </SimpleTable>
      </div>
      <div className={cn(card, 'overflow-hidden')}>
        <SectionHead icon={<Boxes size={17} />} title="Devices" sub="Printers, scanners and weighbridges linked to warehouses" />
        <SimpleTable head={['Device ID', 'Type', 'Model', 'Warehouse', 'Last seen', 'Status']}>
          {d.devices.map(x => (
            <tr key={x.id} className="hover:bg-surface-2">
              <td className="px-4 py-3 font-semibold">{x.id}</td>
              <td className="px-4 py-3">{x.type}</td>
              <td className="px-4 py-3 text-ink-2">{x.model}</td>
              <td className="px-4 py-3 text-ink-2">{x.warehouse}</td>
              <td className="px-4 py-3 text-ink-2">{x.lastSeen}</td>
              <td className="px-4 py-3">
                <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.74rem] font-semibold', DOC_TONE[x.status])}>
                  <CircleDot size={11} />
                  {x.status}
                </span>
              </td>
            </tr>
          ))}
        </SimpleTable>
      </div>
    </div>
  );
}

function SectionHead({icon, title, sub}: {icon: ReactNode; title: string; sub: string}) {
  return (
    <div className="flex items-center gap-3 border-b border-line px-5 py-4">
      <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand">{icon}</span>
      <div>
        <h3 className="font-bold">{title}</h3>
        <p className="text-[0.8rem] text-ink-3">{sub}</p>
      </div>
    </div>
  );
}

function SimpleTable({head, children}: {head: string[]; children: ReactNode}) {
  return (
    <div className="thin-scroll overflow-x-auto">
      <table className="w-full border-collapse text-left text-[0.86rem]">
        <thead className="bg-table-head text-[0.72rem] font-semibold tracking-wider text-ink-2 uppercase">
          <tr>
            {head.map(h => (
              <th key={h} className="px-4 py-3 whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}
