'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowRight, Bell, Box, ChartColumn, ClipboardList, TrendingUp, UserRound} from 'lucide-react';
import {DashHero, DashTabs} from '@/components/dashboard/Hero';
import {Chip, FLink, Panel} from '@/components/dashboard/DashKit';
import {OpsTile} from '@/components/dashboard/OpsTile';
import {NoActivity} from '@/components/dashboard/NoActivity';
import {AssetImage} from '@/components/ui/AssetImage';
import {Icon} from '@/components/ui/Icon';
import {ErrorState, PageSkeleton, TONE_HEX} from '@/components/ui/primitives';
import {MOCK_WAREHOUSES} from '@/constants/mockData';
import {cn, useResource} from '@/lib/hooks';
import {commandRepository} from '@/repositories/command.repository';
import {dashboardRepository} from '@/repositories/dashboard.repository';
import {toast, useScope} from '@/store';
import type {StatusTone} from '@/types';

const KPI_TILE: Partial<Record<StatusTone, string>> = {orange: 'bg-orange-soft text-[#ff5a14]', blue: 'bg-blue-soft text-[#2f6bff]', grey: 'bg-muted text-ink-2'};

/** Segmented semicircle gauge (Capacity & Load). */
function Gauge({pct}: {pct: number}) {
  const n = 22;
  const r = 70;
  const cx = 90;
  const cy = 88;
  return (
    <svg viewBox="0 0 180 100" className="w-[172px]" aria-label={`${pct}% load`}>
      {Array.from({length: n}, (_, i) => {
        const a0 = Math.PI - (i / n) * Math.PI - 0.035;
        const a1 = Math.PI - ((i + 1) / n) * Math.PI + 0.035;
        const on = i / n < pct / 100;
        const p = (a: number, rr: number) => `${cx + rr * Math.cos(a)} ${cy - rr * Math.sin(a)}`;
        return <path key={i} d={`M ${p(a0, r)} A ${r} ${r} 0 0 1 ${p(a1, r)} L ${p(a1, r - 20)} A ${r - 20} ${r - 20} 0 0 0 ${p(a0, r - 20)} Z`} fill={on ? `color-mix(in srgb, #ff5a14 ${100 - i * 2}%, #ffb27a)` : 'var(--track)'} />;
      })}
    </svg>
  );
}

