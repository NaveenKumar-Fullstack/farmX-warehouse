'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowRight, BarChart3, ChevronDown, ClipboardList, Layers, LayoutList, Navigation, Play, RefreshCw, ScanBarcode, ScanLine, Snowflake, UserSquare2, BadgeCheck, MapPin, Warehouse} from 'lucide-react';
import {Ring} from '@/components/charts';
import {DashHero, DashTabs} from '@/components/dashboard/Hero';
import {OwnershipCards} from '@/components/dashboard/OwnershipCards';
import {WorkerAvatar} from '@/components/illustrations';
import {Button, Card, ErrorState, LinkAction, PageSkeleton, Table, Td, Th, TONE_SOFT} from '@/components/ui/primitives';
import {MOCK_ROLES} from '@/constants/mockData';
import {cn, useResource} from '@/lib/hooks';
import {warehouseRepository} from '@/repositories/warehouse.repository';
import {toast} from '@/store';

const TASK_ICON = {stack: Layers, clipboard: ClipboardList, check: BadgeCheck} as const;
const TASK_RAIL = {red: 'border-l-brand-deep', amber: 'border-l-amber', green: 'border-l-green'} as const;

export default function RoleHomePage() {
  const [role, setRole] = useState<string>('Picker');
  const res = useResource(() => warehouseRepository.roleHome(role), [role]);
  const [started, setStarted] = useState<string[]>([]);
  const d = res.data;

  return (
    <>
      <DashHero
        badge={
          <span className="inline-flex items-center gap-2 text-[0.76rem] font-semibold tracking-[0.12em] text-ink-2 uppercase">
            Active shift profile <span className="rounded-md bg-green-soft px-1.5 py-0.5 text-[0.7rem] text-green">● ONLINE</span>
          </span>
        }
        live={false}
        title="Role-based Home">
        <label className="inline-flex h-11 items-center gap-3 rounded-xl border border-line bg-blue-soft px-3 text-[0.82rem] font-semibold tracking-wide text-ink-2 uppercase">
          <UserSquare2 size={17} className="text-brand" /> Switch role:
          <span className="relative">
            <select value={role} onChange={e => setRole(e.target.value)} className="h-8 appearance-none rounded-lg border border-line bg-surface pl-3 pr-9 text-[0.92rem] font-semibold tracking-normal text-ink normal-case outline-none">
              {MOCK_ROLES.map(r => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <ChevronDown size={15} className="pointer-events-none absolute right-2.5 top-2 text-ink-3" />
          </span>
        </label>
      </DashHero>
      <DashTabs />
      {res.status === 'error' ? <ErrorState error={res.error} onRetry={res.retry} /> : !d ? <PageSkeleton /> : (
        <div className="rise space-y-5">
          <section className="flex flex-col gap-5 rounded-2xl border border-line bg-[linear-gradient(120deg,var(--blue-soft),var(--surface))] card-pad md:flex-row md:items-center">
            <div className="relative shrink-0">
              <WorkerAvatar className="size-20 rounded-2xl" />
              <span className="absolute -bottom-1 -right-1 size-4 rounded-full border-2 border-surface bg-green" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-orange-soft px-2 py-0.5 text-[0.76rem] font-semibold text-brand-deep">
                <Warehouse size={13} /> {d.profile.assignment}
              </span>
              <h2 className="mt-1.5 text-[1.6rem] font-bold">Welcome, {d.profile.name}</h2>
              <p className="text-[0.9rem] text-ink-2">
                {d.profile.role} • {d.profile.site} • {d.profile.station} • {d.profile.shift}
              </p>
            </div>
            <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 shadow-card">
              <Ring pct={d.profile.completion.pct} size={58} stroke={6} tone="orange" label={`${d.profile.completion.pct}%`} />
              <div>
                <p className="text-[0.72rem] font-semibold tracking-wider text-ink-3 uppercase">Shift completion</p>
                <p className="text-[1.1rem] font-bold">
                  {d.profile.completion.done} / {d.profile.completion.total} Picked
                </p>
                <p className="text-[0.8rem] text-ink-3">Target: {d.profile.completion.target} orders/day</p>
              </div>
            </div>
          </section>

          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-[1.2rem] font-semibold">
              <ClipboardList size={20} className="text-brand" /> My Tasks (Today)
            </h3>
            <span className="text-[0.8rem] text-ink-3">Syncing real-time RFID & scanner feed</span>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {d.tasks.map(t => {
              const I = TASK_ICON[t.icon as keyof typeof TASK_ICON];
              return (
                <div key={t.label} className={cn('rounded-2xl border border-l-4 border-line bg-surface card-pad shadow-card', TASK_RAIL[t.tone])}>
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-[0.74rem] font-semibold tracking-wider text-ink-2 uppercase">{t.label}</p>
                      <p className="mt-2 text-[2rem] leading-none font-bold">{t.value}</p>
                      <p className="mt-2 text-[0.9rem]">{t.title}</p>
                    </div>
                    <span className={cn('grid size-12 place-items-center rounded-xl', TONE_SOFT[t.tone])}>
                      <I size={22} />
                    </span>
                  </div>
                  <div className="mt-4 flex justify-between rounded-xl bg-surface-2 px-3 py-2 text-[0.82rem]">
                    <span className="text-ink-2">{t.footL}</span>
                    <b className={t.tone === 'green' ? 'text-green' : 'text-brand-deep dark:text-brand'}>{t.footR}</b>
                  </div>
                </div>
              );
            })}
          </div>

          <OwnershipCards cards={d.ownership} />

          <div className="grid gap-5 xl:grid-cols-[2fr_1fr]">
            <Card pad={false} className="overflow-hidden">
              <div className="flex items-center gap-3 card-pad">
                <h3 className="text-[1.1rem] font-semibold">Today’s Pick List</h3>
                <span className="rounded-md bg-red-soft px-2 py-0.5 text-[0.76rem] font-semibold text-red">8 Queued</span>
                <span className="ml-auto">
                  <LinkAction href="/pick-pack">View All</LinkAction>
                </span>
              </div>
              <Table
                head={
                  <tr>
                    <Th>Order ID</Th>
                    <Th>Product detail</Th>
                    <Th>Batch / Exp</Th>
                    <Th>Qty</Th>
                    <Th>Bin location</Th>
                    <Th className="text-center">Action</Th>
                  </tr>
                }>
                {d.pickList.map(p => (
                  <tr key={p.id} className="hover:bg-surface-2">
                    <Td>
                      <p className="font-semibold">{p.id}</p>
                      <p className="text-[0.78rem] text-ink-3">Dispatch: {p.dispatch}</p>
                    </Td>
                    <Td>
                      <div className="flex items-start gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-blue-soft text-blue">{p.cold ? <Snowflake size={16} /> : <LayoutList size={16} />}</span>
                        <span>
                          <span className="block font-semibold">{p.product}</span>
                          <span className="text-[0.78rem] text-ink-3">{p.detail}</span>
                        </span>
                      </div>
                    </Td>
                    <Td>
                      <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.76rem] font-semibold">{p.batch}</span>
                      <p className={cn('mt-1 text-[0.78rem]', p.fefo.includes('14d') ? 'text-brand-deep' : 'text-ink-3')}>{p.fefo}</p>
                    </Td>
                    <Td>
                      <b className="text-[1.05rem]">{p.qty}</b> <span className="text-ink-3">{p.unit}</span>
                    </Td>
                    <Td>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-blue-soft px-2.5 py-1 font-semibold text-ink">
                        {p.cold ? <Snowflake size={13} className="text-blue" /> : <MapPin size={13} className="text-brand" />} {p.bin}
                      </span>
                    </Td>
                    <Td className="text-center">
                      <Button
                        size="sm"
                        variant={started.includes(p.id) ? 'outline' : 'primary'}
                        className={started.includes(p.id) ? '' : '!bg-none bg-brand-deep'}
                        onClick={() => {
                          setStarted(s => (s.includes(p.id) ? s : [...s, p.id]));
                          toast.success(`Picking ${p.id}`, `Go to bin ${p.bin} · ${p.qty} ${p.unit}`);
                        }}>
                        {started.includes(p.id) ? 'In cart' : 'Start'} {started.includes(p.id) ? null : <Play size={12} fill="currentColor" />}
                      </Button>
                    </Td>
                  </tr>
                ))}
              </Table>
              <div className="flex flex-wrap items-center justify-between gap-2 bg-blue-soft px-5 py-3 text-[0.82rem]">
                <span className="flex items-center gap-2 text-brand-deep dark:text-brand">
                  <BadgeCheck size={15} /> Always confirm pallet barcode before loading tote cart
                </span>
                <span className="text-ink-2">Showing 3 of 8 priority items</span>
              </div>
            </Card>

            <div className="space-y-4">
              <Card>
                <div className="mb-3 flex items-center gap-2">
                  <Navigation size={17} className="text-brand" />
                  <h3 className="flex-1 text-[1.1rem] font-semibold">Optimal Pick Route</h3>
                  <span className="font-mono text-[0.76rem] text-ink-2">Path: A1 → B2 → C1</span>
                </div>
                <div className="rounded-xl bg-blue-soft p-3">
                  <div className="flex justify-between text-[0.74rem] font-semibold">
                    <span className="text-ink-2 uppercase">Aisle bay layout</span>
                    <span className="text-brand-deep uppercase">Est. distance: 140m</span>
                  </div>
                  <svg viewBox="0 0 260 130" className="mt-2 w-full" role="img" aria-label="Pick route through aisles A, B and C">
                    {[0, 1, 2].map(i => (
                      <g key={i}>
                        <rect x={20 + i * 82} y="16" width="58" height="22" rx="3" fill="var(--surface)" opacity="0.8" />
                        <text x={49 + i * 82} y="31" fontSize="8" fontWeight="700" textAnchor="middle" fill="var(--ink-2)">
                          AISLE {'ABC'[i]}
                        </text>
                        <rect x={20 + i * 82} y="80" width="58" height="22" rx="3" fill="var(--surface)" opacity="0.8" />
                      </g>
                    ))}
                    <path d="M8 58 H232 M49 58 V38 M213 58 V38 M131 58 V80" stroke="var(--brand-deep)" strokeWidth="1.6" strokeDasharray="4 3" fill="none" />
                    <circle cx="8" cy="58" r="4" fill="var(--brand-deep)" />
                    {[
                      [49, 30, 1],
                      [131, 88, 2],
                      [213, 30, 3],
                    ].map(([x, y, n]) => (
                      <g key={n}>
                        <rect x={x! - 7} y={y! - 7} width="14" height="12" rx="2" fill={n === 2 ? 'var(--blue)' : 'var(--brand-deep)'} />
                        <text x={x} y={y! + 2} fontSize="8" fontWeight="700" textAnchor="middle" fill="#fff">
                          {n}
                        </text>
                      </g>
                    ))}
                  </svg>
                  <div className="mt-2 flex justify-between text-[0.76rem]">
                    <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-brand-deep" />Dry Goods</span>
                    <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-blue" />Cold Zone</span>
                    <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-brand-deep" />Start Cart</span>
                  </div>
                </div>
              </Card>
              <Card className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-muted">
                  <ScanBarcode size={20} />
                </span>
                <div className="flex-1">
                  <p className="font-semibold">{d.scanner.name}</p>
                  <p className="text-[0.8rem] text-green">● {d.scanner.status} • {d.scanner.battery}% Batt</p>
                </div>
                <button onClick={() => toast.success('Scanner re-synced')} aria-label="Re-sync scanner" className="text-ink-3 hover:text-brand">
                  <RefreshCw size={17} />
                </button>
              </Card>
            </div>
          </div>

          <h3 className="flex items-center gap-2 text-[1.2rem] font-semibold">⚡ Quick Links</h3>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {t: 'Scan Bin', s: 'Verify aisle shelf barcode', href: '/qr-label', icon: ScanLine, tone: 'red' as const},
              {t: 'Pick & Pack', s: 'FEFO batch fulfillment flow', href: '/pick-pack', icon: LayoutList, tone: 'blue' as const},
              {t: 'My Performance', s: 'View pick rate, SLA & rank', href: '/dashboard/sla', icon: BarChart3, tone: 'green' as const},
            ].map(q => (
              <Link key={q.t} href={q.href} className="group flex items-center gap-4 rounded-2xl border border-line bg-surface card-pad shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
                <span className={cn('grid size-12 place-items-center rounded-xl', TONE_SOFT[q.tone])}>
                  <q.icon size={22} />
                </span>
                <span className="flex-1">
                  <span className="block font-semibold">{q.t}</span>
                  <span className="text-[0.82rem] text-ink-3">{q.s}</span>
                </span>
                <ArrowRight size={17} className="text-ink-3 transition group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
