'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useState, type ReactNode} from 'react';
import {ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, Box, CheckCircle2, ChevronRight, ClipboardList, Package, ScanLine, ShieldCheck, TriangleAlert, Users, type LucideIcon} from 'lucide-react';
import {useLoad} from '@/api/useOp';
import {Block, ago, label, minutesText, nf, pctText, useDashScope} from '@/components/dashboard/useDash';
import {StageTag} from '@/components/fulfilment/FlowKit';
import {CountTabs, RangeSelect, Rows, useList} from '@/components/fulfilment/FlowScreens';
import {BandTag, floorHref, nextStep, sbtn} from '@/components/pickpack/FloorKit';
import {PP, PTag, pbtn} from '@/components/pickpack/PickKit';
import {CardLink} from '@/components/ui/CardLink';
import {cn} from '@/lib/hooks';
import {fulfilmentFlowRepository as flow} from '@/repositories/fulfilment-flow.repository';
import type {ProcessingStage} from '@/repositories/fulfilment-flow.types';
import {pickPackPickingRepository as repo, type PnpSummary} from '@/repositories/pickpack-picking.repository';

const STAGES: {key: ProcessingStage; label: string}[] = [
  {key: 'all', label: 'All'},
  {key: 'allocated', label: 'To pick'},
  {key: 'picking', label: 'In picking'},
  {key: 'packing', label: 'In packing'},
  {key: 'qc', label: 'In QC'},
  {key: 'ready', label: 'Dispatch ready'},
];
const PICKED = '#ff5a14';
const PACKED = '#16a36a';