export default function OverviewPage() {
  const res = useResource(commandRepository.overview);
  const {warehouse, range} = useScope();
  const active = useResource(() => dashboardRepository.hasActivity(warehouse, range), [warehouse, range]);
  const [by, setBy] = useState<'category' | 'brand'>('category');
  const [manifestDone, setManifestDone] = useState<Record<string, string>>({});
  const d = res.data;

  if (active.data === false) return <NoActivity warehouseName={MOCK_WAREHOUSES.find(w => w.id === warehouse)?.short ?? 'this warehouse'} />;

  return (
    <>
      <DashHero title="Warehouse Dashboard" onRefresh={res.retry} />
      <DashTabs />
      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !d ? <PageSkeleton /> : (
        <div className="rise space-y-6">
          {/* KPI row */}
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {d.kpis.map(k => (
              <Link key={k.id} href={k.href} className="group rounded-[20px] border border-line bg-surface px-3.5 py-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
                <div className="flex items-start justify-between gap-2">
                  <p className="pt-1 text-[0.95rem] font-semibold tracking-[0.08em] text-ink-2 uppercase">{k.label}</p>
                  <span className={cn('grid size-[42px] shrink-0 place-items-center rounded-xl', KPI_TILE[k.tone])}>
                    <Icon name={k.icon} size={20} />
                  </span>
                </div>
                <p className="mt-1 flex items-baseline gap-2">
                  <span className="text-[2.3rem] leading-none font-bold tracking-tight">{k.value}</span>
                  <span className="text-[0.92rem] text-ink-2">{k.unit}</span>
                </p>
                <p className="mt-3 flex items-center gap-1.5 text-[0.95rem] text-ink-2">
                  {k.delta ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#0f9d63]">
                      <TrendingUp size={15} /> {k.delta}
                    </span>
                  ) : null}
                  <span className={k.delta ? 'text-[#0f9d63]' : ''}>{k.hint}</span>
                </p>
              </Link>
            ))}
          </div>

          {/* Hero visual + reconciliation | Warehouse operations */}
          <div className="grid gap-5 xl:grid-cols-[1fr_292px]">
            <section className="relative min-h-[340px] overflow-hidden rounded-[20px] bg-surface/40">
              <h2 className="relative z-10 px-4 pt-3 text-[1.85rem] leading-[1.25] font-bold tracking-tight">
                Every unit.Every movement.
                <br />
                <span className="text-[#ff5a14]">Fully visible.</span>
              </h2>
              <AssetImage name="truckPhoto" sizes="560px" className="absolute bottom-0 left-0 h-[250px] w-auto max-w-[80%] -scale-x-100 object-cover object-right" />
              <div className="relative z-10 mt-4 ml-auto w-full max-w-[244px] rounded-[18px] border border-line bg-surface/95 p-4 shadow-pop backdrop-blur sm:absolute sm:top-1 sm:right-8 sm:mt-0">
                <p className="flex items-center gap-2.5 text-[1.07rem] font-semibold">
                  <Box size={18} /> Stock Reconciliation
                </p>
                <p className="mt-1.5 text-[0.88rem] text-ink-2">Warehouse closing snapshot</p>
                <dl className="mt-4 space-y-3.5 border-t border-line pt-4">
                  {d.recon.rows.map(r => (
                    <div key={r.label} className="flex items-center justify-between text-[0.92rem]">
                      <dt className="text-ink-2">{r.label}</dt>
                      <dd className="font-semibold">{r.value}</dd>
                    </div>
                  ))}
                </dl>
                <Link href="/dashboard/reconciliation" className="mt-4 flex items-center justify-center gap-1.5 border-t border-line pt-4 text-[1.07rem] font-semibold text-[#c2410c] hover:underline">
                  Review Variance <ArrowRight size={16} />
                </Link>
              </div>
            </section>

            <Panel className="flex flex-col p-4">
              <p className="flex items-center gap-2.5 text-[1.07rem] font-semibold">
                <ClipboardList size={18} /> Warehouse Operations
              </p>
              <div className="mt-6 flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-orange-soft text-[#ff5a14]">
                  <UserRound size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[1.2rem] leading-tight font-semibold">{d.ops.role}</p>
                  <p className="mt-1 text-[0.92rem] text-ink-2">{d.ops.console}</p>
                </div>
                <Chip tone="orange" className="text-[0.86rem]">Demo</Chip>
              </div>
              <div className="mt-6 grid grid-cols-3 gap-2">
                {d.ops.stats.map(s => (
                  <div key={s.label}>
                    <p className="text-[0.92rem] text-ink-2">{s.label}</p>
                    <p className="mt-2 text-[1.3rem] font-semibold">{s.value}</p>
                  </div>
                ))}
              </div>
              <p className="mt-6 text-[0.92rem] text-ink-2">Operational flow</p>
              <div className="mt-3 flex items-center gap-2 text-[0.92rem] text-ink-2">
                {d.ops.flow.map((f, i) => (
                  <span key={f.label} className="flex items-center gap-2">
                    {f.label}
                    {i < d.ops.flow.length - 1 ? <span className={cn('h-[5px] w-9 rounded-full', f.done ? 'bg-[#ff7a2f]' : 'bg-track')} /> : null}
                  </span>
                ))}
              </div>
              <div className="mt-auto grid grid-cols-2 gap-2.5 pt-6">
                <FLink href="/dashboard/order-status" variant="orange" className="h-[46px] text-[1.07rem]">
                  Order Status
                </FLink>
                <FLink href="/alerts" className="h-[46px] text-[1.07rem]">
                  View Alerts
                </FLink>
              </div>
            </Panel>
          </div>

          {/* Capacity · Stock by · Alerts */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Panel className="p-4">
              <p className="flex items-center gap-3 text-[1.3rem] font-semibold">
                <span className="grid size-9 place-items-center rounded-full bg-muted">
                  <Box size={18} />
                </span>
                Capacity &amp; Load
              </p>
              <div className="mt-4 flex items-center justify-between gap-2">
                <div className="relative">
                  <Gauge pct={d.capacity.pct} />
                  <div className="absolute inset-x-0 bottom-0 text-center">
                    <p className="text-[1.9rem] leading-none font-bold">{d.capacity.pct}%</p>
                    <p className="text-[1.07rem] text-ink-2">Load</p>
                  </div>
                </div>
                <div className="space-y-3 text-right whitespace-nowrap">
                  <div>
                    <p className="text-[0.92rem] text-ink-2">Used Capacity</p>
                    <p className="text-[0.92rem] text-ink-2">
                      <b className="text-[1.3rem] font-semibold text-ink">{d.capacity.used.toLocaleString('en-US')}</b> Pallets
                    </p>
                  </div>
                  <div>
                    <p className="text-[0.92rem] text-ink-2">Total Capacity</p>
                    <p className="text-[0.92rem] text-ink-2">
                      <b className="text-[1.3rem] font-semibold text-ink">{d.capacity.total.toLocaleString('en-US')}</b> Pallets
                    </p>
                  </div>
                </div>
              </div>
            </Panel>

            <Panel className="p-4">
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-full bg-muted">
                  <ChartColumn size={18} />
                </span>
                <p className="flex-1 text-[1.3rem] font-semibold">Stock by</p>
                <div role="tablist" className="flex rounded-full border border-line bg-surface p-1 shadow-card">
                  {(['category', 'brand'] as const).map(t => (
                    <button key={t} role="tab" aria-selected={by === t} onClick={() => setBy(t)} className={cn('rounded-full px-3 py-1 text-[0.92rem] font-medium capitalize', by === t ? 'bg-[#ff4a12] text-white' : 'text-ink')}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <ul className="mt-5 space-y-2.5">
                {d.stockBy[by].map((s, i) => (
                  <li key={s.label} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3 text-[0.98rem]">
                    <span className="truncate">{s.label}</span>
                    <span className="h-2.5 overflow-hidden rounded-full bg-track">
                      <span className="block h-full rounded-full" style={{width: `${(s.pct / 40) * 100}%`, background: `color-mix(in srgb, #ff6a1f ${100 - i * 22}%, #ffe3cf)`}} />
                    </span>
                    <span className="text-right font-semibold">{s.pct}%</span>
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel className="p-4">
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-full bg-muted">
                  <Bell size={16} fill="currentColor" />
                </span>
                <p className="flex-1 text-[1.07rem] font-semibold">Alerts &amp; Tasks</p>
                <Link href="/alerts" className="inline-flex items-center gap-1 text-[0.92rem] font-semibold text-[#ff4a12] hover:underline">
                  View All <ArrowRight size={14} />
                </Link>
              </div>
              <ul className="mt-5 space-y-4">
                {d.alerts.map(a => (
                  <li key={a.text} className="flex items-center gap-3 text-[0.92rem]">
                    <span className="size-2.5 shrink-0 rounded-full" style={{background: TONE_HEX[a.tone]}} />
                    <span className="min-w-0 flex-1 truncate">{a.text}</span>
                    <span className="shrink-0 text-[0.8rem] text-ink-3">{a.time}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>

          {/* Operations tiles */}
          <div className="grid gap-4 md:grid-cols-3">
            {d.tiles.slice(0, 3).map(t => (
              <OpsTile key={t.id} t={t} />
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {d.tiles.slice(3).map(t => (
              <OpsTile key={t.id} t={t} />
            ))}
            <Panel className="p-4">
              <p className="text-[0.92rem] font-semibold">Quick Navigation</p>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {d.quick.map(q => (
                  <Link key={q.title} href={q.href} className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2 px-3 py-3 transition hover:border-line-strong hover:bg-surface">
                    <Box size={15} className="shrink-0 text-ink-2" />
                    <span className="min-w-0">
                      <span className="block truncate text-[0.95rem] font-semibold">{q.title}</span>
                      <span className="block text-[0.7rem] leading-tight text-ink-2">{q.sub}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </Panel>
          </div>

          {/* Inbound manifest */}
          <Panel className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-[1.3rem] font-semibold">Inbound Manifest Snapshot</h3>
                <p className="mt-0.5 text-[0.95rem] text-ink-2">Live gate entries queued for weighbridge and bay bay-allocation</p>
              </div>
              <p className="flex items-center gap-2 text-[0.95rem] text-ink-2">
                Bay Availability: <span className="rounded-lg bg-surface-2 px-2.5 py-1 font-semibold text-ink">{d.manifest.bays}</span>
              </p>
            </div>
            <div className="thin-scroll mt-5 overflow-x-auto">
              <table className="w-full min-w-[820px] text-left">
                <thead className="text-[0.88rem] font-semibold tracking-[0.08em] text-ink-2 uppercase">
                  <tr>
                    <th className="px-6 py-4">Vehicle No</th>
                    <th className="px-3 py-4">Vendor / Shipper</th>
                    <th className="px-3 py-4">Material Type</th>
                    <th className="px-3 py-4 text-right">Units / Bags</th>
                    <th className="px-6 py-4">Stage</th>
                    <th className="px-6 py-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="text-[1.03rem]">
                  {d.manifest.rows.map(r => (
                    <tr key={r.vehicle}>
                      <td className="px-6 py-3.5 font-semibold">{r.vehicle}</td>
                      <td className="px-3 py-3.5">{r.vendor}</td>
                      <td className="px-3 py-3.5">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="size-2 rounded-full" style={{background: r.dot === 'orange' ? '#c2410c' : TONE_HEX[r.dot]}} />
                          {r.material}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 text-right font-semibold">{r.qty}</td>
                      <td className="px-6 py-3.5">
                        <Chip tone={r.stageTone} className="text-[0.88rem]">{manifestDone[r.vehicle] ?? r.stage}</Chip>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            const next = r.action === 'Inspect' ? 'Inspected' : r.action === 'Verify Temp' ? 'Temp verified' : 'Called to dock';
                            setManifestDone(m => ({...m, [r.vehicle]: next}));
                            toast.success(`${r.vehicle}: ${next}`, `${r.material} · ${r.vendor}`);
                          }}
                          className={cn('inline-flex h-8 min-w-[5.5rem] items-center justify-center rounded-lg px-3 text-[0.88rem] font-semibold', r.primary ? 'bg-[#ff5a14] text-white shadow-[0_6px_14px_-8px_#ff5a14]' : 'bg-blue-soft text-[#2f5bd3]')}>
                          {r.action}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}
    </>
  );
}