function Card({title, icon: Icon, action, children, className}: {title: string; icon: LucideIcon; action?: ReactNode; children: ReactNode; className?: string}) {
  return (
    <section className={cn('flex min-w-0 flex-col rounded-[20px] border border-line bg-surface p-5 shadow-card', className)}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Icon size={16} className="shrink-0 text-brand" />
        <h2 className="min-w-0 flex-1 text-[1rem] font-bold tracking-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const dayLabel = (b: string) => new Date(`${b.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', {day: '2-digit', month: 'short', timeZone: 'UTC'});

/** Picked and packed units per day. */
function ProductivityChart({rows}: {rows: PnpSummary['productivity']}) {
  const W = 400;
  const H = 180;
  const L = 34;
  const max = Math.max(1, ...rows.flatMap(r => [r.picked, r.packed]));
  const slot = (W - L - 6) / rows.length;
  const bar = Math.max(1.5, Math.min(18, slot * 0.34));
  const y = (v: number) => 10 + (1 - v / max) * (H - 34);
  const every = Math.ceil(rows.length / 7);
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Units picked and packed per day, ${rows.length} days`}>
        {[0, 0.5, 1].map(t => (
          <g key={t}>
            <line x1={L} x2={W} y1={y(max * t)} y2={y(max * t)} stroke="var(--line)" strokeWidth="1" />
            <text x={L - 6} y={y(max * t) + 3} fontSize="9" textAnchor="end" fill="var(--ink-3)">
              {max >= 1000 ? `${((max * t) / 1000).toFixed(1)}k` : max < 2 && t === 0.5 ? '' : Math.round(max * t)}
            </text>
          </g>
        ))}
        {rows.map((r, i) => {
          const cx = L + slot * i + slot / 2;
          return (
            <g key={r.bucket}>
              <title>{`${dayLabel(r.bucket)}: ${nf(r.picked)} picked, ${nf(r.packed)} packed`}</title>
              <rect x={L + slot * i} y="0" width={slot} height={H - 20} fill="transparent" />
              <rect x={cx - bar - 1} y={y(r.picked)} width={bar} height={Math.max(0, y(0) - y(r.picked))} rx="2" fill={PICKED} />
              <rect x={cx + 1} y={y(r.packed)} width={bar} height={Math.max(0, y(0) - y(r.packed))} rx="2" fill={PACKED} />
              {i % every === 0 ? (
                <text x={cx} y={H - 6} fontSize="9" textAnchor="middle" fill="var(--ink-3)">
                  {dayLabel(r.bucket)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      <div className="mt-3 flex flex-wrap gap-4 text-[0.78rem] text-ink-2">
        {(
          [
            ['Picked units', PICKED],
            ['Packed units', PACKED],
          ] as const
        ).map(([t, c]) => (
          <span key={t} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px]" style={{background: c}} /> {t}
          </span>
        ))}
      </div>
    </>
  );
}

function Donut({parts, total}: {parts: {label: string; value: number; color: string}[]; total: number}) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const start = (i: number) => (parts.slice(0, i).reduce((n, p) => n + p.value, 0) / total) * c;
  return (
    <svg viewBox="0 0 110 110" className="size-[116px] shrink-0" role="img" aria-label={parts.map(p => `${p.label} ${p.value}`).join(', ')}>
      <circle cx="55" cy="55" r={r} fill="none" stroke="var(--track)" strokeWidth="13" />
      {total > 0 ? parts.map((p, i) => <circle key={p.label} cx="55" cy="55" r={r} fill="none" stroke={p.color} strokeWidth="13" strokeDasharray={`${(p.value / total) * c} ${c - (p.value / total) * c}`} strokeDashoffset={-start(i)} transform="rotate(-90 55 55)" />) : null}
      <text x="55" y="57" textAnchor="middle" fontSize="20" fontWeight="800" fill="var(--ink)">
        {nf(total)}
      </text>
      <text x="55" y="70" textAnchor="middle" fontSize="9" fill="var(--ink-2)">
        shipments
      </text>
    </svg>
  );
}

function Kpi({icon: Icon, name, value, hint, delta, href}: {href?: string; icon: LucideIcon; name: string; value: string; hint?: string; delta?: number | null}) {
  const Arrow = (delta ?? 0) >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <CardLink href={href} className="flex min-w-0 flex-col rounded-[20px] border border-line bg-surface p-4 shadow-card">
      <span className="grid size-9 place-items-center rounded-xl bg-orange-soft text-brand">
        <Icon size={17} />
      </span>
      <p className="mt-3 truncate text-[0.8rem] text-ink-2" title={name}>
        {name}
      </p>
      <p className="mt-0.5 text-[1.55rem] leading-tight font-bold tracking-tight">{value}</p>
      <p className="mt-1 text-[0.74rem] leading-snug text-ink-3">
        {typeof delta === 'number' ? (
          <span className={cn('mr-1 inline-flex items-center gap-0.5 font-semibold', delta >= 0 ? 'text-green' : 'text-red')}>
            <Arrow size={12} />
            {Math.abs(delta)}%
          </span>
        ) : null}
        {hint}
      </p>
    </CardLink>
  );
}

const FLOW_STEPS: {title: string; sub: string; href: string; icon: LucideIcon}[] = [
  {title: 'Assigned pallet', sub: 'FEFO pallet and bin', href: PP.bin, icon: Box},
  {title: 'Scan and pick', sub: 'Bin, item and batch', href: PP.scan, icon: ScanLine},
  {title: 'Pack', sub: 'Scan, box and weigh', href: PP.packing, icon: Package},
  {title: 'QC and hand over', sub: 'Seal, photo, stage', href: PP.qc, icon: ShieldCheck},
];

export default function PickPackOverviewPage() {
  const {warehouseId, period} = useDashScope();
  const [stage, setStage] = useState<ProcessingStage>('all');
  const sum = useLoad(sig => repo.summary({warehouseId, from: period.from, to: period.to}, sig), [warehouseId, period.from, period.to]);
  const counts = useLoad(sig => flow.processingCounts({warehouseId}, sig), [warehouseId]);
  const scans = useLoad(sig => repo.scans({warehouseId, limit: 6}, sig), [warehouseId]);
  const list = useList((p, sig) => flow.processing({stage, warehouseId}, p, sig), [stage, warehouseId]);
  const queue = useLoad(sig => flow.tasks({warehouseId}, undefined, sig), [warehouseId]);

  return (
    <div className="space-y-5">
      <section className="grid overflow-hidden rounded-[20px] border border-line bg-surface shadow-card md:grid-cols-[1fr_minmax(0,400px)]">
        <div className="flex min-w-0 flex-col justify-center gap-1 p-6">
          <p className="text-[0.78rem] font-semibold text-brand">FarmX Warehouse</p>
          <h1 className="text-[clamp(1.6rem,2.6vw,2.1rem)] leading-tight font-extrabold tracking-tight">Picking &amp; Packing</h1>
          <p className="text-[0.9rem] text-ink-2">Assigned pallet, scan and pick, verify, pack, scan-out.</p>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <Link href={PP.queue} className={pbtn('orange')}>
              Open picking queue <ArrowRight size={15} />
            </Link>
            <RangeSelect className="w-[130px]" />
          </div>
        </div>
        <div className="relative min-h-[170px]">
          <Image src="/Inbound operations hero.png" alt="" fill sizes="(min-width:768px) 400px, 100vw" priority className="object-cover object-[85%_50%]" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(10,12,16,.82)_0%,rgba(10,12,16,.5)_50%,rgba(10,12,16,0)_85%)]" />
          <div className="absolute inset-y-0 left-0 flex max-w-[65%] flex-col justify-center p-6 text-white">
            <p className="text-[1.45rem] leading-[1.12] font-extrabold">
              Pick. Pack.
              <br />
              Fulfil.
            </p>
            <p className="mt-2 text-[0.8rem] leading-snug text-white/85">Every unit scanned from bin to box.</p>
          </div>
        </div>
      </section>

      <Block s={sum} h="h-36">
        {d => (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <Kpi icon={ClipboardList} name="Ready to pick" href="/pick-pack/queue" value={nf(d.picking.readyToPick)} hint={`${nf(d.picking.assigned)} assigned`} />
            <Kpi icon={Users} name="Picking now" href="/pick-pack/queue" value={nf(d.picking.inProgress)} hint={`${nf(d.picking.activePickers)} active pickers`} />
            <Kpi icon={Package} name="Awaiting pack" href="/pick-pack/packing" value={nf(d.packing.awaitingPack)} hint={`${nf(d.packing.inQc)} in QC`} />
            <Kpi icon={CheckCircle2} name="Ready to dispatch" href="/dispatch/ready" value={nf(d.packing.ready)} hint="Staged for loading" />
            <Kpi icon={BarChart3} name="Units picked" href="/reports/operational" value={nf(d.today.itemsPicked)} delta={d.delta.changePct.itemsPicked} hint={typeof d.delta.changePct.itemsPicked === 'number' ? 'vs previous period' : `${nf(d.today.itemsPacked)} packed`} />
            <Kpi icon={TriangleAlert} name="Open short picks" href="/pick-pack/exceptions" value={nf(d.picking.openShortPicks)} hint={`Pick to pack ${minutesText(d.today.avgPickToPackMin)}`} />
          </div>
        )}
      </Block>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Card title="Scan item or pallet" icon={ScanLine}>
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#f6b78f] bg-[#fff8f1] px-4 py-6 text-center dark:bg-orange-soft/40">
            <span className="grid size-14 place-items-center rounded-2xl border-2 border-brand bg-surface text-brand">
              <ScanLine size={26} />
            </span>
            <p className="mt-3 font-bold">Ready to scan</p>
            <p className="mt-1 text-[0.8rem] text-ink-2">Choose a task, then scan its bin and product.</p>
          </div>
          <Link href={PP.scan} className={pbtn('orange', 'mt-4 w-full')}>
            Open scanner
          </Link>
        </Card>

        <Card title="Packing pipeline" icon={Package}>
          <Block s={sum} h="h-36">
            {d => {
              const parts = [
                {label: 'Awaiting pack', value: d.packing.awaitingPack, color: '#ff5a14'},
                {label: 'In QC', value: d.packing.inQc, color: '#7c5cf0'},
                {label: 'Dispatch ready', value: d.packing.ready, color: '#16a36a'},
              ];
              return (
                <div className="flex flex-1 flex-wrap items-center gap-5">
                  <Donut parts={parts} total={parts.reduce((n, p) => n + p.value, 0)} />
                  <ul className="min-w-[150px] flex-1 space-y-2.5 text-[0.84rem]">
                    {parts.map(p => (
                      <li key={p.label} className="flex items-center gap-2">
                        <span className="size-2.5 shrink-0 rounded-full" style={{background: p.color}} />
                        <span className="min-w-0 flex-1 truncate text-ink-2">{p.label}</span>
                        <span className="font-bold">{nf(p.value)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            }}
          </Block>
        </Card>

        <Card title="Recent scans" icon={CheckCircle2} className="lg:col-span-2 xl:col-span-1">
          <Block s={scans} h="h-36">
            {p =>
              p.items.length ? (
                <ul className="divide-y divide-line">
                  {p.items.map(s => (
                    <li key={s.id} className="flex items-center gap-3 py-2 text-[0.82rem]">
                      <span className={cn('size-2 shrink-0 rounded-full', s.ok ? 'bg-green' : 'bg-red')} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold" title={s.code ?? undefined}>
                          {s.code ?? '—'}
                        </span>
                        <span className="block truncate text-[0.74rem] text-ink-3">{[label(s.stage), s.user?.name, s.binCode].filter(Boolean).join(' · ')}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className={cn('block text-[0.76rem] font-semibold', s.ok ? 'text-green' : 'text-red')}>{s.ok ? 'OK' : label(s.result)}</span>
                        <span className="block text-[0.72rem] text-ink-3">{ago(s.at)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-10 text-center text-[0.86rem] text-ink-3">No scans yet.</p>
              )
            }
          </Block>
        </Card>
      </div>

      <Card
        title="Active pick lists"
        icon={ClipboardList}
        action={
          <Link href={PP.queue} className="inline-flex items-center gap-1 text-[0.84rem] font-semibold text-brand hover:underline">
            View queue <ArrowRight size={14} />
          </Link>
        }>
        <CountTabs tabs={STAGES.map(t => ({...t, count: counts.data?.tabs.find(c => c.key === t.key)?.count}))} value={stage} onChange={setStage} />
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[0.84rem]">
            <thead>
              <tr className="border-b border-line text-[0.76rem] text-ink-2">
                <th className="py-3 pr-3 font-semibold">Shipment</th>
                <th className="px-3 font-semibold">Customer</th>
                <th className="px-3 font-semibold">Picker</th>
                <th className="px-3 font-semibold">Picked</th>
                <th className="px-3 font-semibold">Priority</th>
                <th className="px-3 font-semibold">Status</th>
                <th className="pl-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              <Rows s={list} cols={7} empty="No pick lists at this stage.">
                {rows =>
                  rows.map(r => {
                    const n = nextStep(r.status);
                    return (
                      <tr key={r.shipmentId} className="border-b border-line last:border-0">
                        <td className="py-3 pr-3">
                          <p className="font-bold whitespace-nowrap">{r.shipmentNo}</p>
                          <p className="text-[0.76rem] whitespace-nowrap text-ink-3">{r.orderNo}</p>
                        </td>
                        <td className="max-w-[180px] truncate px-3 text-ink-2" title={r.customer.name ?? undefined}>
                          {r.customer.name ?? '—'}
                        </td>
                        <td className="max-w-[150px] truncate px-3">{r.assigneeName ?? (r.operator ? 'Assigned' : <span className="text-ink-3">Unassigned</span>)}</td>
                        <td className="px-3 whitespace-nowrap">
                          <b>{nf(r.progress.picked)}</b> <span className="text-ink-3">/ {nf(r.progress.ordered)}</span>
                        </td>
                        <td className="px-3">
                          <BandTag band={r.priorityBand} />
                        </td>
                        <td className="px-3">{r.holdActive ? <PTag tone="red">On hold</PTag> : <StageTag stage={r.status} />}</td>
                        <td className="pl-3 text-right">
                          <Link href={floorHref(n.path, {task: r.taskId ?? undefined, shipment: r.shipmentId})} className={sbtn('outline-orange')}>
                            {n.label}
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                }
              </Rows>
            </tbody>
          </table>
        </div>
        {list.rows?.length ? list.pager : null}
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Productivity" icon={BarChart3} className="lg:col-span-2">
          <Block s={sum} h="h-48">
            {d => (d.productivity.length ? <ProductivityChart rows={d.productivity} /> : <p className="py-12 text-center text-[0.86rem] text-ink-3">No units picked or packed in this period.</p>)}
          </Block>
        </Card>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <Card title="Accuracy" icon={ShieldCheck}>
            <Block s={sum}>
              {d => (
                <dl className="space-y-2.5 text-[0.86rem]">
                  {[
                    ['Packing accuracy', pctText(d.packingAccuracyPct)],
                    ['Scan accuracy', pctText(d.today.scanAccuracyPct)],
                    ['QC first pass', pctText(d.today.qcFirstPassPct)],
                    ['Reworks', nf(d.reworks)],
                  ].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3">
                      <dt className="text-ink-2">{k}</dt>
                      <dd className="font-bold">{v}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </Block>
          </Card>
          <Card title="Task distribution" icon={Users}>
            <Block s={sum}>
              {d => {
                const total = d.taskDistribution.reduce((n, t) => n + t.count, 0);
                return (
                  <ul className="space-y-3 text-[0.84rem]">
                    {d.taskDistribution.map(t => (
                      <li key={t.type}>
                        <span className="flex justify-between gap-3">
                          <span className="text-ink-2">{t.type === 'QC' ? 'QC' : label(t.type)}</span>
                          <b>{nf(t.count)}</b>
                        </span>
                        <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-track">
                          <span className="block h-full rounded-full bg-brand" style={{width: `${total ? (t.count / total) * 100 : 0}%`}} />
                        </span>
                      </li>
                    ))}
                  </ul>
                );
              }}
            </Block>
          </Card>
        </div>
      </div>

      <nav aria-label="Picking flow" className="grid gap-2 rounded-[20px] border border-line bg-surface p-3 shadow-card sm:grid-cols-2 xl:grid-cols-4">
        {FLOW_STEPS.map(s => (
          <Link key={s.title} href={s.href} className="flex min-w-0 items-center gap-3 rounded-2xl border border-line p-3 transition hover:border-brand hover:bg-orange-soft/40">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-soft text-brand">
              <s.icon size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[0.88rem] font-bold">{s.title}</span>
              <span className="block truncate text-[0.76rem] text-ink-2">{s.sub}</span>
            </span>
            <ChevronRight size={16} className="shrink-0 text-ink-3" />
          </Link>
        ))}
      </nav>

      <Card title="Assigned picker queue" icon={Users}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-[0.84rem]">
            <thead>
              <tr className="border-b border-line text-[0.76rem] text-ink-2">
                <th className="py-3 pr-3 font-semibold">Task</th>
                <th className="px-3 font-semibold">Products</th>
                <th className="px-3 font-semibold">First bin</th>
                <th className="px-3 font-semibold">Picker</th>
                <th className="pl-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              <Rows s={{...queue, rows: queue.data?.items}} cols={5} empty="No open picking task.">
                {rows =>
                  rows.slice(0, 6).map(t => (
                    <tr key={t.id} className="border-b border-line last:border-0">
                      <td className="py-3 pr-3">
                        <Link href={floorHref(nextStep(t.shipmentStatus).path, {task: t.id, shipment: t.shipmentId})} className="font-bold whitespace-nowrap hover:text-brand">
                          {t.taskNo}
                        </Link>
                        <p className="text-[0.76rem] text-ink-3">{t.orderNo ?? t.shipmentNo ?? '—'}</p>
                      </td>
                      <td className="max-w-[260px] truncate px-3" title={t.linesSummary ?? undefined}>
                        {t.linesSummary ?? '—'}
                      </td>
                      <td className="px-3 whitespace-nowrap">{t.firstBin ?? '—'}</td>
                      <td className="max-w-[160px] truncate px-3">{t.assignee?.name ?? '—'}</td>
                      <td className="pl-3">{t.shipmentStatus ? <StageTag stage={t.shipmentStatus} /> : '—'}</td>
                    </tr>
                  ))
                }
              </Rows>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
